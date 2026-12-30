// Contas do corpo: gasto, gordura estimada e tendência do peso. Funções puras; as fontes estão em fontes.js.
import type { Dia, Gasto, GastoReal, Medida, Perfil, Pesagem, Ponto, RitmoPeso, Rotina, Serie, Sexo } from '../tipos.ts';
import { diferencaDias, somarDias } from '../../../public/js/nucleo/datas.js';

export const idade = (nascimento: Dia, data: Dia) => {
  if (!nascimento) return 0;
  const [a, m, d] = nascimento.split('-').map(Number), [A, M, D] = data.split('-').map(Number);
  return A - a - (M < m || (M === m && D < d) ? 1 : 0);
};
// Nada aqui usa IMC (regra do dono, 29/12/2026): ele não separa músculo de gordura e erra feio em quem treina.
export const massaMagra = (peso: number, gordura: number) => peso * (1 - gordura / 100);

export interface Pessoa { sexo: Sexo | ''; peso: number; altura: number; anos: number; gordura?: number | null }
/**
 * Gasto em repouso. Com a gordura medida, Cunningham (1991), que conta só a massa magra: mais músculo, mais gasto.
 * Sem medida, Mifflin-St Jeor (1990), por peso, altura, idade e sexo.
 */
export const repouso = ({ sexo, peso, altura, anos, gordura }: Pessoa) => (gordura && gordura > 0 ? 370 + 21.6 * massaMagra(peso, gordura) : 10 * peso + 6.25 * altura - 5 * anos + (sexo === 'h' ? 5 : -161));

/** Rotina fora do treino, sobre o repouso. O treino entra à parte, para não contar duas vezes. */
export const ROTINAS: Record<Rotina, [string, number]> = { sentado: ['Sentado quase o dia todo', 1.35], misto: ['Parte do dia em pé ou andando', 1.45], ativo: ['Trabalho pesado, em pé o dia todo', 1.6] };
/**
 * Compêndio 2024: 5,3 MET em ritmo de aula. O rola passa disso (10,3), mas a aula também tem explicação, espera e troca de parceiro.
 * 1 MET já está no repouso. Do que sobra, o corpo compensa em média 28% gastando menos no resto do dia (Careau, 2021).
 */
export const MET_AULA = 5.3, FICA = 0.72;
export const gastoTreino = (peso: number, minutos: number) => (MET_AULA - 1) * peso * (minutos / 60) * FICA;

export function gastoDiario({ sexo, peso, altura, anos, gordura, rotina, treinosSemana, minutosTreino }: Pessoa & Pick<Perfil, 'rotina' | 'treinosSemana' | 'minutosTreino'>): Gasto {
  const r = repouso({ sexo, peso, altura, anos, gordura }), treino = gastoTreino(peso, minutosTreino);
  return { repouso: r, semTreino: r * ROTINAS[rotina][1], treino, media: r * ROTINAS[rotina][1] + treino * treinosSemana / 7 };
}

/** Gordura pela fita, Hodgdon e Beckett (Marinha dos EUA, 1984). Erro padrão: 3,5 pontos (homens) e 3,7 (mulheres). */
export const ERRO_FITA = { h: 3.5, m: 3.7 };
export function gorduraFita({ sexo, altura, cintura, pescoco, quadril }: { sexo: Sexo | ''; altura: number; cintura?: number; pescoco?: number; quadril?: number }): number | null {
  if (!altura || !cintura || !pescoco || (sexo === 'm' && !quadril)) return null;
  const volta = sexo === 'h' ? cintura - pescoco : cintura + (quadril ?? 0) - pescoco;
  if (volta <= 0) return null;
  const densidade = sexo === 'h' ? 1.0324 - 0.19077 * Math.log10(volta) + 0.15456 * Math.log10(altura) : 1.29579 - 0.35004 * Math.log10(volta) + 0.221 * Math.log10(altura);
  const g = 495 / densidade - 450;
  return g > 2 && g < 65 ? Math.round(g * 10) / 10 : null;
}
/** A série de gordura de um método só: fita e balança não se misturam, porque cada uma erra para um lado. */
export function serieGordura(medidas: Medida[], perfil: Pick<Perfil, 'sexo' | 'altura'>): Serie[] {
  const fita = medidas.flatMap((m): Ponto[] => { const valor = gorduraFita({ sexo: perfil.sexo, altura: perfil.altura, ...m }); return valor ? [{ data: m.data, valor }] : []; });
  const outros: Record<string, Ponto[]> = {};
  for (const m of medidas) if (m.gordura) (outros[m.metodo || 'outro'] ??= []).push({ data: m.data, valor: m.gordura });
  const series: Serie[] = [...(fita.length ? [{ metodo: 'fita', pontos: fita }] : []), ...Object.entries(outros).map(([metodo, pontos]) => ({ metodo, pontos }))];
  // O que você só estimou vale enquanto não houver medida de verdade.
  const chute = (s: Serie) => +(s.metodo === 'estimativa'), fim = (s: Serie) => s.pontos.at(-1)!.data;
  return series.sort((a, b) => chute(a) - chute(b) || (fim(a) < fim(b) ? 1 : fim(a) > fim(b) ? -1 : 0));
}

/** Massa magra ao longo do tempo: cada medida de gordura com o peso mais perto dela, até 7 dias. */
export function serieMagra(pontos: Ponto[], pesos: Pesagem[]): Ponto[] {
  return pontos.flatMap(({ data, valor }) => {
    const p = pesos.filter((x) => Math.abs(diferencaDias(x.data, data)) <= 7).sort((a, b) => Math.abs(diferencaDias(a.data, data)) - Math.abs(diferencaDias(b.data, data)))[0];
    return p ? [{ data, valor: Math.round(massaMagra(p.peso, valor) * 10) / 10 }] : [];
  });
}

/** Média que segue o peso e ignora o sobe e desce de água: cada dia puxa 10% da diferença. */
export function tendencia(pesos: Pesagem[]): (Pesagem & { media: number })[] {
  let t: number | null = null, antes = '';
  return pesos.map(({ data, peso }) => {
    if (t == null) t = peso; else { const k = 1 - 0.9 ** Math.max(1, diferencaDias(antes, data)); t += k * (peso - t); }
    antes = data;
    return { data, peso, media: t };
  });
}
/** Quilos por semana, por reta nos últimos `dias`. Precisa de 4 pesagens em pelo menos 10 dias. */
export function ritmoPeso(pesos: Pesagem[], data: Dia, dias = 28): RitmoPeso | null {
  const l = pesos.filter((p) => p.data > somarDias(data, -dias) && p.data <= data);
  if (l.length < 4 || diferencaDias(l[0].data, l.at(-1)!.data) < 10) return null;
  const x = l.map((p) => diferencaDias(l[0].data, p.data)), y = l.map((p) => p.peso), mx = x.reduce((a, b) => a + b) / x.length, my = y.reduce((a, b) => a + b) / y.length;
  const cima = x.reduce((s, v, i) => s + (v - mx) * (y[i] - my), 0), baixo = x.reduce((s, v) => s + (v - mx) ** 2, 0);
  return { semana: cima / baixo * 7, pesagens: l.length, dias: diferencaDias(l[0].data, l.at(-1)!.data) };
}

/**
 * Gasto medido em você: o que comeu menos o que o peso mudou (1 kg ≈ 7.700 kcal).
 * Só vale com 14 dias, 10 deles anotados por inteiro (acima de metade do repouso), e peso acompanhado.
 */
export function gastoMedido({ kcalPorDia, pesos, data, repouso: r }: { kcalPorDia: Record<Dia, number>; pesos: Pesagem[]; data: Dia; repouso: number }): GastoReal {
  // Um peso por data. Comida e variação do peso precisam cobrir o mesmo intervalo.
  const desde = somarDias(data,-28);
  const validos = pesos.filter(p=>p.data>=desde && p.data<=data && p.peso>0 && Number.isFinite(p.peso));
  const serie = [...new Map(validos.map(p=>[p.data,p])).values()].sort((a,b)=>a.data.localeCompare(b.data));
  const ritmo = ritmoPeso(serie,data,29);
  const inicio = serie[0]?.data ?? somarDias(data,-14), fim = serie.length>1 ? serie.at(-1)!.data : data;
  const dias = Object.entries(kcalPorDia).filter(([d,k])=>d>=inicio && d<=fim && d<data && Number.isFinite(k) && k>r*0.5);
  const minimo = Math.max(10,Math.ceil((diferencaDias(inicio,fim)+(fim===data?0:1))*0.7));
  if (!ritmo || ritmo.dias<13 || dias.length<minimo) return { falta:{dias:Math.max(0,minimo-dias.length),pesagens:Math.max(0,4-serie.length)} };
  const media = dias.reduce((s, [, k]) => s + k, 0) / dias.length;
  const kcal = Math.round(media - ritmo.semana * 7700 / 7);
  if (kcal < r || kcal > 8000 || Math.abs(ritmo.semana)>serie.at(-1)!.peso*0.01)
    return { aviso:'Variação de peso ou gasto fora da faixa de ajuste. Confira os registros com um nutricionista antes de alterar a meta.' };
  return { inicio, fim, kcal, comeu: Math.round(media), ritmo: ritmo.semana, dias: dias.length };
}
