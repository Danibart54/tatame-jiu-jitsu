// O mês em texto, para levar ao nutricionista ou ao professor. Só números que a pessoa já vê; sem nome, sem foto e sem anotação do caderno.
import type { analisarEvolucao, analisarRecuperacao } from './agentes.ts';

type Evolucao = ReturnType<typeof analisarEvolucao>; type Recuperacao = ReturnType<typeof analisarRecuperacao>;
export type Para = 'nutri' | 'professor';
export interface Mes { inicio: string; fim: string; evo: Evolucao; antes: Evolucao; rec: Recuperacao; peso: number | null; difPeso: number | null; gordura: number | null; difGordura: number | null; magra: number | null; objetivo: string; meta: { kcal: number; p: number } | null; quiz: { acertos: number; total: number }; dominadas: number; estudadas: string; aplicou: string[]; sofreu: string[]; familias: string[] }
export interface Bloco { titulo: string; linhas: [nome: string, valor: string][] }
const n0 = (x: number) => Math.round(x).toLocaleString('pt-BR'), n1 = (x: number) => (Math.round(x * 10) / 10).toLocaleString('pt-BR');
const variou = (x: number | null, u: string) => (x == null ? '' : Math.abs(x) < 0.05 ? ', sem mudança' : `, ${x > 0 ? '+' : '−'}${n1(Math.abs(x))} ${u}`), dias = (n: number) => `${n0(n)} ${n === 1 ? 'dia' : 'dias'}`;

export function blocosDoMes(m: Mes, para: Para): Bloco[] {
  const e = m.evo, treino: Bloco = { titulo: 'Treino', linhas: [['Sessões', `${n0(e.treinos)} (antes, ${n0(m.antes.treinos)})`], ['Tempo no tatame', `${n1(e.minutos / 60)} h`]] };
  const corpo: Bloco = { titulo: 'Corpo', linhas: [...(m.peso != null ? [['Peso médio', `${n1(m.peso)} kg${variou(m.difPeso, 'kg')}`] as [string, string]] : []), ...(m.gordura != null ? [['Gordura estimada', `${n1(m.gordura)}%${variou(m.difGordura, 'pontos')}`] as [string, string]] : []), ...(m.magra != null ? [['Massa magra', `${n1(m.magra)} kg`] as [string, string]] : [])] };
  const sinais: Bloco = { titulo: 'Como me senti, últimos 7 dias', linhas: m.rec.respostas ? [['Respondi em', dias(m.rec.respostas)], ['Sono ruim', dias(m.rec.sono)], ['Energia baixa', dias(m.rec.baixa)], ['Dor forte ou dor no treino', dias(m.rec.dor)]] : [] };
  const comida: Bloco = { titulo: 'Alimentação', linhas: [...(m.objetivo ? [['Objetivo', m.objetivo] as [string, string]] : []), ...(m.meta ? [['Meta média', `${n0(m.meta.kcal)} kcal e ${n0(m.meta.p)} g de proteína`] as [string, string]] : []), ['Dias anotados', `${e.registrados} de 28${e.validos < e.registrados ? `, ${e.validos} completos` : ''}`], ...(e.kcal != null ? [['Comi, em média', `${n0(e.kcal)} kcal`] as [string, string]] : []), ...(e.proteina != null ? [['Proteína, em média', `${n0(e.proteina)} g`] as [string, string]] : []), ...(e.comMeta ? [['Proteína na meta', `${e.metaProteina} de ${dias(e.comMeta)}`] as [string, string], ['Perto da meta de calorias', `${e.naFaixa} de ${dias(e.comMeta)}`] as [string, string]] : []), ...(e.agua != null ? [['Água', `${n1(e.agua / 1000)} L por dia anotado`] as [string, string]] : [])] };
  const estudo: Bloco = { titulo: 'Estudo', linhas: [...(m.quiz.total ? [['Acerto no quiz', `${n0(100 * m.quiz.acertos / m.quiz.total)}% de ${n0(m.quiz.total)} perguntas`] as [string, string]] : []), ['Técnicas dominadas no mês', n0(m.dominadas)], ['Roteiro do exame', m.estudadas], ...(m.familias.length ? [['Onde mais errei', m.familias.join(', ')] as [string, string]] : [])] };
  const rola: Bloco = { titulo: 'Nos rolas', linhas: [...(m.aplicou.length ? [['Mais apliquei', m.aplicou.join(', ')] as [string, string]] : []), ...(m.sofreu.length ? [['Mais sofri', m.sofreu.join(', ')] as [string, string]] : [])] };
  return (para === 'nutri' ? [comida, corpo, treino, sinais] : [treino, rola, estudo, sinais]).filter((b) => b.linhas.length);
}
export const textoDoMes = (m: Mes, para: Para) => [`${para === 'nutri' ? 'Alimentação e treino' : 'Jiu-jitsu'}, ${m.inicio} a ${m.fim}`, ...blocosDoMes(m, para).map((b) => `${b.titulo}\n${b.linhas.map(([n, v]) => `- ${n}: ${v}`).join('\n')}`), 'Registros meus, com estimativas.'].join('\n\n');
