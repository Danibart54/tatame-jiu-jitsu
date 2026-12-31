import test from 'node:test';
import assert from 'node:assert/strict';
import { integrar, prioridades, fontesVerificadas } from '../videos/integrada.mjs';
import { versaoPergunta } from '../videos/evidencia.mjs';
import { escolher } from '../videos/prova-cega.mjs';

const agora = Date.UTC(2026, 5, 1),
  youtube_id = 'abcdefghijk';
const trecho = { tecnica_id: 'A01', inicio_seg: 1, fim_seg: 10, evidencia: 'Controle lateral' };
const criterios = {
  compatibilidade: 100,
  clareza: 100,
  explicacao: 100,
  detalhes: 100,
  seguranca: 60,
  audio: 100,
};
const video = {
  youtube_id,
  tecnicas: [{ id: 'A01' }, { id: 'A02' }],
  trechos: [trecho],
  status: 'analisado',
  disponivel: true,
  verificado: new Date(agora).toISOString(),
  qualidade: { A01: { criterios }, A02: { criterios } },
};
const p = {
  id: 'A01-Q1',
  tipo: 'objetivo',
  enunciado: 'Qual o primeiro passo?',
  alternativas: ['a', 'b', 'c', 'd'],
  correta: 0,
};
const t = { id: 'A01', bloco: 1, videos: [{ youtube_id }], perguntas: [p] };
function avaliar(q = p, extra = {}) {
  const item = { tecnica_id: t.id, pergunta_id: q.id, enunciado: q.enunciado };
  return integrar({
    agora,
    tecnicas: [{ ...t, perguntas: [q] }],
    lista: [video],
    analises: { [youtube_id]: { status: 'aprovado', trechos: [trecho] } },
    pedagogia: [{ ...item, prioridade: 'sem_alertas' }],
    quizzes: [{ ...item, status: 'geral' }],
    ...extra,
  });
}
test('Uma fonte compartilhada exige demonstração por técnica e a segurança limita a faixa', () => {
  const r = avaliar(p, { tecnicas: [t, { ...t, id: 'A02', perguntas: [] }] });
  assert.equal(r.videos.length, 1);
  assert.deepEqual(
    r.vinculos.map((x) => [x.faixa, x.nota]),
    [
      ['alternativa', 96],
      ['sem_nota', null],
    ],
  );
  assert.equal(avaliar(p, { lista: [{ ...video, status: 'rejeitado' }] }).vinculos[0].nota, null);
});
test('Consulta vencida não sustenta nota nem parecer', () => {
  const depois = agora + 8 * 86400000;
  assert.deepEqual(fontesVerificadas([video], {}, depois), []);
  assert.equal(avaliar(p, { agora: depois }).vinculos[0].nota, null);
});
test('O fim do recorte é exclusivo e a aprovação vale só na técnica indicada', () => {
  const q = { ...p, tipo: 'video', youtube_id, timestamp_seg: 1 };
  assert.equal(avaliar(q).perguntas[0].acao, 'trocar_fonte');
  assert.equal(avaliar({ ...q, timestamp_seg: 10 }).perguntas[0].acao, 'corrigir_vinculo');
  assert.equal(
    avaliar(q, {
      analises: { [youtube_id]: { status: 'aprovado', trechos: [{ ...trecho, tecnica_id: 'A02' }] } },
    }).perguntas[0].acao,
    'corrigir_vinculo',
  );
});
test('Uma resposta conferida não elimina divergência e edição invalida a prova', () => {
  const provas = { [p.id]: { versao: versaoPergunta(t.id, p), estado: 'confere' } };
  const r = avaliar(p, {
    provas,
    quizzes: [{ tecnica_id: t.id, pergunta_id: p.id, enunciado: p.enunciado, status: 'contraditoria' }],
  });
  assert.equal(r.perguntas[0].acao, 'conflito');
  assert.equal(r.perguntas[0].vinculo, 'sem_recorte');
  assert.equal(avaliar({ ...p, correta: 1 }, { provas }).perguntas[0].prova, 'desatualizada');
  assert.throws(() => avaliar(p, { pedagogia: [] }), /fora de ordem/);
});
test('A fila mantém selos e limites, prioriza conflitos dentro do grupo e evita repetir versões', () => {
  const fila = prioridades([{ pergunta_id: p.id, acao: 'conflito' }]);
  const outro = { ...t, id: 'A02', perguntas: [{ ...p, id: 'A02-Q1' }] };
  assert.equal(escolher([outro, t], {}, new Set(), 1, fila)[0].p.id, p.id);
  assert.equal(escolher([t, outro], {}, new Set(['A02']), 1, fila)[0].p.id, 'A02-Q1');
  assert.equal(
    escolher([t], { [p.id]: { versao: versaoPergunta(t.id, p), estado: 'confere' } }, new Set(), 1, fila).length,
    0,
  );
  assert.equal(
    escolher(
      [{ ...t, perguntas: Array.from({ length: 70 }, (_, i) => ({ ...p, id: String(i) })) }],
      {},
      new Set(),
      100,
    ).length,
    64,
  );
});
