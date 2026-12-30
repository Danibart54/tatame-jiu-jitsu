const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID: uuid } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { Db } = require('../dist/db');
const { source, load } = require('../dist/import');
const { createApi } = require('../dist/app');
const { processOne, enqueue } = require('../dist/queue');
const { checkEnv } = require('../dist/worker');
const { today } = require('../dist/catalog');
const schema = 'test_' + uuid().replaceAll('-', '');
const url = new URL(process.env.DATABASE_URL);
assert.ok(['127.0.0.1', 'localhost'].includes(url.hostname));
url.searchParams.set('schema', schema);
process.env.DATABASE_URL = url.href;
process.env.NODE_ENV = 'test';
const data = source();
let db, app, doc;
before(async () => {
  execFileSync(
    'node',
    ['node_modules/prisma/build/index.js', 'migrate', 'deploy'],
    { stdio: 'pipe' },
  );
  db = new Db();
  await load(db, data);
  ({ app, doc } = await createApi(db, {
    verify: async (uid) => ({
      uid,
      admin: uid === 'admin',
      auditor: uid === 'audit',
      auth_time: Math.floor(Date.now() / 1000),
    }),
  }));
  await app.init();
});
after(async () => {
  if (db)
    await db.$executeRawUnsafe(
      'DROP SCHEMA IF EXISTS "' + schema + '" CASCADE',
    );
  await app?.close();
  await db?.$disconnect();
});
async function request(
  path,
  uid = '',
  method = 'GET',
  payload,
  status = method === 'POST' ? 201 : 200,
) {
  const r = await app.inject({
    url: '/api/v1/' + path,
    method,
    payload,
    headers: uid ? { authorization: 'Bearer ' + uid } : {},
  });
  assert.equal(r.statusCode, status, path + ' ' + r.body.slice(0, 180));
  return r.json();
}
test('catálogo, pesquisa, relações e documentação', async () => {
  const c = await request('catalog');
  for (const key of ['techniques', 'questions', 'videos']) {
    assert.equal(c[key], data[key].length, key);
  }
  const found = await request('techniques?q=triangulo&limit=2');
  assert.equal(found.items.length, 2);
  assert.ok(found.total >= 2);
  await request('techniques?limit=999', '', 'GET', undefined, 400);
  await request('techniques/UNKNOWN', '', 'GET', undefined, 404);
  assert.equal((await request('techniques/G02/defenses'))[0].target.id, 'S15');
  assert.ok(doc.paths['/api/v1/training'].post.requestBody);
  assert.equal((await app.inject('/docs')).statusCode, 200);
});
test('proteção, virada à meia-noite e quiz diário', async () => {
  await request('progress', '', 'GET', undefined, 401);
  await request('admin/jobs', 'ana', 'GET', undefined, 403);
  assert.equal(today(new Date('2026-10-10T02:59:59Z')), '2026-10-09');
  assert.equal(today(new Date('2026-10-10T03:00:00Z')), '2026-10-10');
  assert.deepEqual(
    await request('quizzes/daily', 'ana'),
    await request('quizzes/daily', 'ana'),
  );
  assert.notEqual(
    (await request('quizzes/daily', 'bia')).id,
    (await request('quizzes/daily', 'ana')).id,
  );
});
test('correção no servidor, concorrência e isolamento', async () => {
  const t = await request('techniques/G02');
  assert.ok(t.steps.length && t.videos.length);
  const q = t.questions[0];
  assert.deepEqual(Object.keys(q).sort(), ['id', 'options', 'text']);
  const body = {
    attemptId: uuid(),
    revision: t.revision,
    answers: [
      {
        questionId: q.id,
        option: data.questions.find((i) => i.id === q.id).correct,
      },
    ],
  };
  const post = (b, status) =>
    request('quizzes/G02/attempts', 'ana', 'POST', b, status);
  await post({ ...body, uid: 'bia' }, 400);
  await post({ ...body, revision: 'a'.repeat(64) }, 409);
  await post({ ...body, answers: [...body.answers, ...body.answers] }, 400);
  const [a, b] = await Promise.all([post(body), post(body)]);
  assert.equal(a.score, 1);
  assert.deepEqual(a, b);
  await post(
    {
      ...body,
      answers: [
        { ...body.answers[0], option: (body.answers[0].option + 1) % 4 },
      ],
    },
    409,
  );
  assert.equal((await request('progress', 'ana')).attempts, 1);
  assert.equal((await request('progress', 'bia')).attempts, 0);
  assert.equal((await request('graduation', 'ana')).total, 198);
});
test('treino offline, sugestões, conflito, remoção e rollback', async () => {
  const id = uuid(),
    path = 'training/' + id;
  const body = {
    id,
    operationId: uuid(),
    date: today(),
    durationMinutes: 60,
    notes: 'teste',
    submissions: [
      { techniqueId: 'G02', side: 'received' },
      { techniqueId: 'G05', side: 'applied' },
    ],
  };
  await request(
    'training',
    'ana',
    'POST',
    { ...body, submissions: [{ techniqueId: 'A99999', side: 'received' }] },
    400,
  );
  await request('training', 'ana', 'POST', body);
  await request('training', 'ana', 'POST', body);
  await request(path, 'bia', 'GET', undefined, 404);
  assert.equal(
    (await request('recommendations', 'ana')).defenses[0].defenses[0].id,
    'S15',
  );
  const patch = { operationId: uuid(), version: 1, notes: 'novo' };
  await request(path, 'ana', 'PATCH', patch);
  await request(path, 'ana', 'PATCH', { ...patch, operationId: uuid() }, 409);
  assert.equal((await request(path, 'ana')).submissions.length, 2);
  await request(path, 'ana', 'PATCH', {
    operationId: uuid(),
    version: 2,
    submissions: [],
  });
  const updated = await request(path, 'ana');
  assert.equal(updated.notes, 'novo');
  assert.equal(updated.submissions.length, 0);
  const remove = { operationId: uuid(), version: 3 };
  await request(path, 'ana', 'DELETE', remove);
  await request(path, 'ana', 'DELETE', remove);
  assert.equal((await request('progress', 'ana')).sessions, 0);
  assert.equal(await db.submission.count(), 0);
});
test('importação atômica preserva histórico', async () => {
  assert.equal(await load(db, data), 'Já importado');
  const bad = {
    ...data,
    catalog: { ...data.catalog, checksum: 'invalido' },
    techniques: [...data.techniques, data.techniques[0]],
  };
  await assert.rejects(load(db, bad));
  assert.equal(await db.technique.count(), 500);
  assert.equal(await db.attempt.count(), 1);
});
test('fila deduplicada, análise privada e limites persistentes', async () => {
  assert.throws(() => checkEnv({}));
  const id = data.videos[0].id;
  const path = 'admin/videos/' + id + '/jobs';
  const job = await request(path, 'admin', 'POST');
  assert.equal((await request(path, 'admin', 'POST')).id, job.id);
  let calls = 0;
  const api = {
    youtube: async () => ({ disponivel: true, duracao_seg: 30 }),
    gemini: async (_, meta, ts) => {
      calls++;
      return {
        trechos: ts.map((t) => ({ tecnica_id: t.id, confianca: 'alta' })),
        qualidade: Object.fromEntries(ts.map((t) => [t.id, { nota: 90 }])),
        auditoria: [],
        uso: { totalTokenCount: 1000 },
      };
    },
  };
  const now = new Date(Date.now() + 5000);
  await processOne(db, api, now);
  await Promise.all([processOne(db, api, now), processOne(db, api, now)]);
  await processOne(db, api, now);
  assert.equal(calls, 1);
  assert.equal((await request('admin/quality', 'admin'))[0].videoId, id);
  assert.equal((await request('admin/usage', 'admin'))[0].actual, 1000);
  assert.equal(
    (await request('admin/jobs/' + job.id, 'admin')).state,
    'completed',
  );
  const other = await enqueue(db, data.videos[1].id);
  await processOne(db, api, now);
  assert.equal(await processOne(db, api, now), false);
  await db.usage.createMany({
    data: Array.from({ length: 17 }, () => ({
      jobId: other.id,
      provider: 'gemini',
      reserved: 198000,
      createdAt: now,
    })),
  });
  assert.equal(await processOne(db, api, new Date(+now + 61000)), false);
  assert.equal(calls, 1);
  await processOne(
    db,
    {
      ...api,
      gemini: async () => ({ trechos: [], qualidade: {}, auditoria: [] }),
    },
    new Date(+now + 86500000),
  );
  await processOne(db, api, new Date(+now + 86500000));
  assert.equal(
    (await request('admin/jobs/' + other.id, 'admin')).state,
    'quarantined',
  );
});
test('conectores existentes e primeira renovação gratuita, sem tráfego externo', async (t) => {
  const fs = require('node:fs'),
    os = require('node:os'),
    path = require('node:path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tatame-cota-'));
  const previous = process.env;
  process.env = {
    ...previous,
    GEMINI_MODEL: 'gemini-3.6-flash',
    GEMINI_API_KEY: 'teste',
    YOUTUBE_API_KEY: 'teste',
    GEMINI_ALTERNATIVA_GRATUITA: '',
  };
  t.after(() => {
    process.env = previous;
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const { consultarVideos, analisarVideo } =
    await import('../../../tools/videos/apis.mjs');
  const { controle } = await import('../../../tools/videos/cota.mjs');
  const id = data.videos[0].id;
  const technique = data.techniques.find(
    (i) => i.id === data.refs[0].techniqueId,
  );
  const result = {
    trechos: [
      {
        tecnica_id: technique.id,
        inicio_seg: 1,
        fim_seg: 10,
        evidencia: 'Demonstração do teste',
        confianca: 'alta',
      },
    ],
  };
  const fetch = t.mock.method(globalThis, 'fetch', async (url) => {
    if (String(url).startsWith('https://www.googleapis.com/youtube/v3/videos?'))
      return Response.json({
        items: [
          {
            id,
            snippet: { title: 'Exemplo' },
            status: {
              privacyStatus: 'public',
              uploadStatus: 'processed',
              embeddable: true,
            },
            contentDetails: { duration: 'PT45S' },
          },
        ],
      });
    assert.match(String(url), /gemini-3\.6-flash:generateContent$/);
    return Response.json({
      candidates: [
        {
          finishReason: 'STOP',
          content: { parts: [{ text: JSON.stringify(result) }] },
        },
      ],
      usageMetadata: { totalTokenCount: 123 },
    });
  });
  const [meta] = await consultarVideos([id]);
  assert.equal(meta.disponivel, true);
  const input = {
    ...meta,
    tecnicas: [{ id: technique.id, nome: technique.name }],
    oficial: true,
  };
  const quota = controle(dir);
  const config = { rpm: 5, rpd: 20, tpm: 220000, gratuito: true };
  quota.configurar(config);
  await assert.rejects(analisarVideo(input, dir), (e) => e.ate > Date.now());
  assert.equal(fetch.mock.callCount(), 1);
  const other = path.join(dir, 'anterior');
  controle(other, () => Date.now() - 2 * 86400000).configurar(config);
  const analysis = await analisarVideo(input, other);
  assert.equal(analysis.trechos.length, 1);
  assert.equal(controle(other).resumo().uso.tokens, 123);
  assert.equal(fetch.mock.callCount(), 2);
});
test('trabalho abandonado é recuperado, resposta atrasada não substitui a nova', async () => {
  const job = await enqueue(db, data.videos[2].id);
  const start = new Date(Date.now() + 2 * 86400000);
  const claimed = Promise.withResolvers();
  const response = Promise.withResolvers();
  const old = processOne(
    db,
    {
      youtube: async () => {
        claimed.resolve();
        return response.promise;
      },
    },
    start,
  );
  await claimed.promise;
  await processOne(
    db,
    { youtube: async () => ({ disponivel: false, duracao_seg: 0 }) },
    new Date(+start + 601000),
  );
  response.resolve({ disponivel: true, duracao_seg: 120 });
  await old;
  const stored = await db.job.findUnique({ where: { id: job.id } });
  assert.equal(stored.state, 'quarantined');
  assert.equal(stored.metadata.disponivel, false);
});
test('cache privado por aluno, invalidação e eventos sem duplicação', async () => {
  const { dispatch } = require('../dist/platform/events');
  const progress = (uid) =>
    app.inject({
      url: '/api/v1/progress',
      headers: { authorization: 'Bearer ' + uid },
    });
  assert.equal((await progress('leo')).json().sessions, 0);
  assert.equal((await progress('leo')).headers['x-tatame-cache'], 'hit');
  const body = {
    id: uuid(),
    operationId: uuid(),
    durationMinutes: 90,
    date: today(),
    submissions: [{ techniqueId: 'G02', side: 'received' }],
  };
  await request('training', 'leo', 'POST', body);
  await request('training', 'leo', 'POST', body);
  assert.equal((await progress('leo')).json().sessions, 1);
  assert.equal((await progress('outra')).json().sessions, 0);
  assert.equal(await db.event.count({ where: { uid: 'leo' } }), 2);
  await Promise.all([dispatch(db), dispatch(db)]);
  assert.equal(await dispatch(db), 0);
  const counters = await db.counter.findMany();
  assert.equal(
    counters.reduce((n, c) => n + c.value, 0),
    await db.event.count(),
  );
});
test('exportação, confirmação, exclusão e bloqueio de nova gravação', async () => {
  const exported = await request('me/export', 'leo');
  assert.equal(exported.training.length, 1);
  assert.equal(exported.attempts.length, 0);
  await request('me', 'leo', 'DELETE', undefined, 403);
  const res = await app.inject({
    url: '/api/v1/me',
    method: 'DELETE',
    headers: {
      authorization: 'Bearer leo',
      'x-confirm-erasure': 'DELETE-TATAME',
    },
  });
  assert.equal(res.statusCode, 200);
  await request('progress', 'leo', 'GET', undefined, 403);
  assert.equal(await db.training.count({ where: { uid: 'leo' } }), 0);
  assert.equal(await db.operation.count({ where: { uid: 'leo' } }), 0);
  assert.equal(await db.attempt.count({ where: { uid: 'ana' } }), 1);
});
test('auditor tem leitura limitada, métricas não expõem UID', async () => {
  await request('admin/status', 'bia', 'GET', undefined, 403);
  await request(
    'admin/videos/' + data.videos[0].id + '/jobs',
    'audit',
    'POST',
    undefined,
    403,
  );
  assert.ok((await request('admin/status', 'audit')).release.id);
  assert.ok(
    (await request('admin/log', 'audit')).some((a) => a.uid === 'admin'),
  );
  const res = await app.inject({
    url: '/api/v1/admin/metrics',
    headers: { authorization: 'Bearer audit' },
  });
  assert.match(res.body, /tatame_http_seconds/);
  assert.ok(!res.body.includes(data.videos[0].id));
});
test('prioridades independentes do horário de entrada e trilha de auditoria', async () => {
  const { priority } = require('../dist/curation/priority');
  assert.deepEqual(
    ['unavailable', 'unsafe', 'new', 'weak', 'new', 'preventive'].map(
      (reason, i) => priority(reason, true, i === 2),
    ),
    [0, 1, 2, 3, 4, 5],
  );
  const older = await enqueue(db, data.videos[5].id, 'preventive');
  const exam = data.videos.slice(6).find((v) => v.exam);
  const urgent = await enqueue(db, exam.id, 'unavailable');
  let picked = '';
  await processOne(
    db,
    {
      youtube: async (id) => {
        picked = id;
        return { disponivel: false, duracao_seg: 0 };
      },
    },
    new Date(Date.now() + 5 * 86400000),
  );
  assert.equal(picked, urgent.videoId);
  assert.equal(
    (await db.job.findUnique({ where: { id: older.id } })).state,
    'pending',
  );
});
test('histórico versionado, reuso de vídeo e restauração do catálogo', async () => {
  const { snapshot } = require('../dist/content/versions');
  const before = await db.release.findFirst({ orderBy: { id: 'asc' } });
  const packet = await snapshot(db, before.id);
  assert.deepEqual(packet, data);
  const previous = await enqueue(db, data.videos[0].id);
  const changed = structuredClone(data);
  changed.techniques[0].difficulty++;
  changed.catalog.checksum = 'b'.repeat(64);
  await load(db, changed);
  assert.equal((await enqueue(db, data.videos[0].id)).id, previous.id);
  assert.equal(
    await db.contentVersion.count({
      where: { kind: 'techniques', key: data.techniques[0].id },
    }),
    2,
  );
  assert.equal(
    await db.contentVersion.count({ where: { kind: 'questions' } }),
    data.questions.length,
  );
  await load(db, packet, 'restore:' + before.id);
  assert.equal((await request('catalog')).revision, before.checksum);
  assert.equal(await db.attempt.count(), 1);
});
