// Emenda: liga o fim de uma técnica ao começo da próxima. Gira e desliza a dupla inteira no tatame
// (ou usa a técnica pelo outro lado) até os corpos coincidirem, sem mexer em nenhuma junta.
import { espelhar, esqueleto, frenteDe, interpolar, pessoas } from './boneco.js';

/** Distância média das juntas até onde a passagem parece um movimento só. Dentro de uma técnica, o normal é 40. */
export const NATURAL = 60;
/** Acima disto a dupla se arruma no tatame: corte com aviso, não movimento. */
export const LONGE = 110;
const GRAU = Math.PI / 180;

const juntas = (pose) => {
  const e = esqueleto(pose), so = pose.sozinho;
  return [e.azul, ...(so ? [] : [e.laranja])].flatMap((c) => [c.quadril, c.ombro, c.cabeca]).concat(e.membros.filter((m) => !so || m.azul).flatMap((m) => m.pontos.slice(1)));
};
/** Gira a dupla em volta do eixo vertical e desliza no tatame. */
export function assentar(pose, { graus = 0, dx = 0, dz = 0, espelho = false } = {}) {
  const p = structuredClone(pose), c = Math.cos(graus * GRAU), s = Math.sin(graus * GRAU);
  if (espelho) espelhar(p);
  for (const q of pessoas) {
    const [x, y, z] = p[q].quadril;
    p[q].quadril = [x * c - z * s + dx, y, x * s + z * c + dz];
    p[q].angulos.rumo = (p[q].angulos.rumo ?? 0) + graus;
  }
  // O kimono desenhado (lapela, manga) vai junto com o corpo.
  p.panos?.forEach((pano) => { pano.pontos = pano.pontos.map(([x, y, z]) => [x * c - z * s + dx, y, x * s + z * c + dz]); });
  return p;
}
function medir(fixa, movel) {
  const A = juntas(fixa), B = juntas(movel), n = Math.min(A.length, B.length), meio = (l, k) => l.slice(0, n).reduce((t, p) => t + p[k], 0) / n;
  const [ax, az, bx, bz] = [meio(A, 0), meio(A, 2), meio(B, 0), meio(B, 2)];
  let cruz = 0, reto = 0;
  for (let i = 0; i < n; i++) { const [x, z, u, v] = [B[i][0] - bx, B[i][2] - bz, A[i][0] - ax, A[i][2] - az]; cruz += x * v - z * u; reto += x * u + z * v; }
  const g = Math.atan2(cruz, reto), c = Math.cos(g), s = Math.sin(g), ajuste = { graus: g / GRAU, dx: ax - (bx * c - bz * s), dz: az - (bx * s + bz * c) };
  let soma = 0, pior = 0;
  for (let i = 0; i < n; i++) { const [x, y, z] = B[i], d = Math.hypot(x * c - z * s + ajuste.dx - A[i][0], y - A[i][1], x * s + z * c + ajuste.dz - A[i][2]); soma += d; pior = Math.max(pior, d); }
  return { ...ajuste, media: soma / n, pior };
}
/**
 * Melhor jeito de encostar a pose `movel` na `fixa`: { graus, dx, dz, espelho, media, pior, tipo }.
 * tipo: 'natural' (um movimento só), 'ajuste' (a dupla se acomoda) ou 'corte' (nova posição, com aviso).
 */
export function encaixe(fixa, movel) {
  const opcoes = [false, true].map((espelho) => {
    const m = espelho ? assentar(movel, { espelho }) : movel, mesmoLado = pessoas.every((p) => frenteDe(fixa, p) === frenteDe(m, p));
    return { espelho, mesmoLado, ...medir(fixa, m) };
  }).sort((a, b) => b.mesmoLado - a.mesmoLado || a.media - b.media);
  const e = opcoes[0];
  if (!!fixa.sozinho !== !!movel.sozinho || !e.mesmoLado) return { ...e, tipo: 'corte' };
  return { ...e, tipo: e.media <= NATURAL ? 'natural' : e.media <= LONGE ? 'ajuste' : 'corte' };
}
export { interpolar };
