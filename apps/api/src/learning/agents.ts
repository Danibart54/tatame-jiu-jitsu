import {
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  Injectable,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
} from "@nestjs/swagger";
import { createZodDto } from "nestjs-zod";
import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { z } from "zod";
import { AGENT_PREFIX, Agent, Uid } from "../auth";
import { code, today } from "../catalog";
import { Db, digest } from "../db";
import { studentWrite } from "../platform/events";
import { unpack } from "./state";

const DAY = 86400000,
  VALID = 14 * DAY,
  REST = 30 * DAY,
  OPEN = 5,
  PER_DAY = 10;
// Uma frase curta, sem endereço nem marcação: o app mostra o texto como veio.
const phrase = (max: number) =>
  z
    .string()
    .trim()
    .min(8)
    .max(max)
    .refine(
      (s) => !/[<>\n\r]|https?:|www\.|@/i.test(s),
      "Use texto simples, sem endereço",
    );
const slug = /^[a-z][a-z-]{2,19}$/;
const suggestion = z
  .strictObject({
    agent: z.string().regex(/^[a-z][a-z-]{2,40}$/),
    kind: z.enum(["tecnica", "ciclo", "observar"]),
    // Técnica: código da ficha. Ciclo: tema. Observar: lugar do mapa do rola.
    target: z.string().max(20),
    title: phrase(80),
    reason: phrase(240),
  })
  .refine(
    (s) =>
      s.kind === "tecnica"
        ? code.safeParse(s.target).success
        : slug.test(s.target),
    "Destino inválido",
  );
class Suggest extends createZodDto(suggestion) {}
class Decide extends createZodDto(
  z.strictObject({ status: z.enum(["accepted", "dismissed"]) }),
) {}
class Suggestion extends createZodDto(
  z.object({
    id: z.uuid(),
    agent: z.string(),
    kind: z.string(),
    target: z.string(),
    title: z.string(),
    reason: z.string(),
    status: z.string(),
    createdAt: z.iso.datetime(),
  }),
) {}
class AccessState extends createZodDto(
  z.object({
    on: z.boolean(),
    createdAt: z.iso.datetime().nullable(),
    lastUsedAt: z.iso.datetime().nullable(),
  }),
) {}
class NewKey extends createZodDto(z.object({ key: z.string() })) {}
const view = {
  id: true,
  agent: true,
  kind: true,
  target: true,
  title: true,
  reason: true,
  status: true,
  createdAt: true,
} as const;

/** As regras são as do app, lidas de public/js. O servidor não tem uma segunda conta para divergir. */
@Injectable()
export class Rules {
  private ready?: Promise<{
    summary: (state: unknown, date: string) => unknown;
    follow: (
      state: unknown,
      accepted: { alvo: string; dia: string }[],
      date: string,
    ) => unknown;
    themes: Set<string>;
    places: Set<string>;
  }>;
  load() {
    return (this.ready ??= this.read().catch((e) => {
      this.ready = undefined;
      throw e;
    }));
  }
  private async read() {
    const mod = (path: string) =>
      import(pathToFileURL(resolve("../../public/js/" + path)).href);
    const data = (name: string) =>
      JSON.parse(
        readFileSync(resolve("../../public/data/" + name + ".json"), "utf8"),
      );
    const [content, cycle, map, brief] = await Promise.all([
      mod("nucleo/dados.js"),
      mod("regras/ciclo.js"),
      mod("regras/mapa-posicoes.js"),
      mod("regras/resumo-agentes.js"),
    ]);
    const base = data("tecnicas");
    Object.assign(content.base, base, {
      porId: new Map(base.tecnicas.map((t: { id: string }) => [t.id, t])),
    });
    content.definirPosicoes(data("posicoes"));
    const ids = (l: { id: string }[]) => new Set(l.map((x) => x.id));
    return {
      summary: brief.resumoParaAgentes,
      follow: brief.acompanharTecnicas,
      themes: ids(cycle.TEMAS),
      places: ids(map.LUGARES),
    };
  }
}

/** Do lado dos agentes: ler o resumo, sugerir e ver o que aconteceu com as sugestões. */
@ApiBearerAuth()
@Agent()
@Controller("agents")
export class Agents {
  constructor(
    private db: Db,
    private rules: Rules,
  ) {}
  @Get("brief")
  @ApiOkResponse({ schema: { type: "object", additionalProperties: true } })
  async brief(@Uid() uid: string) {
    const row = await this.db.studentState.findUnique({ where: { uid } });
    if (!row) throw new NotFoundException("Nenhum progresso no servidor");
    const { summary, follow } = await this.rules.load();
    const accepted = await this.db.agentSuggestion.findMany({
      where: {
        uid,
        kind: "tecnica",
        status: "accepted",
        decidedAt: { gte: new Date(Date.now() - 31 * DAY) },
      },
      select: { target: true, decidedAt: true },
      orderBy: { decidedAt: "desc" },
      take: 30,
    });
    const state = unpack(row.body),
      date = today();
    return {
      copiaDeHaDias: Math.floor((Date.now() - row.updatedAt.getTime()) / DAY),
      ...(summary(state, date) as object),
      acompanhamento: follow(
        state,
        accepted.flatMap((s) =>
          s.decidedAt ? [{ alvo: s.target, dia: today(s.decidedAt) }] : [],
        ),
        date,
      ),
    };
  }
  @Get("suggestions")
  @ApiOkResponse({ type: [Suggestion] })
  history(@Uid() uid: string) {
    return this.db.agentSuggestion.findMany({
      where: { uid },
      orderBy: { createdAt: "desc" },
      take: 30,
      select: view,
    });
  }
  @Post("suggestions")
  @ApiCreatedResponse({ type: Suggestion })
  async suggest(@Uid() uid: string, @Body() body: Suggest) {
    const { themes, places } = await this.rules.load();
    return this.db.$transaction(async (tx) => {
      await studentWrite(tx, uid);
      const known =
        body.kind === "tecnica"
          ? await tx.technique.count({ where: { id: body.target } })
          : (body.kind === "ciclo" ? themes : places).has(body.target);
      if (!known) throw new NotFoundException("Destino desconhecido");
      const since = (ms: number) => new Date(Date.now() - ms);
      const { kind, target } = body;
      if (
        await tx.agentSuggestion.count({
          where: {
            uid,
            kind,
            target,
            OR: [
              { status: "pending", createdAt: { gte: since(VALID) } },
              { status: "dismissed", decidedAt: { gte: since(REST) } },
            ],
          },
        })
      )
        throw new ConflictException("Já sugerido ou dispensado há pouco");
      const open = await tx.agentSuggestion.count({
        where: { uid, status: "pending", createdAt: { gte: since(VALID) } },
      });
      const today = await tx.agentSuggestion.count({
        where: { uid, createdAt: { gte: since(DAY) } },
      });
      if (open >= OPEN || today >= PER_DAY)
        throw new ConflictException("Há sugestões demais esperando o aluno");
      return tx.agentSuggestion.create({
        data: { id: randomUUID(), uid, ...body },
        select: view,
      });
    });
  }
}

/** Do lado do aluno: ligar, desligar, ler e decidir. */
@ApiBearerAuth()
@Controller("me/agents")
export class MyAgents {
  constructor(private db: Db) {}
  @Get()
  @ApiOkResponse({ type: AccessState })
  async state(@Uid() uid: string) {
    const row = await this.db.agentAccess.findUnique({ where: { uid } });
    return {
      on: !!row,
      createdAt: row?.createdAt ?? null,
      lastUsedAt: row?.lastUsedAt ?? null,
    };
  }
  // A chave aparece uma vez. Criar outra invalida a anterior.
  @Post("key")
  @ApiCreatedResponse({ type: NewKey })
  create(@Uid() uid: string) {
    const key = AGENT_PREFIX + randomBytes(32).toString("base64url");
    return this.db.$transaction(async (tx) => {
      await studentWrite(tx, uid);
      const data = {
        keyHash: digest(key),
        createdAt: new Date(),
        lastUsedAt: null,
      };
      await tx.agentAccess.upsert({
        where: { uid },
        create: { uid, ...data },
        update: data,
      });
      return { key };
    });
  }
  @Delete()
  @ApiOkResponse({ type: AccessState })
  async off(@Uid() uid: string) {
    await this.db.agentAccess.deleteMany({ where: { uid } });
    return { on: false, createdAt: null, lastUsedAt: null };
  }
  @Get("suggestions")
  @ApiOkResponse({ type: [Suggestion] })
  open(@Uid() uid: string) {
    return this.db.agentSuggestion.findMany({
      where: {
        uid,
        status: "pending",
        createdAt: { gte: new Date(Date.now() - VALID) },
      },
      orderBy: { createdAt: "asc" },
      take: OPEN,
      select: view,
    });
  }
  @Post("suggestions/:id")
  @ApiCreatedResponse({ type: Suggestion })
  async decide(
    @Uid() uid: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() { status }: Decide,
  ) {
    // Repetir a decisão, depois de uma falha de rede, não muda a primeira.
    await this.db.agentSuggestion.updateMany({
      where: { uid, id, status: "pending" },
      data: { status, decidedAt: new Date() },
    });
    const row = await this.db.agentSuggestion.findFirst({
      where: { uid, id },
      select: view,
    });
    if (!row) throw new NotFoundException();
    return row;
  }
}
