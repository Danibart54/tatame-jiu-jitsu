// Luta em cena: monta o filme de uma luta com os bonecos. A técnica anda até o parceiro reagir e a
// próxima começa onde os corpos estão. Não sabe nada de tela nem de estado.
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
