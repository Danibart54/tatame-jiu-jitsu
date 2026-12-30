import { modelarMaos } from './maos.js';
// Segunda câmera fixa no contato do quadro, independente da rotação da vista geral.
import { camera, lugar, partes3d, renderizar } from './boneco3d.js';

// Índices locais na ordem das cápsulas de partes3d. Uma articulação une duas delas.
const segmentos = {
  quadril: [0, 1], peito: [2, 3], cabeca: [5, 6], cotovelo: [7, 8],
  antebraco: [8], punho: [8, 9], mao: [9], joelho: [10, 11], canela: [11], pe: [11, 12],
};
/** `destaque`: partes coloridas, quando uma só não conta a história (os três braços da pegada em quatro). */
export function detalhe(pose, [, alvo, giro, inclinacao, transparente, destaque], largura = 420, altura = 280) {
  const { em, raio, p } = lugar(pose, alvo);
  const [nome, lado] = alvo.slice(2).split('_');
  const inicio = (p === 'voce' ? 0 : 19) + (lado === 'd' ? 6 : 0);
  const ids = new Set(segmentos[nome].map(i => i + inicio));
  const cam = camera({ giro, altura: inclinacao });
  const projetar = eixo => eixo.reduce((s, v, i) => s + v * em[i], 0);
  const escala = altura / (['mao','punho'].includes(nome) ? 83 : 130 + raio * 2);
  const quadro = { cam, x: projetar(cam.direita), y: projetar(cam.cima), escala };
  const parte = partes3d(pose)[inicio + segmentos[nome][0]].parte;
  const opcoes = { modelar: modelarMaos, largura, altura, quadro, sombra: false, destaque: destaque ?? [p + '.' + parte] };
  const pixels = renderizar(pose, opcoes);
  if (transparente) {
    // Torna transparentes somente as superfícies entre a câmera e o segmento.
    const frente = renderizar(pose, { ...opcoes, recorte: ids });
    for (let i = 0; i < frente.dono.length; i++) {
      if (!frente.dono[i] || ids.has(pixels.dono[i] - 1)) continue;
      for (let c = 4 * i; c < 4 * i + 3; c++) pixels[c] = frente[c] * 0.9 + pixels[c] * 0.1;
      pixels.dono[i] = frente.dono[i];
    }
  }
  return { pixels, ids, raio: raio * escala };
}

export function pintarDetalhe(canvas, pose, dados, pronto) {
  const { width, height } = canvas, ctx = canvas.getContext('2d');
  const { pixels, raio } = pronto ?? detalhe(pose, dados, width, height);
  ctx.putImageData(new ImageData(pixels, width, height), 0, 0);
  if (dados[5]) return; // com as partes já coloridas, o círculo só atrapalha
  const fator = width/420;
  ctx.beginPath();
  ctx.arc(width / 2, height / 2, raio + fator * (dados[1].includes('.mao_') ? 28 : 12), 0, 2 * Math.PI);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 6*fator;
  ctx.stroke();
  ctx.strokeStyle = '#102b50';
  ctx.lineWidth = 3*fator;
  ctx.stroke();
}

// Uma fila para as duas versões e os dois papéis. O limite mantém o cache
// de imagens abaixo de 6 MB mesmo com a câmera na resolução máxima.
const recentes = new Map(), pedidos = new Map();
let worker, descanso, serial = 0;
function encerrar() {
  clearTimeout(descanso);
  worker?.terminate();
  worker = null;
  for (const {falhar} of pedidos.values()) falhar();
  pedidos.clear();
}
export function prepararDetalhe(id, pose, foco, largura, altura) {
  const chave = JSON.stringify([id,foco,largura,altura]);
  if (recentes.has(chave)) return recentes.get(chave);
  if (!worker) {
    const novo = worker = new Worker(new URL('./detalhe-worker.js',import.meta.url), {type:'module'});
    novo.onerror = () => { if (novo===worker) encerrar(); };
    novo.onmessage = ({data:{indice,raio,buffer}}) => {
      const pedido = pedidos.get(indice);
      if (!pedido) return;
      pedidos.delete(indice);
      pedido.pronto({pixels:new Uint8ClampedArray(buffer),raio});
    };
  }
  clearTimeout(descanso);
  descanso = setTimeout(encerrar,15000);
  const imagem = new Promise((pronto,falhar)=>{
    const indice = ++serial;
    pedidos.set(indice,{pronto,falhar});
    worker.postMessage({indice,pose,foco,largura,altura});
  });
  if (recentes.size>=12) recentes.delete(recentes.keys().next().value);
  recentes.set(chave,imagem);
  imagem.catch(()=>{ if (recentes.get(chave)===imagem) recentes.delete(chave); });
  return imagem;
}
