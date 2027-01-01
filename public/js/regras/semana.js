// Resumo da semana: o que foi treinado, o que pegou, o que o quiz mostrou e uma prioridade só. Só lê os registros.
import { feita } from './descanso.js';
import { deChave, diferencaDias, inicioSemana, somarDias } from '../nucleo/datas.js';
import { serveNoFoco } from '../nucleo/dados.js';
import { exameAtivo } from './exame.js';
import { orientarAluno } from './treinador.js';

import { prioridadeAtual } from './foco.js';
import { finalizacoesSofridas } from './rolas.js';

const contar = (ids) => { const m = new Map(); for (const id of ids) if (id) m.set(id, (m.get(id) ?? 0) + 1); return [...m].map(([id, n]) => ({ id, n })).sort((a, b) => b.n - a.n || a.id.localeCompare(b.id)); };

/** No domingo, a semana que termina hoje. Nos outros dias, a última que fechou. */
export const semanaDoResumo = (data) => { const seg = inicioSemana(data); return somarDias(seg, 6) === data ? seg : somarDias(seg, -7); };

function medir(estado, seg) {
  const fim = somarDias(seg, 6), dentro = (x) => x?.data >= seg && x.data <= fim;
  const treinos = (estado.treinos ?? []).filter(dentro), analises = (estado.analises ?? []).filter(dentro);
  const validas = analises.filter((a) => a.total > 0);
  return {
    treinos, analises,
    n: {
      treinos: treinos.length, minutos: treinos.reduce((s, t) => s + (Number(t.duracaoMin) || 0), 0),
      analises: analises.length, estudo: new Set(analises.map((a) => a.data)).size,
      acertos: validas.reduce((s, a) => s + a.acertos, 0), perguntas: validas.reduce((s, a) => s + a.total, 0),
      mobilidade: (estado.mobilidade?.sessoes ?? []).filter(dentro).length,
      fiz: treinos.reduce((s, t) => s + (t.placar?.eu?.length ?? 0), 0), sofri: treinos.reduce((s, t) => s + (t.placar?.sofri?.length ?? 0), 0),
    },
  };
}

/** `seg`: segunda-feira da semana. `data`: hoje, para a prioridade ser a mesma de Hoje e do Professor. */
export function resumoDaSemana(estado, tecnicas, seg, data) {
  const porId = new Map(tecnicas.map((t) => [t.id, t])), conhecidas = (l) => l.filter((x) => porId.has(x.id));
  const { treinos, analises, n } = medir(estado, seg), antes = medir(estado, somarDias(seg, -7)).n;
  // Vale a última resposta da semana: errou na terça e acertou na sexta não é esquecimento.
  const ultima = new Map();
  for (const a of [...analises].sort((x, y) => x.data.localeCompare(y.data) || (x.ts ?? 0) - (y.ts ?? 0))) if (a.total > 0) ultima.set(a.tecnicaId, a);
  const fracas = [...ultima.values()].filter((a) => a.acertos < 0.8 * a.total).sort((a, b) => Number(!!b.revisao) - Number(!!a.revisao) || a.acertos / a.total - b.acertos / b.total);
  return {
    seg, fim: somarDias(seg, 6), n, antes, vazia: !treinos.length && !analises.length,
    sofridas: conhecidas(contar(treinos.flatMap((t) => finalizacoesSofridas(t).map((x) => x.tecnicaId)))).slice(0, 3),
    funcionou: conhecidas(contar(treinos.flatMap((t) => [...(t.placar?.eu ?? []).map((x) => x.tecnicaId), t.plano?.testou === 'saiu' ? t.plano.tecnicaId : null]))).slice(0, 3),
    fracas: fracas.filter((a) => porId.has(a.tecnicaId)).slice(0, 3).map((a) => ({ id: a.tecnicaId, acertos: a.acertos, total: a.total, revisao: !!a.revisao })),
    duvidas: treinos.filter((t) => t.duvidas?.trim() && t.duvidaPerguntada !== t.duvidas).map((t) => ({ id: t.id, texto: t.duvidas.trim() })),
    prioridade: prioridadeAtual(estado, tecnicas, data),
  };
}

const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
/** Uma frase que compara com a semana anterior, sem elogio nem bronca. */
export function comparar({ n, antes }) {
  const d = n.treinos - antes.treinos;
  if (!antes.treinos && !antes.analises) return '';
  return d > 0 ? `${plural(d, 'treino', 'treinos')} a mais que na semana anterior.` : d < 0 ? `${plural(-d, 'treino', 'treinos')} a menos que na semana anterior.` : 'O mesmo número de treinos da semana anterior.';
}

// Projeção de estudo, sem gravar sessões nem antecipar o calendário de revisões.
export function planoDaSemana(estado, tecnicas, hoje) {
  const exame = exameAtivo(estado, hoje), fim = somarDias(hoje, 6);
  const fichas = tecnicas.filter(t => serveNoFoco(t, estado.config?.foco));
  const porId = new Map(fichas.map(t => [t.id, t]));
  const progresso = estado.progresso ?? {};
  const dias = Array.from({length: 7}, (_, i) => somarDias(hoje, i)).filter(d =>
    !exame || (d <= exame.data && exame.dias.includes(deChave(d).getDay())));
  const sugestoes = orientarAluno(estado, fichas, hoje, 20).sugestoes;
  const defesas = sugestoes.filter(x => x.tipo === 'defesa' || x.tipo === 'orientacao');
  const reforcos = sugestoes.filter(x => ['quiz', 'dificuldade'].includes(x.tipo));
  const obrigatorias = fichas.filter(t => t.obrigatoria && !feita(progresso[t.id]));
  const revisoes = fichas.flatMap(t => {
    const p = progresso[t.id], data = p?.revisao?.proxima;
    if (!data || data > fim || p.dominada) return [];
    const atraso = diferencaDias(data, hoje);
    return [{id:t.id, data, tipo:'revisao', motivo:atraso > 0
      ? 'Revisão atrasada há ' + atraso + (atraso === 1 ? ' dia.' : ' dias.')
      : 'Revisão programada para esta semana.'}];
  }).sort((a,b) => a.data.localeCompare(b.data));
  const exameItens = obrigatorias.filter(t => !progresso[t.id]?.revisao?.proxima && progresso[t.id]?.ultima !== hoje)
    .map(t => ({id:t.id, tipo:'exame', motivo:'Obrigatória do exame que ainda não passou no quiz.'}));
  const plano = [], usados = new Set();
  const blocos = [defesas, revisoes, exame ? exameItens : reforcos, reforcos, exameItens];
  for (const data of dias) {
    const ordem = exame && !plano.length ? [exameItens, ...blocos] : blocos;
    // Reserve espaço para uma revisão futura antes de completar o plano com obrigatórias.
    const reservar = !exame && revisoes.some(x => x.data > data && !usados.has(x.id));
    const disponiveis = ordem.map(lista => lista.find(x => !usados.has(x.id) && (!x.data || x.data <= data)));
    const item = disponiveis.find(x => x && !plano.some(y => y.tipo === x.tipo)) ?? disponiveis.find(Boolean);
    if (!item || (reservar && item.tipo === 'exame')) continue;
    plano.push({...item, data, nome:porId.get(item.id).nome});
    usados.add(item.id);
    if (plano.length === 3) break;
  }
  // Duas janelas completas de 30 dias. Com semanas sem dados, não inferir tendência.
  const posicoes = new Map(), inicio = somarDias(hoje,-59), corte = somarDias(hoje,-29);
  for (const a of estado.analises ?? []) {
    const nome = porId.get(a.tecnicaId)?.posicao_partida;
    if (!nome || !a.data || a.data < inicio || a.data > hoje || !Number.isInteger(a.total) || a.total <= 0 ||
        !Number.isInteger(a.acertos) || a.acertos < 0 || a.acertos > a.total) continue;
    if (!posicoes.has(nome)) posicoes.set(nome, [[0,0],[0,0]]);
    const par = posicoes.get(nome)[a.data < corte ? 0 : 1];
    par[0] += a.acertos; par[1] += a.total;
  }
  const evolucao = [...posicoes].filter(([, [, atual]]) => atual[1]).map(([nome, [antes, atual]]) => ({
    nome, acertos: atual[0], total: atual[1],
    variacao: Math.min(antes[1], atual[1]) >= 5 ? Math.round(100*(atual[0]/atual[1]-antes[0]/antes[1])) : null,
  })).sort((a,b) => a.acertos/a.total-b.acertos/b.total || b.total-a.total || a.nome.localeCompare(b.nome)).slice(0,3);
  return {plano, evolucao, exame:exame?.data, faltam:obrigatorias.length, atrasadas:revisoes.filter(x=>x.data<hoje).length};
}

// Preserva datas de revisão, dias do exame, pausas e escolhas já feitas.
export function agendaProfessor(estado, tecnicas, data) {
  const { plano } = planoDaSemana(estado, tecnicas, data);
  const exame = exameAtivo(estado, data);
  const dias = Array.from({ length: 7 }, (_, i) => somarDias(data, i));
  const reservadas = new Set(dias.map(d => estado.planos?.[d]?.tecnicaId).filter(Boolean));
  const livres = dias.filter(d => !estado.planos?.[d]?.tecnicaId && !estado.pausas?.[inicioSemana(d)]?.ativa &&
    (!exame || (d <= exame.data && exame.dias.includes(deChave(d).getDay()))));
  const agenda = [];
  for (const item of plano) {
    if (reservadas.has(item.id) || item.guiaId || item.tipo === 'orientacao') continue;
    const i = livres.findIndex(d => d >= item.data);
    if (i < 0) continue;
    agenda.push({ ...item, data: livres.splice(i, 1)[0] });
    reservadas.add(item.id);
  }
  return agenda;
}
