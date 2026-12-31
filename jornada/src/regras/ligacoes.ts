// Ligações: o que só aparece quando se olha treino e comida juntos. No máximo três, da mais urgente para a menos.
// Cada uma diz o número que a sustenta. O que é de nutrição sai das fontes do Prato (prato/src/regras/fontes.ts: reds, garthe, acsm). Coincidência não é causa, e o texto não finge que é.
import { diferencaDias, somarDias } from '../../../public/js/nucleo/datas.js';
import type { Dia, Perfil, Plano, Ponto, RitmoPeso } from '../../../prato/src/tipos.ts';
import type { DiaJunto } from './dias.ts';

export type Ajuste = { objetivo: 'manter' } | { treinosSemana: number };
export interface Ligacao { id: string; forca: number; boa?: boolean; titulo: string; motivo: string; acao: string; ajuste?: { texto: string; aplicar: Ajuste }; href?: string }
export interface Entrada { dias: DiaJunto[]; treinosDesde: Dia | null; plano: Plano | null; perfil: Perfil; peso: number; ritmo: RitmoPeso | null; exame: Dia | null; gordura: Ponto[]; hoje: Dia; diasComDor: number }

const media = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
const n0 = (x: number) => Math.round(x).toLocaleString('pt-BR'), n1 = (x: number) => (Math.round(x * 10) / 10).toLocaleString('pt-BR');
/** Dias de cada lado para comparar dois grupos. Com menos, a diferença pode ser só acaso. */
export const MINIMO = 6;

export function ligar({ dias, treinosDesde, plano, perfil, peso, ritmo, exame, gordura, hoje, diasComDor }: Entrada): Ligacao[] {
  const l: Ligacao[] = [], ultimos = (n: number) => dias.filter((d) => d.data > somarDias(hoje, -n) && d.data < hoje), mes = ultimos(29), corta = plano?.objetivo === 'perder' && plano.mudanca < 0;

  const falta = exame ? diferencaDias(hoje, exame) : -1;
  if (corta && falta >= 0 && falta <= 14) l.push({ id: 'exame', forca: 100, titulo: falta === 0 ? 'Hoje é o exame' : `Exame em ${falta} ${falta === 1 ? 'dia' : 'dias'}: pause o corte`, motivo: `O Prato está tirando ${n0(-plano!.mudanca)} kcal por dia. Na reta final, vale mais chegar com energia do que perder os últimos gramas.`, acao: 'Coma na manutenção até o dia do exame e volte ao corte depois.', ajuste: { texto: 'Passar o Prato para manter', aplicar: { objetivo: 'manter' } } });

  if (corta && diasComDor >= 3) l.push({ id: 'dor', forca: 95, titulo: 'Dor repetida e pouca comida', motivo: `Você marcou dor em ${diasComDor} dos últimos 14 dias, e o plano está cortando calorias. Comer pouco por muito tempo atrapalha a recuperação.`, acao: 'Pause o corte até a dor passar e pegue leve no rola. Se a dor for forte, inchar ou não passar, procure um profissional de saúde.', ajuste: { texto: 'Pausar o corte', aplicar: { objetivo: 'manter' } } });
  else if (ritmo && peso && ritmo.semana < -peso * 0.01) l.push({ id: 'rapido', forca: 90, titulo: 'O peso está caindo rápido demais', motivo: `São ${n1(-ritmo.semana)} kg por semana, mais de 1% do seu peso. Nesse ritmo, parte costuma ser músculo.`, acao: 'Aumente a comida nos dias de treino, começando pelo arroz ou pela batata.', href: '/prato/#/plano' });

  // O plano do Prato supõe um número de treinos. O Tatame sabe quantos foram.
  if (plano && treinosDesde && diferencaDias(treinosDesde, hoje) >= 28) {
    const real = mes.filter((d) => d.treinos > 0).length / 4, usar = Math.round(real);
    if (Math.abs(real - perfil.treinosSemana) >= 1 && usar !== perfil.treinosSemana) l.push({ id: 'treinos', forca: 70, titulo: real < perfil.treinosSemana ? 'Você treina menos do que o plano conta' : 'Você treina mais do que o plano conta', motivo: `O Prato calcula ${perfil.treinosSemana} treinos por semana. Nas últimas quatro semanas foram ${n1(real)}, pelo Tatame. ${real < perfil.treinosSemana ? 'Suas calorias estão um pouco altas.' : 'Suas calorias estão um pouco baixas.'}`, acao: perfil.diasTreino?.length ? 'Confira os dias marcados no Prato.' : 'Acerte o número para as metas baterem com a vida real.', ...(perfil.diasTreino?.length ? { href: '/prato/#/perfil' } : { ajuste: { texto: `Usar ${usar} por semana`, aplicar: { treinosSemana: usar } } }) });
  }

  const treinou = mes.filter((d) => d.treinos > 0 && d.valido && d.alvo?.c && d.comeu);
  if (plano && treinou.length >= 4) {
    const c = media(treinou.map((d) => d.comeu!.c)), alvo = media(treinou.map(d=>d.alvo!.c));
    if (c < alvo * 0.75) l.push({ id: 'carbo', forca: 60, titulo: 'Pouco carboidrato nos dias de treino', motivo: `Média de ${n0(c)} g em ${treinou.length} dias de treino, e a meta média era ${n0(alvo)} g. Dia de treino pede mais dele do que dia de descanso.`, acao: 'Some uma fruta e um pão, ou uma concha de arroz, nas refeições antes da aula.', href: '/prato/#/plano' });
  }

  // Comida de ontem e energia de hoje, só com os seus registros.
  if (plano) {
    const por = new Map(dias.map((d) => [d.data, d])), pares = dias.flatMap((d) => { const antes = por.get(somarDias(d.data, -1)); return d.energia != null && antes?.valido && antes.alvo?.kcal && antes.comeu ? [{ energia: d.energia, bem: antes.comeu.kcal >= antes.alvo.kcal * 0.85 }] : []; });
    const bem = pares.filter((x) => x.bem).map((x) => x.energia), pouco = pares.filter((x) => !x.bem).map((x) => x.energia);
    if (bem.length >= MINIMO && pouco.length >= MINIMO && media(bem) - media(pouco) >= 0.5) l.push({ id: 'energia', forca: 55, titulo: 'Sua energia acompanha a comida da véspera', motivo: `De 0 a 2, ela ficou em ${n1(media(bem))} depois de ${bem.length} dias com pelo menos 85% da meta e em ${n1(media(pouco))} depois de ${pouco.length} dias abaixo dessa faixa. Pode haver outra causa, como o sono.`, acao: 'Na véspera de treino forte, não pule o jantar.' });
  }

  const g = gordura.filter((p) => p.data > somarDias(hoje, -90)), ini = g[0], fim = g.at(-1);
  if (ini && fim && diferencaDias(ini.data, fim.data) >= 21 && fim.valor <= ini.valor - 1) { const n = dias.filter((d) => d.data >= ini.data && d.data <= fim.data).reduce((s, d) => s + d.treinos, 0); l.push({ id: 'gordura', forca: 30, boa: true, titulo: 'A gordura está caindo', motivo: `De ${n1(ini.valor)}% para ${n1(fim.valor)}% em ${Math.round(diferencaDias(ini.data, fim.data) / 7)} semanas${n ? `, com ${n} treinos no caminho` : ''}.`, acao: 'Siga igual e meça de novo em duas semanas.' }); }
  const quinze = ultimos(15), juntos = quinze.filter((d) => d.tatame && d.prato).length;
  if (juntos >= 10) l.push({ id: 'trancado', forca: 20, boa: true, titulo: 'Os dois lados andam juntos', motivo: `Em ${juntos} dos últimos 14 dias você cuidou do jiu-jitsu e da alimentação.`, acao: 'É essa constância que muda o corpo e o jogo.' });
  return l.sort((a, b) => b.forca - a.forca).slice(0, 3);
}
