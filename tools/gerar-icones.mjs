// Gera os ícones PNG do app a partir do desenho em public/icons/icone.svg, fotografado no navegador.
// Uso: node tools/gerar-icones.mjs   (mudou o desenho? A mesma faixa está em app/src/casca/Casca.tsx)
import { readFileSync, writeFileSync } from 'node:fs';
import { abrirNavegador } from './navegador.mjs';

const PASTA = new URL('../public/icons/', import.meta.url), svg = readFileSync(new URL('icone.svg', PASTA), 'utf8');
const { js, fechar } = await abrirNavegador();
try {
  for (const n of [192, 512]) {
    const url = await js(`new Promise((ok, erro) => { const i = new Image(); i.onload = () => { const c = document.createElement('canvas'); c.width = c.height = ${n}; c.getContext('2d').drawImage(i, 0, 0, ${n}, ${n}); ok(c.toDataURL('image/png')); }; i.onerror = () => erro(Error('svg')); i.src = 'data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}'; })`);
    writeFileSync(new URL(`icone-${n}.png`, PASTA), Buffer.from(url.split(',')[1], 'base64'));
  }
  console.log('Ícones gerados em public/icons/');
} finally { await fechar(); }
