import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as E from '../../public/js/nucleo/estado.js';
import { espelhar, unirPorId } from '../../public/js/nucleo/espelho.js';
import { desempacotar } from '../../public/js/nucleo/pacote.js';
import { criarServidor } from '../servidor-teste.mjs';

const copia = (x) => JSON.parse(JSON.stringify(x));
const exemplo = E.migrar(JSON.parse(readFileSync(new URL('../fixtures/estado-v1-exemplo.json', import.meta.url))).estado);
const treino = (id, extra) => ({ id, data: '2026-12-01', tipos: ['aula'], tecnicaIds: [], editadoEm: '2026-12-01T10:00:00Z', ...extra });

/** Um celular ou computador: progresso próprio, memória própria e a mesma conta. */
function aparelho(servidor, estado, arquivos = {}) {
  const a = {
    estado: copia(estado), arquivos: copia(arquivos), memoria: null, conta: 'ana', antes: null,
    pedir: async (caminho, { method = 'GET', body } = {}) => {
      await a.antes?.(method, caminho);
      const r = await servidor.atender(a.conta, method, caminho, body);
      if (r.status !== 200) throw Object.assign(Error(String(r.status)), { status: r.status });
      return copia(r.dados);
    },
    passar: () => espelhar({
      pedir: a.pedir, obter: () => a.estado,
      receber: (r) => { const antes = JSON.stringify(E.mesclar(a.estado, a.estado)); a.estado = E.mesclar(a.estado, r); return JSON.stringify(a.estado) !== antes; },
      anos: () => Object.keys(a.arquivos), arquivo: async (ano) => a.arquivos[ano] ?? null, guardarArquivo: (ano, l) => { a.arquivos[ano] = l; },
      lembrar: { ler: () => copia(a.memoria), gravar: (x) => { a.memoria = copia(x); } },
    }),
  };
  return a;
}
const ids = (a) => a.estado.treinos.map((t) => t.id).sort();
const mudar = (a, t, quando) => { a.estado = { ...a.estado, treinos: [...a.estado.treinos, t], atualizadoEm: quando }; };
const vazio = { ...copia(exemplo), treinos: [], analises: [], excluidos: {}, atualizadoEm: '2026-12-01T00:00:00Z' };

test('primeiro login leva o histórico inteiro, e o que volta é igual', async () => {
  const s = criarServidor(), a = aparelho(s, exemplo);
  const r = await a.passar();
  assert.ok(r.conferido && !r.recebeu);
  assert.deepEqual([r.treinos, r.analises], [exemplo.treinos.length, exemplo.analises.length]);
  assert.deepEqual(await desempacotar(s.conta('ana').body), exemplo);
  // Sem mudança, a visita seguinte só pergunta a versão.
  s.pedidos.length = 0;
  assert.ok((await a.passar()).conferido);
  assert.deepEqual(s.pedidos, ['GET /me/state/version']);
});

test('aparelho novo recebe tudo, e cada um guarda o que o outro fez sem internet', async () => {
  const s = criarServidor(), celular = aparelho(s, exemplo), tablet = aparelho(s, vazio);
  await celular.passar();
  assert.ok((await tablet.passar()).recebeu);
  assert.deepEqual(ids(tablet), ids(celular));
  mudar(celular, treino('no-celular'), '2027-01-01T10:00:00Z');
  mudar(tablet, treino('no-tablet'), '2027-01-01T11:00:00Z');
  await celular.passar(); await tablet.passar(); await celular.passar();
  assert.deepEqual(ids(tablet), ids(celular));
  assert.ok(ids(celular).includes('no-celular') && ids(celular).includes('no-tablet'));
});

test('dois enviam ao mesmo tempo: o atrasado leva 409, junta e reenvia', async () => {
  const s = criarServidor(), a = aparelho(s, vazio), b = aparelho(s, vazio);
  await a.passar(); await b.passar();
  mudar(a, treino('a'), '2027-01-02T10:00:00Z'); mudar(b, treino('b'), '2027-01-02T10:00:01Z');
  // b já perguntou a versão quando a envia.
  b.antes = async (m) => { if (m === 'PUT') { b.antes = null; await a.passar(); } };
  await b.passar(); await a.passar();
  assert.deepEqual([ids(a), ids(b)], [['a', 'b'], ['a', 'b']]);
});

test('treino apagado em um aparelho não volta pelo servidor', async () => {
  const s = criarServidor(), a = aparelho(s, { ...vazio, treinos: [treino('x')] }), b = aparelho(s, vazio);
  await a.passar(); await b.passar();
  a.estado = { ...a.estado, treinos: [], excluidos: { x: '2027-01-03T10:00:00Z' }, atualizadoEm: '2027-01-03T10:00:00Z' };
  await a.passar(); await b.passar(); await a.passar();
  assert.deepEqual([ids(a), ids(b)], [[], []]);
});

test('anos encerrados vão uma vez, crescem com o outro aparelho e nunca encolhem', async () => {
  const an = (id) => ({ id, data: '2025-03-01', ts: 1, tecnicaId: 'G02', acertos: 4, total: 5 });
  const s = criarServidor(), a = aparelho(s, vazio, { 2025: [an('1'), an('2')] }), b = aparelho(s, vazio, { 2025: [an('2'), an('3')] }), novo = aparelho(s, vazio);
  assert.deepEqual((await a.passar()).arquivos, { 2025: 2 });
  assert.deepEqual((await b.passar()).arquivos, { 2025: 3 });
  assert.deepEqual((await novo.passar()).arquivos, { 2025: 3 });
  assert.equal(novo.arquivos[2025].length, 3);
  assert.deepEqual((await a.passar()).arquivos, { 2025: 3 });
  s.pedidos.length = 0; await a.passar();
  assert.deepEqual(s.pedidos, ['GET /me/state/version']);
  assert.equal(unirPorId([an('1')], [an('1'), null]).length, 1);
});

test('servidor fora do ar não muda nada aqui, e banco vazio recebe tudo de novo', async () => {
  const s = criarServidor(), a = aparelho(s, exemplo), antes = JSON.stringify(a.estado);
  s.derrubar(true);
  await assert.rejects(a.passar(), { status: 503 });
  assert.equal(JSON.stringify(a.estado), antes); assert.equal(a.memoria, null);
  s.derrubar(false); await a.passar();
  Object.assign(s.conta('ana'), { version: 0, body: null });
  await a.passar();
  assert.deepEqual(await desempacotar(s.conta('ana').body), exemplo);
  // Caiu no meio: o envio não fica marcado como feito.
  mudar(a, treino('depois'), '2027-01-04T10:00:00Z');
  a.antes = (m) => { if (m === 'PUT') throw Object.assign(Error('caiu'), {}); };
  await assert.rejects(a.passar()); a.antes = null;
  assert.ok((await a.passar()).conferido);
  assert.ok((await desempacotar(s.conta('ana').body)).treinos.some((t) => t.id === 'depois'));
});

test('só as páginas do Tatame falam com o servidor, e o endereço é o da política', async () => {
  const { SERVIDOR_URL } = await import('../../public/js/nucleo/servidor-config.js');
  const { headers } = JSON.parse(readFileSync(new URL('../../firebase.json', import.meta.url))).hosting;
  const libera = headers.filter((h) => h.headers.some((x) => x.key === 'Content-Security-Policy' && x.value.includes(SERVIDOR_URL))).map((h) => h.source);
  assert.deepEqual(libera, ['/', '/index.html']);
});

test('releitura detecta conteúdo alterado mesmo sem mudar totais', async () => {
  const s = criarServidor(), a = aparelho(s, exemplo);
  await a.passar();
  a.memoria.verificadoEm = 0;
  s.conta('ana').body = JSON.stringify({ ...exemplo, planos: ['divergência'] });
  assert.equal((await a.passar()).conferido, false);
});

test('arquivo apagado no aparelho volta do PostgreSQL mesmo com versão conhecida', async () => {
  const s = criarServidor(), a = aparelho(s, vazio, { 2025: [{id:'x',ts:1}] });
  await a.passar();
  a.arquivos = {};
  assert.ok((await a.passar()).conferido);
  assert.equal(a.arquivos[2025][0].id, 'x');
  a.arquivos[2025][0].ts = 2;
  assert.equal((await a.passar()).conferido, false);
});
