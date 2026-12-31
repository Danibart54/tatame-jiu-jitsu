// Do perfil às metas do dia, com travas de saúde. Funções puras; cada número tem fonte em fontes.js.
import type { Dia, Impedido, Metas, Objetivo, Perfil, Plano, Ritmo } from '../tipos.ts';
import { FICA, gastoDiario, idade, massaMagra } from './corpo.ts';

export const OBJETIVOS: Record<Objetivo, string> = { perder: 'Perder gordura', manter: 'Manter o peso', ganhar: 'Ganhar músculo' };
/** Parte do peso por semana. O estudo com atletas que perderam 0,7% ganhou massa magra; o de 1,4%, não. */
export const RITMOS: Record<Ritmo, [string, number]> = { leve: ['Leve', 0.0025], normal: ['Normal', 0.005], firme: ['Firme', 0.007] };
export const CONDICOES: Record<string, string> = {
  gestante: 'Gravidez ou amamentação', rim: 'Doença nos rins', diabetes: 'Diabetes com insulina ou remédio que baixa o açúcar', transtorno: 'Transtorno alimentar, agora ou no passado', coracao: 'Doença do coração ou pressão sem controle', cirurgia: 'Cirurgia bariátrica',
};
export const limitarGasto = (estimado:number, observado:number) => Math.min(estimado*1.2, Math.max(estimado*0.8,observado));
export const DEFICIT_MAXIMO = 500, KCAL_POR_KG = 7700;
/** Gordura em que emagrecer mais deixa de valer a pena, e a que já é sinal de alerta. */
const MAGRO = { h: 10, m: 18 }, ALERTA = { h: 5, m: 12 };
/** Gordura comum em quem treina: serve só para achar o peso de referência de quem tem gordura a mais. */
const COMUM = { h: 20, m: 28 };
const arred = (x: number, n: number) => Math.round(x / n) * n;

/** Motivos para não montar dieta sozinho. Com qualquer um, o app só registra. */
export function impedimentos(perfil: Perfil, gordura: number | null, data: Dia) {
  const l: string[] = [], anos = idade(perfil.nascimento, data);
  if (perfil.nascimento && anos < 18) l.push('Menores de 18 anos precisam de plano feito por nutricionista.');
  for (const c of perfil.condicoes) if (CONDICOES[c]) l.push(`${CONDICOES[c]}: a dieta precisa ser feita com médico e nutricionista.`);
  if (gordura != null && perfil.sexo && gordura < ALERTA[perfil.sexo]) l.push('Sua gordura medida está perigosamente baixa. Confira a medida; se estiver certa, procure um médico antes de mudar a alimentação.');
  return l;
}
export const perfilCompleto = (p: Perfil, peso: number) => !!(p.sexo && p.nascimento && p.altura >= 120 && p.objetivo && peso >= 30);

/**
 * Metas do dia. `gordura` é a porcentagem medida (fita, balança, dobras), ou null. Tudo que depende do corpo sai da massa magra.
 * Devolve { impedido } ou { kcal, treino, descanso, p, g, fibra, agua, gasto, avisos, conta }.
 */
export function montarPlano(perfil: Perfil, { peso, gordura = null, estimativa = false, data }: { peso: number; gordura?: number | null; estimativa?: boolean; data: Dia }): Plano | Impedido | null {
  if (!perfilCompleto(perfil, peso) || !perfil.sexo || !perfil.objetivo) return null;
  const impedido = impedimentos(perfil, gordura, data);
  if (impedido.length) return { impedido };
  const h = perfil.sexo === 'h', anos = idade(perfil.nascimento, data), avisos: string[] = [], magra = gordura == null ? null : massaMagra(peso, gordura), minimo = MAGRO[perfil.sexo];
  const estimado = gastoDiario({ ...perfil, peso, anos, gordura });
  // O gasto medido em você vale mais do que a fórmula, mas só até 20% de distância dela: anotação incompleta derruba o número.
  const media = perfil.gastoMedido ? limitarGasto(estimado.media, perfil.gastoMedido) : estimado.media;
  let objetivo: Objetivo = perfil.objetivo, mudanca = 0;
  // Sem a gordura não dá para saber se há o que perder: o peso sozinho confunde músculo com gordura.
  const faltaFita = objetivo === 'perder' && magra == null, magro = gordura != null && gordura < minimo, naMeta = perfil.metaPeso && peso <= perfil.metaPeso;
  if (faltaFita) { avisos.push('Para cortar calorias com segurança, preciso saber quanto do seu peso é músculo. Meça cintura e pescoço, ou diga no perfil a gordura que você acha que tem. Até lá, o plano é manter.'); objetivo = 'manter'; } else if (objetivo === 'perder' && (magro || naMeta)) {
    avisos.push(magro ? 'Sua gordura medida já está baixa. Emagrecer mais custa músculo, energia e hormônio: o plano ficou em manter.' : 'Você chegou ao peso da meta: o plano passou a manter.');
    objetivo = 'manter';
  }
  if (gordura != null && estimativa) avisos.push(`Os ${String(gordura).replace('.', ',')}% de gordura são estimativa sua. Quando medir cintura e pescoço, a medida passa a valer.`);
  const menorMeta = magra == null ? 0 : magra / (1 - minimo / 100);
  if (perfil.objetivo === 'perder' && perfil.metaPeso && perfil.metaPeso < menorMeta) avisos.push(`Com a sua massa magra, chegar a ${String(perfil.metaPeso).replace('.', ',')} kg custaria músculo. Use pelo menos ${Math.ceil(menorMeta)} kg.`);
  if (objetivo === 'perder') {
    const pedido = peso * RITMOS[perfil.ritmo][1] * KCAL_POR_KG / 7;
    mudanca = -Math.min(pedido, DEFICIT_MAXIMO, media * 0.25);
    if (pedido > -mudanca + 1) avisos.push('O ritmo pedido passava do corte seguro. Limitei a no máximo 500 kcal por dia, para proteger o músculo.');
  } else if (objetivo === 'ganhar') mudanca = media * 0.1;

  // Separar repouso e dias ativos antes de calcular a média. A média não pode
  // deixar o dia com exercício abaixo da referência ao redistribuir carboidrato.
  // Com os dias marcados, quem treina duas vezes no mesmo dia tem menos dias do que treinos.
  const n = perfil.diasTreino?.length || Math.min(7, Math.round(perfil.treinosSemana));
  const acima = (v: number) => Math.ceil(v / 10) * 10;
  const base = magra == null ? 0 : 30 * magra;
  const pisoDescanso = acima(Math.max(estimado.repouso, base));
  const custoAtivo = estimado.treino / FICA * Math.max(1, perfil.treinosSemana / (perfil.diasTreino?.length || 7));
  const pisoTreino = Math.max(pisoDescanso, acima(base ? base + custoAtivo : 0));
  const piso = acima((pisoTreino * n + pisoDescanso * (7 - n)) / 7);
  const kcal = Math.max(piso, acima(media + mudanca));
  if (media + mudanca < piso) {
    avisos.push('A meta foi ajustada ao limite inferior estimado. Ele não garante que a ingestão seja adequada ao seu treino.');
    if (media < piso) {
      if (objetivo === 'perder') objetivo = 'manter';
      avisos.push('O gasto informado ficou abaixo da referência. Confira se os registros estão completos e reveja o plano com nutricionista esportivo antes de reduzir a alimentação.');
    }
  }

  // A proteína segue a massa magra: é o peso que você teria com a gordura comum de quem treina, sem passar do peso de hoje.
  const ref = magra == null ? peso : Math.min(peso, magra / (1 - COMUM[perfil.sexo] / 100));
  const p = arred(ref * (magra == null ? 1.6 : { perder: 2, ganhar: 1.8, manter: 1.6 }[objetivo]), 5);
  const gorduraDia = arred(Math.min(Math.max(0.8 * ref, kcal * 0.25 / 9), kcal * 0.33 / 9), 5);
  const comC = (k: number): Metas => ({ kcal: k, p, g: gorduraDia, c: Math.max(0, arred((k - p * 4 - gorduraDia * 9) / 4, 5)) });
  // Dia de treino come mais, dia de descanso come menos, e a média da semana é a mesma. A diferença é só carboidrato.
  const dif = n > 0 && n < 7 ? Math.min(300, estimado.treino * 0.6) : 0;
  const maxTreino = n ? Math.floor((7 * kcal - (7 - n) * pisoDescanso) / n) : Infinity;
  const treino = Math.max(pisoTreino, Math.min(maxTreino, arred(kcal + dif * (7 - n) / 7, 10)));
  const descanso = n === 7 ? kcal : Math.max(pisoDescanso, Math.round((7 * kcal - n * treino) / (7 - n)));
  return {
    objetivo, media: comC(kcal), treino: comC(treino), descanso: comC(descanso), fibra: Math.max(25, arred(kcal * 0.014, 1)),
    agua: { descanso: h ? 2000 : 1600, treino: (h ? 2000 : 1600) + arred(perfil.minutosTreino * 10, 100) },
    gasto: Math.round(media), estimado, medido: !!perfil.gastoMedido, magra, gordura, faltaFita, mudanca: Math.round(kcal - media), porSemana: (kcal - media) * 7 / KCAL_POR_KG, piso, pisoTreino, pisoDescanso, avisos,
    carboPorKg: { treino: comC(treino).c / peso, descanso: comC(descanso).c / peso },
  };
}
/** Semanas até a meta, no ritmo do plano. */
export function semanasAteMeta(plano: Plano | null, peso: number | undefined, meta: number) {
  if (!meta || !peso || !plano || Math.abs(plano.porSemana) < 0.05 || Math.sign(meta - peso) !== Math.sign(plano.porSemana)) return null;
  return Math.ceil(Math.abs(meta - peso) / Math.abs(plano.porSemana));
}
