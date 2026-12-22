// Princípio secreto: três técnicas que parecem diferentes e o princípio que elas têm em comum.
import { posicaoDoTexto } from '../nucleo/dados.js';
import { semear, sorteador } from '../nucleo/sorteio.js';

const simples = (s) => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
// Raízes que entregariam a resposta no nome, no objetivo ou no ponto de atenção mostrado.
const RAIZES = {
  base: /\bbase/, postura: /postura/, alavanca: /alavanca/, quadril: /quadril/, espaco: /espac|moldura|frame/, pegadas: /pega/,
  angulo: /angul/, kuzushi: /desequil|kuzushi/, timing: /timing|reacao|\btempo/, posicao: /posicao|estabiliz/, protecao: /prote|pescoco|defesa|defender/,
};
const ids = (t) => t.principios.map((p) => p.id);
const principal = (t) => t.principios.find((p) => p.principal)?.id;
export const pistas = (t) => [t.objetivo, t.pontos_atencao?.[0]].filter(Boolean);
const entrega = (t, p) => RAIZES[p]?.test(simples([t.nome, ...pistas(t)].join(' ')));

/** Monta a rodada. A mesma chave (o dia) dá a mesma rodada. */
export function rodada(tecnicas, principios, chave) {
  const s = sorteador(semear('principio:' + chave));
  for (const p of s.misturar(principios.map((x) => x.id))) {
    const servem = s.misturar(tecnicas.filter((t) => principal(t) === p && !entrega(t, p)));
    const trio = [];
    for (const t of servem) {
      const faixa = posicaoDoTexto(t.posicao_partida)?.faixa_mapa;
      if (trio.every((x) => x.t.objetivo_tipo !== t.objetivo_tipo && x.faixa !== faixa)) trio.push({ t, faixa });
      if (trio.length === 3) break;
    }
    if (trio.length < 3) continue;
    const usadas = trio.map((x) => x.t);
    // Princípio que também aparece em uma das três não entra como opção errada: seria meia verdade.
    const erradas = s.misturar(principios.map((x) => x.id).filter((x) => !usadas.some((t) => ids(t).includes(x)))).slice(0, 3);
    const quarta = servem.find((t) => !usadas.includes(t));
    const outras = s.misturar(tecnicas.filter((t) => !ids(t).includes(p) && t.nivel <= 3)).slice(0, 3);
    if (erradas.length < 3 || !quarta || outras.length < 3) continue;
    return { principio: p, tecnicas: usadas.map((t) => t.id), opcoes: s.misturar([p, ...erradas]), quarta: quarta.id, candidatas: s.misturar([quarta, ...outras]).map((t) => t.id) };
  }
  return null;
}
