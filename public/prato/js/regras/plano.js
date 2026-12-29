// Do perfil às metas do dia, com travas de saúde. Funções puras; cada número tem fonte em fontes.js.
import { gastoDiario, gorduraPeloImc, idade, imc, pesoNoImc } from './corpo.js';

export const OBJETIVOS = { perder: 'Perder gordura', manter: 'Manter o peso', ganhar: 'Ganhar músculo' };
/** Parte do peso por semana. O estudo com atletas que perderam 0,7% ganhou massa magra; o de 1,4%, não. */
export const RITMOS = { leve: ['Leve', 0.0025], normal: ['Normal', 0.005], firme: ['Firme', 0.007] };
export const CONDICOES = {
  gestante: 'Gravidez ou amamentação', rim: 'Doença nos rins', diabetes: 'Diabetes com insulina ou remédio que baixa o açúcar', transtorno: 'Transtorno alimentar, agora ou no passado', coracao: 'Doença do coração ou pressão sem controle', cirurgia: 'Cirurgia bariátrica',
};
export const DEFICIT_MAXIMO = 500, KCAL_POR_KG = 7700;
const arred = (x, n) => Math.round(x / n) * n;

/** Motivos para não montar dieta sozinho. Com qualquer um, o app só registra. */
export function impedimentos(perfil, peso, data) {
  const l = [], anos = idade(perfil.nascimento, data);
  if (perfil.nascimento && anos < 18) l.push('Menores de 18 anos precisam de plano feito por nutricionista.');
  for (const c of perfil.condicoes) if (CONDICOES[c]) l.push(`${CONDICOES[c]}: a dieta precisa ser feita com médico e nutricionista.`);
  if (peso && perfil.altura && imc(peso, perfil.altura) < 17) l.push('Seu peso está bem abaixo do esperado para a altura: procure um médico antes de mudar a alimentação.');
  return l;
}
export const perfilCompleto = (p, peso) => !!(p.sexo && p.nascimento && p.altura >= 120 && p.objetivo && peso >= 30);

/**
 * Metas do dia. `gordura` é a porcentagem estimada, se houver.
 * Devolve { impedido } ou { kcal, treino, descanso, p, g, fibra, agua, gasto, avisos, conta }.
 */
export function montarPlano(perfil, { peso, gordura = null, data }) {
  if (!perfilCompleto(perfil, peso)) return null;
  const impedido = impedimentos(perfil, peso, data);
  if (impedido.length) return { impedido };
  const h = perfil.sexo === 'h', anos = idade(perfil.nascimento, data), avisos = [];
  const estimado = gastoDiario({ ...perfil, peso, anos });
  // O gasto medido em você vale mais do que a fórmula, mas só até 20% de distância dela: anotação incompleta derruba o número.
  const media = perfil.gastoMedido ? Math.min(estimado.media * 1.2, Math.max(estimado.media * 0.8, perfil.gastoMedido)) : estimado.media;
  let { objetivo } = perfil, mudanca = 0;
  const magro = gordura != null && gordura < (h ? 10 : 18);
  if (objetivo === 'perder' && (imc(peso, perfil.altura) < 18.5 || (perfil.metaPeso && peso <= perfil.metaPeso) || magro)) {
    avisos.push(magro ? 'Sua gordura estimada já está baixa. Emagrecer mais custa músculo, energia e hormônio: o plano ficou em manter.'
      : perfil.metaPeso && peso <= perfil.metaPeso ? 'Você chegou ao peso da meta: o plano passou a manter.' : 'Seu peso já está na faixa baixa para a altura: o plano ficou em manter.');
    objetivo = 'manter';
  }
  if (perfil.objetivo === 'perder' && perfil.metaPeso && imc(perfil.metaPeso, perfil.altura) < 18.5) avisos.push(`A meta de ${perfil.metaPeso} kg fica abaixo do peso saudável para a sua altura. Use pelo menos ${Math.ceil(pesoNoImc(18.5, perfil.altura))} kg.`);
  if (objetivo === 'perder') {
    const pedido = peso * RITMOS[perfil.ritmo][1] * KCAL_POR_KG / 7;
    mudanca = -Math.min(pedido, DEFICIT_MAXIMO, media * 0.25);
    if (pedido > -mudanca + 1) avisos.push('O ritmo pedido passava do corte seguro. Limitei a no máximo 500 kcal por dia, para proteger o músculo.');
  } else if (objetivo === 'ganhar') mudanca = media * 0.1;

  // Pisos: nunca abaixo do repouso, nem deixando menos de 30 kcal por kg de massa magra depois de pagar o treino.
  const magra = peso * (1 - (gordura ?? gorduraPeloImc({ ...perfil, peso, anos })) / 100), treinoDia = estimado.treino * perfil.treinosSemana / 7;
  const piso = Math.max(estimado.repouso, 30 * magra + treinoDia);
  let kcal = media + mudanca;
  if (kcal < piso) { kcal = Math.min(piso, media); if (objetivo === 'perder') avisos.push('Subi as calorias até o mínimo que protege hormônio, osso e treino. A perda fica mais lenta, e tudo bem.'); }
  kcal = arred(kcal, 10);

  // Quem está bem acima do peso não precisa de proteína sobre o peso todo: conta até o IMC 27.
  const ref = Math.min(peso, pesoNoImc(27, perfil.altura));
  const p = arred(ref * (objetivo === 'perder' ? 2 : objetivo === 'ganhar' ? 1.8 : 1.6), 5);
  const gorduraDia = arred(Math.min(Math.max(0.8 * ref, kcal * 0.25 / 9), kcal * 0.33 / 9), 5);
  const comC = (k) => ({ kcal: k, p, g: gorduraDia, c: Math.max(0, arred((k - p * 4 - gorduraDia * 9) / 4, 5)) });
  // Dia de treino come mais, dia de descanso come menos, e a média da semana é a mesma. A diferença é só carboidrato.
  const n = Math.min(7, perfil.treinosSemana), dif = n > 0 && n < 7 ? Math.min(300, estimado.treino * 0.6) : 0;
  let treino = arred(kcal + dif * (7 - n) / 7, 10), descanso = arred(kcal - dif * n / 7, 10);
  if (descanso < estimado.repouso) { descanso = arred(Math.max(descanso, Math.min(kcal, estimado.repouso)), 10); treino = Math.max(treino, descanso); }
  return {
    objetivo, media: comC(kcal), treino: comC(treino), descanso: comC(descanso), fibra: Math.max(25, arred(kcal * 0.014, 1)),
    agua: { descanso: h ? 2000 : 1600, treino: (h ? 2000 : 1600) + arred(perfil.minutosTreino * 10, 100) },
    gasto: Math.round(media), estimado, medido: !!perfil.gastoMedido, mudanca: Math.round(kcal - media), porSemana: (kcal - media) * 7 / KCAL_POR_KG, piso: Math.round(piso), avisos,
    carboPorKg: { treino: comC(treino).c / peso, descanso: comC(descanso).c / peso },
  };
}
/** Semanas até a meta, no ritmo do plano. */
export function semanasAteMeta(plano, peso, meta) {
  if (!meta || !plano || Math.abs(plano.porSemana) < 0.05 || Math.sign(meta - peso) !== Math.sign(plano.porSemana)) return null;
  return Math.ceil(Math.abs(meta - peso) / Math.abs(plano.porSemana));
}
