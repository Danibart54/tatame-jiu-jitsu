// Conversão única (2026-12-16, ADR 005): tools/fonte/*.mjs -> data/tecnicas/<id>.json + data/trilhas-sequencia.json.
// Guardado em tools/fonte-congelada/ só como histórico; não precisa ser rodado de novo.
// Uso (rodado da raiz, quando a fonte ainda estava em tools/fonte): node converter-para-data.mjs <raiz> <pasta da fonte>
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [raiz, pastaFonte] = process.argv.slice(2);
const imp = (f) => import(pathToFileURL(join(pastaFonte, f)).href);
const ARQ = {
  'bloco-01-03.mjs': ['fundamentos', 'defesa', 'saidas'],
  'bloco-04-06.mjs': ['raspagens', 'ataquesGuarda', 'passagem'],
  'bloco-07-08.mjs': ['laterais', 'montada'],
  'bloco-09-10.mjs': ['costas', 'quedas'],
  'evolucao.mjs': ['guardasModernas', 'raspagensAvancadas', 'passagensAvancadas', 'chavesPerna', 'costasAvancadas', 'finalizacoesAvancadas'],
  'nogi.mjs': ['nogiEmPe', 'nogiChao'],
};
const ORDEM = ['fundamentos', 'defesa', 'saidas', 'raspagens', 'ataquesGuarda', 'passagem', 'laterais', 'montada', 'costas', 'quedas',
  'guardasModernas', 'raspagensAvancadas', 'passagensAvancadas', 'chavesPerna', 'costasAvancadas', 'finalizacoesAvancadas', 'nogiEmPe', 'nogiChao'];
const listas = {}, arqDaLista = {};
for (const [arq, nomes] of Object.entries(ARQ)) {
  const m = await imp(arq);
  for (const n of nomes) { listas[n] = m[n]; arqDaLista[n] = arq; }
}
const revisoes = new Map();
for (const arq of ['revisoes-04-06.mjs', 'revisoes-07-08.mjs', 'revisoes-09-10.mjs']) {
  for (const t of (await imp(arq)).revisoes) revisoes.set(t.id, { t, arq });
}
const DESTINO = 'tools/fonte-congelada/';
const pub = JSON.parse(readFileSync(join(raiz, 'public/data/tecnicas.json'), 'utf8'));
const modalidadePublicada = new Map(pub.tecnicas.map((t) => [t.id, t.modalidade]));
const redir = Object.fromEntries(JSON.parse(readFileSync(join(raiz, 'data/ids_redirecionados.json'), 'utf8')).map((r) => [r.id_antigo, r.id_atual]));
const atual = (id) => redir[id] ?? id;

const todas = [];
ORDEM.forEach((n, i) => {
  for (const t of listas[n]) {
    const rev = revisoes.get(t.id);
    todas.push({ t: rev ? rev.t : t, bloco: i + 1, origem: DESTINO + (rev ? rev.arq : arqDaLista[n]) });
  }
});
const porId = new Map(todas.map((x) => [x.t.id, x]));
let n = 0;
for (const { t, bloco, origem } of todas) {
  if (redir[t.id]) continue; // a técnica que sai não vira arquivo: as conexões dela vão para a que fica
  let cx = [...t.conexoes];
  for (const [antigo, novo] of Object.entries(redir)) if (novo === t.id && porId.has(antigo)) cx = [...cx, ...porId.get(antigo).t.conexoes];
  cx = [...new Set(cx.map(atual))].filter((c) => c !== t.id);
  const mod = t.modalidade ?? modalidadePublicada.get(t.id);
  if (!mod) throw new Error(`sem modalidade publicada: ${t.id}`);
  const saida = {
    id: t.id,
    nome: t.nome,
    bloco,
    nivel: t.nivel,
    modalidade: mod,
    obrigatoria: !!t.obrigatoria,
    posicao_partida: t.posicao_partida,
    posicao_chegada: t.posicao_chegada,
    objetivo_tipo: t.objetivo_tipo,
    objetivo: t.objetivo,
    prerequisito: t.prerequisito,
    passos: t.passos,
    pontos_atencao: t.pontos_atencao,
    erro_comum: t.erro_comum,
    principios: t.principios.map((id, i) => ({ id, principal: i === 0 })),
    reacao_parceiro: t.reacao_parceiro,
    continuacao: t.continuacao,
    conexoes: cx,
    videos: t.videos.map((v) => ({ ...v, legado: true })),
    ...(t.seguranca !== undefined ? { seguranca: t.seguranca } : {}),
    origem,
  };
  const arq = join(raiz, 'data/tecnicas', `${t.id}.json`);
  if (existsSync(arq)) throw new Error(`já existe: ${arq}`);
  writeFileSync(arq, JSON.stringify(saida, null, 2) + '\n');
  n++;
}
const tr = await imp('trilhas.mjs');
const trilhas = [
  ...tr.trilhasSequencia.map((t) => ({ ...t, fase: 'exame' })),
  ...tr.trilhasEvolucao.map((t) => ({ ...t, fase: 'evolucao' })),
  ...tr.trilhasNogi.map((t) => ({ ...t, fase: 'nogi' })),
].map(({ id, nome, descricao, fase, ids }) => ({ id, nome, descricao, fase, ids }));
writeFileSync(join(raiz, 'data/trilhas-sequencia.json'), JSON.stringify(trilhas, null, 2) + '\n');
console.log(`${n} técnicas e ${trilhas.length} trilhas convertidas.`);
