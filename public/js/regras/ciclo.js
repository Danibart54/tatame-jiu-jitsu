// Ciclo de duas semanas: um tema, seis técnicas, dois dias em cada uma e dois para rever.
// Entra no foco do dia depois do plano escolhido e do golpe sofrido. Não muda meta, revisões nem domínio.
import { serveNoFoco } from '../nucleo/dados.js';
import { diferencaDias, somarDias } from '../nucleo/datas.js';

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
/** O ciclo salvo, se ainda vale naquele dia: { tema, desde, ate, dia, ids, idDeHoje, revendo, itens }. */
export function cicloAtivo(estado, tecnicas, data) {
  const c = estado.config?.ciclo, tema = temaDe(c?.tema);
  if (!tema || !data10.test(c.desde ?? '') || !Array.isArray(c.ids)) return null;
  const dia = diferencaDias(c.desde, data) + 1, existe = new Set(tecnicas.map((t) => t.id)), ids = c.ids.filter((id) => existe.has(id));
  if (dia < 1 || dia > DIAS || !ids.length) return null;
  const ate = somarDias(c.desde, DIAS - 1), dentro = (x) => x.data >= c.desde && x.data <= data;
  const itens = ids.map((id) => ({ id,
    quiz: (estado.analises ?? []).some((a) => a.tecnicaId === id && a.aprovada && dentro(a)),
    treino: (estado.treinos ?? []).some((t) => dentro(t) && ((t.tecnicaIds ?? []).includes(id) || (t.placar?.eu ?? []).some((x) => x.tecnicaId === id) || (t.plano?.tecnicaId === id && ['saiu', 'quase', 'nao'].includes(t.plano.testou)))) }));
  // Dois dias em cada; no fim, o que ainda não passou no quiz ou não foi ao tatame.
  const revendo = dia > ids.length * 2, faltam = itens.filter((x) => !x.quiz || !x.treino), idDeHoje = revendo ? (faltam[(dia - 1) % Math.max(1, faltam.length)] ?? itens[(dia - 1) % itens.length]).id : ids[Math.floor((dia - 1) / 2)];
  return { tema, desde: c.desde, ate, dia, ids, idDeHoje, revendo, itens };
}
