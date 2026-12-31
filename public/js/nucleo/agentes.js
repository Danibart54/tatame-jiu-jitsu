// O lado do app na conversa com os agentes (ADR 020): a chave que o aluno cria e as sugestões que ele aceita ou dispensa.
// Só anda junto com o envio da cópia ao servidor: nunca acorda o servidor sozinho. Nenhuma sugestão muda algo sem o toque da pessoa.
import { gravarLocal, lerLocal } from './armazenamento.js';
import { tecnica } from './dados.js';
import { aoMudarSituacao, pedirLogado, temServidor } from './servidor.js';
import { usuarioAtual } from './sincronizacao.js';
import { temaDe } from '../regras/ciclo.js';
import { LUGARES } from '../regras/mapa-posicoes.js';

const CHAVE = 'tatame.agentes', CALMA = 10 * 60000; // { uid, ligado, em, sugestoes, decisoes }
const vazio = () => ({ ligado: null, em: 0, sugestoes: [], decisoes: [] });
const uid = () => usuarioAtual()?.uid ?? null;
const ler = () => { const x = lerLocal(CHAVE); return uid() && x?.uid === uid() ? { ...vazio(), ...x } : vazio(); };
const ouvintes = new Set();
export const aoMudarAgentes = (fn) => { ouvintes.add(fn); return () => ouvintes.delete(fn); };
const gravar = (m) => { gravarLocal(CHAVE, { ...ler(), ...m, uid: uid() }); ouvintes.forEach((fn) => fn()); };
export const ligado = () => ler().ligado === true;
/** Há servidor neste endereço? Sem conta aberta, o cartão ainda explica como ligar. */
export const existe = () => temServidor();
export const disponivel = () => temServidor() && !!uid();

/** Só entra na tela o que o app sabe abrir. O texto vem de fora e aparece como texto puro. */
export function valida(s) {
  if (!s || [s.id, s.agent, s.kind, s.target, s.title, s.reason].some((x) => typeof x !== 'string')) return false;
  return s.kind === 'tecnica' ? !!tecnica(s.target) : s.kind === 'ciclo' ? !!temaDe(s.target) : s.kind === 'observar' && LUGARES.some((l) => l.id === s.target);
}
/** Uma por vez, a mais antiga primeiro, fora as que já foram decididas aqui. */
export const sugestaoDaVez = () => { const m = ler(), ja = new Set(m.decisoes.map((d) => d.id)); return m.sugestoes.find((s) => !ja.has(s.id) && valida(s)) ?? null; };

let rodando = null;
export function atualizarAgentes(forcar = false) {
  if (!disponivel() || rodando) return rodando ?? Promise.resolve();
  const m = ler();
  // Quem não ligou não gera pedido nenhum; o aparelho novo pergunta uma vez se a conta já ligou em outro.
  if (!forcar && (m.ligado === false || (Date.now() - m.em < CALMA && !m.decisoes.length))) return Promise.resolve();
  rodando = (async () => {
    for (const d of m.decisoes) {
      try { await pedirLogado(`/me/agents/suggestions/${encodeURIComponent(d.id)}`, { method: 'POST', body: { status: d.status } }); } catch (e) { if (e.status !== 404) throw e; }
      gravar({ decisoes: ler().decisoes.filter((x) => x.id !== d.id), sugestoes: ler().sugestoes.filter((x) => x.id !== d.id) });
    }
    const { on } = m.ligado === null || forcar ? await pedirLogado('/me/agents') : { on: true };
    const l = on ? await pedirLogado('/me/agents/suggestions') : [];
    gravar({ ligado: on, em: Date.now(), sugestoes: Array.isArray(l) ? l.filter(valida).slice(0, 5) : [] });
  })().finally(() => { rodando = null; });
  return rodando;
}
/** A decisão vale aqui na hora e vai para o servidor quando der. */
export function decidir(id, status) {
  gravar({ decisoes: [...ler().decisoes.filter((d) => d.id !== id), { id, status }].slice(-20) });
  atualizarAgentes().catch(() => { /* sem internet: segue na fila */ });
}
export async function criarChave() {
  const { key } = await pedirLogado('/me/agents/key', { method: 'POST' });
  gravar({ ligado: true, em: 0 });
  return key;
}
export async function desligar() { await pedirLogado('/me/agents', { method: 'DELETE' }); gravar({ ...vazio(), ligado: false }); }
export const situacaoDosAgentes = () => pedirLogado('/me/agents');

let iniciado = false;
export function iniciarAgentes() {
  if (iniciado) return;
  iniciado = true;
  aoMudarSituacao(({ estado }) => { if (estado === 'igual' || estado === 'diferente') atualizarAgentes().catch(() => { /* tenta no próximo envio */ }); });
}
