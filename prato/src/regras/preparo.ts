// Dia de cozinhar: junta o almoço e o jantar da semana em duas idas ao fogão e diz o que vai em cada pote.
// Comida pronta fica até 3 dias na geladeira aqui (as fontes dizem 3 a 4); o que passa disso vai para o congelador.
import type { DiaSemana, Grupo, ItemCardapio, RefeicaoId } from '../tipos.ts';
import { pesoCru } from './cardapio.ts';
import { temNele } from './refeicoes.ts';

export interface Panela { alimentoId: string; nome: string; gramas: number; cru: { nome: string; gramas: number } | null; vezes: number }
export interface Pote { dia: string; refeicao: RefeicaoId; nome: string; itens: ItemCardapio[]; congelar: boolean }
export interface Sessao { id: 'domingo' | 'quarta'; quando: string; dias: string; panelas: Panela[]; potes: Pote[] }

const DE_PANELA: Grupo[] = ['prato', 'extra', 'carbo', 'feijao', 'legume'];
/** O que se faz na hora: lata, ovo, queijo, tofu e o que já vem pronto da receita da pessoa. */
const NA_HORA = (id: string) => ['u14', 't319', 't461', 't584', 'u55'].includes(id) || temNele(id).includes('ovo');
const SESSOES: { id: Sessao['id']; quando: string; dias: number[] }[] = [{ id: 'domingo', quando: 'Domingo', dias: [0, 1, 2] }, { id: 'quarta', quando: 'Quarta à noite', dias: [3, 4, 5, 6] }];
const arredonda = (g: number) => Math.ceil(g / 10) * 10;

export function planejarPreparo(semana: DiaSemana[]): Sessao[] {
  return SESSOES.map(({ id, quando, dias }) => {
    const panelas = new Map<string, Panela>(), potes: Pote[] = [];
    dias.forEach((d, k) => { for (const r of semana[d].refeicoes) {
      if (r.id !== 'almoco' && r.id !== 'jantar') continue;
      const itens = r.itens.filter((i) => DE_PANELA.includes(i.grupo) && !NA_HORA(i.alimentoId));
      if (!itens.length) continue;
      potes.push({ dia: semana[d].nome, refeicao: r.id, nome: r.nome, itens, congelar: k >= 3 });
      for (const i of itens) { const p = panelas.get(i.alimentoId) ?? { alimentoId: i.alimentoId, nome: i.nome, gramas: 0, cru: null, vezes: 0 }; p.gramas += i.gramas; p.vezes++; panelas.set(i.alimentoId, p); }
    } });
    const l = [...panelas.values()].map((p) => { const c = pesoCru(p.alimentoId, p.gramas); return { ...p, gramas: arredonda(p.gramas), cru: c && { nome: c.nome, gramas: arredonda(c.gramas) } }; }).sort((a, b) => b.gramas - a.gramas);
    return { id, quando, dias: `${semana[dias[0]].nome} a ${semana[dias.at(-1)!].nome.toLowerCase()}`, panelas: l, potes };
  });
}
