import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { RAIZ, abrirRoda, anotar, apelido, caminhosQuebrados, conferir, exportar, quadro, trocarBloco } from '../equipe.mjs';

const pasta = (t) => { const d = mkdtempSync(join(tmpdir(), 'equipe-')); t.after(() => rmSync(d, { recursive: true, force: true })); return d; };
const dados = JSON.parse(readFileSync(join(RAIZ, 'equipe/papeis.json'), 'utf8'));

test('os perfis estão em dia: papéis, caminhos, termos velhos e números', async () => {
  const r = await conferir();
  assert.deepEqual(r.erros, []); assert.equal(r.agentes, dados.papeis.length);
});

test('todo perfil tem as mesmas partes e lê o contexto antes', () => {
  for (const x of readdirSync(join(RAIZ, '.claude/agents'))) {
    const texto = readFileSync(join(RAIZ, '.claude/agents', x), 'utf8');
    for (const p of ['## Comece por aqui', '## Passos', '## Como pensar', '## Dúvidas já respondidas', '## Entrega', '**Pronto quando:**', '## Na Roda', 'equipe/contexto.md', 'equipe/metodo.md'])
      if (!(p === '## Passos' && x === 'analista-video.md')) assert.ok(texto.includes(p), `${x} sem ${p}`);
  }
});

test('cada agente contesta e é contestado sem fechar em dupla isolada', () => {
  const por = new Map(dados.papeis.map((p) => [p.id, p]));
  for (const p of dados.papeis) assert.ok(por.has(p.contesta) && p.contesta !== p.id, p.id);
  for (const f of dados.fases) for (const tamanho of [1, 2, 3]) assert.ok(dados.papeis.some((p) => p.fase === f.id && p.roda <= tamanho), `${f.id} vazia no tamanho ${tamanho}`);
  assert.equal(new Set(dados.papeis.map((p) => p.generico.id)).size, dados.papeis.length);
});

test('o quadro da roda traz o cartão, as cinco fases, as perguntas e as objeções', () => {
  const rapida = quadro('Tema', 'rapida', dados, '2026-12-25'), completa = quadro('Tema', 'completa', dados, '2026-12-25');
  assert.equal((rapida.match(/^### /gm) ?? []).length, 7); assert.equal((completa.match(/^### /gm) ?? []).length, dados.papeis.length);
  for (const f of dados.fases) assert.ok(rapida.includes(`## ${f.nome}`));
  assert.ok(completa.includes('Objeção de') && completa.includes('## Decisão') && completa.includes('## Cartão da rodada'));
  assert.throws(() => quadro('Tema', 'gigante', dados)); assert.equal(apelido('Área nova: Aquecimento & força!'), 'area-nova-aquecimento-forca');
});

test('confere caminho inexistente e aceita pasta de saída com nome variável', () => {
  assert.deepEqual(caminhosQuebrados('veja `tools/nao-existe.mjs` e `tools/buscar.mjs`'), ['tools/nao-existe.mjs']);
  assert.deepEqual(caminhosQuebrados('`inbox/quiz/bloco-NN.json`, `data/tecnicas/bloco-NN.json`, `decisions/<data>.md`'), []);
  assert.equal(trocarBloco('sem marca', 'roda', 'x'), null);
});

test('o time exportado funciona sozinho em outro projeto e não sobrescreve nada', (t) => {
  const d = pasta(t), r = exportar(d, { projeto: 'Loja da Ana', tema: 'Vende doces pelo celular.' });
  assert.equal(r.agentes, dados.papeis.length);
  const contexto = readFileSync(join(d, 'equipe/contexto.md'), 'utf8'); assert.ok(contexto.includes('Loja da Ana') && contexto.includes('Vende doces') && !contexto.includes('{{'));
  const tudo = [...readdirSync(join(d, '.claude/agents')).map((x) => `.claude/agents/${x}`), 'equipe/papeis.json', 'equipe/metodo.md', 'equipe/contexto.md'].map((x) => readFileSync(join(d, x), 'utf8')).join('\n');
  for (const p of dados.papeis) assert.ok(existsSync(join(d, '.claude/agents', `${p.generico.id}.md`)), p.generico.id);
  assert.doesNotMatch(tudo.replace(/"n": \d+/g, ''), /jiu-jitsu|tatame app|Firestore|kimono|Gemini/i);
  // Roda com o próprio arquivo copiado, sem nada do Tatame por perto.
  assert.match(execFileSync(process.execPath, ['tools/equipe.mjs', 'conferir'], { cwd: d, encoding: 'utf8' }), new RegExp(`${dados.papeis.length} perfis conferidos · 0 erro`));
  assert.match(execFileSync(process.execPath, ['tools/equipe.mjs', 'roda', 'Primeira venda', '--tamanho', 'media'], { cwd: d, encoding: 'utf8' }), /rodadas\/\d{4}-\d\d-\d\d-primeira-venda\.md/);
  writeFileSync(join(d, 'equipe/contexto.md'), 'meu texto');
  assert.throws(() => exportar(d, { projeto: 'Loja da Ana' }), /Nada foi escrito/); assert.equal(readFileSync(join(d, 'equipe/contexto.md'), 'utf8'), 'meu texto');
});

test('abrir a mesma roda duas vezes não apaga a primeira', (t) => {
  const d = pasta(t); mkdirSync(join(d, 'equipe')); cpSync(join(RAIZ, 'equipe/papeis.json'), join(d, 'equipe/papeis.json'));
  assert.equal(abrirRoda('Teste', 'rapida', d, '2026-12-25'), 'rodadas/2026-12-25-teste.md');
  assert.throws(() => abrirRoda('Teste', 'rapida', d, '2026-12-25'), /já existe/); assert.throws(() => abrirRoda(' ', 'rapida', d), /tema/);
});

test('anotar escreve a resposta só na parte do agente e recusa campo ou agente desconhecido', () => {
  const vazio = quadro('Tema', 'completa', dados, '2026-12-25'), id = dados.papeis[0].id, outro = dados.papeis[1].id;
  const cheio = anotar(vazio, { [id]: { Achado: 'achou\nduas linhas', Confiança: 'alta' } });
  assert.match(cheio, /^- Achado: achou duas linhas$/m); assert.equal(cheio.split('achou duas linhas').length, 2);
  const parte = (t, x) => t.slice(t.indexOf('(`' + x + '`)')).split(/\n##+ /)[0]; assert.equal(parte(cheio, outro), parte(vazio, outro));
  assert.throws(() => anotar(vazio, { [id]: { Palpite: 'x' } }), /Campo desconhecido/); assert.throws(() => anotar(vazio, { ninguem: { Achado: 'x' } }), /não está/);
});
