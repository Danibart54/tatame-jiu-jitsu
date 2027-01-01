import { descansa } from './descanso.js';
import { finalizacoesSofridas } from './rolas.js';
// A orientação é derivada dos registros do próprio aparelho. Não altera o plano,
// o agendamento de revisões, a sequência nem os registros do aluno.
import { somarDias } from '../nucleo/datas.js';

// Sem horário no histórico antigo, só o dia seguinte comprova a ordem.
function posterior(jogo, dia, ts, data) {
  return dia <= data && (dia > jogo.ultima || (dia === jogo.ultima && jogo.instante > 0 && ts > jogo.instante));
}

export function diagnosticar({ treinos, tecnicas, progresso, analises, data, ignorar = new Set() }) {
  if (!data) return null;
  const inicio = somarDias(data, -29);
  const porId = new Map(tecnicas.map(t => [t.id, t]));
  const grupos = new Map();
  for (const t of treinos) {
    if (!t.data || t.data < inicio || t.data > data) continue;
    for (const x of finalizacoesSofridas(t)) {
      if (x.resultado !== 'finalizacao' || !porId.has(x.tecnicaId) || ignorar.has(x.tecnicaId)) continue;
      const g = grupos.get(x.tecnicaId) ?? { ataqueId: x.tecnicaId, vezes: 0, ultima: '', instante: 0 };
      g.vezes++;
      const instante = Date.parse(t.criadoEm) || 0;
      if (t.data > g.ultima || (t.data === g.ultima && instante > g.instante)) {
        g.ultima = t.data;
        g.instante = instante;
      }
      grupos.set(x.tecnicaId, g);
    }
  }
  const ataque = [...grupos.values()].sort((a, b) => b.vezes - a.vezes ||
    b.ultima.localeCompare(a.ultima) || a.ataqueId.localeCompare(b.ataqueId))[0];
  if (!ataque) return null;

  // Mantém a defesa que o aluno já começou depois do golpe, mesmo se o
  // primeiro quiz melhorar o aproveitamento e mudar a ordem das revisões.
  const iniciadas = new Set();
  for (const a of analises) if (posterior(ataque, a.data, a.ts, data)) iniciadas.add(a.tecnicaId);
  for (const t of treinos) {
    if (['saiu', 'quase'].includes(t.plano?.testou) && posterior(ataque, t.data, Date.parse(t.criadoEm), data)) {
      iniciadas.add(t.plano.tecnicaId);
    }
  }
  const pendente = id => progresso[id]?.revisao?.proxima <= data;
  const taxa = id => progresso[id]?.perguntas ? progresso[id].acertos / progresso[id].perguntas : 0;
  const defesas = (porId.get(ataque.ataqueId).ligacoes ?? [])
    .filter(l => l.tipo === 'defesa' && porId.has(l.id) && l.id !== ataque.ataqueId)
    .map(l => l.id)
    .sort((a, b) => Number(iniciadas.has(b)) - Number(iniciadas.has(a)) ||
      Number(pendente(b)) - Number(pendente(a)) || taxa(a) - taxa(b));
  return { ...ataque, defesaId: defesas[0] ?? null };
}

// Usa o índice das fichas publicadas e exige o mesmo código no lance da luta.
export function contextualizar(jogo, tecnicas, lutas) {
  if (!jogo) return null;
  for (const id of [jogo.defesaId, jogo.ataqueId].filter(Boolean)) {
    const t = tecnicas.find(t => t.id === id);
    for (const ref of t.lutas ?? []) {
      const l = lutas.find(l => l.id === ref.luta);
      if (!l || (l.status && !['aprovada', 'aprovado'].includes(l.status))) continue;
      const m = l.momentos?.find(m => m.ordem === ref.momento && m.tecnica_id === id);
      if (m) return { lutaId: l.id, tecnicaId: id, ordem: m.ordem };
    }
  }
  return null;
}

export function proporMissao(jogo, { treinos, analises, progresso, data }) {
  if (!jogo?.defesaId) return null;
  const id = jogo.defesaId;
  const revisao = progresso[id]?.revisao?.proxima;
  // Passou há menos de 30 dias: o quiz já está feito, falta a prática.
  const quiz = descansa(progresso[id], data) || analises.some(a => a.tecnicaId === id && a.aprovada &&
    posterior(jogo, a.data, a.ts, data) && (!revisao || revisao > data || a.data >= revisao));
  const pratica = treinos.some(t => t.plano?.tecnicaId === id &&
    ['quase', 'saiu'].includes(t.plano.testou) && posterior(jogo, t.data, Date.parse(t.criadoEm), data));
  return { quiz, pratica, concluida: quiz && pratica };
}

export function orientar({ treinos = [], tecnicas = [], lutas = [], progresso = {}, data, analises = [], medir = false } = {}) {
  const entrada = { treinos, tecnicas, progresso, data, analises };
  const tarefas = [];
  function etapa(agente, etapa, executar, proxima) {
    const inicio = medir ? performance.now() : null;
    const resultado = executar();
    const duracaoMs = medir ? performance.now() - inicio : null;
    tarefas.push({ agente, etapa, resultado: resultado ?? { semDados: true }, proxima, duracaoMs });
    return resultado;
  }
  const jogo = etapa('analista-jogo', 'diagnosticar', () => diagnosticar(entrada), 'contextualizar');
  const luta = etapa('analista-lutas', 'contextualizar', () => contextualizar(jogo, tecnicas, lutas), 'proporMissao');
  const missao = etapa('designer-gamificacao', 'proporMissao', () => proporMissao(jogo, entrada),
    jogo?.defesaId ? 'Conferir missão no app' : jogo ? 'Consultar o professor' : 'Registrar treino');
  return { tarefas, jogo, luta, missao };
}
