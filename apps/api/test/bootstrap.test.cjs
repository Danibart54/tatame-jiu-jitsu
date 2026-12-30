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
    // Acervo diferente do publicado: a entrega nova atualiza e guarda a versão.
    assert.equal(await initializeEmpty(db), 'Importado');
    assert.notEqual(
      (await db.catalog.findUnique({ where: { id: 'public' } })).checksum,
      'outro',
    );
    assert.equal(await db.question.count(), count);
    assert.ok(await db.contentVersion.count({ where: { kind: 'curation' } }));
    const receipts = () =>
      db.contentVersion.count({ where: { kind: 'import-receipt' } });
    assert.equal(await receipts(), 1);
    assert.equal(await initializeEmpty(db), 'em dia');
    assert.equal(await receipts(), 1);
    // Uma versão restaurada à mão não é desfeita pela entrega.
    await db.release.updateMany({ data: { actor: 'restore:1' } });
    await db.catalog.update({
      where: { id: 'public' },
      data: { checksum: 'outro' },
    });
    assert.equal(await initializeEmpty(db), 'preservado');
    // Migration pendente entra na inicialização.
    await db.$executeRawUnsafe('DROP TABLE "StudentState","StudentArchive"');
    await db.$executeRawUnsafe(
      'ALTER TABLE "Training" DROP CONSTRAINT "valid_session", DROP COLUMN "origin", DROP COLUMN "digest", ADD CONSTRAINT "valid_session" CHECK ("version" > 0)',
    );
    await db.$executeRawUnsafe('ALTER TABLE "Attempt" DROP COLUMN "origin"');
    await db.$executeRawUnsafe(
      `DELETE FROM "_prisma_migrations" WHERE migration_name='004_student_state'`,
    );
    await initializeEmpty(db);
    assert.equal(await db.studentState.count(), 0);
  } finally {
    await db.$executeRawUnsafe(
      'DROP SCHEMA IF EXISTS "' + schema + '" CASCADE',
    );
    await db.$disconnect();
  }
});
