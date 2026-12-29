import { createApi } from './app';
async function main() {
  const { app } = await createApi();
  app.enableShutdownHooks();
  await app.listen(
    Number(process.env.PORT ?? 3000),
    process.env.HOST ?? '127.0.0.1',
  );
}
main().catch(() => {
  console.error(
    'Falha ao iniciar a API. Confira a configuração e o PostgreSQL.',
  );
  process.exitCode = 1;
});
