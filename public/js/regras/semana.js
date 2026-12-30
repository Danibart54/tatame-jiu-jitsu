// Resumo da semana: o que foi treinado, o que pegou, o que o quiz mostrou e uma prioridade só. Só lê os registros.
import { inicioSemana, somarDias } from '../nucleo/datas.js';
import { focoDoDia } from './foco.js';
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
    prioridade: focoDoDia(estado, tecnicas, data),
  };
}

const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
/** Uma frase que compara com a semana anterior, sem elogio nem bronca. */
export function comparar({ n, antes }) {
  const d = n.treinos - antes.treinos;
  if (!antes.treinos && !antes.analises) return '';
  return d > 0 ? `${plural(d, 'treino', 'treinos')} a mais que na semana anterior.` : d < 0 ? `${plural(-d, 'treino', 'treinos')} a menos que na semana anterior.` : 'O mesmo número de treinos da semana anterior.';
}
