import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  Param,
  Put,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { createZodDto } from 'nestjs-zod';
import { gunzipSync } from 'node:zlib';
import { z } from 'zod';
import { Uid } from '../auth';
import { Db, digest } from '../db';
import { studentWrite } from '../platform/events';

const LIMIT = 900_000;
const send = z.strictObject({
  // Versão que o aparelho conhece. Zero quando nunca enviou.
  base: z.int().min(0),
  body: z.string().min(2).max(LIMIT),
});
class SendState extends createZodDto(send) {}
class ArchiveYear extends createZodDto(
  z.object({ year: z.coerce.number().int().min(2000).max(2099) }),
) {}
class StoredState extends createZodDto(
  z.object({
    version: z.int(),
    body: z.string().nullable(),
    updatedAt: z.iso.datetime().nullable(),
  }),
) {}
class StateVersion extends createZodDto(
  z.object({
    version: z.int(),
    archives: z.array(z.object({ year: z.int(), version: z.int() })),
  }),
) {}
class SavedState extends createZodDto(
  z.object({
    version: z.int(),
    // O que o servidor contou ao abrir o texto: o app compara com o que tem.
    trainings: z.int(),
    attempts: z.int(),
  }),
) {}

/** Mesmo formato de public/js/nucleo/pacote.js: JSON ou gzip em base64 com a marca. */
export function unpack(text: string): unknown {
  try {
    return JSON.parse(
      text.startsWith('gz1:')
        ? gunzipSync(Buffer.from(text.slice(4), 'base64'), {
            maxOutputLength: 20_000_000,
          }).toString('utf8')
        : text,
    );
  } catch {
    throw new BadRequestException('Progresso ilegível');
  }
}
const day = z.iso.date();
const technique = z.string().regex(/^[\w-]{1,20}$/);
const appAttempt = z.object({
  id: z.string().min(1).max(80),
  data: day,
  ts: z.number().optional(),
  tecnicaId: technique,
  acertos: z.int().min(0).max(100),
  total: z.int().min(1).max(100),
});
const appTraining = z.object({
  id: z.string().min(1).max(80),
  data: day,
});
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
/** O identificador do app não é UUID. O mesmo registro sempre gera o mesmo código. */
const code = (uid: string, id: string) =>
  digest([uid, id])
    .slice(0, 32)
    .replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');

export function trainingsOf(uid: string, items: unknown[]) {
  return items.flatMap((item) => {
    const read = appTraining.safeParse(item);
    if (!read.success) return [];
    const raw = item as Record<string, any>;
    const minutes = Math.round(Number(raw.duracaoMin));
    const submissions = (['eu', 'sofri'] as const).flatMap((side) =>
      list(raw.placar?.[side])
        .filter(
          (p: any) =>
            p?.resultado === 'finalizacao' &&
            technique.safeParse(p.tecnicaId).success,
        )
        .map((p: any) => ({
          techniqueId: p.tecnicaId as string,
          side: side === 'eu' ? 'applied' : 'received',
          position:
            typeof p.posicao === 'string'
              ? p.posicao.replaceAll('\0', '').slice(0, 120)
              : null,
        })),
    );
    const row = {
      id: code(uid, read.data.id),
      date: read.data.data,
      durationMinutes: minutes > 0 && minutes <= 1440 ? minutes : 0,
    };
    return [{ ...row, submissions, digest: digest([row, submissions]) }];
  });
}
export function attemptsOf(uid: string, items: unknown[]) {
  return items.flatMap((item) => {
    const read = appAttempt.safeParse(item);
    if (!read.success) return [];
    const { id, data, ts, tecnicaId, acertos, total } = read.data;
    const when = new Date(ts ?? data + 'T15:00:00Z');
    return [
      {
        id: code(uid, id),
        techniqueId: tecnicaId,
        score: Math.min(acertos, total),
        total,
        createdAt: Number.isNaN(when.getTime())
          ? new Date(data + 'T15:00:00Z')
          : when,
      },
    ];
  });
}

/** Atualiza só o que mudou. Os textos pessoais ficam apenas no progresso inteiro. */
async function extractTrainings(
  tx: Prisma.TransactionClient,
  uid: string,
  items: unknown[],
) {
  const rows = [
    ...new Map(trainingsOf(uid, items).map((r) => [r.id, r])).values(),
  ];
  const wanted = new Map(rows.map((r) => [r.id, r.digest]));
  const stored = await tx.training.findMany({
    where: { uid, origin: 'app' },
    select: { id: true, digest: true },
  });
  const same = new Set(
    stored.filter((s) => wanted.get(s.id) === s.digest).map((s) => s.id),
  );
  const old = stored.filter((s) => !same.has(s.id)).map((s) => s.id);
  if (old.length)
    await tx.training.deleteMany({
      where: { uid, origin: 'app', id: { in: old } },
    });
  const fresh = rows.filter((r) => !same.has(r.id));
  if (!fresh.length) return rows.length;
  await tx.training.createMany({
    data: fresh.map(({ submissions, ...r }) => ({
      ...r,
      uid,
      notes: '',
      origin: 'app',
    })),
  });
  await tx.submission.createMany({
    data: fresh.flatMap((r) =>
      r.submissions.map((s, ordinal) => ({
        ...s,
        uid,
        trainingId: r.id,
        ordinal,
      })),
    ),
  });
  return rows.length;
}
async function extractAttempts(
  tx: Prisma.TransactionClient,
  uid: string,
  origin: string,
  items: unknown[],
) {
  const rows = [
    ...new Map(attemptsOf(uid, items).map((r) => [r.id, r])).values(),
  ];
  const ids = new Set(rows.map((r) => r.id));
  // Ao fechar o ano, a tentativa passa do progresso para o arquivo sem se repetir.
  const stored = await tx.attempt.findMany({
    where: {
      uid,
      origin: { not: 'api' },
      // Outros anos só interessam se a tentativa mudou de arquivo.
      ...(ids.size <= 10000 ? { OR: [{ origin }, { id: { in: [...ids] } }] } : {}),
    },
    select: { id: true, origin: true },
  });
  const gone = stored
    .filter((s) => s.origin === origin && !ids.has(s.id))
    .map((s) => s.id);
  if (gone.length)
    await tx.attempt.deleteMany({ where: { uid, origin, id: { in: gone } } });
  const moved = stored
    .filter((s) => s.origin !== origin && ids.has(s.id))
    .map((s) => s.id);
  if (moved.length)
    await tx.attempt.updateMany({
      where: { uid, id: { in: moved } },
      data: { origin },
    });
  const known = new Set(stored.map((s) => s.id));
  await tx.attempt.createMany({
    data: rows
      .filter((r) => !known.has(r.id))
      .map((r) => ({
        ...r,
        uid,
        origin,
        revision: 'app',
        answers: [],
        feedback: [],
      })),
  });
  return rows.length;
}
const wait = { timeout: 30000, maxWait: 10000 };

@ApiBearerAuth()
@Controller('me/state')
export class State {
  constructor(private db: Db) {}
  @Get()
  @ApiOkResponse({ type: StoredState })
  async read(@Uid() uid: string) {
    const row = await this.db.studentState.findUnique({
      where: { uid },
      omit: { uid: true },
    });
    return row ?? { version: 0, body: null, updatedAt: null };
  }
  @Get('version')
  @ApiOkResponse({ type: StateVersion })
  async version(@Uid() uid: string) {
    const [row, archives] = await Promise.all([
      this.db.studentState.findUnique({
        where: { uid },
        select: { version: true },
      }),
      this.db.studentArchive.findMany({
        where: { uid },
        select: { year: true, version: true },
        orderBy: { year: 'asc' },
      }),
    ]);
    return { version: row?.version ?? 0, archives };
  }
  @Put()
  @ApiOkResponse({ type: SavedState })
  save(@Uid() uid: string, @Body() { base, body }: SendState) {
    const state = unpack(body) as Record<string, unknown> | null;
    if (
      !state ||
      typeof state !== 'object' ||
      !Array.isArray(state.treinos) ||
      !Array.isArray(state.analises)
    )
      throw new BadRequestException('Progresso ilegível');
    return this.db.$transaction(async (tx) => {
      await studentWrite(tx, uid);
      const old = await tx.studentState.findUnique({
        where: { uid },
        select: { version: true, body: true },
      });
      if ((old?.version ?? 0) !== base && old?.body !== body)
        throw new ConflictException('Versão desatualizada');
      const version = old?.body === body ? old.version : base + 1;
      if (old?.body !== body) {
        await tx.studentState.upsert({
          where: { uid },
          create: { uid, version, body },
          update: { version, body },
        });
        await tx.event.create({
          data: { uid, kind: 'StateSaved', entity: String(version) },
        });
      }
      return {
        version,
        trainings: await extractTrainings(tx, uid, state.treinos as unknown[]),
        attempts: await extractAttempts(
          tx,
          uid,
          'app',
          state.analises as unknown[],
        ),
      };
    }, wait);
  }
  @Get('archive/:year')
  @ApiOkResponse({ type: StoredState })
  async readArchive(@Uid() uid: string, @Param() { year }: ArchiveYear) {
    const row = await this.db.studentArchive.findUnique({
      where: { uid_year: { uid, year } },
      select: { version: true, body: true, updatedAt: true },
    });
    return row ?? { version: 0, body: null, updatedAt: null };
  }
  @Put('archive/:year')
  @ApiOkResponse({ type: SavedState })
  saveArchive(
    @Uid() uid: string,
    @Param() { year }: ArchiveYear,
    @Body() { base, body }: SendState,
  ) {
    const items = unpack(body);
    if (
      !Array.isArray(items) ||
      items.some((a) => !String(a?.data ?? '').startsWith(year + '-'))
    )
      throw new BadRequestException('Arquivo ilegível');
    return this.db.$transaction(async (tx) => {
      await studentWrite(tx, uid);
      const where = { uid_year: { uid, year } };
      const old = await tx.studentArchive.findUnique({ where });
      if ((old?.version ?? 0) !== base && old?.body !== body)
        throw new ConflictException('Versão desatualizada');
      const version = old?.body === body ? old.version : base + 1;
      if (old?.body !== body) {
        await tx.studentArchive.upsert({
          where,
          create: { uid, year, version, body },
          update: { version, body },
        });
        await tx.event.create({
          data: { uid, kind: 'ArchiveSaved', entity: String(year) },
        });
      }
      return {
        version,
        trainings: 0,
        attempts: await extractAttempts(tx, uid, 'app:' + year, items),
      };
    }, wait);
  }
}
