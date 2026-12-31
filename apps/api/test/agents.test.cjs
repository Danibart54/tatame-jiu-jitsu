const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID: uuid } = require("node:crypto");
const { execFileSync } = require("node:child_process");
const { Db } = require("../dist/db");
const { load } = require("../dist/import");
const { createApi } = require("../dist/app");
const { today } = require("../dist/catalog");
const schema = "agents_" + uuid().replaceAll("-", "");
const url = new URL(process.env.DATABASE_URL);
assert.ok(["127.0.0.1", "localhost"].includes(url.hostname));
url.searchParams.set("schema", schema);
process.env.DATABASE_URL = url.href;
process.env.NODE_ENV = "test";
let db, app;
before(async () => {
  execFileSync(
    "node",
    ["node_modules/prisma/build/index.js", "migrate", "deploy"],
    { stdio: "pipe" },
  );
  db = new Db();
  await load(db);
  ({ app } = await createApi(db, {
    verify: async (uid) => ({ uid, auth_time: Math.floor(Date.now() / 1000) }),
  }));
  await app.init();
});
after(async () => {
  await db?.$executeRawUnsafe('DROP SCHEMA IF EXISTS "' + schema + '" CASCADE');
  await app?.close();
  await db?.$disconnect();
});
async function call(path, token, method = "GET", payload, status, headers) {
  const r = await app.inject({
    url: "/api/v1/" + path,
    method,
    payload,
    headers: { ...(token && { authorization: "Bearer " + token }), ...headers },
  });
  assert.equal(
    r.statusCode,
    status ?? (method === "POST" ? 201 : 200),
    path + " " + r.body.slice(0, 200),
  );
  return r.json();
}
const day = (n) => today(new Date(Date.now() - n * 86400000));
const SECRETS = [
  "segredo-duvida",
  "segredo-caderno",
  "segredo-parceiro",
  "segredo-dor",
  "segredo-nota",
];
const state = {
  versao: 2,
  config: { exame: { data: day(-20), desde: day(10), dias: [1, 3, 5] } },
  perfil: { nome: "segredo-nota" },
  progresso: { S04: { aprovacoes: 1, dominada: true, ultima: day(3) } },
  caderno: [{ id: "n1", texto: SECRETS[1], tecnicaIds: ["S04"] }],
  alem: { dias: { [day(1)]: { sono: 0, dor: 2 } } },
  treinos: [1, 3, 5].map((n) => ({
    id: "t" + n,
    data: day(n),
    duracaoMin: 60,
    dor: "sim",
    dorLocal: SECRETS[3],
    duvidas: SECRETS[0],
    funcionou: SECRETS[4],
    placar: {
      eu: [{ resultado: "raspagem" }],
      sofri: [{ resultado: "finalizacao", tecnicaId: "G02" }],
    },
    rolas: {
      faixas: ["azul"],
      detalhes: [{ apelido: SECRETS[2], eventos: [] }],
      dificuldades: ["Montada"],
      tentativas: [],
    },
  })),
  analises: [
    { id: "a1", tecnicaId: "P01", acertos: 2, total: 5, data: day(2), ts: 1 },
  ],
};
const suggest = {
  agent: "estrategista",
  kind: "tecnica",
  target: "S15",
  title: "Treinar a defesa do armlock",
  reason: "Três armlocks sofridos em 30 dias.",
};

test("sem chave não entra, e a chave do agente não abre as rotas do aluno", async () => {
  await call("agents/brief", undefined, "GET", undefined, 401);
  await call("agents/brief", "ana", "GET", undefined, 401);
  await call("agents/brief", "tatame_agente_inventada", "GET", undefined, 401);
  assert.equal((await call("me/agents", "ana")).on, false);
  const { key } = await call("me/agents/key", "ana", "POST");
  assert.match(key, /^tatame_agente_[\w-]{43}$/);
  await call("agents/brief", key, "GET", undefined, 404);
  for (const path of [
    "me/state",
    "me/export",
    "progress",
    "training",
    "me/agents",
    "admin/status",
  ])
    await call(path, key, "GET", undefined, 401);
  const [row] = await db.agentAccess.findMany();
  assert.ok(
    !JSON.stringify(row).includes(key),
    "o banco guarda só a impressão",
  );
});

test("o resumo traz números e nenhum texto pessoal, data ou dor", async () => {
  await call("me/state", "ana", "PUT", {
    base: 0,
    body: JSON.stringify(state),
  });
  const { key } = await call("me/agents/key", "ana", "POST");
  const r = await call("agents/brief", key),
    text = JSON.stringify(r);
  assert.deepEqual(
    [r.treinos.quantos, r.treinos.minutos, r.quiz.acerto, r.preliminar],
    [3, 180, 40, true],
  );
  assert.deepEqual(r.rola.sofridas, [
    { id: "G02", nome: r.rola.sofridas[0].nome, vezes: 3 },
  ]);
  assert.equal(r.exame.diasQueFaltam, 20);
  assert.deepEqual(r.acompanhamento, []);
  assert.equal(r.hoje.prioridade.tipo, "defesa");
  for (const s of SECRETS) assert.ok(!text.includes(s), s);
  assert.ok(!/\d{4}-\d{2}-\d{2}/.test(text), "nenhuma data");
  assert.ok(!/"(dor|sono|energia|uid|apelido|motivo)"/i.test(text));
  assert.ok((await call("me/agents", "ana")).lastUsedAt);
});

test("sugestão: valida, não repete, tem limite, e só o dono decide", async () => {
  const { key } = await call("me/agents/key", "ana", "POST");
  const s = await call("agents/suggestions", key, "POST", suggest);
  assert.equal(s.status, "pending");
  await call("agents/suggestions", key, "POST", suggest, 409);
  for (const bad of [
    { target: "ZZ99" },
    { target: "../x" },
    { kind: "plano" },
    { reason: "Veja https://golpe.test agora" },
    { title: "<b>Treinar</b> isto" },
    { title: "curto" },
    { agent: "Eu Mesmo" },
    { reason: "x".repeat(300) },
    { uid: "bia" },
    { kind: "ciclo", target: "inventado" },
    { kind: "observar", target: "raspagem" },
  ]) {
    const r = await app.inject({
      url: "/api/v1/agents/suggestions",
      method: "POST",
      payload: { ...suggest, ...bad },
      headers: { authorization: "Bearer " + key },
    });
    assert.ok(
      [400, 404].includes(r.statusCode),
      JSON.stringify(bad) + r.statusCode,
    );
  }
  await call("agents/suggestions", key, "POST", {
    ...suggest,
    kind: "ciclo",
    target: "saidas",
  });
  await call("agents/suggestions", key, "POST", {
    ...suggest,
    kind: "observar",
    target: "montada",
  });
  assert.equal((await call("me/agents/suggestions", "ana")).length, 3);
  assert.equal((await call("me/agents/suggestions", "bia")).length, 0);
  await call(
    "me/agents/suggestions/" + s.id,
    "bia",
    "POST",
    { status: "accepted" },
    404,
  );
  assert.equal(
    (
      await call("me/agents/suggestions/" + s.id, "ana", "POST", {
        status: "dismissed",
      })
    ).status,
    "dismissed",
  );
  assert.equal(
    (
      await call("me/agents/suggestions/" + s.id, "ana", "POST", {
        status: "accepted",
      })
    ).status,
    "dismissed",
    "a primeira decisão vale",
  );
  await call("agents/suggestions", key, "POST", suggest, 409);
  assert.equal(
    (await call("agents/suggestions", key)).find((x) => x.id === s.id).status,
    "dismissed",
  );
  for (const target of ["P01", "P02", "P03"])
    await call("agents/suggestions", key, "POST", { ...suggest, target });
  await call(
    "agents/suggestions",
    key,
    "POST",
    { ...suggest, target: "P04" },
    409,
  );
});

test("o resumo compara apenas técnicas aceitas da conta, sem texto da sugestão", async () => {
  const { key } = await call("me/agents/key", "ana", "POST");
  const data = {
    ...suggest,
    uid: "ana",
    status: "accepted",
    decidedAt: new Date(),
    id: uuid(),
    target: "P01",
  };
  await db.agentSuggestion.createMany({
    data: [
      data,
      { ...data, id: uuid(), uid: "bia", target: "P02" },
      { ...data, id: uuid(), status: "dismissed", target: "P03" },
      { ...data, id: uuid(), kind: "ciclo", target: "saidas" },
    ],
  });
  const r = await call("agents/brief", key);
  assert.deepEqual(
    r.acompanhamento.map((x) => x.tecnica),
    ["P01"],
  );
  assert.equal(r.acompanhamento[0].antes.percentual, 40);
  assert.equal(r.acompanhamento[0].variacaoPontos, null);
  assert.ok(!JSON.stringify(r.acompanhamento).includes(suggest.title));
});

test("trocar a chave ou desligar corta o acesso na hora, e apagar a conta leva tudo", async () => {
  const { key: old } = await call("me/agents/key", "ana", "POST");
  const { key } = await call("me/agents/key", "ana", "POST");
  await call("agents/brief", old, "GET", undefined, 401);
  await call("agents/brief", key);
  await call("me/agents", "ana", "DELETE");
  await call("agents/brief", key, "GET", undefined, 401);
  await call("me/agents/key", "ana", "POST");
  assert.ok((await call("me/export", "ana")).agents.length);
  await call("me", "ana", "DELETE", undefined, 200, {
    "x-confirm-erasure": "DELETE-TATAME",
  });
  assert.deepEqual(
    [
      await db.agentAccess.count({ where: { uid: "ana" } }),
      await db.agentSuggestion.count({ where: { uid: "ana" } }),
    ],
    [0, 0],
  );
});
