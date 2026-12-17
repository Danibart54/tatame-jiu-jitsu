// Gera os desenhos de posição (piloto: guarda fechada, 100 kg, montada).
// Uso: node proposals/design/mockups/desenhos-gerador.mjs  (a partir da raiz do projeto)
// Cada desenho é uma lista de camadas em ordem de profundidade (a primeira fica atrás).
// Camada: { papel: 'cima'|'baixo', linhas: [[larg, [x,y], [x,y], ...]], cabecas: [[x,y]] }
// Cada camada sai duas vezes: o "recorte" (traço mais largo na cor do fundo, que abre
// um respiro onde um corpo passa na frente do outro) e o traço na cor do papel.
import { writeFileSync } from 'node:fs';

const TRONCO = 22, MEMBRO = 11, CABECA = 12, RESPIRO = 7, CONTORNO = 4;

const L = (w, ...pts) => [w, ...pts];

const desenhos = {
  'guarda-fechada': {
    nome: 'Guarda fechada',
    padrao: 'baixo',
    camera: 'lado',
    desc: 'Vista de lado. Quem está por baixo deita de costas, com o quadril apoiado nas coxas do parceiro, e cruza os tornozelos nas costas dele, na altura da cintura; uma mão segura a manga. Quem está por cima fica de joelhos entre as pernas, sentado nos calcanhares, tronco ereto, mãos no quadril de quem está por baixo e cotovelos por dentro dos joelhos.',
    camadas: [
      // perna de trás de quem está por baixo: só aparece saindo pelas costas de quem está por cima
      { papel: 'baixo', linhas: [L(MEMBRO, [150, 78], [204, 100], [218, 86])] },
      // quem está por cima: de joelhos, sentado nos calcanhares, tronco ereto
      {
        papel: 'cima',
        linhas: [
          L(MEMBRO, [184, 112], [134, 132], [194, 134]),
          L(TRONCO, [184, 108], [162, 54]),
          L(MEMBRO, [160, 58], [140, 92], [118, 108]),
        ],
        cabecas: [[156, 34]],
      },
      // quem está por baixo: costas no chão, quadril sobre as coxas do parceiro
      {
        papel: 'baixo',
        linhas: [
          L(TRONCO, [46, 128], [110, 118]),
          L(MEMBRO, [112, 118], [146, 90], [204, 86], [218, 100]),
          L(MEMBRO, [56, 122], [72, 94], [112, 106]),
        ],
        cabecas: [[27, 126]],
      },
    ],
  },
  'cem-kg': {
    nome: '100 kg',
    padrao: 'cima',
    camera: 'topo',
    desc: 'Vista de cima, porque os corpos se cruzam. Quem está por baixo deita de costas. Quem está por cima fica atravessado, de lado, peito com peito, um braço envolvendo a cabeça e o outro no quadril do outro lado, quadril baixo e pernas abertas para trás. Quem está por baixo faz armação com os antebraços no pescoço e no quadril de quem está por cima.',
    camadas: [
      // braço de quem está por cima que passa por baixo da cabeça (fica atrás do corpo de quem está por baixo)
      { papel: 'cima', linhas: [L(MEMBRO, [84, 50], [50, 58], [34, 98])] },
      {
        papel: 'baixo',
        linhas: [
          L(TRONCO + 6, [58, 76], [138, 76]),
          L(MEMBRO, [138, 70], [184, 62], [226, 66]),
          L(MEMBRO, [138, 82], [184, 90], [226, 86]),
          L(MEMBRO, [64, 64], [62, 40], [80, 32]),
          L(MEMBRO, [62, 88], [58, 114], [78, 118]),
        ],
        cabecas: [[40, 76]],
      },
      {
        papel: 'cima',
        linhas: [
          L(TRONCO + 6, [96, 106], [94, 46]),
          L(MEMBRO, [84, 50], [66, 52]),
          L(MEMBRO, [106, 50], [132, 44], [142, 62]),
          L(MEMBRO, [90, 108], [66, 122], [54, 140]),
          L(MEMBRO, [100, 108], [126, 120], [138, 140]),
        ],
        cabecas: [[94, 26]],
      },
    ],
  },
  montada: {
    nome: 'Montada',
    padrao: 'cima',
    camera: 'lado',
    desc: 'Vista de lado. Quem está por baixo deita de costas, joelhos dobrados e pés no chão. Quem está por cima senta na barriga dele, tronco ereto, com os joelhos no chão dos dois lados do quadril e da cintura de quem está por baixo (o joelho de trás fica escondido atrás do corpo) e os pés junto ao quadril dele. Quem está por baixo empurra o quadril de quem está por cima.',
    camadas: [
      // perna de trás de quem está por cima (atrás do corpo de quem está por baixo)
      { papel: 'cima', linhas: [L(MEMBRO, [110, 104], [100, 126], [146, 128])] },
      {
        papel: 'baixo',
        linhas: [
          L(TRONCO, [46, 129], [124, 129]),
          L(MEMBRO, [124, 129], [164, 98], [200, 134]),
        ],
        cabecas: [[27, 127]],
      },
      {
        papel: 'cima',
        linhas: [
          L(TRONCO, [108, 104], [102, 50]),
          L(MEMBRO, [108, 106], [92, 133], [140, 134]),
        ],
        cabecas: [[99, 30]],
      },
      // braço de quem está por baixo empurrando o joelho de quem está por cima
      { papel: 'baixo', linhas: [L(MEMBRO, [58, 123], [82, 108], [98, 122])] },
      // braço de quem está por cima, mão no peito de quem está por baixo
      { papel: 'cima', linhas: [L(MEMBRO, [100, 56], [76, 76], [60, 112])] },
    ],
  },
};

const d = (pts) => 'M' + pts.map((p) => p.join(' ')).join('L');

// tipo: 'recorte' (respiro na cor do fundo), 'contorno' (fio claro em volta da figura vermelha
// no tema escuro, igual à ponta da faixa) ou 'traco' (a figura).
function camadaSvg(c, tipo) {
  const extra = { recorte: RESPIRO, contorno: CONTORNO, traco: 0 }[tipo];
  const cor = {
    recorte: 'var(--pz-recorte,var(--fundo,#FFFDF5))',
    contorno: `var(--pz-contorno-${c.papel},transparent)`,
    traco: c.papel === 'cima' ? 'var(--pz-cor-cima,currentColor)' : 'var(--pz-cor-baixo,#CC1A26)',
  }[tipo];
  const linhas = c.linhas
    .map(([w, ...pts]) => `<path fill="none" stroke-width="${w + extra}" d="${d(pts)}"/>`)
    .join('');
  const cabecas = (c.cabecas || [])
    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${CABECA + extra / 2}" stroke="none"/>`)
    .join('');
  const estilo = tipo === 'traco' ? `color:${cor};stroke:currentColor;fill:currentColor` : `stroke:${cor};fill:${cor}`;
  const classe = `pz-${c.papel}${tipo === 'traco' ? '' : ' pz-' + tipo}`;
  return `    <g class="${classe}" style="${estilo}">${linhas}${cabecas}</g>`;
}

for (const [arq, des] of Object.entries(desenhos)) {
  const t = (lado) => `${des.nome}: você por ${lado}`;
  const fundoCena =
    des.camera === 'lado'
      ? '    <path class="pz-tatame" d="M8 140H232" stroke-width="3" style="stroke:currentColor;opacity:.3"/>'
      : '    <path class="pz-tatame" d="M8 146H232M8 4H232" stroke-width="2" stroke-dasharray="6 6" style="stroke:currentColor;opacity:.3"/>';
  const corpo = des.camadas.map((c) => ['recorte', 'contorno', 'traco'].map((t) => camadaSvg(c, t)).join('\n')).join('\n');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 150" width="240" height="150" role="img" aria-labelledby="pz-${arq}-t pz-${arq}-d" data-voce="${des.padrao}" data-posicao="${arq}" data-camera="${des.camera}" data-titulo-cima="${t('cima')}" data-titulo-baixo="${t('baixo')}">
  <title id="pz-${arq}-t">${t(des.padrao)}</title>
  <desc id="pz-${arq}-d">${des.desc} Você em vermelho; o parceiro na cor do texto.</desc>
  <!-- Desenho próprio do app (piloto de 16/12/2026). Cores pelas variáveis CSS
       pz-cor-cima e pz-cor-baixo (quem está por cima e por baixo) pz-recorte (cor do fundo atrás do desenho) e pz-contorno-cima/baixo (fio da figura vermelha no escuro).
       data-voce="cima" ou "baixo" troca qual figura é você (fita vermelha). -->
  <style>
    [data-voce="cima"]{--pz-cor-cima:var(--fita,#CC1A26);--pz-cor-baixo:currentColor;--pz-contorno-cima:var(--fita-contorno,transparent);--pz-contorno-baixo:transparent}
    [data-voce="baixo"]{--pz-cor-cima:currentColor;--pz-cor-baixo:var(--fita,#CC1A26);--pz-contorno-cima:transparent;--pz-contorno-baixo:var(--fita-contorno,transparent)}
  </style>
  <g id="desenho" stroke-linecap="round" stroke-linejoin="round">
${fundoCena}
${corpo}
  </g>
</svg>
`;
  writeFileSync(new URL(`../../../public/img/posicoes/${arq}.svg`, import.meta.url), svg);
  console.log('ok', arq);
}
