// Confere a pasta de rascunhos de quiz e o comando que aplica os aprovados: node tools/testar-rascunhos.mjs
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lerCatalogo } from './catalogo.mjs';
import { chutaveis, chutaveisLetras } from './quiz-qualidade.mjs';
import { lerRascunhos } from './rascunhos-quiz.mjs';

const ok = (m) => console.log('  ✓ ' + m);
const MAX_POR_BLOCO = 40; // acima disso, dividir o bloco em dois

console.log('Pasta de rascunhos');
const catalogo = lerCatalogo(), porId = new Map(catalogo.map((t) => [t.id, t]));
const { rascunhos, problemas } = lerRascunhos();
assert.deepEqual(problemas, []);
const sobras = [...rascunhos].filter(([id, r]) => porId.get(id)?.quiz && !r.quiz.substitui).map(([id]) => id);
assert.deepEqual(sobras, [], 'rascunho de quiz já aprovado: apague, ou marque "substitui": true se for uma revisão');
ok(`${rascunhos.size} rascunho(s) à espera, nenhum já aprovado`);
const tamanho = Map.groupBy(catalogo, (t) => t.bloco);
for (const [bloco, fichas] of tamanho) assert.ok(fichas.length <= MAX_POR_BLOCO, `bloco ${bloco} com ${fichas.length} técnicas: divida em dois (máximo ${MAX_POR_BLOCO})`);
ok(`nenhum bloco passa de ${MAX_POR_BLOCO} técnicas (maior: ${Math.max(...[...tamanho.values()].map((x) => x.length))})`);

console.log('Aplicar aprovados (numa cópia)');
const raiz = fileURLToPath(new URL('..', import.meta.url)), dir = mkdtempSync(join(tmpdir(), 'rascunhos-'));
try {
  for (const p of ['tools', 'data', 'public/data']) cpSync(join(raiz, p), join(dir, p), { recursive: true });
  const pasta = join(dir, 'inbox/quiz'), arqBloco = join(dir, 'data/tecnicas/bloco-03.json');
  const lerJ = (f) => JSON.parse(readFileSync(f, 'utf8')), gravar = (f, d) => writeFileSync(f, JSON.stringify(d));
  const rodar = (...a) => spawnSync(process.execPath, [join(dir, 'tools/aplicar-quiz.mjs'), ...a], { cwd: dir, encoding: 'utf8' });
  mkdirSync(pasta, { recursive: true });
  // Duas técnicas perdem o quiz e ele volta como rascunho.
  // Escolhe as mais longe do limite de chute: a medida oscila quando o resto da base muda, e aqui se testa o comando.
  const original = lerJ(arqBloco), publicas = lerJ(join(raiz, 'public/data/tecnicas.json')).tecnicas, comSelo = original.filter((t) => t.quiz?.entendimento).map((t) => t.id);
  const medidas = [chutaveis, chutaveisLetras].map((f) => f(publicas, comSelo)), folga = (id) => Math.max(...medidas.map((m) => m.get(id).length));
  const [a, b] = comSelo.toSorted((x, y) => folga(x) - folga(y));
  const rasc = (id) => { const { aprovado_em, origem, ...q } = original.find((t) => t.id === id).quiz; return { ...q, observacoes: 'nota interna' }; };
  const semQuiz = original.map(({ quiz, ...t }) => ([a, b].includes(t.id) ? t : { ...t, ...(quiz ? { quiz } : {}) }));
  const arq = join(pasta, 'bloco-03.json');
  gravar(arqBloco, semQuiz); gravar(arq, [rasc(a), rasc(b)]);

  assert.equal(rodar(a).status, 0);
  assert.deepEqual(lerJ(arq).map((q) => q.id_tecnica), [b]);
  const ficha = (id) => lerJ(arqBloco).find((t) => t.id === id);
  assert.deepEqual(ficha(a).quiz.perguntas, original.find((t) => t.id === a).quiz.perguntas);
  assert.equal('observacoes' in ficha(a).quiz, false);
  assert.equal('quiz' in ficha(b), false);
  ok('aplica só o pedido, guarda as perguntas e tira o rascunho');

  const ruim = rasc(b); ruim.perguntas = ruim.perguntas.slice(0, 7);
  gravar(arq, [ruim]);
  const antes = readFileSync(arqBloco, 'utf8');
  assert.equal(rodar('3').status, 1);
  assert.equal(readFileSync(arqBloco, 'utf8'), antes);
  ok('rascunho com erro não entra e nada é gravado');

  // Sem o selo (raciocínio e apoio na ficha), nem um quiz bem formado entra.
  const semSelo = rasc(b); semSelo.perguntas = semSelo.perguntas.map(({ raciocinio, apoio, ...p }) => p);
  gravar(arq, [semSelo]);
  const recusa = rodar('3');
  assert.equal(recusa.status, 1); assert.match(recusa.stderr, /raciocinio/);
  assert.equal(readFileSync(arqBloco, 'utf8'), antes);
  ok('quiz sem o selo de entendimento é recusado');

  gravar(arq, [rasc(a), rasc(b)]);
  assert.match(rodar('3').stderr, /já tem quiz aprovado/);
  assert.equal(readFileSync(arqBloco, 'utf8'), antes);
  assert.equal(rodar('3', '--substituir').status, 0);
  assert.equal(existsSync(arq), false);
  assert.deepEqual(readdirSync(pasta), []);
  ok('não troca quiz aprovado sem --substituir e apaga o arquivo que ficou vazio');
} finally { rmSync(dir, { recursive: true, force: true }); }
console.log('\nRascunhos conferidos.');
