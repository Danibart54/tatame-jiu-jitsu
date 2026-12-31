const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { PrismaClient } = require('@prisma/client');
test('fila cifrada preserva reservas, impede concorrência e rejeita destino ausente', async () => {
  const { filaPostgres } = await import('../../../tools/videos/fila-postgres.mjs');
  const { cifrar, abrir } = await import('../../../tools/videos/cofre.mjs');
  const dados = {
    cota: { historico: [{ tokens: 154 }] },
    fila: { pendentes: ['video-privado'] },
    agentes: { tarefas: [{ id: 't1' }] },
  };
  const key = randomBytes(32);
  const pacote = () => JSON.stringify({ origem: 'teste', conteudo: cifrar(key, dados) });
  const a = filaPostgres(process.env.DATABASE_URL),
    b = filaPostgres(process.env.DATABASE_URL);
  const db = new PrismaClient();
  const id = a.iniciar(pacote(), dados);
  try {
    assert.deepEqual(abrir(key, b.carregar(id).conteudo), dados);
    dados.cota.historico.push({ tokens: 301 });
    a.guardar(pacote(), dados);
    assert.throws(() => b.guardar(pacote(), dados), /desatualizada/);
    const r = await db.agentQueue.findUniqueOrThrow({ where: { id } });
    assert.equal(r.pending, 1);
    assert.equal(r.tasks, 1);
    assert.equal(r.revision, 2);
    assert.ok(!r.envelope.includes('video-privado'));
    assert.deepEqual(abrir(key, b.carregar(id).conteudo), dados);
    assert.throws(() => filaPostgres('').carregar(id), /indisponível/);
  } finally {
    await db.agentQueue.delete({ where: { id } });
    await db.$disconnect();
  }
});
