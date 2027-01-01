// Ciclo de duas semanas: um tema, seis técnicas, dois dias em cada uma e dois para rever.
// Entra no foco do dia depois do plano escolhido e do golpe sofrido. Não muda meta, revisões nem domínio.
import { descansa } from './descanso.js';
import { serveNoFoco } from '../nucleo/dados.js';
import { diferencaDias, somarDias } from '../nucleo/datas.js';
import { finalizacoesSofridas } from './rolas.js';

export const DIAS = 14, TECNICAS = 6;
export const TEMAS = [
  { id: 'saidas', nome: 'Saídas de baixo', blocos: [3, 24] }, { id: 'raspagem', nome: 'Raspagens', blocos: [4, 12, 19] }, { id: 'guarda', nome: 'Ataques da guarda', blocos: [5, 11] },
  { id: 'passagem', nome: 'Passagem de guarda', blocos: [6, 13, 20] }, { id: 'controle', nome: '100 kg e montada', blocos: [7, 8] }, { id: 'costas', nome: 'Pegada pelas costas', blocos: [9, 15] },
  { id: 'quedas', nome: 'Quedas', blocos: [10, 22] }, { id: 'defesa', nome: 'Defesas', blocos: [2, 23, 25] }, { id: 'pernas', nome: 'Chaves de perna', blocos: [14, 21] }, { id: 'nogi', nome: 'Sem kimono', blocos: [17, 18] },
];
export const temaDe = (id) => TEMAS.find((t) => t.id === id);
const data10 = /^\d{4}-\d{2}-\d{2}$/;

/** Seis técnicas do tema: primeiro as obrigatórias e as que faltam, das mais simples às mais difíceis. */
export function montarCiclo(estado, tecnicas, temaId) {
  const tema = temaDe(temaId);
  if (!tema) return [];
  const p = (t) => estado.progresso?.[t.id] ?? {}, peso = (t) => (p(t).dominada ? 2 : 0) + (t.obrigatoria ? -1 : 0);
  return tecnicas.filter((t) => tema.blocos.includes(t.bloco) && serveNoFoco(t, estado.config?.foco))
    .sort((a, b) => peso(a) - peso(b) || tema.blocos.indexOf(a.bloco) - tema.blocos.indexOf(b.bloco) || a.nivel - b.nivel || a.id.localeCompare(b.id)).slice(0, TECNICAS).map((t) => t.id);
}
/** O que foi feito com cada técnica entre dois dias: passou no quiz (ou passou há menos de 30 dias), foi tentada e saiu no treino. */
function andamento(estado, ids, desde, ate) {
  const dentro = (x) => x.data >= desde && x.data <= ate, treinos = (estado.treinos ?? []).filter(dentro), analises = (estado.analises ?? []).filter(dentro);
  return ids.map((id) => {
    const saiu = treinos.filter((t) => (t.placar?.eu ?? []).some((x) => x.tecnicaId === id) || (t.plano?.tecnicaId === id && t.plano.testou === 'saiu')).length;
    return { id, quiz: analises.some((a) => a.tecnicaId === id && a.aprovada) || descansa(estado.progresso?.[id], ate), saiu,
      treino: saiu > 0 || treinos.some((t) => (t.tecnicaIds ?? []).includes(id) || (t.naoFuncionouIds ?? []).includes(id) || (t.plano?.tecnicaId === id && ['quase', 'nao'].includes(t.plano.testou))) };
  });
}
/** A técnica do dia; se ela já passou no quiz e foi ao treino, a vez é da próxima que falta. */
const daVez = (itens, i) => ([itens[i], ...itens.slice(i + 1), ...itens.slice(0, i)].find((x) => x && !(x.quiz && x.treino)) ?? itens[i] ?? itens.at(-1)).id;
/** O ciclo salvo, se ainda vale naquele dia: { tema, desde, ate, dia, ids, idDeHoje, revendo, itens }. */
export function cicloAtivo(estado, tecnicas, data) {
  const c = estado.config?.ciclo, tema = temaDe(c?.tema);
  if (!tema || !data10.test(c.desde ?? '') || !Array.isArray(c.ids)) return null;
  const dia = diferencaDias(c.desde, data) + 1, existe = new Set(tecnicas.map((t) => t.id)), ids = c.ids.filter((id) => existe.has(id));
  if (dia < 1 || dia > DIAS || !ids.length) return null;
  const ate = somarDias(c.desde, DIAS - 1), itens = andamento(estado, ids, c.desde, data);
  // Dois dias em cada; no fim, o que ainda não passou no quiz ou não foi ao tatame.
  const revendo = dia > ids.length * 2, faltam = itens.filter((x) => !x.quiz || !x.treino), idDeHoje = revendo ? (faltam[(dia - 1) % Math.max(1, faltam.length)] ?? itens[(dia - 1) % itens.length]).id : daVez(itens, Math.floor((dia - 1) / 2));
  return { tema, desde: c.desde, ate, dia, ids, idDeHoje, revendo, itens };
}

/** O tema que os registros do ciclo mais pedem: golpe sofrido puxa a defesa dele; o que travou puxa o próprio tema. Sem nada, o menos estudado do exame. */
function proximoTema(estado, tecnicas, atual, desde, ate) {
  const porId = new Map(tecnicas.map((t) => [t.id, t])), doBloco = (b) => TEMAS.find((t) => t.blocos.includes(b)), votos = new Map();
  const votar = (tema, motivo) => { if (tema && tema.id !== atual) { const v = votos.get(tema.id) ?? { tema, n: 0, motivo }; v.n++; votos.set(tema.id, v); } };
  for (const t of (estado.treinos ?? []).filter((x) => x.data >= desde && x.data <= ate)) {
    for (const x of finalizacoesSofridas(t)) { const golpe = porId.get(x.tecnicaId), defesa = golpe?.ligacoes?.find((l) => l.tipo === 'defesa' && porId.has(l.id)); if (golpe) votar(doBloco(porId.get(defesa?.id)?.bloco) ?? temaDe('defesa'), `Você sofreu “${golpe.nome}” neste ciclo.`); }
    for (const id of t.naoFuncionouIds ?? []) if (porId.has(id)) votar(doBloco(porId.get(id).bloco), `“${porId.get(id).nome}” não saiu no treino.`);
  }
  const mais = [...votos.values()].sort((a, b) => b.n - a.n)[0];
  if (mais) return { tema: mais.tema, motivo: mais.motivo };
  const parte = (tema) => { const l = tecnicas.filter((t) => t.bloco <= 10 && tema.blocos.includes(t.bloco)); return l.length ? l.filter((t) => estado.progresso?.[t.id]?.aprovacoes > 0 || estado.progresso?.[t.id]?.dominada).length / l.length : 2; };
  const tema = TEMAS.filter((t) => t.id !== atual).sort((a, b) => parte(a) - parte(b))[0];
  return { tema, motivo: 'É o tema do exame que você menos estudou.' };
}
/** Dias depois do último em que o fechamento ainda aparece. */
export const FECHA = 6;
/** O fechamento: no 14º dia e nos seis seguintes, até a pessoa começar outro ciclo ou dispensar. */
export function fechamentoDoCiclo(estado, tecnicas, data) {
  const c = estado.config?.ciclo, tema = temaDe(c?.tema);
  if (!tema || c.visto || !data10.test(c.desde ?? '') || !Array.isArray(c.ids)) return null;
  const ate = somarDias(c.desde, DIAS - 1), dias = diferencaDias(ate, data), existe = new Set(tecnicas.map((t) => t.id)), ids = c.ids.filter((id) => existe.has(id));
  if (dias < 0 || dias > FECHA || !ids.length) return null;
  const itens = andamento(estado, ids, c.desde, ate), n = (k) => itens.filter((x) => x[k]).length;
  return { tema, desde: c.desde, ate, itens, quiz: n('quiz'), treino: n('treino'), saiu: n('saiu'), faltam: itens.filter((x) => !x.quiz || !x.treino).map((x) => x.id), proximo: proximoTema(estado, tecnicas, tema.id, c.desde, ate) };
}
