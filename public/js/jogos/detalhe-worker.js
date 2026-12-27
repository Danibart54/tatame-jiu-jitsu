// Cada quadro de detalhe tem câmera fixa. Prepare a imagem antes da transição.
import { detalhe } from './detalhe.js';

self.onmessage = ({ data: { pose, foco, largura, altura, indice } }) => {
  const { pixels, raio } = detalhe(pose, foco, largura, altura);
  self.postMessage({ indice, raio, buffer: pixels.buffer }, [pixels.buffer]);
};
