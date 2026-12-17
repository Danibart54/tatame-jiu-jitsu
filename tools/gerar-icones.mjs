// Gera os ícones PNG do PWA (sem dependências): fundo laranja e uma faixa com ponteira preta.
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const pasta = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons');
mkdirSync(pasta, { recursive: true });

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
// Cores da v3-A (fita vermelha + amarelo-sol). Os ícones atuais foram desenhados pelo designer visual; rode este script só se for redesenhar.
const LARANJA = hex('#CC1A26'), CREME = hex('#FFC72E'), PRETO = hex('#24130F');

function pixel(x, y, n) {
  const u = x / n, v = y / n;
  // faixa: retângulo creme no meio, com ponteira preta à direita
  if (v > 0.42 && v < 0.58 && u > 0.18 && u < 0.82) return u > 0.62 && u < 0.74 ? PRETO : CREME;
  // pontas da faixa caindo
  if (u > 0.36 && u < 0.46 && v >= 0.58 && v < 0.78 - (u - 0.36)) return CREME;
  if (u > 0.50 && u < 0.60 && v >= 0.58 && v < 0.78 - (0.6 - u)) return CREME;
  return LARANJA;
}

const crcTabela = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTabela[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function bloco(tipo, dados) {
  const t = Buffer.from(tipo, 'ascii');
  const tam = Buffer.alloc(4); tam.writeUInt32BE(dados.length);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(Buffer.concat([t, dados])));
  return Buffer.concat([tam, t, dados, c]);
}
function png(n) {
  const linhas = Buffer.alloc(n * (n * 3 + 1));
  for (let y = 0; y < n; y++) {
    linhas[y * (n * 3 + 1)] = 0;
    for (let x = 0; x < n; x++) pixel(x, y, n).forEach((v, i) => { linhas[y * (n * 3 + 1) + 1 + x * 3 + i] = v; });
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(n, 0); ihdr.writeUInt32BE(n, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloco('IHDR', ihdr), bloco('IDAT', deflateSync(linhas)), bloco('IEND', Buffer.alloc(0))]);
}

for (const n of [192, 512]) writeFileSync(join(pasta, `icone-${n}.png`), png(n));
writeFileSync(join(pasta, 'icone.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <rect width="100" height="100" rx="22" fill="#CC1A26"/>
  <rect x="18" y="42" width="64" height="16" rx="2" fill="#FFC72E"/>
  <rect x="62" y="42" width="12" height="16" fill="#111"/>
  <path d="M36 58h10l-6 20h-10zM50 58h10l6 20h-10z" fill="#FFC72E"/>
</svg>
`);
console.log('Ícones gerados em public/icons');
