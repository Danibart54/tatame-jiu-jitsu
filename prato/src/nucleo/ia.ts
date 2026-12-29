// Fala com o servidor do Prato no Cloudflare (nuvem/prato/worker.mjs): leitura de fotos, perguntas e produtos com código de barras.
// Sem ele o app funciona inteiro, menos essas três coisas.
import { cracha, usuarioAtual } from './nuvem.ts';

export const SERVIDOR = 'https://prato-ia.lembrete.workers.dev';
export interface Produto { codigo: string; nome: string; kcal: number; p: number; c: number; g: number; fibra: number; porcao: number | null }
export interface Rotulo { nome: string; porcao: number | null; kcal: number | null; p: number | null; c: number | null; g: number | null; fibra: number | null }
export interface LeituraCorpo { faixa: [number, number] | null; observacoes: string[]; mudancas: string[]; sugestoes: string[]; limites: string }

let vivo: Promise<boolean> | null = null;
/** O servidor está no ar? Pergunta uma vez por abertura. */
export function ligada(): Promise<boolean> {
  vivo ??= fetch(`${SERVIDOR}/`, { signal: AbortSignal.timeout(6000) }).then((r) => r.ok).catch(() => { vivo = null; return false; });
  return vivo;
}
async function pedir<T>(caminho: string, corpo?: unknown): Promise<T> {
  if (!navigator.onLine) throw Error('Sem internet agora.');
  if (!usuarioAtual()) throw Error('Entre com o Google para usar esta parte.');
  if (!await ligada()) throw Error('Esta parte ainda não foi ligada: falta publicar o servidor do Prato.');
  let r: Response;
  try {
    r = await fetch(SERVIDOR + caminho, { method: corpo ? 'POST' : 'GET', headers: { Authorization: `Bearer ${await cracha()}`, ...(corpo ? { 'Content-Type': 'application/json' } : {}) }, ...(corpo ? { body: JSON.stringify(corpo) } : {}), signal: AbortSignal.timeout(60000) });
  } catch (e) { throw Error((e as Error).name === 'TimeoutError' ? 'Demorou demais. Tente de novo.' : 'Não consegui falar com o servidor.'); }
  const d = await r.json().catch(() => ({})) as T & { erro?: string };
  if (!r.ok) throw Error(d.erro ?? 'O servidor não respondeu como esperado.');
  return d;
}
export const lerComida = (foto: string, dica: string) => pedir<{ itens: unknown; observacao: string }>('/comida', { foto, dica });
export const lerRotulo = (foto: string) => pedir<Rotulo>('/rotulo', { foto });
export const lerCorpo = (fotos: { data: string; pose: string; foto: string }[], dados: unknown) => pedir<LeituraCorpo>('/corpo', { fotos, dados });
export const perguntar = (pergunta: string, contexto: unknown) => pedir<{ resposta: string }>('/pergunta', { pergunta, contexto });
export const entenderTexto = (texto: string) => pedir<{ itens: unknown }>('/texto', { texto });
export const produto = (codigo: string) => pedir<Produto>(`/produto/${encodeURIComponent(codigo)}`);
export const produtos = (q: string) => pedir<{ produtos: Produto[] }>(`/produtos?q=${encodeURIComponent(q)}`);
