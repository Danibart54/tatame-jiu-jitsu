// Folha de contato: fotografa poses do acervo de vários ângulos, sem navegador.
// node tools/boneco/folha.mjs saida.png [filtro ou id,id] [--vistas lado,frente,cima,tras] [--colunas N] [--tamanho 300]
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';
import { renderizar } from '../../public/js/jogos/boneco3d.js';

export const VISTAS = { lado: [0, 14], frente: [62, 18], outro: [-62, 18], cima: [0, 89], tras: [180, 14] };
const FONTE = Object.fromEntries(('a:25755 b:65656 c:34443 d:65556 e:74647 f:74644 g:34553 h:55755 i:72227 j:11152 k:55655 l:44447 m:57755 n:65555 o:25552 p:65644 q:25563 r:65655 s:34216 t:72222 u:55557 v:55552 w:55775 x:55255 y:55222 z:71247 ' +
  '0:75557 1:26227 2:61247 3:61216 4:55711 5:74616 6:34757 7:71122 8:75757 9:75716 -:00700 _:00007 .:00002').split(' ').map((x) => [x[0], x.slice(2)]));

export function png(l, a, rgba) {
  const linhas = Buffer.alloc((l * 4 + 1) * a);
  for (let y = 0; y < a; y++) Buffer.from(rgba.buffer, rgba.byteOffset + y * l * 4, l * 4).copy(linhas, y * (l * 4 + 1) + 1);
  const pedaco = (tipo, dados) => { const t = Buffer.concat([Buffer.from(tipo), dados]), n = Buffer.alloc(4), c = Buffer.alloc(4); n.writeUInt32BE(dados.length); c.writeUInt32BE(crc32(t)); return Buffer.concat([n, t, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(l, 0); ihdr.writeUInt32BE(a, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), pedaco('IHDR', ihdr), pedaco('IDAT', deflateSync(linhas, { level: 6 })), pedaco('IEND', Buffer.alloc(0))]);
}

/** Monta uma folha com [rótulo, pose, vista, opções]. */
export function folha(itens, { colunas = 4, tamanho = 300 } = {}) {
  const alt = Math.round(tamanho * 0.66) + 16, l = colunas * tamanho, a = Math.ceil(itens.length / colunas) * alt, tudo = new Uint8ClampedArray(l * a * 4);
  for (let i = 0; i < tudo.length; i += 4) { tudo[i] = 250; tudo[i + 1] = 246; tudo[i + 2] = 238; tudo[i + 3] = 255; }
  itens.forEach(([rotulo, pose, vista, extra = {}], n) => {
    if (!pose) return;
    const ox = (n % colunas) * tamanho, oy = Math.floor(n / colunas) * alt, [giro, altura3d] = VISTAS[vista] ?? vista, f = 2;
    const w = (tamanho - 4) * f, h = (alt - 18) * f, img = renderizar(pose, { largura: w, altura: h, giro, altura3d, ...extra });
    for (let y = 0; y < h / f; y++) for (let x = 0; x < w / f; x++) {
      const j = ((oy + 15 + y) * l + ox + 2 + x) * 4;
      for (let k = 0; k < 3; k++) {
        let s = 0;
        for (let u = 0; u < f; u++) for (let v = 0; v < f; v++) { const q = ((y * f + u) * w + x * f + v) * 4, t = img[q + 3] / 255; s += img[q + k] * t + tudo[j + k] * (1 - t); }
        tudo[j + k] = s / (f * f);
      }
    }
    [...(rotulo + ' ' + (typeof vista === 'string' ? vista : vista.join('.'))).toLowerCase()].forEach((c, i) => (FONTE[c] ?? '00000').split('').forEach((b, y) => {
      for (let x = 0; x < 3; x++) if (Number(b) >> (2 - x) & 1) for (let k = 0; k < 4; k++) { const X = ox + 4 + i * 8 + x * 2 + (k & 1), Y = oy + 3 + y * 2 + (k >> 1); if (X < l && Y < a) tudo.fill(20, (Y * l + X) * 4, (Y * l + X) * 4 + 3); }
    }));
  });
  return png(l, a, tudo);
}

if (import.meta.main) {
  const op = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
  const [saida, filtro = ''] = process.argv.slice(2);
  const { poses } = JSON.parse(readFileSync(new URL('../../data/boneco/acervo.json', import.meta.url)));
  const lista = filtro.includes(',') ? filtro.split(',') : Object.keys(poses).filter((k) => k.includes(filtro.startsWith('--') ? '' : filtro));
  const vistas = op('--vistas', 'lado,cima').split(',');
  writeFileSync(saida, folha(lista.flatMap((k) => vistas.map((v) => [k, poses[k], v])), { colunas: Number(op('--colunas', 4)), tamanho: Number(op('--tamanho', 300)) }));
  console.log(lista.length, 'poses em', saida);
}
