// Prova de olho de uma técnica: uma linha de fotos com os quadros certos e os do erro, mais os avisos de cada pose.
// Uso: node tools/boneco/ver.mjs saida.png S03,L02-20 [colunas] [tamanho] [giro,altura]
// Para experimentar sem mexer em data/: RASCUNHO=arquivo.json node tools/boneco/ver.mjs …, com {"S07":{"q0":{…},"x1":{…}}}
// (q = quadro certo, x = quadro do erro). Aprovado, entra com node tools/boneco/ajustar.mjs arquivo.json.
import { readFileSync, writeFileSync } from 'node:fs';
import { compor, medir, herdar } from './compor.mjs';
import { receitas } from './montar.mjs';
import { folha } from './folha.mjs';
import { esqueleto, interpolar, validarAcervo } from '../../public/js/jogos/boneco.js';

const ler = (x) => JSON.parse(readFileSync(new URL(`../../data/${x}`, import.meta.url), 'utf8'));
const [saida, pedido, colunas = 8, tamanho = 200, vista] = process.argv.slice(2);
if (!saida || !pedido) { console.error('Uso: node tools/boneco/ver.mjs saida.png S03,L02-20 [colunas] [tamanho] [giro,altura]'); process.exit(1); }
const M = ler('boneco/movimentos.json');
for (const [T, quadros] of Object.entries(process.env.RASCUNHO ? JSON.parse(readFileSync(process.env.RASCUNHO, 'utf8')) : {})) for (const [k, q] of Object.entries(quadros)) M[T][k[0] === 'q' ? 'quadros' : 'erro'][+k.slice(1)] = q;
const R = receitas(undefined, M), posicoes = ler('posicoes.json').posicoes, dist = (a, b) => Math.hypot(...a.map((n, i) => n - b[i]));
const ids = pedido.split(',').flatMap((x) => { const m = /^([A-Z]+)(\d+)-(\d+)$/.exec(x); return m ? Array.from({ length: m[3] - m[2] + 1 }, (_, i) => m[1] + String(+m[2] + i).padStart(2, '0')) : [x]; }).filter((x) => M[x]);
// Só o que se vê: mão a mais de 24 do alvo no outro corpo (40 de um ponto fixo no espaço), corpos entrando mais de 27 e corpo abaixo do tatame.
const importa = (x) => { const longe = /a (\d+) de ([vp]\.)?/.exec(x); if (longe) return +longe[1] > (longe[2] ? 24 : 40); const entra = /entra (\d+)/.exec(x); if (entra) return +entra[1] > 27; const baixo = /tatame -(\d+)/.exec(x); return baixo ? +baixo[1] > 12 : true; };
/** Maior deslocamento de uma junta entre dois instantes seguidos: acima de 25, o membro "pula". */
function salto(a, b) {
  let antes = null, maior = 0, onde = '';
  for (let k = 0; k <= 50; k++) {
    const juntas = esqueleto(interpolar(a, b, k / 50)).membros.flatMap((z) => z.pontos.map((v) => [z.id, v]));
    if (antes) juntas.forEach((j, n) => { const d = dist(j[1], antes[n][1]); if (d > maior) { maior = d; onde = j[0]; } });
    antes = juntas;
  }
  return [maior, onde];
}
const itens = [];
for (const T of ids) {
  const m = M[T];
  for (const [tipo, quadros] of [['', m.quadros], ['erro-', m.erro]]) {
    let anterior = null;
    quadros.forEach((q, i) => {
      const id = `${T.toLowerCase()}-${tipo}${i}`; let receita, pose;
      try { receita = herdar(R, id); pose = compor(receita); validarAcervo({ poses: { x1: pose }, sequencias: [] }, [], posicoes); } catch (e) { console.log(id, 'ERRO', e.message); if (!pose) return; }
      const avisos = medir(receita, pose).filter(importa), [d, onde] = anterior ? salto(anterior, pose) : [0, ''];
      if (avisos.length || d > 16) console.log(id, avisos.join(' | '), d > 16 ? `· SALTO ${d.toFixed(0)} ${onde}` : '');
      anterior = pose; itens.push([`${id.replace('erro-', 'x')} p${q.passo}`, pose, vista ? vista.split(',').map(Number) : m.camera]);
    });
  }
  while (itens.length % colunas) itens.push([' ', null, [0, 0]]);
}
writeFileSync(saida, folha(itens, { colunas: +colunas, tamanho: +tamanho }));
