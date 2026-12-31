// Cópia dos três apps em um arquivo. Sem senha, é um JSON legível; com senha, vai cifrado (AES-GCM, chave por PBKDF2).
// As fotos do corpo só entram quando a pessoa marca. Nada aqui usa a rede.
export interface FotoCopiada { data: string; pose: 'frente' | 'lado' | 'costas'; peso: number | null; imagem: string }
export interface Copia { em: string; tatame: string; prato: string; fotos: FotoCopiada[] }

const VOLTAS = 600_000, b64 = (a: Uint8Array) => { let s = ''; for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode(...a.subarray(i, i + 0x8000)); return btoa(s); }, deB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function chaveDe(senha: string, sal: Uint8Array<ArrayBuffer>, uso: 'encrypt' | 'decrypt', iterations = VOLTAS) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(senha.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations }, base, { name: 'AES-GCM', length: 256 }, false, [uso]);
}
export async function fechar(c: Copia, senha = ''): Promise<string> {
  const conteudo = { app: 'jornada', tipo: 'copia', versao: 1, em: c.em, tatame: JSON.parse(c.tatame), prato: JSON.parse(c.prato), fotos: c.fotos };
  if (!senha) return JSON.stringify(conteudo);
  const sal = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), k = await chaveDe(senha, sal, 'encrypt');
  const cifra = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(JSON.stringify(conteudo))));
  return JSON.stringify({ app: 'jornada', tipo: 'copia-com-senha', versao: 1, em: c.em, sal: b64(sal), iv: b64(iv), dados: b64(cifra) });
}
const ERRO = 'Este arquivo não é uma cópia feita aqui na Jornada.', IMAGEM = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
type Solto = Record<string, unknown>;
const solto = (x: unknown): x is Solto => !!x && typeof x === 'object' && !Array.isArray(x);
const lerJson = (texto: string): Solto => { let d: unknown; try { d = JSON.parse(texto); } catch { throw Error(ERRO); } if (!solto(d) || d.app !== 'jornada') throw Error(ERRO); if (Number(d.versao) > 1) throw Error('Esta cópia veio de uma versão mais nova. Recarregue a página e tente de novo.'); return d; };
export const pedeSenha = (texto: string) => lerJson(texto).tipo === 'copia-com-senha';
export async function abrir(texto: string, senha = ''): Promise<Copia> {
  let d = lerJson(texto);
  if (d.tipo === 'copia-com-senha') {
    try { const k = await chaveDe(senha, deB64(String(d.sal)), 'decrypt'); d = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deB64(String(d.iv)) }, k, deB64(String(d.dados))))); } catch { throw Error('A senha não abre esta cópia.'); }
  }
  if (d.tipo !== 'copia' || !solto(d.tatame) || !solto(d.prato)) throw Error(ERRO);
  const fotos = (Array.isArray(d.fotos) ? d.fotos : []).filter((f): f is FotoCopiada => solto(f) && /^\d{4}-\d{2}-\d{2}$/.test(String(f.data)) && ['frente', 'lado', 'costas'].includes(String(f.pose)) && typeof f.imagem === 'string' && f.imagem.length < 6e6 && IMAGEM.test(f.imagem))
    .map((f) => ({ data: f.data, pose: f.pose, peso: Number.isFinite(f.peso) && f.peso! > 0 ? f.peso : null, imagem: f.imagem }));
  return { em: typeof d.em === 'string' && Number.isFinite(Date.parse(d.em)) ? d.em : '', tatame: JSON.stringify(d.tatame), prato: JSON.stringify(d.prato), fotos };
}
/** Base64 em arquivo de imagem, sem buscar nada: a política do site não deixa abrir "data:" pela rede. */
export function paraImagem(imagem: string): Blob { const [tipo, dados] = imagem.slice(5).split(';base64,'); return new Blob([deB64(dados)], { type: tipo }); }
