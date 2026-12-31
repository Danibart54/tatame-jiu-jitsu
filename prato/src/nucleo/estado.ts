import {idRegistro,validarRegistro,type Grupo,separar} from '../regras/registros.ts';
import { chaveLocal } from './privacidade.ts';
// O que o Prato guarda: perfil, o que você comeu, medidas, água, alimentos seus e refeições prontas.
// Tudo é "coleção de itens com id e editadoEm". Juntar dois aparelhos é ficar, item a item, com a edição mais nova;
// apagar deixa uma marca (excluido), para o item não voltar do outro aparelho.
import { comForma } from '../../../public/js/nucleo/limpar.js';
import { ATIVIDADES, nivelDe } from '../regras/cardio.ts';
import { PONTOS } from '../regras/rever.ts';
import type { AlimentoMeu, Apagado, Atividade, Cardio, Colecao, Colecoes, Comida, ComId, Dia, Editado, Estado, Guardado, Medida, NivelCardio, Nutrientes, Perfil, PontoRevisto, Pronta, RefeicaoId, Revisao, TipoDia } from '../tipos.ts';
import { hoje } from '../../../public/js/nucleo/datas.js';

import { receita } from '../regras/nutricao.ts';
export const CHAVE = chaveLocal('prato.dados.v1');
export const VERSAO = 1;
export const REFEICOES: [RefeicaoId, string][] = [['cafe', 'Café da manhã'], ['lanche1', 'Lanche da manhã'], ['almoco', 'Almoço'], ['lanche2', 'Lanche da tarde'], ['jantar', 'Jantar'], ['ceia', 'Ceia']];
export const nomeRefeicao = (id: string) => REFEICOES.find((r) => r[0] === id)?.[1] ?? 'Refeição';
export const COLECOES: Colecao[] = ['comidas', 'medidas', 'agua', 'alimentos', 'prontas', 'dias', 'cardios', 'revisoes', 'metas', 'compras', 'temporada'];

const PERFIL: Perfil = {
  sexo: '', nascimento: '', altura: 0, objetivo: '', ritmo: 'normal', rotina: 'sentado', treinosSemana: 3, minutosTreino: 60, metaPeso: 0,
  condicoes: [], evitar: [], refeicoesDia: 4, gastoMedido: 0, metaCardio: 0, jeito: [], variacao: 0, diasTreino: [], horaTreino: '', horasDia: {}, dispensadas: [], editadoEm: '',
};
export const inicial = (): Estado => ({ versao: VERSAO, perfil: { ...PERFIL, condicoes: [], evitar: [], jeito: [], diasTreino: [], horasDia: {}, dispensadas: [] }, comidas: {}, medidas: {}, agua: {}, alimentos: {}, prontas: {}, dias: {}, metas: {}, cardios: {}, revisoes: {}, compras: {}, temporada: {}, cardapio: { trocas: {}, editadoEm: '' }, atualizadoEm: '' });

const HORA_CERTA = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATA = /^\d{4}-\d{2}-\d{2}$/, ID = /^[\w.:-]{1,60}$/;
type Solto = Record<string, unknown>;
const objeto = (x: unknown): x is Solto => !!x && typeof x === 'object' && !Array.isArray(x);
const num = (x: unknown, max = 1e5) => (Number.isFinite(Number(x)) ? Math.min(max, Math.max(0, Number(x))) : 0);
const idOu = (x: unknown) => (typeof x === 'string' && ID.test(x) ? x : '');
const ehDia = (x: unknown): x is Dia => typeof x === 'string' && DATA.test(x);
const texto = (x: unknown, n = 120) => (typeof x === 'string' ? x.slice(0, n) : '');
const nutri = (x: Solto): Nutrientes => ({ kcal: num(x.kcal), p: num(x.p), c: num(x.c), g: num(x.g), fibra: num(x.fibra) });
const REGRAS: { [C in Colecao]: (x: Solto) => Colecoes[C] | null } = {
  comidas: (x): Comida | null => (ehDia(x.data) ? { data: x.data, refeicao: REFEICOES.find((r) => r[0] === x.refeicao)?.[0] ?? 'lanche2', nome: texto(x.nome) || 'Alimento', gramas: num(x.gramas, 5000), ...nutri(x), alimentoId: idOu(x.alimentoId), origem: texto(x.origem, 12), ...(x.estimada === true ? {estimada:true} : {}) } : null),
  medidas: (x): Medida | null => (ehDia(x.data) ? { data: x.data, ...Object.fromEntries(['peso', 'cintura', 'pescoco', 'quadril', 'gordura'].filter((k) => num(x[k], 400) > 0).map((k) => [k, num(x[k], 400)])), ...(num(x.gordura) > 0 ? { metodo: texto(x.metodo, 20) } : {}) } : null),
  metas: (x) => {
    const objetivo = (['perder','manter','ganhar'] as const).find(o=>o===x.objetivo);
    if (!objetivo || !num(x.kcal) || (x.tipo !== 'treino' && x.tipo !== 'descanso')) return null;
    return { ...(num(x.gasto)?{gasto:num(x.gasto)}:{}), kcal:num(x.kcal), p:num(x.p), c:num(x.c), g:num(x.g), fibra:num(x.fibra), agua:num(x.agua), cardio:num(x.cardio), peso:num(x.peso), tipo:x.tipo, objetivo };
  },
  agua: (x) => ({ ml: num(x.ml, 10000) }),
  alimentos: (x): AlimentoMeu | null => {
    if (objeto(x.preparo)) {
      const { ingredientes, rendimento, porcoes } = x.preparo;
      if (!Array.isArray(ingredientes) || !ingredientes.every(objeto)) return null;
      return receita(texto(x.nome), ingredientes.map(i=>({nome:texto(i.nome), alimentoId:idOu(i.alimentoId), gramas:num(i.gramas), ...nutri(i)})), Number(rendimento), Number(porcoes));
    }
    return { nome: texto(x.nome) || 'Alimento meu', porcao: num(x.porcao, 3000) || 100, ...nutri(x), codigo: typeof x.codigo === 'string' && /^\d{6,14}$/.test(x.codigo) ? x.codigo : '', fonte: texto(x.fonte, 40) };
  },
  prontas: (x): Pronta => ({ nome: texto(x.nome, 60) || 'Refeição', itens: (Array.isArray(x.itens) ? x.itens : []).filter(objeto).slice(0, 30).map((i) => ({ nome: texto(i.nome), gramas: num(i.gramas, 5000), alimentoId: idOu(i.alimentoId), ...nutri(i) })) }),
  temporada: validarRegistro,
  compras: (x) => ({ marcados: (Array.isArray(x.marcados) ? x.marcados : []).filter((m): m is string => typeof m === 'string').slice(0, 200).map((m) => texto(m, 80)) }),
  dias: (x) => ({ tipo: (['treino', 'descanso'] as const).find((t) => t === x.tipo) ?? ('' as TipoDia | '') }),
  revisoes: (x): Revisao | null => { const l = (y: unknown) => (Array.isArray(y) ? y : []); return ehDia(x.data) ? { data: x.data, pontos: (Object.keys(PONTOS) as PontoRevisto[]).filter((k) => l(x.pontos).includes(k)), texto: texto(x.texto, 400), mudancas: l(x.mudancas).filter((m) => typeof m === 'string').slice(0, 12).map((m) => texto(m, 80)) } : null; },
  cardios: (x): Cardio | null => { const a = (Object.keys(ATIVIDADES) as Atividade[]).find((k) => k === x.atividade), minutos = Math.round(num(x.minutos, 600)); return ehDia(x.data) && a && minutos ? { data: x.data, atividade: a, nivel: nivelDe(a, x.nivel as NivelCardio)[0], minutos, kcal: Math.round(num(x.kcal, 8000)) } : null; },
};

/** Porta de entrada: vale ao abrir, importar e sincronizar. Nunca falha, nem com arquivo estragado. */
export function limpar(salvo: unknown): Estado {
  const base = inicial(), e: Solto = objeto(salvo) ? salvo : {};
  const r = { ...base, atualizadoEm: texto(e.atualizadoEm, 30) };
  const p = comForma(objeto(e.perfil) ? e.perfil : {}, PERFIL);
  r.perfil = {
    ...PERFIL, sexo: ['h', 'm'].includes(p.sexo) ? p.sexo : '', nascimento: DATA.test(p.nascimento) ? p.nascimento : '', altura: num(p.altura, 250),
    objetivo: ['perder', 'manter', 'ganhar'].includes(p.objetivo) ? p.objetivo : '', ritmo: ['leve', 'normal', 'firme'].includes(p.ritmo) ? p.ritmo : 'normal',
    rotina: ['sentado', 'misto', 'ativo'].includes(p.rotina) ? p.rotina : 'sentado', treinosSemana: num(p.treinosSemana, 14), minutosTreino: num(p.minutosTreino, 240), metaPeso: num(p.metaPeso, 400),
    condicoes: p.condicoes.filter((x: unknown) => typeof x === 'string' && ID.test(x)), evitar: p.evitar.filter((x: unknown) => typeof x === 'string' && ID.test(x)),
    refeicoesDia: [3, 4, 5].includes(p.refeicoesDia) ? p.refeicoesDia : 4, gastoMedido: num(p.gastoMedido, 8000), metaCardio: Math.round(num(p.metaCardio, 1000)), jeito: ['volume', 'poucas', 'conta'].filter((j) => p.jeito.includes(j)), variacao: Math.round(num(p.variacao, 999)), diasTreino: [0, 1, 2, 3, 4, 5, 6].filter((d) => p.diasTreino.includes(d)), horaTreino: HORA_CERTA.test(p.horaTreino) ? p.horaTreino : '',
    dispensadas: p.dispensadas.filter((x: unknown) => typeof x === 'string' && /^[\w:+.-]{3,300}$/.test(x)).slice(-40),
    horasDia: Object.fromEntries(Object.entries(objeto(e.perfil) && objeto(e.perfil.horasDia) ? e.perfil.horasDia : {}).filter((x): x is [string, string] => /^[0-6]$/.test(x[0]) && typeof x[1] === 'string' && HORA_CERTA.test(x[1]))), editadoEm: texto(p.editadoEm, 30),
  };
  for (const c of COLECOES) for (const [id, x] of Object.entries(objeto(e[c]) ? e[c] as Solto : {})) {
    if (!(c==='temporada'?/^[a-z]+:[0-9a-f]{2,1440}$/.test(id):ID.test(id)) || id === '__proto__' || !objeto(x) || (['agua', 'dias', 'metas'].includes(c) && !DATA.test(id))) continue;
    const alvo = r[c] as Record<string, Guardado<Colecoes[Colecao]>>;
    if (x.excluido) { alvo[id] = { excluido: true, editadoEm: texto(x.editadoEm, 30) }; continue; }
    if(c==='temporada'){
      const item=validarRegistro(x)
      if(item&&id===idRegistro(item.grupo,item.chave))r.temporada[id]={...item,editadoEm:texto(x.editadoEm,30)}
      continue
    }
    const v = REGRAS[c](x);
    if (v) alvo[id] = { ...v, editadoEm: texto(x.editadoEm, 30) };
  }
  if (objeto(e.cardapio)) r.cardapio = { trocas: Object.fromEntries(Object.entries(objeto(e.cardapio.trocas) ? e.cardapio.trocas : {}).filter((x): x is [string, string] => ID.test(x[0]) && !!idOu(x[1]))), editadoEm: texto(e.cardapio.editadoEm, 30) };
  return r;
}

const maisNovo = <T extends { editadoEm: string }>(a: T | undefined, b: T): T => (!a ? b : (b.editadoEm ?? '') > (a.editadoEm ?? '') ? b : a);
/** Junta dois aparelhos: a edição mais nova de cada item. A ordem não importa. */
export function mesclar(a: unknown, b: unknown): Estado {
  const r = limpar(a), o = limpar(b);
  r.perfil = maisNovo(r.perfil, o.perfil);
  r.cardapio = maisNovo(r.cardapio, o.cardapio);
  for (const c of COLECOES) { const alvo = r[c] as Record<string, Guardado<Colecoes[Colecao]>>; for (const [id, x] of Object.entries(o[c])) alvo[id] = maisNovo(alvo[id], x); }
  r.atualizadoEm = r.atualizadoEm > o.atualizadoEm ? r.atualizadoEm : o.atualizadoEm;
  return r;
}

let estado = inicial(), enviar: () => void = () => {};
type Origem = 'daqui' | 'fora';
const ouvintes = new Set<(de: Origem) => void>();
export const obter = () => estado;
export const aoMudar = (fn: (de: Origem) => void) => { ouvintes.add(fn); return () => { ouvintes.delete(fn); }; };
export const aoEnviar = (fn: () => void) => { enviar = fn; };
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
export function receberDeFora(outro: unknown) {
  const antes = JSON.stringify(estado), junto = mesclar(estado, outro);
  if (JSON.stringify(junto) === antes) return;
  estado = junto;
  gravar();
  ouvintes.forEach((f) => f('fora'));
}

export function definirPerfil(m: Partial<Perfil>) { estado.perfil = limpar({ perfil: { ...estado.perfil, ...m, editadoEm: agora() } }).perfil; return salvar(); }
export function trocarNoCardapio(chave: string, valor: string) {
  const t = { ...estado.cardapio.trocas };
  if (valor) t[chave] = valor; else delete t[chave];
  estado.cardapio = { trocas: t, editadoEm: agora() };
  return salvar();
}
export function limparTrocas() { estado.cardapio = { trocas: {}, editadoEm: agora() }; return salvar(); }

/** Grava um item em uma coleção; devolve o id. */
export function guardar<C extends Colecao>(colecao: C, item: Partial<Colecoes[C]>, id: string = novoId()) {
  const v = REGRAS[colecao](item as Solto);
  if (!v) throw Error('dado inválido');
  (estado[colecao] as Record<string, Guardado<Colecoes[C]>>)[id] = { ...v, editadoEm: agora() };
  salvar();
  return id;
}
export function duplicado(itens: Partial<Comida>[], e = estado, agoraMs = Date.now()) {
  if (!itens.length) return false;
  const recentes = lista('comidas', e).filter(x => Math.abs(agoraMs - Date.parse(x.editadoEm)) < 120000);
  return itens.every(i => {
    const pos = recentes.findIndex(x => x.data === i.data && x.refeicao === i.refeicao && x.nome === i.nome && x.gramas === i.gramas && x.kcal === i.kcal);
    if (pos < 0) return false;
    recentes.splice(pos,1);
    return true;
  });
}
/** Vários de uma vez, com um salvamento só. */
export function guardarVarios<C extends Colecao>(colecao: C, itens: Partial<Colecoes[C]>[]): string[] {
  if (!itens.length) return [];
  if (colecao === 'comidas' && duplicado(itens as Partial<Comida>[]) && typeof confirm === 'function' &&
      !confirm('Essa porção já entrou nesta refeição nos últimos 2 minutos. Registrar de novo?')) return [];
  const ids = itens.map((x) => { const v = REGRAS[colecao](x as Solto), id = novoId(); if (v) (estado[colecao] as Record<string, Guardado<Colecoes[C]>>)[id] = { ...v, editadoEm: agora() }; return v ? id : ''; }).filter(Boolean);
  salvar();
  return ids;
}
export function excluir(colecao: Colecao, ids: string | string[]) {
  for (const id of [ids].flat()) if (estado[colecao][id]) estado[colecao][id] = { excluido: true, editadoEm: agora() };
  salvar();
}

// ---------- leituras ----------
const vivo = <T,>(x: Guardado<T>): x is T & Editado => !(x as Apagado).excluido;
export const lista = <C extends Colecao>(colecao: C, e: Estado = estado): ComId<Colecoes[C]>[] => Object.entries(e[colecao] as Record<string, Guardado<Colecoes[C]>>).flatMap(([id, x]) => (vivo(x) ? [{ id, ...x }] : []));
export const comidasDoDia = (data = hoje(), e = estado) => lista('comidas', e).filter((x) => x.data === data).sort((a, b) => (a.id < b.id ? -1 : 1));
export const somar = (itens: Nutrientes[]): Nutrientes => itens.reduce((s, x) => ({ kcal: s.kcal + x.kcal, p: s.p + x.p, c: s.c + x.c, g: s.g + x.g, fibra: s.fibra + x.fibra }), { kcal: 0, p: 0, c: 0, g: 0, fibra: 0 });
export type CampoMedida = 'peso' | 'cintura' | 'pescoco' | 'quadril' | 'gordura';
/** Medidas por data, uma linha por dia (junta peso e fita do mesmo dia). */
export function medidas(e = estado): Medida[] {
  const dias = new Map<Dia, Medida>();
  for (const m of lista('medidas', e).sort((a, b) => ((a.editadoEm ?? '') < (b.editadoEm ?? '') ? -1 : 1))) { const { id: _id, editadoEm: _em, ...v } = m; dias.set(m.data, { ...dias.get(m.data), ...v }); }
  return [...dias.values()].sort((a, b) => (a.data < b.data ? -1 : 1));
}
export const ultima = <K extends CampoMedida>(campo: K, e = estado) => (medidas(e).filter((m) => (m[campo] ?? 0) > 0).at(-1) ?? null) as (Medida & Record<K, number>) | null;
export const aguaDoDia = (data = hoje(), e = estado) => { const x = e.agua[data]; return x && vivo(x) ? x.ml : 0; };
export const cardiosDoDia = (data = hoje(), e = estado) => lista('cardios', e).filter((c) => c.data === data).sort((a, b) => (a.id < b.id ? -1 : 1));
export const beber = (ml: number, data = hoje()) => guardar('agua', { ml: Math.max(0, aguaDoDia(data) + ml) }, data);

/** Guarda peso ou fita de um dia: uma medida por dia, que se completa. */
export function medir(data: Dia, campos: Partial<Medida>) {
  const doDia = lista('medidas').find((m) => m.data === data);
  return guardar('medidas', { ...doDia, ...campos, data }, doDia?.id ?? `m${data}`);
}

export const exportar = () => JSON.stringify({ app: 'prato', exportadoEm: agora(), estado }, null, 1);
/** Importar junta com o que já existe: nada daqui se perde. */
export function conferirCopia(texto: string) {
  let d: Solto;
  try { d = JSON.parse(texto); } catch { throw Error('Este arquivo não é um backup do Prato.'); }
  if (d?.app !== 'prato' || !objeto(d.estado)) throw Error('Este arquivo não é um backup do Prato.');
  return d.estado;
}
export function importar(texto: string) {
  estado = mesclar(estado, conferirCopia(texto));
  salvar();
}

// Somente os itens alterados ganham uma nova data. Ausências explícitas deixam tombstones.
export function guardarRegistros(grupo:Grupo,valor:unknown,importar=false){
const antes=estado.temporada,novo={...antes}
const itens=separar(grupo,valor)
const presentes=new Set<string>()
const editar=(id:string)=>new Date(Math.max(Date.now(),(Date.parse(antes[id]?.editadoEm)||0)+1)).toISOString()
for(const item of itens){
const id=idRegistro(grupo,item.chave),x=antes[id]
presentes.add(id)
if(x&&(importar||(!('excluido' in x)&&JSON.stringify(x.valor)===JSON.stringify(item.valor))))continue
novo[id]={...item,editadoEm:editar(id)}
}
if(!importar)for(const [id,x] of Object.entries(antes)){
if(!('excluido' in x)&&x.grupo===grupo&&!presentes.has(id))novo[id]={excluido:true,editadoEm:editar(id)}
}
estado.temporada=novo
return salvar()
}
