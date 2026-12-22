// Usa a mesma busca do app sobre a última base gerada.
import { readFileSync } from 'node:fs';
import { base, buscar } from '../public/js/nucleo/dados.js';

const termo = process.argv.slice(2).join(' ').trim();
if (!termo) {
  console.error('Uso: node tools/buscar.mjs <nome, posição, ID ou vídeo>');
  process.exit(1);
}
Object.assign(base, JSON.parse(readFileSync(new URL('../public/data/tecnicas.json', import.meta.url), 'utf8')));
const resultados = buscar(termo, base.tecnicas.length);
for (const t of resultados) {
  const bloco = String(t.bloco).padStart(2, '0');
  console.log(`${t.id} · ${t.nome} · data/tecnicas/bloco-${bloco}.json`);
}
if (!resultados.length) console.log('Nenhuma técnica encontrada.');
