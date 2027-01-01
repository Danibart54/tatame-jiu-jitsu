// O que os agentes podem saber do aluno (ADR 020): números prontos, com as mesmas regras das telas.
// Nunca saem daqui caderno, dúvidas, dor, sono, apelidos, textos, datas, idade, nome ou e-mail. O servidor e o tools/aluno.mjs usam esta função.
import { comDescanso, feita } from './descanso.js';
import { base, tecnica } from '../nucleo/dados.js';
import { diferencaDias, somarDias } from '../nucleo/datas.js';
import { cicloAtivo } from './ciclo.js';
import { exameAtivo } from './exame.js';
import { focoDoDia, prioridadeAtual } from './foco.js';
import { mapaDoRola } from './mapa-posicoes.js';
import { historicoRolas, lerPadroes } from './padroes.js';
import { finalizacoesSofridas } from './rolas.js';

export const DIAS = 30, POUCOS_TREINOS = 8;
const lista = (x) => (Array.isArray(x) ? x : []);
const ficha = (id) => { const t = tecnica(id); return t ? { id: t.id, nome: t.nome } : null; };
function contar(ids, max = 5) {
  const m = new Map();
  for (const id of ids) { const t = tecnica(id); if (t) m.set(t.id, (m.get(t.id) ?? 0) + 1); }
  return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, max).map(([id, vezes]) => ({ ...ficha(id), vezes }));
}
/** Só o tipo e a técnica: o motivo da tela pode citar datas e registros. */
const semTexto = (f) => (f && tecnica(f.id) ? { tipo: f.tipo, ...ficha(f.id) } : null);

export function resumoParaAgentes(bruto, data) {
  // O servidor lê o que está guardado: registro pela metade não derruba o resumo inteiro.
  const estado = { ...bruto, treinos: lista(bruto?.treinos).filter((t) => t?.data), analises: lista(bruto?.analises).filter((a) => a?.data && a.tecnicaId) };
  // A cópia do servidor só muda quando o aluno registra algo: o agendamento antigo (1, 3 e 7 dias) é convertido aqui também.
  if (estado.progresso && typeof estado.progresso === 'object') estado.progresso = comDescanso(Object.fromEntries(Object.entries(estado.progresso).filter(([, p]) => p && typeof p === 'object')), estado.analises);
  const desde = somarDias(data, 1 - DIAS), dentro = (x) => x?.data >= desde && x.data <= data;
  const treinos = lista(estado.treinos).filter(dentro), analises = lista(estado.analises).filter((a) => dentro(a) && a.total > 0), p = estado.progresso ?? {};
  const soma = (l, f) => l.reduce((s, x) => s + (Number(f(x)) || 0), 0), minutos = soma(treinos, (t) => t.duracaoMin), perguntas = soma(analises, (a) => a.total);
  const ultima = new Map();
  for (const a of analises) if (!ultima.has(a.tecnicaId) || (a.ts ?? 0) >= (ultima.get(a.tecnicaId).ts ?? 0)) ultima.set(a.tecnicaId, a);
  const tecnicas = base.tecnicas, obrigatorias = tecnicas.filter((t) => t.obrigatoria), exame = exameAtivo(estado, data), ciclo = cicloAtivo(estado, tecnicas, data), mapa = mapaDoRola(estado, data, 90);
  const padroes = lerPadroes(historicoRolas(lista(estado.treinos), data).filter((r) => r.data >= somarDias(data, -89)));
  const revisoes = tecnicas.filter((t) => p[t.id]?.revisao?.proxima && p[t.id].revisao.proxima <= data && !p[t.id].dominada).length;
  return {
    formato: 1, periodoDias: DIAS, preliminar: treinos.length < POUCOS_TREINOS,
    treinos: { quantos: treinos.length, minutos, comPlacar: treinos.filter((t) => t.placar).length },
    quiz: { tecnicas: new Set(analises.map((a) => a.tecnicaId)).size, perguntas, acerto: perguntas ? Math.round(100 * soma(analises, (a) => a.acertos) / perguntas) : null, revisoesVencidas: revisoes,
      fracas: [...ultima.values()].filter((a) => a.acertos < 0.8 * a.total && tecnica(a.tecnicaId)).sort((a, b) => a.acertos / a.total - b.acertos / b.total).slice(0, 5).map((a) => ({ ...ficha(a.tecnicaId), acertos: a.acertos, total: a.total })) },
    rola: {
      sofridas: contar(treinos.flatMap((t) => finalizacoesSofridas(t).map((x) => x.tecnicaId))), encaixadas: contar(treinos.flatMap((t) => lista(t.placar?.eu).map((x) => x.tecnicaId))),
      naoSairam: contar(treinos.flatMap((t) => lista(t.naoFuncionouIds))),
      lugares: { periodoDias: 90, lances: mapa.total, pouco: mapa.pouco, itens: mapa.lugares.filter((l) => l.situacao !== 'vazio').map((l) => ({ id: l.id, nome: l.nome, aFavor: l.deu, contra: l.contra, situacao: mapa.pouco ? 'poucos lances' : l.situacao })) },
      antesDeSerFinalizado: padroes.ataques.filter((a) => a.padrao && ficha(a.id)).slice(0, 3).map((a) => ({ ...ficha(a.id), sequencia: a.padrao.serie, vezes: a.padrao.n, de: a.total })),
    },
    exame: { diasQueFaltam: exame ? diferencaDias(data, exame.data) : null, obrigatorias: obrigatorias.map((t) => ({ ...ficha(t.id), passou: feita(p[t.id]), dominada: !!p[t.id]?.dominada })),
      blocos: base.blocos.filter((b) => b.id <= 10).map((b) => { const l = tecnicas.filter((t) => t.bloco === b.id); return { id: b.id, nome: b.nome, total: l.length, passaram: l.filter((t) => feita(p[t.id])).length, dominadas: l.filter((t) => p[t.id]?.dominada).length }; }) },
    hoje: { foco: semTexto(focoDoDia(estado, tecnicas, data)), prioridade: semTexto(prioridadeAtual(estado, tecnicas, data)), ciclo: ciclo && { tema: ciclo.tema.id, dia: ciclo.dia, faltam: ciclo.itens.filter((x) => !x.quiz || !x.treino).map((x) => x.id) } },
  };
}

// Duas semanas por lado, sem o dia do aceite (não há horário em todos os registros).
// O resumo só recebe decisões aceitas da conta autenticada, em ordem da mais recente.
export function acompanharTecnicas(estado, aceitas, hoje) {
  const saida = [], vistas = new Set();
  for (const { alvo, dia } of aceitas) {
    if (!tecnica(alvo) || vistas.has(alvo) || dia > hoje || dia < somarDias(hoje, -30)) continue;
    vistas.add(alvo);
    function medir(inicio, fim) {
      const dentro = x => typeof x?.data === 'string' && x.data >= inicio && x.data <= fim && x.data <= hoje;
      const quizzes = lista(estado?.analises).filter(q => dentro(q) && q.tecnicaId === alvo &&
        Number.isSafeInteger(q.total) && q.total > 0 && Number.isSafeInteger(q.acertos) && q.acertos >= 0 && q.acertos <= q.total);
      const perguntas = quizzes.reduce((n,q) => n + q.total, 0);
      const acertos = quizzes.reduce((n,q) => n + q.acertos, 0);
      const treinos = lista(estado?.treinos).filter(t => dentro(t) && t.plano?.tecnicaId === alvo &&
        t.plano.tentou !== 'nao' && t.plano.testou !== 'nao' &&
        (['saiu','quase'].includes(t.plano.testou) || ['sim','nao','parcial'].includes(t.plano.funcionou)));
      return { diasDeQuiz: new Set(quizzes.map(q => q.data)).size, perguntas,
        percentual: perguntas ? Math.round(100 * acertos / perguntas) : null,
        treinos: treinos.length, funcionou: treinos.filter(t => t.plano.testou === 'saiu' || t.plano.funcionou === 'sim').length };
    }
    const antes = medir(somarDias(dia,-14), somarDias(dia,-1));
    const depois = medir(somarDias(dia,1), somarDias(dia,14));
    const suficiente = [antes,depois].every(x => x.diasDeQuiz >= 2 && x.perguntas >= 5);
    saida.push({ tecnica: alvo, antes, depois, emCurso: hoje <= somarDias(dia,14),
      variacaoPontos: suficiente ? depois.percentual - antes.percentual : null });
    if (saida.length === 5) break;
  }
  return saida;
}
