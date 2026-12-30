const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID: uuid } = require('node:crypto');
const { gzipSync } = require('node:zlib');
const { execFileSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const { Db } = require('../dist/db');
const { load } = require('../dist/import');
const { createApi } = require('../dist/app');
const { today } = require('../dist/catalog');
const schema = 'state_' + uuid().replaceAll('-', '');
const url = new URL(process.env.DATABASE_URL);
assert.ok(['127.0.0.1', 'localhost'].includes(url.hostname));
url.searchParams.set('schema', schema);
process.env.DATABASE_URL = url.href;
process.env.NODE_ENV = 'test';
let db, app;
before(async () => {
  execFileSync(
    'node',
    ['node_modules/prisma/build/index.js', 'migrate', 'deploy'],
    { stdio: 'pipe' },
  );
  db = new Db();
  await load(db);
  ({ app } = await createApi(db, {
    verify: async (uid) => ({
      uid,
      auth_time: Math.floor(Date.now() / 1000),
    }),
  }));
  await app.init();
});
after(async () => {
  await db?.$executeRawUnsafe('DROP SCHEMA IF EXISTS "' + schema + '" CASCADE');
  await app?.close();
  await db?.$disconnect();
});
async function call(path, uid, method = 'GET', payload, status = 200, headers) {
  const r = await app.inject({
    url: '/api/v1/' + path,
    method,
    payload,
    headers: { ...(uid && { authorization: 'Bearer ' + uid }), ...headers },
  });
  assert.equal(r.statusCode, status, path + ' ' + r.body.slice(0, 200));
  return r.json();
}
const sample = JSON.parse(
  readFileSync('../../tools/fixtures/estado-v1-exemplo.json', 'utf8'),
).estado;
const pack = (v) =>
  'gz1:' + gzipSync(Buffer.from(JSON.stringify(v))).toString('base64');
const put = (uid, base, body, status) =>
  call('me/state', uid, 'PUT', { base, body }, status);

test('o progresso inteiro volta igual, e o extrato bate com ele', async () => {
  assert.deepEqual(await call('me/state', 'ana'), {
    version: 0,
    body: null,
    updatedAt: null,
  });
  const body = JSON.stringify(sample);
  const saved = await put('ana', 0, body);
  assert.deepEqual(saved, {
    version: 1,
    trainings: sample.treinos.length,
    attempts: sample.analises.length,
  });
  assert.equal((await call('me/state', 'ana')).body, body);
  // Compactado abre no mesmo conteúdo. Reenviar o mesmo texto não cria versão.
  assert.equal((await put('ana', 1, pack(sample))).version, 2);
  assert.equal((await put('ana', 1, pack(sample))).version, 2);
  const p = await call('progress', 'ana');
  assert.equal(p.sessions, sample.treinos.length);
  assert.equal(p.attempts, sample.analises.length);
  assert.equal(
    p.correct,
    sample.analises.reduce((n, a) => n + a.acertos, 0),
  );
  assert.equal((await call('progress', 'bia')).sessions, 0);
  assert.equal((await call('me/state', 'bia')).version, 0);
});

test('finalização do placar vira sugestão de defesa, sem texto pessoal no extrato', async () => {
  const hoje = today();
  const treino = {
    id: 't1',
    data: hoje,
    duracaoMin: 60,
    duvidas: 'segredo',
    placar: {
      eu: [],
      sofri: [
        { resultado: 'finalizacao', tecnicaId: 'G02' },
        { resultado: 'raspagem' },
      ],
    },
  };
  await put('caio', 0, JSON.stringify({ treinos: [treino], analises: [] }));
  assert.equal(
    (await call('recommendations', 'caio')).defenses[0].defenses[0].id,
    'S15',
  );
  const [row] = await call('training', 'caio');
  assert.ok(!JSON.stringify(row).includes('segredo'));
  await call(
    'training/' + row.id,
    'caio',
    'PATCH',
    { version: 1, operationId: uuid(), notes: 'x' },
    409,
  );
  // O que nasce pela API não é apagado pelo extrato.
  const id = uuid();
  await call(
    'training',
    'caio',
    'POST',
    { id, operationId: uuid(), date: hoje, durationMinutes: 30 },
    201,
  );
  await put('caio', 1, JSON.stringify({ treinos: [], analises: [] }));
  assert.deepEqual(
    (await call('training', 'caio')).map((t) => t.id),
    [id],
  );
});

test('dois aparelhos: quem está atrasado recebe 409 e nada é perdido', async () => {
  const vazio = (n) =>
    JSON.stringify({ treinos: [], analises: [], aparelho: n });
  const r = await Promise.all(
    ['a', 'b', 'c'].map((n) =>
      app.inject({
        url: '/api/v1/me/state',
        method: 'PUT',
        headers: { authorization: 'Bearer duo' },
        payload: { base: 0, body: vazio(n) },
      }),
    ),
  );
  assert.deepEqual(r.map((x) => x.statusCode).sort(), [200, 409, 409]);
  assert.equal((await call('me/state/version', 'duo')).version, 1);
  await put('duo', 5, vazio('d'), 409);
});

test('ano encerrado: a tentativa muda de lugar sem se repetir', async () => {
  const a = (id, data) => ({
    id,
    data,
    tecnicaId: 'G02',
    acertos: 4,
    total: 5,
  });
  const velha = a('v', '2025-03-01'),
    nova = a('n', '2026-03-01');
  const estado = (analises) => JSON.stringify({ treinos: [], analises });
  await put('dani', 0, estado([velha, nova]));
  const arquivo = (base, itens, status) =>
    call(
      'me/state/archive/2025',
      'dani',
      'PUT',
      { base, body: JSON.stringify(itens) },
      status,
    );
  await arquivo(0, [velha]);
  assert.equal((await call('progress', 'dani')).attempts, 2);
  await put('dani', 1, estado([nova]));
  assert.equal((await call('progress', 'dani')).attempts, 2);
  await arquivo(0, [velha, a('w', '2025-04-01')], 409);
  await arquivo(1, [nova], 400);
  assert.deepEqual((await call('me/state/version', 'dani')).archives, [
    { year: 2025, version: 1 },
  ]);
  assert.equal(
    JSON.parse((await call('me/state/archive/2025', 'dani')).body).length,
    1,
  );
});

test('entrada ruim é recusada sem tocar no que está salvo', async () => {
  await call('me/state', '', 'GET', undefined, 401);
  await call('me/state', '', 'PUT', { base: 0, body: '{}' }, 401);
  for (const body of [
    '{}',
    'null',
    '[]',
    '{"treinos":1,"analises":[]}',
    'gz1:lixo',
    'gz1:' + gzipSync(Buffer.alloc(30_000_000, 32)).toString('base64'),
    'texto',
  ])
    await put('ana', 2, body, 400);
  await put('ana', 2, 'x'.repeat(900_001), 400);
  assert.equal((await call('me/state/version', 'ana')).version, 2);
  // Linhas estragadas dentro de um progresso legível ficam fora só do extrato.
  const r = await put(
    'eva',
    0,
    JSON.stringify({
      treinos: [null, { id: 1 }, { id: 'ok', data: '2026-01-02' }],
      analises: [{ id: 'x' }, 7],
    }),
  );
  assert.deepEqual([r.trainings, r.attempts], [1, 0]);
  // Rotas comuns seguem com o limite pequeno.
  await call('training', 'ana', 'POST', { notes: 'x'.repeat(70_000) }, 413);
});

test('agentes de jogo leem o progresso no formato do backup', async () => {
  const { mkdtempSync, rmSync } = require('node:fs');
  const dir = mkdtempSync(
    require('node:path').join(require('node:os').tmpdir(), 'aluno-'),
  );
  const { studentFile, verifyBackup } = require('../dist/student-file');
  try {
    await assert.rejects(studentFile(db, dir + '/a.json'), /mais de um/);
    await studentFile(db, dir + '/a.json', 'ana');
    const lido = JSON.parse(readFileSync(dir + '/a.json', 'utf8'));
    assert.deepEqual([lido.app, lido.estado], ['tatame', sample]);
    const path = dir + '/dani.json';
    await studentFile(db, path, 'dani');
    assert.equal(await verifyBackup(db, path, 'dani'), 2);
    const backup = JSON.parse(readFileSync(path, 'utf8'));
    assert.ok(backup.arquivo['2025'].length);
    delete backup.arquivo['2025'];
    require('node:fs').writeFileSync(path, JSON.stringify(backup));
    await assert.rejects(verifyBackup(db, path, 'dani'), /divergente/);
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test('exportar leva tudo, e apagar a conta apaga o progresso inteiro', async () => {
  const e = await call('me/export', 'dani');
  assert.equal(e.state.version, 2);
  assert.equal(e.archives.length, 1);
  await call('me', 'dani', 'DELETE', undefined, 200, {
    'x-confirm-erasure': 'DELETE-TATAME',
  });
  assert.equal(await db.studentState.count({ where: { uid: 'dani' } }), 0);
  assert.equal(await db.studentArchive.count({ where: { uid: 'dani' } }), 0);
  await call('me/state', 'dani', 'GET', undefined, 403);
});
