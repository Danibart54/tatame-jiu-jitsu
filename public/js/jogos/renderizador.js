// Um único contexto para as vistas animadas. No máximo duas imagens em processamento
// e uma pose pendente por tela, mesmo que o navegador esteja lento.
const vistas = new WeakMap(), ativos = new Map();
let worker, proximo = 0;
function falhou() {
  worker?.terminate();
  worker = null;
  for (const {canvas, estado} of ativos.values()) {
    if (vistas.get(canvas) === estado && canvas.isConnected) {
      cancelarVolume(canvas);
      estado.repetir();
    }
  }
  ativos.clear();
}

export function iniciarVolume() {
  if (worker !== undefined) return;
  if (!globalThis.Worker || !globalThis.OffscreenCanvas || !globalThis.ImageBitmapRenderingContext) { worker = null; return; }
  try {
    worker = new Worker(new URL('./volume-gl.js', import.meta.url), { type:'module' });
    worker.onerror = falhou;
    worker.onmessage = ({data:{id,imagem}}) => {
      if (!imagem) return falhou();
      if (!ativos.has(id)) return imagem.close();
      const {canvas,estado} = ativos.get(id);
      ativos.delete(id);
      if (canvas.isConnected && vistas.get(canvas) === estado) {
        // Ao parar, devolve a imagem nítida ao canvas original.
        if (estado.parado) {
          canvas.width = imagem.width;
          canvas.height = imagem.height;
          canvas.getContext('2d').drawImage(imagem,0,0);
          imagem.close();
          cancelarVolume(canvas);
          return;
        }
        const destino = estado.tela;
        if (destino.width !== imagem.width || destino.height !== imagem.height) {
          destino.width = imagem.width;
          destino.height = imagem.height;
        }
        try {
          estado.ctx.transferFromImageBitmap(imagem);
        } catch {
          imagem.close();
          cancelarVolume(canvas);
          estado.repetir();
          return falhou();
        }
        // Janela de amostragem para não redimensionar a superfície a cada quadro.
        const agora = performance.now();
        estado.desde ??= agora;
        if (agora - estado.desde >= 500) {
          const fps = estado.quadros * 1000 / (agora - estado.desde);
          if (fps < 50) estado.escala = Math.max(.76, estado.escala * .85);
          if (fps > 58) estado.escala = Math.min(2, estado.escala * 1.2);
          estado.desde = agora;
          estado.quadros = 0;
        }
        estado.quadros++;
        if (!destino.isConnected) {
          canvas.after(destino);
          canvas.style.visibility = 'hidden';
        }
        estado.enviados--;
        if (estado.pendente) enviar(canvas,estado,estado.pendente);
      }
      imagem.close();
    };
  } catch { falhou(); }
}

function enviar(canvas,estado,dados) {
  const id = ++proximo;
  estado.enviados++;
  estado.pendente = null;
  ativos.set(id,{canvas,estado});
  try { worker.postMessage({id,...dados}); } catch { falhou(); }
}

export function cancelarVolume(canvas) {
  const estado = vistas.get(canvas);
  if (!estado) return;
  estado.tela?.remove();
  canvas.style.visibility = '';
  vistas.delete(canvas);
}

export function acelerar(canvas,pose,quadro,destaque,width,height,repetir,parado=false) {
  iniciarVolume();
  if (!worker) return false;
  // Uma resposta atrasada da animação não pode sobrescrever a pausa e vice-versa.
  let estado = vistas.get(canvas);
  if (parado) {
    // Conserva o último quadro visível até a imagem de alta resolução chegar.
    const pausa = { parado, repetir, enviados:0, tela:estado?.tela };
    vistas.set(canvas,pausa);
    enviar(canvas,pausa,{pose,quadro,destaque,width,height});
    return true;
  }
  if (estado?.parado) {
    cancelarVolume(canvas);
    estado = null;
  }
  if (!estado) {
    const tela = document.createElement('canvas');
    tela.setAttribute('aria-hidden','true');
    const ctx = tela.getContext('bitmaprenderer');
    if (!ctx) return false;
    estado = { enviados:0, tela, ctx, escala:1, quadros:0 };
    vistas.set(canvas,estado);
  }
  estado.repetir = repetir;
  const dados = { pose, quadro, destaque, width, height };
  if (estado.enviados >= 2) estado.pendente = dados;
  else enviar(canvas,estado,dados);
  return true;
}
export const volumeAtivo = () => !!worker;

export function resolucao(canvas,largura,nitido) {
  const escala = vistas.get(canvas)?.escala ?? 1;
  return Math.min(nitido, escala, 640 * escala / largura, 900 / largura);
}
