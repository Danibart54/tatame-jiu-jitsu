import 'reflect-metadata';
import {
  Module,
  Catch,
  ArgumentsHost,
  HttpException,
  ExceptionFilter,
} from '@nestjs/common';
import { APP_GUARD, NestFactory } from '@nestjs/core';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import helmet from '@fastify/helmet';
import { cleanupOpenApiDoc, ZodValidationPipe } from 'nestjs-zod';
import { Db } from './db';
import { Access, FirebaseVerifier } from './auth';
import { Library, Quizzes } from './catalog';
import { Training, Student } from './student';
import { AdminApi } from './queue';

// Uma exceção do Prisma pode incluir os dados da linha que falhou.
@Catch()
class SafeErrors implements ExceptionFilter {
  catch(error: unknown, ctx: ArgumentsHost) {
    const response = ctx.switchToHttp().getResponse();
    if (error instanceof HttpException) {
      const body = error.getResponse();
      return response
        .status(error.getStatus())
        .send(
          typeof body === 'string'
            ? { statusCode: error.getStatus(), message: body }
            : body,
        );
    }
    const code = (error as { statusCode?: number })?.statusCode;
    if (code === 400 || code === 413 || code === 415)
      return response
        .status(code)
        .send({ statusCode: code, message: 'Corpo inválido' });
    console.error(
      'Erro interno da API',
      ctx.switchToHttp().getRequest().id,
      error instanceof Error ? error.name : 'Erro',
    );
    return response
      .status(500)
      .send({ statusCode: 500, message: 'Erro interno' });
  }
}
export async function createApi(
  db = new Db(),
  verifier = new FirebaseVerifier(),
) {
  @Module({
    imports: [ThrottlerModule.forRoot([{ ttl: 60000, limit: 120 }])],
    controllers: [Library, Quizzes, Training, Student, AdminApi],
    providers: [
      { provide: Db, useValue: db },
      { provide: FirebaseVerifier, useValue: verifier },
      { provide: APP_GUARD, useClass: ThrottlerGuard },
      { provide: APP_GUARD, useClass: Access },
    ],
  })
  class ApiModule {}
  const app = await NestFactory.create<NestFastifyApplication>(
    ApiModule,
    new FastifyAdapter({ bodyLimit: 65536 }),
    { logger: ['error', 'warn'], abortOnError: false },
  );
  app.setGlobalPrefix('api/v1');
  app.useGlobalFilters(new SafeErrors());
  app.useGlobalPipes(new ZodValidationPipe());
  const origins = (process.env.CORS_ORIGINS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s && s !== '*');
  if (origins.length)
    app.enableCors({
      origin: origins,
      allowedHeaders: ['Authorization', 'Content-Type'],
      methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    });
  await app.register(helmet, {
    contentSecurityPolicy: {
      directives: { 'upgrade-insecure-requests': null },
    },
  });
  app
    .getHttpAdapter()
    .getInstance()
    .addHook('onRequest', async (_req, reply) => {
      reply.header('Cache-Control', 'no-store');
    });
  const config = new DocumentBuilder()
    .setTitle('Tatame')
    .setVersion('1')
    .addBearerAuth()
    .build();
  const doc = cleanupOpenApiDoc(SwaggerModule.createDocument(app, config));
  if (process.env.NODE_ENV !== 'production')
    SwaggerModule.setup('docs', app, doc);
  return { app, doc };
}
