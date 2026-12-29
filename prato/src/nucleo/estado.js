// O que o Prato guarda: perfil, o que você comeu, medidas, água, alimentos seus e refeições prontas.
// Tudo é "coleção de itens com id e editadoEm". Juntar dois aparelhos é ficar, item a item, com a edição mais nova;
// apagar deixa uma marca (excluido), para o item não voltar do outro aparelho.
import { comForma } from '../../../public/js/nucleo/limpar.js';
import { hoje } from '../../../public/js/nucleo/datas.js';

export const CHAVE = 'prato.dados.v1';
export const VERSAO = 1;
export const REFEICOES = [['cafe', 'Café da manhã'], ['lanche1', 'Lanche da manhã'], ['almoco', 'Almoço'], ['lanche2', 'Lanche da tarde'], ['jantar', 'Jantar'], ['ceia', 'Ceia']];
export const nomeRefeicao = (id) => REFEICOES.find((r) => r[0] === id)?.[1] ?? 'Refeição';
export const COLECOES = ['comidas', 'medidas', 'agua', 'alimentos', 'prontas', 'dias'];

const PERFIL = {
  sexo: '', nascimento: '', altura: 0, objetivo: '', ritmo: 'normal', rotina: 'sentado', treinosSemana: 3, minutosTreino: 60, metaPeso: 0,
  condicoes: [], evitar: [], refeicoesDia: 4, gastoMedido: 0, editadoEm: '',
};
export const inicial = () => ({ versao: VERSAO, perfil: { ...PERFIL, condicoes: [], evitar: [] }, comidas: {}, medidas: {}, agua: {}, alimentos: {}, prontas: {}, dias: {}, cardapio: { trocas: {}, editadoEm: '' }, atualizadoEm: '' });

const DATA = /^\d{4}-\d{2}-\d{2}$/, ID = /^[\w.:-]{1,60}$/;
const objeto = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const num = (x, max = 1e5) => (Number.isFinite(+x) ? Math.min(max, Math.max(0, +x)) : 0);
const texto = (x, n = 120) => (typeof x === 'string' ? x.slice(0, n) : '');
const nutri = (x) => ({ kcal: num(x.kcal), p: num(x.p), c: num(x.c), g: num(x.g), fibra: num(x.fibra) });
const REGRAS = {
  comidas: (x) => (DATA.test(x.data) ? { data: x.data, refeicao: REFEICOES.some((r) => r[0] === x.refeicao) ? x.refeicao : 'lanche2', nome: texto(x.nome) || 'Alimento', gramas: num(x.gramas, 5000), ...nutri(x), alimentoId: ID.test(x.alimentoId ?? '') ? x.alimentoId : '', origem: texto(x.origem, 12) } : null),
  medidas: (x) => (DATA.test(x.data) ? { data: x.data, ...Object.fromEntries(['peso', 'cintura', 'pescoco', 'quadril', 'gordura'].filter((k) => num(x[k], 400) > 0).map((k) => [k, num(x[k], 400)])), ...(x.gordura > 0 ? { metodo: texto(x.metodo, 20) } : {}) } : null),
  agua: (x) => ({ ml: num(x.ml, 10000) }),
  alimentos: (x) => ({ nome: texto(x.nome) || 'Alimento meu', porcao: num(x.porcao, 3000) || 100, ...nutri(x), codigo: /^\d{6,14}$/.test(x.codigo ?? '') ? x.codigo : '', fonte: texto(x.fonte, 40) }),
  prontas: (x) => ({ nome: texto(x.nome, 60) || 'Refeição', itens: (Array.isArray(x.itens) ? x.itens : []).filter(objeto).slice(0, 30).map((i) => ({ nome: texto(i.nome), gramas: num(i.gramas, 5000), alimentoId: ID.test(i.alimentoId ?? '') ? i.alimentoId : '', ...nutri(i) })) }),
  dias: (x) => ({ tipo: ['treino', 'descanso'].includes(x.tipo) ? x.tipo : '' }),
};

/** Porta de entrada: vale ao abrir, importar e sincronizar. Nunca falha, nem com arquivo estragado. */
export function limpar(salvo) {
  const base = inicial(), e = objeto(salvo) ? salvo : {};
  const r = { ...base, atualizadoEm: texto(e.atualizadoEm, 30) };
  const p = comForma(objeto(e.perfil) ? e.perfil : {}, PERFIL);
  r.perfil = {
    ...PERFIL, sexo: ['h', 'm'].includes(p.sexo) ? p.sexo : '', nascimento: DATA.test(p.nascimento) ? p.nascimento : '', altura: num(p.altura, 250),
    objetivo: ['perder', 'manter', 'ganhar'].includes(p.objetivo) ? p.objetivo : '', ritmo: ['leve', 'normal', 'firme'].includes(p.ritmo) ? p.ritmo : 'normal',
    rotina: ['sentado', 'misto', 'ativo'].includes(p.rotina) ? p.rotina : 'sentado', treinosSemana: num(p.treinosSemana, 14), minutosTreino: num(p.minutosTreino, 240), metaPeso: num(p.metaPeso, 400),
    condicoes: p.condicoes.filter((x) => typeof x === 'string' && ID.test(x)), evitar: p.evitar.filter((x) => typeof x === 'string' && ID.test(x)),
    refeicoesDia: [3, 4, 5].includes(p.refeicoesDia) ? p.refeicoesDia : 4, gastoMedido: num(p.gastoMedido, 8000), editadoEm: texto(p.editadoEm, 30),
  };
  for (const c of COLECOES) for (const [id, x] of Object.entries(objeto(e[c]) ? e[c] : {})) {
    if (!ID.test(id) || id === '__proto__' || !objeto(x) || (['agua', 'dias'].includes(c) && !DATA.test(id))) continue;
    if (x.excluido) { r[c][id] = { excluido: true, editadoEm: texto(x.editadoEm, 30) }; continue; }
    const v = REGRAS[c](x);
    if (v) r[c][id] = { ...v, editadoEm: texto(x.editadoEm, 30) };
  }
  if (objeto(e.cardapio)) r.cardapio = { trocas: Object.fromEntries(Object.entries(objeto(e.cardapio.trocas) ? e.cardapio.trocas : {}).filter(([k, v]) => ID.test(k) && typeof v === 'string' && ID.test(v))), editadoEm: texto(e.cardapio.editadoEm, 30) };
  return r;
}

const maisNovo = (a, b) => (!a ? b : !b ? a : (b.editadoEm ?? '') > (a.editadoEm ?? '') ? b : a);
/** Junta dois aparelhos: a edição mais nova de cada item. A ordem não importa. */
export function mesclar(a, b) {
  const r = limpar(a), o = limpar(b);
  r.perfil = maisNovo(r.perfil, o.perfil);
  r.cardapio = maisNovo(r.cardapio, o.cardapio);
  for (const c of COLECOES) for (const [id, x] of Object.entries(o[c])) r[c][id] = maisNovo(r[c][id], x);
  r.atualizadoEm = r.atualizadoEm > o.atualizadoEm ? r.atualizadoEm : o.atualizadoEm;
  return r;
}

let estado = inicial(), enviar = () => {};
const ouvintes = new Set();
export const obter = () => estado;
export const aoMudar = (fn) => { ouvintes.add(fn); return () => ouvintes.delete(fn); };
export const aoEnviar = (fn) => { enviar = fn; };
const agora = () => new Date().toISOString();
export const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export function iniciar() {
  try { estado = limpar(JSON.parse(localStorage.getItem(CHAVE) ?? 'null')); } catch { estado = inicial(); }
  // Pede ao navegador para não apagar os dados quando faltar espaço.
  globalThis.navigator?.storage?.persist?.().catch(() => {});
}
function gravar() {
  try { localStorage.setItem(CHAVE, JSON.stringify(estado)); return true; } catch { return false; }
}
/** Falso = não coube no aparelho; a tela avisa. */
export function salvar() {
  estado.atualizadoEm = agora();
  const ok = gravar();
  enviar();
  ouvintes.forEach((f) => f('daqui'));
  return ok;
}
export function receberDeFora(outro) {
  const antes = JSON.stringify(estado), junto = mesclar(estado, outro);
  if (JSON.stringify(junto) === antes) return;
  estado = junto;
  gravar();
  ouvintes.forEach((f) => f('fora'));
}

export function definirPerfil(m) { estado.perfil = limpar({ perfil: { ...estado.perfil, ...m, editadoEm: agora() } }).perfil; return salvar(); }
export function trocarNoCardapio(chave, valor) {
  const t = { ...estado.cardapio.trocas };
  if (valor) t[chave] = valor; else delete t[chave];
  estado.cardapio = { trocas: t, editadoEm: agora() };
  return salvar();
}
export function limparTrocas() { estado.cardapio = { trocas: {}, editadoEm: agora() }; return salvar(); }

/** Grava um item em uma coleção; devolve o id. */
export function guardar(colecao, item, id = item.id ?? novoId()) {
  const v = REGRAS[colecao](item);
  if (!v) throw Error('dado inválido');
  estado[colecao][id] = { ...v, editadoEm: agora() };
  salvar();
  return id;
}
/** Vários de uma vez, com um salvamento só. */
export function guardarVarios(colecao, itens) {
  const ids = itens.map((x) => { const v = REGRAS[colecao](x), id = novoId(); if (v) estado[colecao][id] = { ...v, editadoEm: agora() }; return v ? id : null; }).filter(Boolean);
  salvar();
  return ids;
}
export function excluir(colecao, ids) {
  for (const id of [].concat(ids)) if (estado[colecao][id]) estado[colecao][id] = { excluido: true, editadoEm: agora() };
  salvar();
}

// ---------- leituras ----------
export const lista = (colecao, e = estado) => Object.entries(e[colecao]).filter(([, x]) => !x.excluido).map(([id, x]) => ({ id, ...x }));
export const comidasDoDia = (data = hoje(), e = estado) => lista('comidas', e).filter((x) => x.data === data).sort((a, b) => (a.id < b.id ? -1 : 1));
export const somar = (itens) => itens.reduce((s, x) => ({ kcal: s.kcal + x.kcal, p: s.p + x.p, c: s.c + x.c, g: s.g + x.g, fibra: s.fibra + x.fibra }), { kcal: 0, p: 0, c: 0, g: 0, fibra: 0 });
/** Medidas por data, uma linha por dia (junta peso e fita do mesmo dia). */
export function medidas(e = estado) {
  const dias = new Map();
  for (const m of lista('medidas', e).sort((a, b) => ((a.editadoEm ?? '') < (b.editadoEm ?? '') ? -1 : 1))) { const { id, editadoEm, ...v } = m; dias.set(m.data, { ...dias.get(m.data), ...v }); }
  return [...dias.values()].sort((a, b) => (a.data < b.data ? -1 : 1));
}
export const ultima = (campo, e = estado) => medidas(e).filter((m) => m[campo] > 0).at(-1) ?? null;
export const aguaDoDia = (data = hoje(), e = estado) => (e.agua[data]?.excluido ? 0 : e.agua[data]?.ml ?? 0);
export const beber = (ml, data = hoje()) => guardar('agua', { ml: Math.max(0, aguaDoDia(data) + ml) }, data);

/** Guarda peso ou fita de um dia: uma medida por dia, que se completa. */
export function medir(data, campos) {
  const doDia = lista('medidas').find((m) => m.data === data);
  return guardar('medidas', { ...doDia, ...campos, data }, doDia?.id ?? `m${data}`);
}

export const exportar = () => JSON.stringify({ app: 'prato', exportadoEm: agora(), estado }, null, 1);
/** Importar junta com o que já existe: nada daqui se perde. */
export function importar(texto) {
  let d;
  try { d = JSON.parse(texto); } catch { throw Error('Este arquivo não é um backup do Prato.'); }
  if (d?.app !== 'prato' || !objeto(d.estado)) throw Error('Este arquivo não é um backup do Prato.');
  estado = mesclar(estado, d.estado);
  salvar();
}
