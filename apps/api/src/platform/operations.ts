import { ApiOkResponse, ApiCreatedResponse } from '@nestjs/swagger';
import { Controller, Get, Header, Param, Query } from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { Auditor } from '../auth';
import { Db } from '../db';
import { Page } from '../catalog';
import { Registry, Histogram, collectDefaultMetrics, Gauge } from 'prom-client';
import pino from 'pino';
import { NodeTracerProvider } from '@opentelemetry/sdk-trace-node';
import { BatchSpanProcessor } from '@opentelemetry/sdk-trace-base';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { NestFastifyApplication } from '@nestjs/platform-fastify';

const registry = new Registry();
collectDefaultMetrics({ register: registry });
const latency = new Histogram({
  name: 'tatame_http_seconds',
  help: 'Latência por rota',
  labelNames: ['route', 'status'],
  registers: [registry],
});
const pending = new Gauge({
  name: 'tatame_pending_events',
  help: 'Eventos não processados',
  registers: [registry],
});
const jobs = new Gauge({
  name: 'tatame_jobs',
  help: 'Fila ativa por estado',
  labelNames: ['stage', 'state'],
  registers: [registry],
});
const logger = pino({
  enabled: process.env.NODE_ENV !== 'test',
  base: undefined,
});
export function observe(app: NestFastifyApplication) {
  const server = app.getHttpAdapter().getInstance();
  const provider = process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT
    ? new NodeTracerProvider({
        spanProcessors: [new BatchSpanProcessor(new OTLPTraceExporter())],
      })
    : undefined;
  const tracer = provider?.getTracer('tatame-api');
  const spans = new WeakMap<
    object,
    ReturnType<NonNullable<typeof tracer>['startSpan']>
  >();
  server.addHook('onRequest', async (req, reply) => {
    reply.header('Cache-Control', 'no-store');
    if (tracer)
      spans.set(
        req,
        tracer.startSpan(
          req.method + ' ' + (req.routeOptions.url ?? 'unknown'),
        ),
      );
  });
  server.addHook('onResponse', async (req, reply) => {
    const route = req.routeOptions.url ?? 'unknown',
      status = reply.statusCode;
    latency.observe({ route, status }, reply.elapsedTime / 1000);
    const span = spans.get(req);
    span?.setAttribute('http.response.status_code', status);
    span?.end();
    if (process.env.NODE_ENV !== 'test')
      logger.info({
        route,
        status,
        method: req.method,
        ms: reply.elapsedTime,
        trace: span?.spanContext().traceId,
      });
  });
  server.addHook('onClose', async () => {
    await provider?.shutdown();
  });
}
@ApiBearerAuth()
@Auditor()
@Controller('admin')
export class Operations {
  constructor(private db: Db) {}
  @Get('metrics')
  @ApiOkResponse({ content: { 'text/plain': { schema: { type: 'string' } } } })
  @Header('Content-Type', 'text/plain; version=0.0.4')
  async metrics() {
    pending.set(await this.db.event.count({ where: { handledAt: null } }));
    jobs.reset();
    for (const row of await this.db.job.groupBy({
      by: ['state', 'stage'],
      where: { current: true },
      _count: true,
    }))
      jobs.set({ stage: row.stage, state: row.state }, row._count);
    return registry.metrics();
  }
  @Get('status')
  @ApiOkResponse({ schema: { type: 'object', additionalProperties: true } })
  async status() {
    const [events, backlog, activity, queue, release] = await Promise.all([
      this.db.counter.findMany(),
      this.db.event.count({ where: { handledAt: null } }),
      this.db
        .$queryRaw`SELECT count(*)::int AS connections, count(*) FILTER (WHERE state='active' AND now()-query_start>interval '1 second')::int AS slow FROM pg_stat_activity WHERE datname=current_database()`,
      this.db.job.groupBy({
        by: ['stage', 'state', 'priority'],
        where: { current: true },
        _count: true,
      }),
      this.db.release.findFirst({
        orderBy: { id: 'desc' },
        omit: { manifest: true },
      }),
    ]);
    return { events, backlog, activity, queue, release };
  }
  @Get('log')
  @ApiOkResponse({
    schema: {
      type: 'array',
      items: { type: 'object', additionalProperties: true },
    },
  })
  log(@Query() p: Page) {
    return this.db.adminLog.findMany({
      orderBy: { id: 'desc' },
      take: p.limit,
      skip: p.offset,
    });
  }
  @Get('releases')
  @ApiOkResponse({
    schema: {
      type: 'array',
      items: { type: 'object', additionalProperties: true },
    },
  })
  releases(@Query() p: Page) {
    return this.db.release.findMany({
      orderBy: { id: 'desc' },
      take: p.limit,
      skip: p.offset,
      omit: { manifest: true },
    });
  }
  @Get('versions/:kind/:key')
  @ApiOkResponse({
    schema: {
      type: 'array',
      items: { type: 'object', additionalProperties: true },
    },
  })
  versions(
    @Param('kind') kind: string,
    @Param('key') key: string,
    @Query() p: Page,
  ) {
    return this.db.contentVersion.findMany({
      where: { kind, key },
      orderBy: { id: 'desc' },
      take: p.limit,
      skip: p.offset,
    });
  }
}
