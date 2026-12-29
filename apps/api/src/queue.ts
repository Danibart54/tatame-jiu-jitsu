import { Admin } from './auth';
import { Db, json, lock } from './db';
import { catalog, Page } from './catalog';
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
export async function enqueue(db: Db, videoId: string) {
  return db.$transaction(async (tx) => {
    await lock(tx, 'queue');
    const { checksum: revision } = await catalog(tx);
    if (!(await tx.video.findUnique({ where: { id: videoId } })))
      throw new NotFoundException();
    return tx.job.upsert({
      where: { videoId_revision: { videoId, revision } },
      update: {},
      create: {
        videoId,
        revision,
        history: { create: { stage: 'youtube', note: 'Vídeo enfileirado' } },
      },
    });
  });
}
@ApiBearerAuth()
@Admin()
@Controller('admin')
export class AdminApi {
  constructor(private db: Db) {}
  @Post('videos/:id/jobs') add(@Param('id') id: string) {
    return enqueue(this.db, id);
  }
  @Get('jobs') list(@Query() p: Page) {
    return this.db.job.findMany({
      take: p.limit,
      skip: p.offset,
      orderBy: { updatedAt: 'desc' },
      omit: { analysis: true, metadata: true, lease: true },
    });
  }
  @Get('jobs/:id') async detail(@Param('id', ParseUUIDPipe) id: string) {
    const job = await this.db.job.findUnique({
      where: { id },
      include: { usage: true, history: { orderBy: { id: 'asc' } } },
      omit: { lease: true },
    });
    if (!job) throw new NotFoundException();
    return job;
  }
  @Get('agents') async agents() {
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
  @Get('usage') usage(@Query() p: Page) {
    return this.db.usage.findMany({
      orderBy: { id: 'desc' },
      take: p.limit,
      skip: p.offset,
    });
  }
  @Get('quality') async quality(@Query() p: Page) {
    const rows = await this.db.job.findMany({
      where: { stage: 'audit', revision: (await catalog(this.db)).checksum },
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
  @Get('history') history(@Query() p: Page) {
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
    for (const provider of ['gemini', 'youtube'] as const) {
      if (provider === 'gemini' && pausedUntil > +now) continue;
      const usage = await tx.usage.aggregate({
        where: { provider, createdAt: { gt: new Date(+now - day) } },
        _count: true,
        _max: { createdAt: true },
      });
      if (usage._count >= limits[provider]) continue;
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
        state: { in: ['pending', 'running'] },
        stage: { in: stages },
        due: { lte: now },
      },
      orderBy: [{ due: 'asc' }, { id: 'asc' }],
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
    const current = job.revision === (await catalog(tx)).checksum;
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
        where: { id: job.id, lease: job.lease },
        data: {
          lease: null,
          state,
          reason: state === 'quarantined' ? note : null,
          due: now,
          ...extra,
        },
      });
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
