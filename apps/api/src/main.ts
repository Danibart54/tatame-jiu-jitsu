import { Dispatcher } from './platform/events';
import { Db } from './db';
import { initializeEmpty, renderTarget } from './bootstrap';
import { createApi } from './app';
async function main() {
  const started = Date.now();
  const db = new Db();
  if (renderTarget(process.env)) {
    try {
      console.log('Biblioteca:', await initializeEmpty(db));
    } catch (error) {
      const code = (error as { code?: string }).code;
      console.error(
        'Falha na preparação segura do catálogo',
        code && /^P[0-9]{4}$/.test(code)
          ? code
          : 'Confira o esquema e as migrations.',
      );
      await db.$disconnect();
      throw error;
    }
  }
  const { app } = await createApi(db);
  if (process.env.RENDER === 'true') {
    const events = app.get(Dispatcher);
    app
      .getHttpAdapter()
      .getInstance()
      .addHook('onResponse', async (req, res) => {
        if (
          res.statusCode >= 500 ||
          res.elapsedTime > 2000 ||
          req.routeOptions.url?.endsWith('/health')
        )
          console.log(
            JSON.stringify({
              event: 'http',
              route: req.routeOptions.url ?? 'unknown',
              status: res.statusCode,
              ms: Math.round(res.elapsedTime),
            }),
          );
        if (
          ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) &&
          res.statusCode < 400
        )
          events.wake();
      });
  }
  app.enableShutdownHooks();
  await app.listen(
    Number(process.env.PORT ?? 3000),
    process.env.HOST ?? '127.0.0.1',
  );
  console.log(JSON.stringify({ event: 'ready', ms: Date.now() - started }));
}
main().catch(() => {
  console.error(
    'Falha ao iniciar a API. Confira a configuração e o PostgreSQL.',
  );
  process.exitCode = 1;
});
