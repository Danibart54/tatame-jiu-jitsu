import { somarDias } from '../../../public/js/nucleo/datas.js';
import { analisarRecuperacao } from './agentes.ts';
import { mediaDe, type DiaJunto } from './dias.ts';
import { MINIMO } from './ligacoes.ts';

// Recebe dias consecutivos em ordem crescente, terminando hoje.
// A cobertura descreve os registros disponíveis, não uma probabilidade clínica.
export function coordenarDia(dias: DiaJunto[], pausa: boolean) {
  const semana = dias.slice(-7),
    hoje = semana.at(-1),
    ontem = semana.at(-2);
  const r = analisarRecuperacao(semana);
  const completo = hoje && [hoje.sono, hoje.energia, hoje.dor].every((v) => v != null && [0, 1, 2].includes(v));
  const refeicao =
    ontem?.valido && ontem.comeu && ontem.alvo?.kcal ? Math.min(1, ontem.comeu.kcal / ontem.alvo.kcal) : null;
  const carga = semana.some((d) => d.treinos) ? Math.max(0, 1 - r.fortes / 5) : null;
  const fatores: [string, number, number | null][] = [
    ['Sono', 25, completo ? hoje!.sono! / 2 : null],
    ['Energia', 25, completo ? hoje!.energia! / 2 : null],
    ['Conforto físico', 25, completo ? 1 - hoje!.dor! / 2 : null],
    ['Treinos fortes em 7 dias', 15, carga],
    ['Energia alimentar de ontem', 10, refeicao],
  ];
  const peso = fatores.reduce((s, [, p, v]) => s + (v == null ? 0 : p), 0);
  const soma = fatores.reduce((s, [, p, v]) => s + p * (v ?? 0), 0);
  const cobertura = r.respostas >= 5 && peso === 100 ? 'alta' : r.respostas >= 3 && peso >= 85 ? 'média' : 'baixa';
  const cuidado = r.estado === 'dor';
  const leve = r.estado === 'leve' || hoje?.dor === 1 || hoje?.energia === 0 || hoje?.sono === 0 || r.fortes >= 4;
  const nota = completo && !cuidado && !pausa ? Math.round((100 * soma) / peso) : null;
  const modo = cuidado ? 'dor' : pausa ? 'pausa' : !completo ? 'incompleto' : leve ? 'leve' : 'rotina';
  return { nota, cobertura, modo, fatores, fortes: r.fortes, respostas: r.respostas } as const;
}

// Nunca orienta intensificar o treino com base na pontuação.
export function orientarRotina(
  modo: ReturnType<typeof coordenarDia>['modo'],
  treinou: boolean,
  previsto: boolean,
) {
  if (modo === 'dor')
    return 'Hoje é dia de cuidar. Evite movimentos dolorosos. Se a dor for forte ou persistir, procure avaliação profissional.';
  if (modo === 'pausa') return 'Semana de pausa. Retome as metas de treino quando a pausa terminar.';
  if (modo === 'incompleto') return 'Registre sono, energia e dor para ver a leitura de hoje.';
  if (modo === 'leve')
    return treinou ? 'Priorize a recuperação depois da aula.' : 'Priorize descanso e revisão sem esforço físico.';
  if (treinou) return 'Treino registrado. Anote o que funcionou e o que quer rever.';
  return previsto
    ? 'Confira o foco da aula e ajuste o treino a como você se sente.'
    : 'Aproveite o dia sem aula prevista para revisar uma técnica.';
}

export function descobrirPadroes(dias: DiaJunto[]) {
  const indice = new Map(dias.map((d) => [d.data, d]));
  const treinos = dias.slice(-90).filter((d) => d.treinos && d.energia != null);
  function comparar(nome: string, grupo: (d: DiaJunto) => boolean | undefined) {
    const a: number[] = [],
      b: number[] = [];
    for (const d of treinos) {
      const x = grupo(d);
      if (x != null) (x ? a : b).push(d.energia!);
    }
    const com = mediaDe(a, (v) => v, MINIMO),
      sem = mediaDe(b, (v) => v, MINIMO);
    return { nome, a: a.length, b: b.length, medias: com != null && sem != null ? [com, sem] : null };
  }
  return [
    comparar('Sono bom ou regular/ruim', (d) => (d.sono == null ? undefined : d.sono === 2)),
    comparar('Água na meta ou abaixo na véspera', (d) => {
      const antes = indice.get(somarDias(d.data, -1));
      if (antes?.alvo?.agua && antes.agua > 0) return antes.agua >= antes.alvo.agua;
    }),
    comparar('Proteína na meta ou abaixo na véspera', (d) => {
      const antes = indice.get(somarDias(d.data, -1));
      if (antes?.valido && antes.comeu && antes.alvo?.p) return antes.comeu.p >= antes.alvo.p;
    }),
  ];
}

interface Eixo {
  nome: string;
  pratica: number | null;
  relatos: number;
  teoria: number | null;
  perguntas: number;
}
export function lerEixos(eixos: Eixo[]) {
  const pratica = eixos.filter((e) => e.pratica != null && e.relatos >= 5).sort((a, b) => b.pratica! - a.pratica!);
  const lacuna = pratica
    .filter((e) => e.perguntas >= 5 && e.teoria != null && e.teoria - e.pratica! >= 15)
    .sort((a, b) => b.teoria! - b.pratica! - (a.teoria! - a.pratica!))[0];
  return { destaque: pratica[0], lacuna };
}
