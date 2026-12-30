import { KnowledgeService } from './learning/knowledge';
import { studentWrite } from './platform/events';
import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiCreatedResponse,
} from '@nestjs/swagger';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { Uid } from './auth';
import { Db, digest } from './db';
import { code, Page, today, uuid, fields, feedbackSchema } from './catalog';

const version = z.int().positive();
const submission = z.strictObject({
  techniqueId: code,
  side: z.enum(['received', 'applied']),
  position: z.string().trim().max(120).optional(),
});
const training = z.strictObject({
  date: z.iso.date().refine((v) => v <= today(), 'Data futura'),
  durationMinutes: z.int().min(1).max(1440),
  notes: z.string().max(4000).default(''),
  submissions: z.array(submission).max(150).default([]),
});
class Create extends createZodDto(
  training.extend({ id: uuid, operationId: uuid }),
) {}
class Change extends createZodDto(
  training.partial().extend({
    notes: z.string().max(4000).optional(),
    submissions: z.array(submission).max(150).optional(),
    version,
    operationId: uuid,
  }),
) {}
class Remove extends createZodDto(
  z.strictObject({ version, operationId: uuid }),
) {}
class Saved extends createZodDto(z.object({ id: uuid, version })) {}
class Session extends createZodDto(
  training.extend({
    id: uuid,
    version,
    updatedAt: z.iso.datetime(),
    submissions: z.array(
      submission.extend({ position: z.string().nullable() }),
    ),
  }),
) {}
class Progress extends createZodDto(
  z.object({
    sessions: z.int(),
    minutes: z.int(),
    attempts: z.int(),
    correct: z.int(),
    answered: z.int(),
    submissions: z.array(
      submission.omit({ position: true }).extend({ count: z.int() }),
    ),
  }),
) {}
const study = z.object({
  ...fields,
  accuracy: z.int().nullable(),
  attempts: z.int(),
  lastStudy: z.iso.datetime().nullable(),
  reviewDue: z.boolean(),
  applied30d: z.int(),
  received30d: z.int(),
  defenses: z.array(z.object(fields)),
});
class Study extends createZodDto(study) {}
class Exam extends createZodDto(
  z.object({
    total: z.int(),
    required: z.int(),
    studied: z.int(),
    items: z.array(study),
  }),
) {}
class Suggestions extends createZodDto(
  z.object({
    defenses: z.array(study),
    review: z.array(study),
    next: z.array(study),
  }),
) {}
class History extends createZodDto(
  z.object({
    id: uuid,
    techniqueId: code,
    revision: z.string(),
    answers: z.array(z.object({ questionId: z.string(), option: z.int() })),
    score: z.int(),
    total: z.int(),
    createdAt: z.iso.datetime(),
    feedback: feedbackSchema,
  }),
) {}
const projection = {
  id: true,
  date: true,
  durationMinutes: true,
  notes: true,
  version: true,
  updatedAt: true,
  submissions: {
    orderBy: { ordinal: 'asc' },
    select: { techniqueId: true, side: true, position: true },
  },
} as const;
@ApiBearerAuth()
@Controller('training')
export class Training {
  constructor(private db: Db) {}
  @Get() @ApiOkResponse({ type: [Session] }) list(
    @Uid() uid: string,
    @Query() p: Page,
  ) {
    return this.db.training.findMany({
      where: { uid, deleted: false },
      orderBy: [{ date: 'desc' }, { id: 'desc' }],
      select: projection,
      take: p.limit,
      skip: p.offset,
    });
  }
  @Get(':id') @ApiOkResponse({ type: Session }) async one(
    @Uid() uid: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const t = await this.db.training.findFirst({
      where: { uid, id, deleted: false },
      select: projection,
    });
    if (!t) throw new NotFoundException();
    return t;
  }
  @Post()
  @ApiCreatedResponse({ type: Saved })
  create(@Uid() uid: string, @Body() body: Create) {
    return this.save(uid, body.id, 'create', body);
  }
  @Patch(':id')
  @ApiOkResponse({ type: Saved })
  patch(
    @Uid() uid: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: Change,
  ) {
    if (Object.keys(body).length === 2) throw new BadRequestException();
    return this.save(uid, id, 'edit', body);
  }
  @Delete(':id')
  @ApiOkResponse({ type: Saved })
  remove(
    @Uid() uid: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: Remove,
  ) {
    return this.save(uid, id, 'remove', body);
  }
  private save(
    uid: string,
    id: string,
    action: 'create' | 'edit' | 'remove',
    body: Create | Change | Remove,
  ) {
    return this.db.$transaction(async (tx) => {
      await studentWrite(tx, uid);
      const op = body.operationId,
        hash = digest([id, action, body]);
      const prior = await tx.operation.findUnique({
        where: { uid_id: { uid, id: op } },
      });
      if (prior) {
        if (prior.digest !== hash)
          throw new ConflictException('Operação já utilizada');
        return { id, version: prior.version };
      }
      const where = { uid_id: { uid, id } };
      const old = await tx.training.findUnique({ where });
      if (action === 'create') {
        if (old) throw new ConflictException('Treino já existe');
        const { date, notes, durationMinutes } = body as Create;
        await tx.training.create({
          data: { uid, id, date, notes, durationMinutes },
        });
      } else {
        if (!old || old.deleted) throw new NotFoundException();
        if (old.origin === 'app')
          throw new ConflictException('Altere este treino pelo app');
        const { version, date, durationMinutes, notes } = body as Change;
        if (version !== old.version)
          throw new ConflictException('Versão desatualizada');
        await tx.training.update({
          where,
          data:
            action === 'remove'
              ? {
                  deleted: true,
                  version: version + 1,
                  notes: '',
                  durationMinutes: 0,
                  date: '',
                }
              : { version: version + 1, date, durationMinutes, notes },
        });
      }
      const subs = action === 'remove' ? [] : (body as Change).submissions;
      if (subs) {
        const ids = [...new Set(subs.map((s) => s.techniqueId))];
        if (
          ids.length !==
          (await tx.technique.count({ where: { id: { in: ids } } }))
        )
          throw new BadRequestException('Técnica inválida');
        await tx.submission.deleteMany({ where: { uid, trainingId: id } });
        if (subs.length)
          await tx.submission.createMany({
            data: subs.map((s, ordinal) => ({
              ...s,
              uid,
              trainingId: id,
              ordinal,
            })),
          });
      }
      const version = (old?.version ?? 0) + 1;
      await tx.operation.create({
        data: { uid, id: op, digest: hash, trainingId: id, version },
      });
      await tx.event.create({
        data: {
          uid,
          entity: id,
          kind:
            action === 'create'
              ? 'TrainingCompleted'
              : action === 'edit'
                ? 'TrainingUpdated'
                : 'TrainingDeleted',
        },
      });
      if (action === 'create' && subs?.length)
        await tx.event.createMany({
          data: subs.map((s) => ({
            uid,
            entity: id,
            kind:
              s.side === 'received'
                ? 'SubmissionReceived'
                : 'SubmissionApplied',
          })),
        });
      return { id, version };
    });
  }
}

@ApiBearerAuth()
@Controller()
export class Student {
  constructor(
    private db: Db,
    private knowledge: KnowledgeService,
  ) {}
  @Get('me')
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['uid'],
      properties: { uid: { type: 'string' } },
    },
  })
  me(@Uid() uid: string) {
    return { uid };
  }
  @Get('quizzes/attempts') @ApiOkResponse({ type: [History] }) history(
    @Uid() uid: string,
    @Query() p: Page,
  ) {
    return this.db.attempt.findMany({
      where: { uid },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      take: p.limit,
      skip: p.offset,
      omit: { uid: true, origin: true },
    });
  }
  @Get('progress') @ApiOkResponse({ type: Progress }) async progress(
    @Uid() uid: string,
  ) {
    const [training, quiz, subs] = await Promise.all([
      this.db.training.aggregate({
        where: { uid, deleted: false },
        _count: true,
        _sum: { durationMinutes: true },
      }),
      this.db.attempt.aggregate({
        where: { uid },
        _count: true,
        _sum: { score: true, total: true },
      }),
      this.db.submission.groupBy({
        where: { uid },
        by: ['techniqueId', 'side'],
        _count: true,
      }),
    ]);
    return {
      sessions: training._count,
      minutes: training._sum.durationMinutes ?? 0,
      attempts: quiz._count,
      correct: quiz._sum.score ?? 0,
      answered: quiz._sum.total ?? 0,
      submissions: subs.map((s) => ({
        techniqueId: s.techniqueId,
        side: s.side,
        count: s._count,
      })),
    };
  }
  @Get('knowledge-map') @ApiOkResponse({ type: [Study] }) async map(
    @Uid() uid: string,
  ) {
    return this.knowledge.map(uid);
  }
  @Get('recommendations') @ApiOkResponse({ type: Suggestions }) async recommend(
    @Uid() uid: string,
  ) {
    return this.knowledge.recommend(uid);
  }
  @Get('graduation') @ApiOkResponse({ type: Exam }) async exam(
    @Uid() uid: string,
  ) {
    return this.knowledge.exam(uid);
  }
}
