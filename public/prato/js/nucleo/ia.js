// Fala com o servidor do Prato no Cloudflare (nuvem/prato/worker.mjs): leitura de fotos, perguntas e produtos com código de barras.
// Sem ele o app funciona inteiro, menos essas três coisas.
import { cracha, usuarioAtual } from './nuvem.js';

export const SERVIDOR = 'https://prato-ia.lembrete.workers.dev';
let vivo = null;
/** O servidor está no ar? Pergunta uma vez por abertura. */
export function ligada() {
  vivo ??= fetch(`${SERVIDOR}/`, { signal: AbortSignal.timeout(6000) }).then((r) => r.ok).catch(() => { vivo = null; return false; });
  return vivo;
}
async function pedir(caminho, corpo) {
  if (!navigator.onLine) throw Error('Sem internet agora.');
  if (!usuarioAtual()) throw Error('Entre com o Google para usar esta parte.');
  if (!await ligada()) throw Error('Esta parte ainda não foi ligada: falta publicar o servidor do Prato.');
  let r;
  try {
    r = await fetch(SERVIDOR + caminho, { method: corpo ? 'POST' : 'GET', headers: { Authorization: `Bearer ${await cracha()}`, ...(corpo ? { 'Content-Type': 'application/json' } : {}) }, ...(corpo ? { body: JSON.stringify(corpo) } : {}), signal: AbortSignal.timeout(60000) });
  } catch (e) { throw Error(e.name === 'TimeoutError' ? 'Demorou demais. Tente de novo.' : 'Não consegui falar com o servidor.'); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Error(d.erro ?? 'O servidor não respondeu como esperado.');
  return d;
}
export const lerComida = (foto, dica) => pedir('/comida', { foto, dica });
export const lerRotulo = (foto) => pedir('/rotulo', { foto });
export const lerCorpo = (fotos, dados) => pedir('/corpo', { fotos, dados });
export const perguntar = (pergunta, contexto) => pedir('/pergunta', { pergunta, contexto });
export const entenderTexto = (texto) => pedir('/texto', { texto });
export const produto = (codigo) => pedir(`/produto/${encodeURIComponent(codigo)}`);
export const produtos = (q) => pedir(`/produtos?q=${encodeURIComponent(q)}`);
