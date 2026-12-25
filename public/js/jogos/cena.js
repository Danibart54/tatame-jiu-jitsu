// Cena a cena: a luta em que o boneco faz a técnica, o parceiro reage e você escolhe o próximo golpe.
// Primeiro o filme (os corpos seguem de onde estão), depois as escolhas. Não sabe nada de tela.
import { base, posicao, tecnica } from '../nucleo/dados.js';
import { diferencaDias } from '../nucleo/datas.js';
import { semear, sorteador } from '../nucleo/sorteio.js';
import { planoExame } from '../regras/exame.js';
import { focoDoDia } from '../regras/foco.js';
import { ehResposta } from './baralho.js';
import { de, naoServe, para, parecidas, raizes } from './domino.js';
import { assentar, encaixe } from './emenda.js';

const CAMERA = [-26, 22];
const PARADO = { graus: 0, dx: 0, dz: 0, espelho: false };
const giroDe = ([giro, altura], { graus, espelho }) => [(espelho ? -giro : giro) - graus, altura];

/** Em que quadro da técnica o parceiro reage: o mais adiantado entre os que encostam bem no começo da próxima. */
export function momentoDaReacao(poses, proxima) {
  const l = poses.map((p, i) => ({ i, ...encaixe(p, proxima) })).filter((x) => x.i || poses.length === 1);
  const bons = l.filter((x) => x.tipo !== 'corte');
  if (!bons.length) return l.at(-1);
  const melhor = Math.min(...bons.map((x) => x.media));
  return bons.findLast((x) => x.media <= melhor * 1.2 + 6);
}

/**
 * Soma uma técnica ao filme. trecho: { id, quadros: [{ pose, passo, destaque }], camera, tipo, origem, para }.
 * tipo diz como ela entrou: 'inicio', 'natural', 'ajuste' ou 'corte'. `para` é o quadro em que a próxima a interrompe.
 */
export function somar(filme, { id, seq, poses }) {
  const brutas = seq.quadros.map((q) => poses[q.pose]), antes = filme.at(-1);
  let ajuste = PARADO, tipo = 'inicio', inicio = filme;
  if (antes) {
    const m = momentoDaReacao(antes.quadros.map((q) => q.pose), brutas[0]);
    tipo = m.tipo;
    if (tipo !== 'corte') ajuste = m;
    inicio = [...filme.slice(0, -1), { ...antes, para: m.i }];
  }
  const quadros = seq.quadros.map((q, i) => ({ pose: ajuste === PARADO ? brutas[i] : assentar(brutas[i], ajuste), passo: q.passo, destaque: q.destaque ?? [] }));
  return [...inicio, { id, quadros, camera: giroDe(seq.camera ?? CAMERA, ajuste), tipo, origem: seq.origem ?? null, para: quadros.length - 1 }];
}

/** Os quadros que aparecem, em ordem: cada técnica até a reação e a última inteira. */
export const roteiro = (filme) => filme.flatMap((t, n) => t.quadros.slice(0, t.para + 1).map((q, k) => ({ ...q, trecho: n, id: t.id, camera: t.camera, entrada: k ? 'passo' : t.tipo })));

// ---------- as escolhas ----------
export const DECISOES = 5, OPCOES = 3;
/**
 * Fichas cuja continuação não responde à reação do parceiro, ou é o golpe de quem está do outro lado.
 * Conferência do time em 25/12/2026. Ficam fora do jogo até a ficha ser corrigida com duas fontes.
 */
export const EM_REVISAO = new Set(['S06', 'S23', 'S25', 'F09']);
// O nome não diz a posição e o golpe existe a partir de outras: nunca entra como errada.
const NOME_ABERTO = ['S01', 'L09'];
const OBRIGATORIAS = ['S04', 'S09', 'S01', 'S02', 'S08', 'D05'];

const limpo = (s) => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const palavras = (s) => new Set(limpo(s).split(' ').filter((w) => w.length > 3));
const seguinte = (t) => tecnica(t?.continuacao);
export const podeSerCena = (t) => { const c = seguinte(t); return !!(t?.reacao_parceiro && c && c.id !== t.id && de(t) && de(c) && !EM_REVISAO.has(t.id)); };

/** O caminho da luta: [início, continuação, …], sem repetir técnica, com até 5 decisões. */
export function rota(id, serve = () => true) {
  const l = [tecnica(id).id];
  while (l.length <= DECISOES) {
    const t = tecnica(l.at(-1)), c = seguinte(t);
    if (!podeSerCena(t) || l.includes(c.id) || !serve(c)) break;
    l.push(c.id);
  }
  return l;
}

/** Quem tem cada técnica como continuação. */
let respostas = null;
function respondeA(id) {
  if (respostas?.base !== base.tecnicas) {
    respostas = new Map(); respostas.base = base.tecnicas;
    for (const t of base.tecnicas) if (podeSerCena(t)) { const c = seguinte(t).id; respostas.set(c, [...(respostas.get(c) ?? []), t]); }
  }
  return respostas.get(id) ?? [];
}
const vizinhos = (t) => [...(t.conexoes ?? []), ...(t.ligacoes ?? []).map((l) => l.id), t.continuacao];

/**
 * As três opções de uma cena, misturadas: [{ id, tipo, reacao?, doParceiro? }].
 * 'certa': a continuação da ficha.
 * 'outra': também sai daqui, mas a ficha a usa em outra reação (dita em `reacao`). Pode funcionar no tatame, então não conta como erro.
 * 'longe': começa em outra posição; nada que a ficha ligue a esta cena entra aqui.
 * `fora`: as técnicas da própria luta, que entregariam a cena seguinte. `vistas`: erradas que já apareceram nesta luta.
 */
export function opcoes(id, semente, { fora = [], vistas = [], serve = () => true } = {}) {
  const t = tecnica(id), certa = seguinte(t), s = sorteador(semente), agora = de(certa);
  const aqui = [...new Set([de(t), para(t), agora])].filter((p) => p && p !== 'finalizacao');
  const ligadas = new Set([t.id, certa.id, ...fora, ...vizinhos(t), ...vizinhos(certa)]);
  const kimono = (x) => t.modalidade === 'ambos' || x.modalidade === 'ambos' || x.modalidade === t.modalidade;
  const livres = base.tecnicas.filter((x) => !ligadas.has(x.id) && ![t.id, certa.id].some((k) => vizinhos(x).includes(k)) && serve(x) && kimono(x) && de(x) && de(x) !== 'exercicio-individual' && !ehResposta(x));
  const mesma = (x) => respondeA(x.id).some((y) => limpo(y.reacao_parceiro) === limpo(t.reacao_parceiro));
  const golpe = (a, b) => raizes(a).some((r) => raizes(b).includes(r));
  const daqui = new Set(base.tecnicas.filter((x) => de(x) && aqui.some((p) => parecidas(de(x), p))).flatMap(raizes));
  // Quem só lê as palavras não pode ganhar: a certa não fica sozinha na frente em palavra repetida da cena, posição citada ou tamanho.
  const cena = palavras(`${t.nome} ${t.reacao_parceiro}`), lugarDaCerta = palavras(certa.posicao_partida);
  const conta = (x, em) => [...palavras(x.nome)].filter((w) => em.has(w)).length;
  const iguala = (x) => conta(x, cena) >= conta(certa, cena);
  const primeiro = (l, f) => [...l.filter(f), ...l.filter((x) => !f(x))];
  const outras = primeiro(s.misturar(livres.filter((x) => de(x) === agora && respondeA(x.id).length && !mesma(x) && !golpe(x, certa))), iguala).slice(0, 12);
  const longe = s.misturar(livres.filter((x) => !NOME_ABERTO.includes(x.id) && aqui.every((p) => naoServe(x, p, daqui)) && !golpe(x, certa)));
  // Vale mais a errada que é golpe de quem está do outro lado, ou que é resposta certa em outra cena.
  const oposta = (x) => posicao(agora)?.par === de(x), usada = (x) => oposta(x) || respondeA(x.id).length > 0;
  const boas = primeiro(primeiro(longe, usada), iguala).slice(0, 28);
  const sozinha = (f, l) => l.every((x) => f(certa) > f(x));
  const alvo = s.um(['maior', 'meio', 'menor']), tamanho = (x) => x.nome.length;
  const pena = (l) => 4 * sozinha((x) => conta(x, cena), l) + 4 * sozinha((x) => conta(x, lugarDaCerta), l) + 3 * !l.some((x) => respondeA(x.id).length)
    + (alvo !== (sozinha(tamanho, l) ? 'maior' : sozinha((x) => -tamanho(x), l) ? 'menor' : 'meio')) + 6 * golpe(l[0], l[1] ?? {nome: ''})
    + 3 * l.filter((x) => vistas.includes(x.id)).length;
  let melhor = null, menos = Infinity;
  const primeiras = outras.length ? outras : boas;
  for (const a of primeiras) for (const b of boas) {
    if (a === b) continue;
    const n = pena([a, b]);
    if (n < menos) { menos = n; melhor = [a, b]; }
  }
  const errada = (x) => (outras.includes(x) ? { id: x.id, tipo: 'outra', reacao: s.um(respondeA(x.id)).reacao_parceiro } : { id: x.id, tipo: 'longe', ...(oposta(x) ? { doParceiro: true } : {}) });
  return s.misturar([{ id: certa.id, tipo: 'certa' }, ...(melhor ?? []).map(errada)]);
}

// Quantos dias uma abertura descansa antes de repetir. O plano que você escolheu volta mais cedo;
// obrigatória e sorteada, mais tarde, para o mês passar por muitas cenas.
const DESCANSO_PLANO = 3, DESCANSO = 7, DESCANSO_LONGO = 21;

/** Luta de uma ou duas decisões começa antes: a técnica pedida aparece no meio do caminho. */
export function recuar(id, { serve = () => true, livre = () => true } = {}) {
  let inicio = id;
  for (let k = 0; k < 2 && rota(inicio, serve).length < 4; k++) {
    const antes = respondeA(inicio).filter((x) => serve(x) && livre(x.id) && rota(x.id, serve).includes(id) && rota(x.id, serve).length > rota(inicio, serve).length);
    if (!antes.length) break;
    inicio = antes.reduce((a, b) => (rota(b.id, serve).length > rota(a.id, serve).length ? b : a)).id;
  }
  return inicio;
}

/**
 * Onde a luta começa hoje: { id, motivo }. Golpe sofrido ou plano do dia; onde você travou em outro dia;
 * o foco do dia; o plano do exame; uma obrigatória; uma sorteada. Quem abriu uma luta há pouco tempo descansa.
 */
export function inicioDaCena(estado, tecnicas, data, { serve = () => true, fracos = [], partidas = [] } = {}) {
  const parada = (id) => Math.min(Infinity, ...partidas.filter((p) => p.inicio === id).map((p) => diferencaDias(p.data, data)));
  const pode = (id) => { const t = tecnica(id); return t && podeSerCena(t) && serve(t) && serve(seguinte(t)); };
  const foco = focoDoDia(estado, tecnicas, data), forte = ['defesa', 'plano'].includes(foco?.tipo), hoje = partidas.filter((p) => p.data === data).length;
  const filas = [
    ['Começa pelo seu foco de hoje.', forte ? [foco.id] : [], DESCANSO_PLANO],
    ['Aqui você travou em outra luta.', fracos.filter((l) => l.data < data).map((l) => l.de), 1],
    ['Começa pelo seu foco de hoje.', foco ? [foco.id] : [], DESCANSO],
    ['É a próxima do seu plano do exame.', (planoExame(estado, tecnicas, data)?.hoje?.fila ?? []).map((x) => x.id ?? x), DESCANSO],
    ['Técnica obrigatória do exame.', OBRIGATORIAS, DESCANSO_LONGO, 'O caminho passa por uma obrigatória do exame.'],
    ['Técnica sorteada.', sorteador(semear(data + hoje)).misturar(tecnicas.filter((t) => t.nivel <= 3 && rota(t.id, serve).length > 3).map((t) => t.id)), DESCANSO_LONGO],
    ['Técnica sorteada.', sorteador(semear(data + hoje)).misturar(tecnicas.map((t) => t.id)), DESCANSO],
  ];
  // Só depois de tudo descansar menos do que devia é que uma abertura de outro dia volta antes da hora.
  for (const curto of [false, true]) for (const [motivo, ids, dias, noMeio] of filas) {
    const livre = (id) => parada(id) >= (curto ? 1 : dias);
    for (const x of ids.filter(pode)) {
      const id = tecnica(x).id, inicio = noMeio ? recuar(id, { serve, livre }) : id;
      if (livre(inicio)) return { id: inicio, motivo: inicio === id ? motivo : noMeio };
    }
  }
  return null;
}

/**
 * A partida guardada: só a primeira escolha de cada cena vale. `deCara`: certas sem passar pela dica.
 * `comDica`: você leu a posição, mas a primeira escolha respondia a outra reação.
 */
export function resumo(elos) {
  const erros = elos.filter((l) => !l.acertou), comDica = elos.filter((l) => l.acertou && l.quase);
  return { deCara: elos.length - erros.length - comDica.length, comDica, erros, virada: erros[0] ?? null };
}
