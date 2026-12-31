// Semana do exame: o que fazer em cada um dos últimos sete dias. Junta estudo, comida, sono e o que levar.
// Nada de técnica nova, de corte de comida nem de novidade no prato. Função pura.
import { diferencaDias } from '../../../public/js/nucleo/datas.js';
import type { Dia } from '../../../prato/src/tipos.ts';

export const RETA = 7;
export interface Tecnica { id: string; nome: string; dominada: boolean }
export interface DiaDaReta { falta: number; titulo: string; estudo: string; tecnicas: Tecnica[]; treino: string; comida: string; sono: string }
/** Dias até o exame, se ele está na última semana; senão null. */
export const faltaPouco = (exame: Dia | null, hoje: Dia) => { if (!exame) return null; const d = diferencaDias(hoje, exame); return d >= 0 && d <= RETA ? d : null; };
export const LEVAR: [string, string][] = [['kimono', 'Kimono limpo e seco'], ['faixa', 'Faixa'], ['unhas', 'Unhas cortadas'], ['documento', 'Documento e o que a academia pediu'], ['agua', 'Garrafa de água'], ['lanche', 'Lanche que você já conhece'], ['chinelo', 'Chinelo e toalha'], ['caminho', 'Hora e caminho conferidos']];

export function planejarReta(falta: number, obrigatorias: Tecnica[], cortando: boolean): DiaDaReta {
  // As que faltam dominar vêm primeiro e aparecem duas vezes; do sétimo ao segundo dia cabem todas.
  const fila = [...obrigatorias].sort((a, b) => Number(a.dominada) - Number(b.dominada)), lista = falta >= 2 && fila.length ? Array.from({ length: 2 }, (_, i) => fila[((RETA - falta) * 2 + i) % fila.length]) : [];
  const tecnicas = [...new Map(lista.map((t) => [t.id, t])).values()], comida = cortando ? 'Pare o corte: coma o que gasta até o dia do exame.' : 'Siga o cardápio normal, sem pular refeição.';
  if (falta === 0) return { falta, titulo: 'É hoje', estudo: 'Nada novo. Se quiser, passe os olhos na folha do exame uma vez.', tecnicas: [], treino: 'Aqueça devagar: quadril, ombros e pescoço.', comida: 'Só comida conhecida. A última refeição maior, umas 3 horas antes; perto da hora, uma fruta.', sono: 'Chegue cedo. Respire fundo e faça no seu ritmo.' };
  if (falta === 1) return { falta, titulo: 'Amanhã é o exame', estudo: 'Leia a folha do exame uma vez, sem quiz difícil.', tecnicas: [], treino: 'Descanse ou só se movimente leve.', comida: `${cortando ? 'Sem corte. ' : ''}Jantar de sempre, e água ao longo do dia.`, sono: 'Separe tudo hoje e deite na hora de costume.' };
  return { falta, titulo: `Faltam ${falta} dias`, estudo: tecnicas.length ? 'Diga os passos em voz alta e depois faça no corpo.' : 'Reveja a folha do exame.', tecnicas, treino: falta <= 3 ? 'Treino leve: peça para repetir o roteiro, sem rola forte.' : 'Treine normal, mas combine com o parceiro para evitar pancada.', comida, sono: 'Durma e acorde perto do horário de sempre.' };
}
