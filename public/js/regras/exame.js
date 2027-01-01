// Plano até o dia do exame. Só lê os registros: não cria treino, não muda revisão nem meta.
import { descansa, feita } from './descanso.js';
import { ultimos } from './simulado.js';
import { conferencias } from './manutencao.js';
import { deChave, diferencaDias, hoje as dataHoje, inicioSemana, somarDias } from '../nucleo/datas.js';

// Técnica nova vai até uma semana antes: sobra tempo para refazer o que errar.
export const FOLGA = 7;
export const RETA_FINAL = 7;
export const REFORCO_DIA = 5;
/** Quizzes por dia que o plano pede, somando novas, revisões e conferências. 0 = sem limite. */
export const TETOS = [6, 12, 20, 0];
export const TETO = 12;
const PLANO_MAXIMO = 366;

const dataValida = (d) => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && somarDias(d, 0) === d;

/** { data, dias, desde, teto } ou null. dias: 0 (domingo) a 6 (sábado). */
export function lerExame(x) {
  if (!x || !dataValida(x.data) || !dataValida(x.desde) || x.desde > x.data) return null;
  if (diferencaDias(x.desde, x.data) > PLANO_MAXIMO) return null;
  const dias = Array.isArray(x.dias) ? [...new Set(x.dias.filter((d) => Number.isInteger(d) && d >= 0 && d < 7))] : [];
  return dias.length ? { data: x.data, desde: x.desde, dias, teto: TETOS.includes(x.teto) ? x.teto : TETO } : null;
}

/** O exame marcado, enquanto não passou. */
export const exameAtivo = (estado, hoje = dataHoje()) => {
  const x = lerExame(estado?.config?.exame);
  return x && x.data >= hoje ? x : null;
};

/**
 * Divide por semana o que falta estudar do roteiro.
 * Toda técnica passa pelo quiz uma vez. Quem passou está feita e descansa 30 dias; volta o que foi errado e a obrigatória que completou o descanso.
 */
export function planoExame(estado, tecnicas, hoje = dataHoje()) {
  const exame = exameAtivo(estado, hoje);
  if (!exame) return null;
  const { data, desde, dias } = exame, teto = exame.teto || 1e6;
  const roteiro = tecnicas.filter((t) => t.bloco <= 10);
  const p = (id) => estado.progresso?.[id] ?? {};
  const inicio = [desde, inicioSemana(hoje)].sort()[1];

  // Primeira vez no período: todas as tentativas da técnica são de `de` para cá.
  const recentes = new Map();
  const ultimaAprovada = new Map();
  for (const a of [...(estado.analises ?? [])].sort((x, y) => (x.ts ?? 0) - (y.ts ?? 0))) {
    ultimaAprovada.set(a.tecnicaId, a.aprovada);
    if (a.data >= inicio && a.data <= hoje) recentes.set(a.tecnicaId, [...(recentes.get(a.tecnicaId) ?? []), a.data]);
  }
  const estudadas = roteiro.filter((t) => p(t.id).tentativas > 0);
  const novasDaSemana = estudadas.filter((t) => recentes.get(t.id)?.length >= p(t.id).tentativas);
  const novasDeHoje = novasDaSemana.filter((t) => recentes.get(t.id).every((d) => d === hoje));
  const ordem = (a, b) => Number(!!b.obrigatoria) - Number(!!a.obrigatoria) || a.bloco - b.bloco;
  const pendentes = roteiro.filter((t) => !p(t.id).tentativas).sort(ordem);

  const total = diferencaDias(desde, data);
  const prazoIdeal = total >= 2 * FOLGA ? somarDias(data, -FOLGA) : somarDias(desde, Math.floor(total / 2));
  // Passou do prazo com técnica por ver: cabe só a primeira leitura, até a antevéspera.
  const atrasado = hoje > prazoIdeal && pendentes.length > 0;
  const pausada = (d) => !!estado.pausas?.[inicioSemana(d)]?.ativa;
  const diasDeEstudo = (de, ate) => {
    let n = 0;
    for (let d = de; d <= ate; d = somarDias(d, 1)) if (dias.includes(deChave(d).getDay()) && !pausada(d)) n++;
    return n;
  };
  // Não coube no limite diário até a última semana: técnica nova segue até a antevéspera. As obrigatórias já foram na frente.
  const apertado = !atrasado && pendentes.length + novasDeHoje.length > diasDeEstudo(hoje, prazoIdeal) * teto;
  const limite = atrasado || apertado ? somarDias(data, -2) : prazoIdeal;
  const menor = (a, b) => (a < b ? a : b), maior = (a, b) => (a > b ? a : b);

  const semanas = [];
  for (let seg = inicioSemana(hoje); seg <= data; seg = somarDias(seg, 7)) {
    const de = maior(seg, inicio), ate = menor(somarDias(seg, 6), somarDias(data, -1));
    semanas.push({ seg, de, ate: maior(de, ate), dias: diasDeEstudo(de, menor(ate, limite)), estudo: diasDeEstudo(de, ate), pausa: pausada(seg), novas: [], feitas: 0,
      fase: seg > limite || !pendentes.length ? (diferencaDias(seg, data) < RETA_FINAL ? 'Reta final' : 'Revisar') : 'Estudar' });
  }
  const atual = semanas[0];
  // Divide pelos dias que ainda restam, e não pela semana inteira: segunda perdida não vira pico na sexta.
  const restamDias = diasDeEstudo(hoje, menor(atual.ate, limite)), diasResto = semanas.slice(1).reduce((n, s) => n + s.dias, 0), somaDias = restamDias + diasResto;
  // O que já foi visto hoje entra na conta, para o dia não crescer depois de cumprido.
  const aDividir = pendentes.length + novasDeHoje.length;
  const parte = somaDias ? Math.min(restamDias * teto, Math.ceil((aDividir * restamDias) / somaDias)) : 0;
  const faltamNaSemana = Math.min(pendentes.length, Math.max(0, parte - novasDeHoje.length));
  atual.feitas = novasDaSemana.length;
  atual.novas = pendentes.slice(0, faltamNaSemana);
  // As seguintes dividem o resto pelos dias de estudo de cada uma, sem passar do limite.
  const resto = pendentes.slice(faltamNaSemana);
  let acumulado = 0, usado = 0;
  for (const s of semanas.slice(1)) {
    acumulado += s.dias;
    const ate = diasResto ? Math.min(usado + s.dias * teto, Math.ceil((resto.length * acumulado) / diasResto)) : 0;
    s.novas = resto.slice(usado, ate);
    usado = Math.max(usado, ate);
  }
  const fora = resto.slice(usado), semLugar = fora.length;

  // Hoje
  const diaDeEstudo = hoje < data && dias.includes(deChave(hoje).getDay()) && !pausada(hoje);
  const cota = restamDias ? Math.min(teto, Math.ceil(parte / restamDias)) : 0;
  const vencidas = roteiro.filter((t) => p(t.id).revisao?.proxima <= hoje);
  const essencial = (t) => t.obrigatoria || ultimaAprovada.get(t.id) === false;
  const feitasHoje = roteiro.filter((t) => p(t.id).ultima === hoje).length;
  // Primeiro o que está vencendo, depois técnica nova. O que passar do limite fica para o próximo dia.
  const vagas = Math.max(0, teto - feitasHoje), revisoes = vencidas.filter(essencial).sort(ordem).slice(0, vagas);
  const conferir = diaDeEstudo ? conferencias(estado, roteiro, hoje, data).slice(0, vagas - revisoes.length) : [];
  const novasHoje = diaDeEstudo ? pendentes.slice(0, Math.max(0, Math.min(faltamNaSemana, cota - novasDeHoje.length, vagas - revisoes.length - conferir.length))) : [];
  const opcionais = vencidas.length - revisoes.length;
  const acerto = (t) => (p(t.id).perguntas ? p(t.id).acertos / p(t.id).perguntas : 0);
  // Sem técnica nova para ver: volta ao que travou no simulado e, depois, ao que está mais fraco.
  const praticou = ultimos(estado.jogos?.simulados);
  const travou = (t) => praticou.has(t.id) && praticou.get(t.id).r !== 'fez';
  const reforco = pendentes.length || novasDeHoje.length || !diaDeEstudo ? [] : estudadas
    .filter((t) => p(t.id).ultima !== hoje && !descansa(p(t.id), hoje) && !revisoes.includes(t) && !conferir.includes(t))
    .sort((a, b) => Number(travou(b)) - Number(travou(a)) || Number(!!b.obrigatoria && !feita(p(b.id))) - Number(!!a.obrigatoria && !feita(p(a.id))) ||
      acerto(a) - acerto(b) || (p(a.id).ultima ?? '').localeCompare(p(b.id).ultima ?? ''))
    .slice(0, Math.max(0, REFORCO_DIA - feitasHoje - revisoes.length - conferir.length));
  const obrigatorias = roteiro.filter((t) => t.obrigatoria);

  return {
    ...exame, prazo: diferencaDias(hoje, data), limite, atrasado, apertado, semLugar, fora: fora.map((t) => t.id), semanas,
    total: roteiro.length, estudadas: estudadas.length, feitas: roteiro.filter((t) => feita(p(t.id))).length, pendentes: pendentes.length,
    obrigatorias: obrigatorias.length, obrigatoriasFeitas: obrigatorias.filter((t) => feita(p(t.id))).length,
    porDia: somaDias ? Math.ceil(aDividir / somaDias) : 0,
    hoje: { estudo: diaDeEstudo, novas: novasHoje, feitas: novasDeHoje.length, revisoes, conferir, opcionais, reforco,
      fila: [...revisoes, ...conferir, ...novasHoje, ...reforco].map((t) => t.id) },
    adiantar: pendentes.slice(0, 3).map((t) => t.id),
  };
}
