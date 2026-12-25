// Efeito dominó: cada técnica é uma peça que precisa começar onde a anterior terminou.
// Às vezes o parceiro defende e a corrente só segue pela continuação da ficha. Treino livre.
import { base, posicaoDoTexto, tecnica } from '../nucleo/dados.js';
import { sorteador } from '../nucleo/sorteio.js';
import { ehResposta, podeSerCarta } from './baralho.js';

export const VIDAS = 3, OPCOES = 4;
export const BONUS = 3; // pontos extras de cada finalização, que abre outra luta na mesma corrente
const INICIOS = ['em-pe', 'guarda-fechada-por-baixo', 'guarda-fechada-por-cima', '100kg-por-baixo', 'montada-por-baixo', 'guarda-aberta-por-cima'];

// As posições não mudam durante o jogo: resolve cada texto uma vez só.
const memoria = new Map();
const lugar = (texto) => { if (!memoria.has(texto)) { const p = posicaoDoTexto(texto)?.id; if (!p) return undefined; memoria.set(texto, p); } return memoria.get(texto); };
export const de = (t) => lugar(t.posicao_partida);
export const para = (t) => lugar(t.posicao_chegada);
export const finaliza = (t) => para(t) === 'finalizacao';
/** Fica fora o que não muda de posição e o que só existe como resposta a um golpe. */
export const ehPeca = (t) => podeSerCarta(t) && !!para(t) && de(t) !== para(t) && !ehResposta(t) && (finaliza(t) || !posicaoDoTexto(t.posicao_chegada).especial);

// Posições parecidas do mesmo lado: uma técnica de uma costuma servir na outra, então nunca viram pegadinha.
const FAMILIAS = [['pe', /^em-pe/], ['pernas', /ashi|saddle|50-50/], ['costas', /costas|truck|crab|4-apoios|gravata/], ['montada', /montada/], ['lado', /100kg|kesa|norte-sul|joelho|crucifixo/]];
const familia = (id) => FAMILIAS.find(([, r]) => r.test(id))?.[0] ?? 'guarda';
const lado = (id) => (/(baixo|defendendo)$/.test(id) ? 'baixo' : /(cima|atacando)$/.test(id) ? 'cima' : '');
export const parecidas = (a, b) => familia(a) === familia(b) && (!lado(a) || !lado(b) || lado(a) === lado(b));
export const raizes = (t) => t.nome.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 4 && !/^(guarda|baixo|montada|costas|joelho|passagem|raspagem|saida|defesa|partir|lateral)$/.test(w));

/** Técnica que claramente não começa aqui: outra posição e nenhum golpe de mesmo nome saindo daqui. */
export function naoServe(t, pos, daqui) {
  return !parecidas(de(t), pos) && !raizes(t).some((r) => daqui.has(r));
}

const usadas = (j) => new Set([...j.corrente.map((x) => x.id), ...j.erros]);
const saidas = (pecas, pos, fora) => pecas.filter((t) => de(t) === pos && !finaliza(t) && !fora.has(t.id));

function servir(j, serve) {
  const s = sorteador(j.semente + j.turno * 7919), todas = base.tecnicas.filter((t) => ehPeca(t) && serve(t)), fora = usadas(j);
  // O nível sobe com a corrente: começa pelo básico.
  const nivel = 2 + Math.floor(j.corrente.length / 4);
  // Com menos de três, abre o leque para a corrente não repetir sempre o mesmo caminho.
  const facil = (l) => { const f = l.filter((t) => t.nivel <= nivel); return f.length > 2 ? f : l; };
  const finais = (p) => todas.filter((t) => de(t) === p && finaliza(t) && !fora.has(t.id));
  // Prefere a peça que chega a um lugar com mais de uma saída.
  const boas = (p) => {
    const l = saidas(todas, p, fora), abre = (t) => saidas(todas, para(t), new Set([...fora, t.id])).length + finais(para(t)).length;
    const largas = l.filter((t) => abre(t) > 1);
    return largas.length ? largas : l.filter(abre);
  };
  let { pos } = j, voltou = false, certas = facil(boas(pos)), fechar = facil(finais(pos));
  if (!certas.length && !fechar.length) {
    // Finalizou ou acabaram as peças dali: outra luta, na mesma corrente.
    pos = s.misturar(INICIOS).find((p) => p !== pos && boas(p).length);
    if (!pos) return { ...j, fim: 'acabou', opcoes: [] };
    voltou = true;
    certas = facil(boas(pos));
    fechar = [];
  }
  // Uma peça certa por vez. A finalização só aparece depois de duas peças na mesma luta.
  const naLuta = j.corrente.length - 1 - j.corrente.findLastIndex((x) => finaliza(tecnica(x.id)));
  const boa = [s.um(!certas.length || (fechar.length && naLuta >= 2 && s.acaso() < 0.4) ? fechar : certas)];
  const daqui = new Set(todas.filter((t) => parecidas(de(t), pos)).flatMap(raizes));
  const erradas = facil(todas.filter((t) => !fora.has(t.id) && naoServe(t, pos, daqui)));
  // Uma pegadinha vem do lado oposto da mesma posição, quando existe.
  const oposta = s.misturar(erradas.filter((t) => familia(de(t)) === familia(pos))).slice(0, 1);
  const resto = s.misturar(erradas.filter((t) => !oposta.includes(t))).slice(0, OPCOES - boa.length - oposta.length);
  return { ...j, pos, voltou, fase: 'escolher', opcoes: s.misturar([...boa, ...oposta, ...resto]).map((t) => t.id) };
}

export function novoJogo(semente = Date.now(), serve = () => true) {
  const s = sorteador(semente);
  return servir({ semente, turno: 0, pos: s.um(INICIOS), corrente: [], erros: [], vidas: VIDAS, fase: 'escolher', fim: null, voltou: false, reacao: null }, serve);
}

/** A defesa só entra quando a ficha tem reação e a continuação sai da mesma posição. */
function defesaPossivel(t, j, serve) {
  const c = tecnica(t.continuacao), fora = usadas(j);
  return !!t.reacao_parceiro && !!c && c.id !== t.id && ehPeca(c) && serve(c) && !finaliza(c) && de(c) === de(t) && !fora.has(c.id) &&
    base.tecnicas.some((x) => ehPeca(x) && serve(x) && de(x) === para(c) && !finaliza(x) && !fora.has(x.id) && x.id !== c.id && x.id !== t.id);
}

export const certa = (j, id) => (j.fase === 'defesa' ? id === tecnica(j.reacao).continuacao : de(tecnica(id)) === j.pos);

/** Joga uma peça. Devolve o jogo novo, com `ultima` dizendo o que houve. */
export function jogar(j, id, serve = () => true) {
  if (j.fim || !j.opcoes.includes(id)) return j;
  const t = tecnica(id), ok = certa(j, id), turno = j.turno + 1;
  if (!ok) {
    const n = { ...j, turno, vidas: j.vidas - 1, erros: [...j.erros, id], ultima: { id, ok, defesa: j.fase === 'defesa' ? j.reacao : null, pos: j.pos } };
    if (!n.vidas) return { ...n, fim: 'vidas', opcoes: [] };
    // Na defesa, a peça defendida não anda: escolhe outra saída da mesma posição.
    return servir({ ...n, reacao: null }, serve);
  }
  const defendeu = j.fase === 'escolher' && !finaliza(t) && j.corrente.length > 0 && !j.corrente.slice(-2).some((x) => x.defendida) && defesaPossivel(t, j, serve);
  const n = { ...j, turno, ultima: { id, ok, defesa: j.fase === 'defesa' ? j.reacao : null, pos: j.pos }, corrente: [...j.corrente, { id, ...(defendeu ? { defendida: true } : {}) }] };
  if (!defendeu) return servir({ ...n, pos: para(t), reacao: null }, serve);
  const s = sorteador(j.semente + turno * 7919 + 1), c = tecnica(t.continuacao), fora = usadas(n);
  const ligadas = new Set([...(t.conexoes ?? []), ...(t.ligacoes ?? []).map((l) => l.id)]);
  const daqui = new Set(base.tecnicas.filter((x) => podeSerCarta(x) && parecidas(de(x), j.pos)).flatMap(raizes));
  const erradas = s.misturar(base.tecnicas.filter((x) => ehPeca(x) && serve(x) && !fora.has(x.id) && !ligadas.has(x.id) && naoServe(x, j.pos, daqui))).slice(0, OPCOES - 1);
  return { ...n, voltou: false, fase: 'defesa', reacao: t.id, opcoes: s.misturar([c, ...erradas]).map((x) => x.id) };
}

export const finalizacoes = (j) => j.corrente.filter((x) => finaliza(tecnica(x.id))).length;
export const pontos = (j) => j.corrente.length + BONUS * finalizacoes(j);

/** Recorde: mais pontos; no empate, o primeiro. */
export function normalizarDomino(x) {
  const n = (v) => Number.isInteger(v) && v > 0 && v < 1000;
  return n(x?.pontos) && n(x.pecas) && typeof x.em === 'string' ? { pontos: x.pontos, pecas: x.pecas, em: x.em } : null;
}
export const melhorDomino = (a, b) => (!a || !b ? a ?? b ?? null : b.pontos > a.pontos || (b.pontos === a.pontos && b.em < a.em) ? b : a);
