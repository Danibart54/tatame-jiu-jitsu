// Fechamento da semana: o que aconteceu no treino, na comida e no corpo, e um só ajuste para a próxima.
// Função pura. Não cria meta nem pontuação: usa as ligações e as medidas que já existem.
import { inicioSemana, somarDias } from '../../../public/js/nucleo/datas.js';
import type { Dia } from '../../../prato/src/tipos.ts';
import { analisarEvolucao } from './agentes.ts';
import type { DiaJunto } from './dias.ts';
import type { Ligacao } from './ligacoes.ts';

/** No domingo, a semana que termina hoje. Nos outros dias, a última que fechou. É a mesma regra do resumo do Tatame. */
export const semanaFechada = (h: Dia): Dia => { const seg = inicioSemana(h); return somarDias(seg, 6) === h ? seg : somarDias(seg, -7); };
/** O cartão aparece no domingo e na segunda. */
export const horaDeFechar = (h: Dia) => h === inicioSemana(h) || h === somarDias(inicioSemana(h), 6);

export interface AjusteDaSemana { titulo: string; motivo: string; acao: string; ligacao?: Ligacao; agenda?: boolean; href?: string }
export interface Fechamento { vazia: boolean; feitos: number; marcados: number; minutos: number; difTreinos: number; anotados: number; kcal: number | null; difKcal: number | null; proteina: number; comMeta: number; peso: number | null; difPeso: number | null; sonoRuim: number; dor: number; respostas: number; ajuste: AjusteDaSemana }
interface Entrada { semana: DiaJunto[]; antes: DiaJunto[]; marcados: number; agendaMarcada: boolean; pesos: { data: Dia; peso: number }[]; ligacoes: Ligacao[]; temPlano: boolean }

const n0 = (x: number) => Math.round(x).toLocaleString('pt-BR');
export function fecharSemana({ semana, antes, marcados, agendaMarcada, pesos, ligacoes, temPlano }: Entrada): Fechamento {
  const e = analisarEvolucao(semana), feitos = semana.filter((d) => d.treinos).length;
  const media = (dias: DiaJunto[]) => { const l = pesos.filter((p) => dias.length && p.data >= dias[0].data && p.data <= dias.at(-1)!.data).map((p) => p.peso); return l.length ? l.reduce((s, x) => s + x, 0) / l.length : null; };
  const peso = media(semana), pesoAntes = media(antes), meta = semana.filter((d) => d.alvo?.kcal), alvo = meta.length ? meta.reduce((s, d) => s + d.alvo!.kcal, 0) / meta.length : null;
  // Um só, o que mais pesa: primeiro o que os dois apps já mostram juntos, depois o que falta para enxergar a próxima semana.
  const ligacao = ligacoes.find((l) => !l.boa);
  const ajuste: AjusteDaSemana = ligacao ? { titulo: ligacao.titulo, motivo: ligacao.motivo, acao: ligacao.acao, ligacao }
    : !temPlano ? { titulo: 'Completar o perfil no Prato', motivo: 'Sem ele, não dá para comparar a comida com o treino.', acao: 'Altura, peso, idade e objetivo bastam.', href: '/prato/#/perfil' }
    : e.registrados < 4 ? { titulo: 'Anotar a comida em mais dias', motivo: `Foram ${e.registrados === 1 ? '1 dia' : `${e.registrados} dias`} nesta semana. Com quatro ou mais, dá para ver o que ajuda no treino.`, acao: 'Em Hoje, no Prato, “Comi isto” registra a refeição do cardápio com um toque.', href: '/prato/#/hoje' }
    : e.comMeta >= 3 && e.metaProteina / e.comMeta < 0.5 ? { titulo: 'Chegar na proteína em mais dias', motivo: `Você bateu a meta em ${e.metaProteina} de ${e.comMeta} dias. É ela que protege o músculo.`, acao: 'Comece pelo lanche da tarde: ovo, iogurte ou frango resolvem a maior parte.', href: '/prato/#/plano' }
    : agendaMarcada && marcados - feitos >= 2 ? { titulo: 'Acertar os dias de treino', motivo: `Eram ${marcados} treinos marcados e ${feitos === 1 ? 'foi registrado 1' : `foram registrados ${feitos}`}. A comida aumenta nos dias marcados, com treino ou sem.`, acao: 'Marque só os dias que cabem na sua semana, ou registre os treinos que faltaram.', agenda: true }
    : { titulo: 'Repetir a semana', motivo: 'Nada pediu mudança.', acao: 'Mantenha os dias e o cardápio, e meça de novo no próximo domingo.' };
  return {
    vazia: !feitos && !e.registrados, feitos, marcados, minutos: e.minutos, difTreinos: feitos - antes.filter((d) => d.treinos).length,
    anotados: e.registrados, kcal: e.kcal, difKcal: e.kcal != null && alvo ? e.kcal - alvo : null, proteina: e.metaProteina, comMeta: e.comMeta,
    peso, difPeso: peso != null && pesoAntes != null ? peso - pesoAntes : null,
    sonoRuim: semana.filter((d) => d.sono === 0).length, dor: semana.filter((d) => d.dor === 2).length, respostas: semana.filter((d) => d.sono != null || d.energia != null || d.dor != null).length, ajuste,
  };
}
const plural = (n: number, um: string, muitos: string) => `${n0(n)} ${n === 1 ? um : muitos}`, n1 = (x: number) => (Math.round(x * 10) / 10).toLocaleString('pt-BR');
/** As frases de cada lado, sem elogio nem bronca. */
export function frases(f: Fechamento) {
  const horas = f.minutos >= 60 ? `${n1(f.minutos / 60)} h` : `${n0(f.minutos)} min`;
  return {
    treino: f.feitos ? [`${plural(f.feitos, 'dia', 'dias')} de treino${f.minutos ? `, ${horas} no tatame` : ''}.`, f.difTreinos ? `${plural(Math.abs(f.difTreinos), 'dia', 'dias')} a ${f.difTreinos > 0 ? 'mais' : 'menos'} que na semana anterior.` : 'Igual à semana anterior.'] : ['Nenhum treino registrado.'],
    comida: f.anotados ? [`Comida anotada em ${plural(f.anotados, 'dia', 'dias')}.`, ...(f.kcal != null ? [`${n0(f.kcal)} kcal por dia, em média${f.difKcal == null ? '' : Math.abs(f.difKcal) < 100 ? ', perto da meta' : `, ${n0(Math.abs(f.difKcal))} ${f.difKcal > 0 ? 'acima' : 'abaixo'} da meta`}.`] : []), ...(f.comMeta ? [`Proteína na meta em ${f.proteina} de ${plural(f.comMeta, 'dia', 'dias')}.`] : [])] : ['Nenhuma comida anotada.'],
    corpo: [...(f.peso != null ? [`Peso médio de ${n1(f.peso)} kg${f.difPeso == null ? '' : Math.abs(f.difPeso) < 0.15 ? ', igual à semana anterior' : `, ${n1(Math.abs(f.difPeso))} kg a ${f.difPeso > 0 ? 'mais' : 'menos'} que na anterior`}.`] : ['Sem pesagem nesta semana.']), ...(f.respostas ? [f.sonoRuim || f.dor ? [f.sonoRuim && `${plural(f.sonoRuim, 'noite mal dormida', 'noites mal dormidas')}`, f.dor && `${plural(f.dor, 'dia', 'dias')} com dor`].filter(Boolean).join(' e ') + '.' : 'Sem noite ruim nem dor forte nos dias que você respondeu.'] : [])],
  };
}
