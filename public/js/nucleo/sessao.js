// Sessão de estudo: de onde veio a técnica, qual é a próxima e quando acaba. Fica na memória enquanto o app está aberto.
import { base, NOMES_FOCO, serveNoFoco, tecnica, tecnicasDaFase } from './dados.js';
import * as E from './estado.js';
import { toast } from './ui.js';

let sessao = null;
export const sessaoAtual = () => sessao;
export const encerrarSessao = () => { sessao = null; };
// Cada começo ganha um número: a tela do quiz sabe que é outra sessão, mesmo na mesma técnica.
let comecos = 0;
export const numeroDaSessao = () => comecos;

export const MODOS = {
  trilha: 'Trilha',
  'revisao-aleatoria': 'Aleatório – revisão',
  desafio: 'Aleatório – desafio',
  'desafio-evolucao': 'Desafio de evolução',
  revisoes: 'Revisões pendentes',
  'pre-aula': 'Quiz pré-aula',
  exame: 'Plano do exame',
  simulado: 'Depois do simulado',
  avulsa: 'Análise',
};

/** ids indexa o progresso salvo. Só os percursos definem o avanço automático.
 * Se o cache ainda tiver a base antiga, cada item temático fica independente. */
export function percursosDe(tr) {
  return tr.tipo === 'sequencia' ? [tr.ids] : tr.percursos ?? tr.ids.map(id => [id]);
}

/** Começa uma sessão e devolve a primeira técnica (ou null se não houver). */
export function iniciarSessao(modo, opcoes = {}) {
  sessao = { modo, feitas: [], ...opcoes };
  if (modo === 'trilha') {
    const tr = base.trilhaPorId.get(opcoes.trilhaId);
    sessao.indice = opcoes.indice ?? 0;
    sessao.atual = tr.ids[sessao.indice];
    sessao.percurso = percursosDe(tr).find(p => p.includes(sessao.atual));
    if (!sessao.percurso) return null;
    sessao.passo = sessao.percurso.indexOf(sessao.atual);
    E.definirTrilhaAtual(tr.id, sessao.indice);
  } else {
    sessao.atual = opcoes.tecnicaId ?? sortear();
  }
  return sessao.atual;
}

function sortear() {
  const s = sessao;
  const fora = new Set([...s.feitas, s.atual]);
  let pool = [];
  if (s.modo === 'revisao-aleatoria') pool = base.tecnicas.filter((t) => E.estudada(t.id)).map((t) => t.id);
  else if (s.modo === 'desafio') pool = base.tecnicas.map((t) => t.id);
  else if (s.modo === 'desafio-evolucao') pool = tecnicasDaFase('evolucao').map((t) => t.id);
  else if (s.modo === 'revisoes') return E.revisoesPendentes().find((id) => !fora.has(id)) ?? null;
  else if (['pre-aula', 'exame', 'simulado'].includes(s.modo)) return s.fila.find((id) => !fora.has(id)) ?? null;
  else return null;
  // Modos aleatórios respeitam o foco escolhido (kimono, sem kimono ou tudo).
  const foco = E.obter().config.foco;
  // Quem passou descansa 30 dias: não entra em sorteio.
  pool = pool.filter((id) => serveNoFoco(tecnica(id), foco) && !E.descansaAte(id));
  const livres = pool.filter((id) => !fora.has(id));
  const lista = livres.length ? livres : pool.filter((id) => id !== s.atual);
  return lista.length ? lista[Math.floor(Math.random() * lista.length)] : null;
}

/** Passa para a próxima técnica da sessão (null quando acabou). */
export function avancar() {
  sessao.feitas.push(sessao.atual);
  sessao.youtubeId = null;
  if (sessao.modo === 'trilha') {
    const tr = base.trilhaPorId.get(sessao.trilhaId);
    // O próximo do percurso que não está descansando.
    do sessao.passo += 1; while (E.descansaAte(sessao.percurso[sessao.passo]));
    sessao.atual = sessao.percurso[sessao.passo] ?? null;
    if (sessao.atual) {
      sessao.indice = tr.ids.indexOf(sessao.atual);
      E.definirTrilhaAtual(tr.id, sessao.indice);
    } else E.definirTrilhaAtual(null);
  } else {
    sessao.atual = sortear();
  }
  return sessao.atual;
}

/** Onde a técnica atual está: modo, foco e quantas faltam. */
export function ondeEstou() {
  const s = sessao;
  if (s.modo === 'trilha') return `${base.trilhaPorId.get(s.trilhaId).nome} · ${s.percurso.length === 1 ? 'Estudo individual' : `${s.passo + 1} de ${s.percurso.length}`}`;
  if (['pre-aula', 'exame', 'simulado'].includes(s.modo)) return `${MODOS[s.modo]} · ${s.feitas.length + 1} de ${s.fila.length}`;
  const foco = E.obter().config.foco;
  return MODOS[s.modo] + (foco && foco !== 'todas' && /aleatoria|desafio/.test(s.modo) ? ` · foco: ${NOMES_FOCO[foco]}` : '');
}

/** Atalho usado pelas outras telas. */
export function estudar(modo, opcoes, irPara) {
  comecos += 1;
  const id = iniciarSessao(modo, opcoes);
  if (!id && modo !== 'pre-aula') {
    toast(modo === 'revisao-aleatoria' ? 'Nada para revisar: o que você passou descansa 30 dias.' : 'Nenhuma posição disponível neste modo.');
    sessao = null;
    return;
  }
  irPara('#/analise');
}
