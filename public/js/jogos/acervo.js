// Bonecos das técnicas: um arquivo por bloco, com as poses em forma curta (só os números).
import { camadas, partes } from './boneco.js';

const PESSOAS = [['voce', 1], ['parceiro', -1]], GERAIS = ['rumo', 'giro', 'tronco', 'cabeca'];
const casa = (v) => Math.round(v * 10) / 10;

/** Pose → { p: posição, v e a: 27 números de cada um }. `s` = exercício sozinho. */
export function compactar(pose) {
  const r = { p: pose.posicao };
  PESSOAS.forEach(([quem, frente], i) => {
    if (i && pose.sozinho) return;
    const { quadril, angulos } = pose[quem], lista = [...GERAIS.map((k) => angulos[k] ?? 0), ...quadril, ...partes.flatMap((k) => angulos[k])].map(casa);
    if ((pose[quem].frente ?? frente) !== frente) lista.push(-frente);
    r[i ? 'a' : 'v'] = lista;
  });
  if (pose.sozinho) r.s = 1;
  if (pose.panos) r.panos = pose.panos;
  return r;
}
// Quem não aparece fica em pé, longe, só para o formato continuar completo.
const AUSENTE = [0, 0, 90, 90, 0, 170, -380, ...[0, 0, 0, 0].flatMap(() => [0, -80, 120, 0, 0])];
export function expandir(x) {
  const pose = { posicao: x.p, vista: 'lado', ordem: [...camadas] };
  PESSOAS.forEach(([quem], i) => {
    const n = (i ? x.a : x.v) ?? AUSENTE;
    pose[quem] = { quadril: n.slice(4, 7), pe: 1, ...(n[27] ? { frente: n[27] } : {}), angulos: { ...Object.fromEntries(GERAIS.map((k, j) => [k, n[j]])), ...Object.fromEntries(partes.map((k, j) => [k, n.slice(7 + j * 5, 12 + j * 5)])) } };
  });
  if (x.s) pose.sozinho = true;
  if (x.panos) pose.panos = x.panos;
  return pose;
}
export const arquivoDoBloco = (bloco) => `data/bonecos-${String(bloco).padStart(2, '0')}.json`;
const pedidos = new Map();
/** Sequências e poses das técnicas de um bloco. */
export function carregarBonecos(bloco) {
  const url = arquivoDoBloco(bloco);
  if (!pedidos.has(url)) pedidos.set(url, fetch(url, { signal: AbortSignal.timeout?.(12000) }).then((r) => { if (!r.ok) throw Error(r.status); return r.json(); }).then((b) => ({ ...b, poses: Object.fromEntries(Object.entries(b.poses).map(([id, x]) => [id, expandir(x)])) })).catch((e) => { pedidos.delete(url); throw e; }));
  return pedidos.get(url);
}
