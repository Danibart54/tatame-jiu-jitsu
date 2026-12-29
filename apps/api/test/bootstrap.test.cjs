const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { Db } = require('../dist/db');
const { initializeEmpty, renderTarget } = require('../dist/bootstrap');
test('só prepara o serviço previsto com ligação Neon direta e TLS', () => {
  const env = {
    RENDER: 'true',
    RENDER_EXTERNAL_HOSTNAME: 'tatame-jiu-jitsu.onrender.com',
    DATABASE_URL:
      'postgresql://user@ep-example.us.aws.neon.tech/neondb?sslmode=require',
  };
  assert.ok(renderTarget(env));
  assert.equal(renderTarget({ ...env, RENDER: 'false' }), false);
  assert.equal(
    renderTarget({
      ...env,
      DATABASE_URL: env.DATABASE_URL.replace('example', 'example-pooler'),
    }),
    false,
  );
  assert.equal(
    renderTarget({
      ...env,
      DATABASE_URL: env.DATABASE_URL.replace('require', 'disable'),
    }),
    false,
  );
});
test('primeira carga, reinício e bloqueio de base alheia', async () => {
  const u = new URL(process.env.DATABASE_URL);
  assert.ok(['127.0.0.1', 'localhost'].includes(u.hostname));
  const schema = 'init_' + randomUUID().replaceAll('-', '');
  u.searchParams.set('schema', schema);
  process.env.DATABASE_URL = u.href;
  const db = new Db();
  try {
    await db.$executeRawUnsafe('CREATE SCHEMA "' + schema + '"');
    await db.$executeRawUnsafe(
      'CREATE TABLE "' + schema + '".externa (id int)',
    );
    await assert.rejects(initializeEmpty(db), /schema/);
    await db.$executeRawUnsafe('DROP TABLE "' + schema + '".externa');
    assert.equal(await initializeEmpty(db), 'Importado');
    const count = await db.question.count();
    assert.ok(count > 0);
    await db.catalog.update({
      where: { id: 'public' },
      data: { checksum: 'outro' },
    });
    assert.equal(await initializeEmpty(db), 'preservado');
    assert.equal(
      (await db.catalog.findUnique({ where: { id: 'public' } })).checksum,
      'outro',
    );
    assert.equal(await db.question.count(), count);
  } finally {
    await db.$executeRawUnsafe(
      'DROP SCHEMA IF EXISTS "' + schema + '" CASCADE',
    );
    await db.$disconnect();
  }
});
