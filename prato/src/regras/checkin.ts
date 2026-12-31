// Check-in de 15 em 15 dias: compara com a medida anterior e diz se vale mexer no plano. Função pura; nada muda sozinho.
import type { Dia, Medida, Objetivo, PontoRevisto, Sexo } from '../tipos.ts';
import { diferencaDias, somarDias } from '../../../public/js/nucleo/datas.js';
import { gorduraFita, massaMagra } from './corpo.ts';

export const INTERVALO = 14;
/** Quantos dias desde a última fita; null se nunca mediu. */
export const diasDoUltimo = (ms: Medida[], hoje: Dia) => { const u = ms.filter((m) => m.cintura).at(-1); return u ? diferencaDias(u.data, hoje) : null; };
export const horaDoCheckin = (ms: Medida[], hoje: Dia) => { const d = diasDoUltimo(ms, hoje); return d != null && d >= INTERVALO; };

export interface Resultado { desde: Dia | null; linhas: [nome: string, valor: string][]; titulo: string; texto: string; ponto?: PontoRevisto }
const n1 = (x: number) => (Math.round(x * 10) / 10).toLocaleString('pt-BR'), dif = (x: number, u: string) => (Math.abs(x) < 0.05 ? 'igual' : `${x > 0 ? '+' : '−'}${n1(Math.abs(x))} ${u}`);
const mediaPerto = (ms: Medida[], data: Dia) => { const l = ms.filter((m) => m.peso && m.data > somarDias(data, -7) && m.data <= data).map((m) => m.peso!); return l.length ? l.reduce((a, b) => a + b, 0) / l.length : null; };

export function resultado({ medidas: ms, hoje, objetivo, sexo, altura }: { medidas: Medida[]; hoje: Dia; objetivo: Objetivo | ''; sexo: Sexo | ''; altura: number }): Resultado {
  const agora = ms.filter((m) => m.cintura && m.data <= hoje).at(-1), antes = agora && ms.filter((m) => m.cintura && diferencaDias(m.data, agora.data) >= 10).at(-1);
  if (!agora || !antes) return { desde: null, linhas: [], titulo: 'Ponto de partida guardado', texto: 'Em duas semanas, repita do mesmo jeito: a comparação começa daqui.' };
  const semanas = diferencaDias(antes.data, agora.data) / 7, pA = mediaPerto(ms, antes.data), pB = mediaPerto(ms, agora.data), cintura = agora.cintura! - antes.cintura!, gA = gorduraFita({ sexo, altura, ...antes }), gB = gorduraFita({ sexo, altura, ...agora });
  const peso = pA != null && pB != null ? pB - pA : null, linhas: [string, string][] = [];
  if (peso != null) linhas.push(['Peso médio', `${n1(pB!)} kg (${dif(peso, 'kg')})`]);
  linhas.push(['Cintura', `${n1(agora.cintura!)} cm (${dif(cintura, 'cm')})`]);
  if (gA && gB) { linhas.push(['Gordura pela fita', `${n1(gB)}% (${dif(gB - gA, 'pontos')})`]); if (pA != null && pB != null) linhas.push(['Massa magra', `${n1(massaMagra(pB, gB))} kg (${dif(massaMagra(pB, gB) - massaMagra(pA, gA), 'kg')})`]); }
  // Em parte do peso por semana. A fita erra perto de 1 cm: menos que isso não é mudança.
  const ritmo = peso != null && pA ? (peso / pA) / semanas * 100 : null, r = (titulo: string, texto: string, ponto?: PontoRevisto): Resultado => ({ desde: antes.data, linhas, titulo, texto, ...(ponto ? { ponto } : {}) });
  const desceu = cintura <= -1, subiu = cintura >= 1;
  if (ritmo == null) return r('Medida guardada', 'Pese-se duas ou três vezes na semana do check-in: a média diz mais do que um dia só.');
  if (objetivo === 'perder') {
    if (ritmo < -1) return r('Rápido demais', 'Você perdeu mais de 1% do peso por semana. Mais devagar, o músculo fica.', 'rapido');
    if (Math.abs(ritmo) <= 0.15 && desceu) return r('Trocando gordura por músculo', 'O peso ficou parecido e a cintura desceu. É um ótimo sinal: siga igual.');
    if (ritmo < -0.15) return r('No caminho', `Perto de ${n1(-ritmo)}% do peso por semana${desceu ? ', com a cintura menor' : ''}. Siga igual até o próximo check-in.`);
    return r('O plano parou', 'Peso e cintura não desceram. Antes de cortar mais, veja se tudo foi anotado; depois, reveja o plano.', 'parado');
  }
  if (objetivo === 'ganhar') {
    if (ritmo > 0.6) return r('Subindo rápido', 'Acima de 0,5% por semana, boa parte costuma ser gordura. Reveja o tamanho da sobra.', 'muita');
    if (ritmo >= 0.08) return r('No caminho', `Perto de ${n1(ritmo)}% por semana${subiu ? '. A cintura também subiu: olhe de novo no próximo' : ''}. Siga igual.`);
    return r('Ainda não subiu', 'Para ganhar, falta comida ou falta anotar. Reveja o plano.', 'parado');
  }
  return Math.abs(ritmo) <= 0.3 ? r('Estável, como planejado', 'Peso e medidas quase iguais. Siga igual.') : r('O peso mudou', `Foram ${dif(peso!, 'kg')} com o objetivo de manter. Se não era a ideia, reveja o plano.`, 'parado');
}
