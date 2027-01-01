import { ApiOkResponse, ApiCreatedResponse } from '@nestjs/swagger';
import { fingerprint } from './content/versions';
import { priority, Reason } from './curation/priority';
import { ConflictException } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
class Trigger extends createZodDto(
  z.strictObject({
    reason: z
      .enum([
        'unavailable',
        'unsafe',
        'contradiction',
        'weak',
        'new',
        'preventive',
      ])
      .default('new'),
  }),
) {}
import { Admin, Uid } from './auth';
import { Db, json, lock } from './db';
import { Page } from './catalog';
import {
  Controller,
  Get,
  Post,
  Param,
  Query,
  NotFoundException,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { randomUUID } from 'node:crypto';
import { Prisma, Stage, State } from '@prisma/client';

const day = 86400000;
const limits = { gemini: 18, youtube: 100 };
const maxInput = 198000;
export async function enqueue(
  db: Db,
  videoId: string,
  reason: Reason = 'new',
  uid?: string,
) {
  return db.$transaction(async (tx) => {
    await lock(tx, 'queue');
    const video = await tx.video.findUnique({
      where: { id: videoId },
      include: { techniques: true },
    });
    if (!video) throw new NotFoundException();
    const revision = video.signature;
    if (!revision) throw new ConflictException('Atualize o catálogo');
    const popular =
      (await tx.attempt.count({
        where: {
          techniqueId: { in: video.techniques.map((t) => t.techniqueId) },
          createdAt: { gte: new Date(Date.now() - 30 * day) },
        },
      })) >= 20;
    const rank = priority(reason, video.exam, popular);
    const where = { videoId_revision: { videoId, revision } };
    const prior = await tx.job.findUnique({ where });
    if (uid)
      await tx.adminLog.create({
        data: { uid, action: 'enqueue:' + reason, target: videoId },
      });
    if (prior) {
      if (prior.state !== 'pending' || prior.priority <= rank) return prior;
      return tx.job.update({
        where,
        data: {
          priority: rank,
          history: {
            create: {
              stage: prior.stage,
              note: 'Prioridade P' + rank + ' por ' + reason,
            },
          },
        },
      });
    }
    return tx.job.create({
      data: {
        videoId,
        revision,
        priority: rank,
        history: {
          create: { stage: 'youtube', note: 'P' + rank + ' por ' + reason },
        },
      },
    });
  });
}
@ApiBearerAuth()
@Admin()
@Controller('admin')
export class AdminApi {
  constructor(private db: Db) {}
  @ApiCreatedResponse({
    schema: { type: 'object', additionalProperties: true },
  })
  @Post('videos/:id/jobs')
  async add(
    @Param('id') id: string,
    @Query() query: Trigger,
    @Uid() uid: string,
  ) {
    const { lease, ...job } = await enqueue(this.db, id, query.reason, uid);
    return job;
  }
  @ApiCreatedResponse({
    schema: { type: 'object', additionalProperties: true },
  })
  @Post('jobs/:id/retry')
  retry(@Param('id', ParseUUIDPipe) id: string, @Uid() uid: string) {
    return this.db.$transaction(async (tx) => {
      await lock(tx, 'queue');
      const prior = await tx.job.findUnique({ where: { id } });
      if (prior?.analysis) {
        const version = {
          kind: 'analyses',
          key: prior.videoId,
          signature: fingerprint(prior.analysis),
          body: prior.analysis,
        };
        await tx.contentVersion.createMany({
          data: [version],
          skipDuplicates: true,
        });
      }
      const changed = await tx.job.updateMany({
        where: { id, state: 'quarantined', current: true },
        data: {
          due: new Date(),
          state: 'pending',
          tries: 0,
          reason: null,
          stage: 'youtube',
          analysis: Prisma.DbNull,
          metadata: Prisma.DbNull,
        },
      });
      if (!changed.count)
        throw new ConflictException('Somente quarentena da versão atual');
      await tx.adminLog.create({ data: { uid, action: 'retry', target: id } });
      await tx.decision.create({
        data: {
          jobId: id,
          stage: 'youtube',
          note: 'Nova avaliação solicitada',
        },
      });
      return { id };
    });
  }
  @Get('jobs')
  @ApiOkResponse({
    schema: {
      type: 'array',
      items: { type: 'object', additionalProperties: true },
    },
  })
  list(@Query() p: Page) {
    return this.db.job.findMany({
      take: p.limit,
      skip: p.offset,
      orderBy: { updatedAt: 'desc' },
      omit: { analysis: true, metadata: true, lease: true },
    });
  }
  @Get('jobs/:id')
  @ApiOkResponse({ schema: { type: 'object', additionalProperties: true } })
  async detail(@Param('id', ParseUUIDPipe) id: string) {
    const job = await this.db.job.findUnique({
      where: { id },
      include: { usage: true, history: { orderBy: { id: 'asc' } } },
      omit: { lease: true },
    });
    if (!job) throw new NotFoundException();
    return job;
  }
  @Get('agents')
  @ApiOkResponse({ schema: { type: 'object', additionalProperties: true } })
  async agents() {
    const jobs = await this.db.job.groupBy({
      by: ['stage', 'state'],
      _count: true,
    });
    const usage = await this.db.usage.groupBy({
      by: ['provider'],
      where: { createdAt: { gt: new Date(Date.now() - day) } },
      _count: { _all: true, actual: true },
      _sum: { actual: true, reserved: true },
      _max: { createdAt: true },
    });
    return { jobs, usage24h: usage, limits24h: limits, maxInput };
  }
  @Get('usage')
  @ApiOkResponse({
    schema: {
      type: 'array',
      items: { type: 'object', additionalProperties: true },
    },
  })
  usage(@Query() p: Page) {
    return this.db.usage.findMany({
      orderBy: { id: 'desc' },
      take: p.limit,
      skip: p.offset,
    });
  }
  @Get('quality')
  @ApiOkResponse({
    schema: {
      type: 'array',
      items: { type: 'object', additionalProperties: true },
    },
  })
  async quality(@Query() p: Page) {
    const rows = await this.db.job.findMany({
      where: { stage: 'audit', current: true },
      select: {
        id: true,
        videoId: true,
        state: true,
        reason: true,
        analysis: true,
      },
      orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
      take: p.limit,
      skip: p.offset,
    });
    return rows.map(({ analysis, ...row }) => {
      const a = analysis as Analysis;
      return {
        ...row,
        quality: a.qualidade,
        segments: a.trechos.length,
        questions: a.auditoria.length,
      };
    });
  }
  @Get('history')
  @ApiOkResponse({
    schema: {
      type: 'array',
      items: { type: 'object', additionalProperties: true },
    },
  })
  history(@Query() p: Page) {
    return this.db.decision.findMany({
      orderBy: { id: 'desc' },
      take: p.limit,
      skip: p.offset,
    });
  }
}

type Metadata = { disponivel: boolean; duracao_seg: number };
type Analysis = {
  uso?: { totalTokenCount?: number };
  trechos: { tecnica_id: string; confianca: string }[];
  qualidade: Record<string, { nota: number }>;
  auditoria: { status: string }[];
};
type Technique = { id: string; nome: string };
export interface Providers {
  youtube(id: string): Promise<Metadata>;
  gemini(
    id: string,
    meta: Metadata,
    techniques: Technique[],
  ): Promise<Analysis>;
}
// Reserva persistida antes da chamada, inclusive se o processo cair durante o fetch.
async function acquire(db: Db, now: Date, pausedUntil: number) {
  return db.$transaction(async (tx) => {
    await lock(tx, 'queue');
    const stages: Stage[] = ['audit'];
    // Uma consulta por reserva para os dois limites, dentro do mesmo lock.
    const totals = await tx.usage.groupBy({
      by: ['provider'],
      where: { createdAt: { gt: new Date(+now - day) }, provider: { in: ['gemini', 'youtube'] } },
      _count: { _all: true },
      _max: { createdAt: true },
    });
    for (const provider of ['gemini', 'youtube'] as const) {
      if (provider === 'gemini' && pausedUntil > +now) continue;
      const usage = totals.find(row => row.provider === provider);
      if (!usage) {
        stages.push(provider);
        continue;
      }
      if (usage._count._all >= limits[provider]) continue;
      if (
        provider === 'gemini' &&
        usage._max.createdAt &&
        +now - Number(usage._max.createdAt) <= 60000
      )
        continue;
      stages.push(provider);
    }
    const next = await tx.job.findFirst({
      where: {
        current: true,
        state: { in: ['pending', 'running'] },
        stage: { in: stages },
        due: { lte: now },
      },
      orderBy: [{ priority: 'asc' }, { due: 'asc' }, { id: 'asc' }],
    });
    if (!next) return;
    const job = await tx.job.update({
      where: { id: next.id },
      data: {
        state: 'running',
        lease: randomUUID(),
        due: new Date(+now + 600000),
        tries: { increment: 1 },
      },
    });
    const current =
      job.revision ===
      (await tx.video.findUnique({ where: { id: job.videoId } }))?.signature;
    const refs = current
      ? await tx.techniqueVideo.findMany({
          where: { videoId: job.videoId },
          select: { technique: { select: { id: true, name: true } } },
        })
      : [];
    const techniques = refs.map(({ technique: t }) => ({
      id: t.id,
      nome: t.name,
    }));
    const usage =
      job.stage === 'audit' || !techniques.length || job.tries > 3
        ? null
        : await tx.usage.create({
            data: {
              jobId: job.id,
              provider: job.stage,
              reserved: job.stage === 'gemini' ? maxInput : 0,
              createdAt: now,
            },
          });
    return { job, techniques, usage };
  });
}
export async function processOne(
  db: Db,
  api: Providers,
  now = new Date(),
  pausedUntil = 0,
) {
  const work = await acquire(db, now, pausedUntil);
  if (!work) return false;
  const { job, usage, techniques } = work;
  async function finish(
    state: State,
    note: string,
    extra: Prisma.JobUpdateManyMutationInput = {},
    actual?: number,
  ) {
    await db.$transaction(async (tx) => {
      if (usage && actual !== undefined)
        await tx.usage.update({ where: { id: usage.id }, data: { actual } });
      const result = await tx.job.updateMany({
        where: { id: job.id, lease: job.lease, current: true },
        data: {
          lease: null,
          state,
          reason: state === 'quarantined' ? note : null,
          due: now,
          ...extra,
        },
      });
      if (result.count && extra.analysis) {
        await tx.contentVersion.createMany({
          data: [
            {
              kind: 'analyses',
              key: job.videoId,
              signature: fingerprint(extra.analysis),
              body: json(extra.analysis),
            },
          ],
          skipDuplicates: true,
        });
      }
      if (result.count && (state === 'completed' || state === 'quarantined')) {
        await tx.event.create({
          data: {
            kind:
              state === 'completed'
                ? 'VideoAnalyzed'
                : note.startsWith('Indisponível')
                  ? 'VideoUnavailable'
                  : 'VideoQuarantined',
            entity: job.id,
          },
        });
      }
      if (result.count)
        await tx.decision.create({
          data: { jobId: job.id, stage: job.stage, note },
        });
    });
    return true;
  }
  if (!techniques.length) return finish('quarantined', 'Catálogo alterado');
  if (job.tries > 3) return finish('quarantined', 'Limite de tentativas');
  try {
    if (job.stage === 'youtube') {
      const meta = await api.youtube(job.videoId);
      if (!meta.disponivel || !(meta.duracao_seg > 0))
        return finish('quarantined', 'Indisponível para reprodução', {
          metadata: json(meta),
        });
      return finish('pending', 'Disponibilidade verificada', {
        metadata: json(meta),
        stage: 'gemini',
        tries: 0,
      });
    }
    if (job.stage === 'gemini') {
      const result = await api.gemini(
        job.videoId,
        job.metadata as Metadata,
        techniques,
      );
      return finish(
        'pending',
        'Análise recebida',
        { analysis: json(result), stage: 'audit', tries: 0 },
        result.uso?.totalTokenCount,
      );
    }
    const result = job.analysis as Analysis;
    const weak = techniques.filter(
      (t) =>
        !(
          result.qualidade[t.id]?.nota >= 85 &&
          result.trechos.some(
            (s) => s.tecnica_id === t.id && s.confianca === 'alta',
          )
        ),
    );
    if (weak.length)
      return finish(
        'quarantined',
        'Sem evidência forte ou nota abaixo de 85 em ' +
          weak.map((t) => t.id).join(', '),
      );
    if (result.auditoria.some((q) => q.status !== 'confirmada'))
      return finish('quarantined', 'Divergência na auditoria');
    return finish(
      'completed',
      'Evidências do vídeo verificadas. Sem alteração pública.',
    );
  } catch (e: any) {
    const wait = Number(e?.ate);
    if (wait > +now && Number.isFinite(new Date(wait).getTime()))
      return finish('pending', 'Pausa do provedor', {
        due: new Date(wait),
        tries: job.tries - 1,
      });
    if (job.tries < 3 && [429, 500, 502, 503, 504].includes(e?.status))
      return finish('pending', 'Provedor temporariamente indisponível', {
        due: new Date(+now + 60000 * 2 ** job.tries),
      });
    return finish('quarantined', 'Falha no processamento');
  }
}
