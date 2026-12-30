import { studentWrite } from './platform/events';
import {
  BadRequestException,
  ConflictException,
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
  Query,
  Body,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiCreatedResponse,
} from '@nestjs/swagger';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { Db, digest, normalize } from './db';
import { Public, Uid } from './auth';

export const uuid = z.uuid().toLowerCase();
export const code = z.string().regex(/^[A-Z]{1,8}\d{1,6}$/);
export const paging = {
  limit: z.coerce.number().int().min(1).max(100).default(30),
  offset: z.coerce.number().int().min(0).max(100000).default(0),
};
export class Page extends createZodDto(z.strictObject(paging)) {}
class Search extends createZodDto(
  z.strictObject({
    ...paging,
    q: z.string().max(100).optional(),
    block: z.coerce.number().int().optional(),
    phase: z.string().max(30).optional(),
  }),
) {}
class Attempt extends createZodDto(
  z.strictObject({
    attemptId: uuid,
    revision: z.string().regex(/^[a-f0-9]{64}$/),
    answers: z
      .array(
        z.strictObject({
          questionId: z.string().min(1).max(100),
          option: z.int().min(0).max(3),
        }),
      )
      .min(1)
      .max(30),
  }),
) {}
export const summary = {
  id: true,
  name: true,
  block: true,
  difficulty: true,
  mandatory: true,
  phase: true,
} as const;
export const fields = {
  id: z.string(),
  name: z.string(),
  block: z.int(),
  difficulty: z.int(),
  mandatory: z.boolean(),
  phase: z.string(),
};
const question = z.object({
  id: z.string(),
  text: z.string(),
  options: z.array(z.string()),
});
const quizFields = { revision: z.string(), questions: z.array(question) };
class Quiz extends createZodDto(z.object({ ...fields, ...quizFields })) {}
class Daily extends createZodDto(
  z.object({ ...fields, ...quizFields, date: z.iso.date() }),
) {}
class Video extends createZodDto(
  z.looseObject({ youtube_id: z.string(), idioma: z.string().optional() }),
) {}
class Relation extends createZodDto(
  z.object({ kind: z.string(), target: z.object(fields) }),
) {}
class Counts extends createZodDto(
  z.object({
    version: z.string(),
    revision: z.string(),
    importedAt: z.iso.datetime(),
    blocks: z.array(z.looseObject({})),
    techniques: z.int(),
    questions: z.int(),
    videos: z.int(),
  }),
) {}
export const feedbackSchema = z.object({
  attemptId: uuid,
  score: z.int(),
  total: z.int(),
  items: z.array(
    z.object({
      questionId: z.string(),
      correct: z.boolean(),
      correctOption: z.int(),
      explanation: z.string(),
    }),
  ),
});
class Grade extends createZodDto(feedbackSchema) {}
class Detail extends createZodDto(
  z.object({
    ...fields,
    ...quizFields,
    steps: z.array(z.string()),
    videos: z.array(z.looseObject({ youtube_id: z.string() })),
    details: z.looseObject({}),
  }),
) {}
class Results extends createZodDto(
  z.object({ total: z.int(), items: z.array(z.object(fields)) }),
) {}
export function today(now = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Sao_Paulo',
  }).format(now);
}
export async function catalog(tx: Prisma.TransactionClient) {
  const c = await tx.catalog.findUnique({ where: { id: 'public' } });
  if (!c) throw new ServiceUnavailableException('Catálogo não importado');
  return c;
}
const videos = { orderBy: { ordinal: 'asc' }, select: { data: true } } as const;
async function readQuiz(tx: Prisma.TransactionClient, id: string) {
  const { checksum: revision } = await catalog(tx);
  const t = await tx.technique.findUnique({
    where: { id },
    select: {
      ...summary,
      questions: {
        orderBy: { ordinal: 'asc' },
        select: { id: true, text: true, options: true },
      },
    },
  });
  if (!t) throw new NotFoundException();
  return { ...t, revision };
}
@Public()
@Controller()
export class Library {
  private readyMs?: number;
  onApplicationBootstrap() {
    this.readyMs = Math.round(process.uptime() * 1000);
  }
  constructor(private db: Db) {}
  @Get('health')
  @ApiOkResponse({ schema: { type: 'object', additionalProperties: true } })
  async health() {
    await this.db.$queryRaw`SELECT 1`;
    const sha = process.env.RENDER_GIT_COMMIT ?? '';
    return {
      status: 'ok',
      ...(process.env.RENDER === 'true' && {
        startupMs: this.readyMs,
        revision: /^[a-f0-9]{40}$/.test(sha) ? sha.slice(0, 12) : undefined,
      }),
    };
  }
  @Get('catalog') @ApiOkResponse({ type: Counts }) async info() {
    const { version, checksum, importedAt, metadata } = await catalog(this.db);
    const [techniques, videos, questions] = await Promise.all([
      this.db.technique.count(),
      this.db.video.count(),
      this.db.question.count(),
    ]);
    return {
      version,
      revision: checksum,
      importedAt,
      blocks: (metadata as any).blocos,
      techniques,
      videos,
      questions,
    };
  }
  @Get('positions')
  @ApiOkResponse({ schema: { type: 'object', additionalProperties: true } })
  async positions() {
    return ((await catalog(this.db)).metadata as any).posicoes;
  }
  @Get('trails')
  @ApiOkResponse({ schema: { type: 'object', additionalProperties: true } })
  async trails() {
    return ((await catalog(this.db)).metadata as any).trilhas;
  }
  @Get('techniques')
  @ApiOkResponse({ type: Results })
  async list(@Query() s: Search) {
    const where = {
      block: s.block,
      phase: s.phase,
      AND: normalize(s.q ?? '')
        .split(/\s+/)
        .map((contains) => ({
          search: { contains: contains.replace(/[\\%_]/g, '\\$&') },
        })),
    };
    const [items, total] = await this.db.$transaction([
      this.db.technique.findMany({
        select: summary,
        where,
        take: s.limit,
        skip: s.offset,
        orderBy: [{ block: 'asc' }, { id: 'asc' }],
      }),
      this.db.technique.count({ where }),
    ]);
    return { items, total };
  }
  @Get('techniques/:id')
  @ApiOkResponse({ type: Detail })
  detail(@Param('id') id: string) {
    return this.db.$transaction(
      async (tx) => {
        const quiz = await readQuiz(tx, id);
        const t = await tx.technique.findUniqueOrThrow({
          where: { id },
          select: { data: true, videos },
        });
        return {
          ...quiz,
          steps: (t.data as any).passos,
          details: t.data,
          videos: t.videos.map((v) => v.data),
        };
      },
      { isolationLevel: 'RepeatableRead' },
    );
  }
  @Get('techniques/:id/quiz')
  @ApiOkResponse({ type: Quiz })
  quiz(@Param('id') id: string) {
    return this.db.$transaction((tx) => readQuiz(tx, id), {
      isolationLevel: 'RepeatableRead',
    });
  }
  @Get('techniques/:id/videos')
  @ApiOkResponse({ type: [Video] })
  async videoList(@Param('id') id: string) {
    const t = await this.db.technique.findUnique({
      where: { id },
      select: { videos },
    });
    if (!t) throw new NotFoundException();
    return t.videos.map((v) => v.data);
  }
  private async links(id: string, kind?: string) {
    const t = await this.db.technique.findUnique({
      where: { id },
      select: {
        outgoing: {
          where: { kind },
          orderBy: { targetId: 'asc' },
          select: { kind: true, target: { select: summary } },
        },
      },
    });
    if (!t) throw new NotFoundException();
    return t.outgoing;
  }
  @Get('techniques/:id/related') @ApiOkResponse({ type: [Relation] }) related(
    @Param('id') id: string,
  ) {
    return this.links(id);
  }
  @Get('techniques/:id/defenses') @ApiOkResponse({ type: [Relation] }) defenses(
    @Param('id') id: string,
  ) {
    return this.links(id, 'defesa');
  }
}
@ApiBearerAuth()
@Controller('quizzes')
export class Quizzes {
  constructor(private db: Db) {}
  @Get('daily')
  @ApiOkResponse({ type: Daily })
  daily(@Uid() uid: string) {
    return this.db.$transaction(
      async (tx) => {
        const ids = await tx.technique.findMany({
          select: { id: true },
          orderBy: { id: 'asc' },
        });
        if (!ids.length) throw new ServiceUnavailableException();
        const date = today();
        const index =
          (parseInt(digest(uid).slice(0, 8), 16) +
            Date.parse(date) / 86400000) %
          ids.length;
        return { date, ...(await readQuiz(tx, ids[index].id)) };
      },
      { isolationLevel: 'RepeatableRead' },
    );
  }
  @Post(':id/attempts')
  @ApiCreatedResponse({ type: Grade })
  grade(
    @Uid() uid: string,
    @Param('id') techniqueId: string,
    @Body() body: Attempt,
  ) {
    const { attemptId: id, revision, answers } = body;
    return this.db.$transaction(async (tx) => {
      await studentWrite(tx, uid);
      const existing = await tx.attempt.findUnique({
        where: { uid_id: { uid, id } },
      });
      if (existing) {
        if (
          existing.techniqueId !== techniqueId ||
          existing.revision !== revision ||
          digest(
            (existing.answers as typeof answers).map((a) => [
              a.questionId,
              a.option,
            ]),
          ) !== digest(answers.map((a) => [a.questionId, a.option]))
        )
          throw new ConflictException('Tentativa já registrada');
        return existing.feedback;
      }
      await tx.$executeRaw`SELECT pg_advisory_xact_lock_shared(hashtextextended('catalog',0))`;
      if ((await catalog(tx)).checksum !== revision)
        throw new ConflictException('Atualize o quiz');
      const qs = await tx.question.findMany({
        where: { techniqueId, id: { in: answers.map((a) => a.questionId) } },
      });
      if (qs.length !== answers.length)
        throw new BadRequestException('Pergunta inválida ou repetida');
      const items = answers.map((a) => {
        const q = qs.find((q) => q.id === a.questionId)!;
        return {
          questionId: q.id,
          correct: q.correct === a.option,
          correctOption: q.correct,
          explanation: q.explanation,
        };
      });
      const score = items.filter((i) => i.correct).length,
        total = items.length;
      const feedback = { attemptId: id, score, total, items };
      await tx.attempt.create({
        data: {
          uid,
          id,
          techniqueId,
          revision,
          answers,
          score,
          total,
          feedback,
        },
      });
      await tx.event.create({
        data: { uid, entity: id, kind: 'QuizCompleted' },
      });
      return feedback;
    });
  }
}
