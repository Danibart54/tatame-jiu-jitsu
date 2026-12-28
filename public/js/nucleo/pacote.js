// Como o progresso viaja para a nuvem (ADR 013). O documento aceita 900.000 letras; o texto grande vai compactado
// (gzip em base64, com a marca abaixo). No aparelho e no backup nada muda: continua JSON.
export const LIMITE_NUVEM = 900000;
/** Abaixo disto vai como texto comum, que qualquer versão do app lê. */
export const COMPACTAR_ACIMA = 500000;
const MARCA = 'gz1:';
const temCompactador = () => typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';
const passar = (dados, fluxo) => new Response(new Blob([dados]).stream().pipeThrough(fluxo));

function paraBase64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(s);
}

/** Objeto → texto que vai para a nuvem. */
export async function empacotar(valor) {
  const texto = JSON.stringify(valor);
  if (texto.length < COMPACTAR_ACIMA || !temCompactador()) return texto;
  return MARCA + paraBase64(new Uint8Array(await passar(texto, new CompressionStream('gzip')).arrayBuffer()));
}

/** Texto da nuvem → objeto. Texto que não abre dá erro: nunca vira progresso vazio, que apagaria o de verdade. */
export async function desempacotar(texto) {
  if (!texto.startsWith(MARCA)) return JSON.parse(texto);
  if (!temCompactador()) throw Object.assign(new Error('este navegador é antigo demais para abrir o seu progresso da nuvem. Atualize o navegador.'), { code: 'versao-nova' });
  const bytes = Uint8Array.from(atob(texto.slice(MARCA.length)), (c) => c.charCodeAt(0));
  return passar(bytes, new DecompressionStream('gzip')).json();
}
