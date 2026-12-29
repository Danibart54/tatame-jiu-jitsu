// Números, arquivos e câmera. Nada de tela aqui: escapar texto é trabalho do React.
export const n0 = (x: number | null | undefined) => Math.round(x || 0).toLocaleString('pt-BR');
export const n1 = (x: number | null | undefined) => (Math.round((x || 0) * 10) / 10).toLocaleString('pt-BR');
/** "82,4" e "82.4" → 82.4 */
export const lerNumero = (s: unknown) => { const v = parseFloat(String(s ?? '').trim().replace(/\.(?=\d{3}\b)/g, '').replace(',', '.')); return Number.isFinite(v) ? v : 0; };

export function baixar(nome: string, conteudo: string, tipo = 'application/json') {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo })), a = Object.assign(document.createElement('a'), { href: url, download: nome });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
/** Abre a câmera ou a galeria e devolve o arquivo (ou null). */
export const escolherFoto = () => new Promise<File | null>((ok) => {
  const i = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*' });
  i.onchange = () => ok(i.files?.[0] ?? null);
  i.oncancel = () => ok(null);
  i.click();
});

