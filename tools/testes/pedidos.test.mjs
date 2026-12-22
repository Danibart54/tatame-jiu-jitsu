import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { arquivoPedidos, lerPedidos } from '../../public/js/regras/buscas.js';

test('exportação preserva apenas termos e contagens, agrupa e bloqueia dados sensíveis comuns', () => {
  const dados = arquivoPedidos([{termo:'Saída  lateral', vezes:1, uid:'privado'}, {termo:'saida lateral', vezes:2}]);
  assert.deepEqual(lerPedidos(dados), [{termo:'Saída lateral', vezes:3}]);
  assert.ok(!dados.includes('privado'));
  for (const termo of ['<script>', 'https://exemplo.com', 'nome@exemplo.com', '99999-1234', 'x'.repeat(121)]) {
    assert.throws(() => arquivoPedidos([{termo, vezes:1}]));
  }
  assert.throws(() => lerPedidos('{}'));
});

test('pesquisador descarta buscas já resolvidas e recalcula prioridade', t => {
  const dir = mkdtempSync(join(tmpdir(),'pedidos-'));
  t.after(() => rmSync(dir, {recursive:true, force:true}));
  const caminho = join(dir,'buscas.json');
  writeFileSync(caminho, arquivoPedidos([{termo:'single leg', vezes:5}, {termo:'tecnica inexistente xyz', vezes:3}]));
  const r = JSON.parse(execFileSync(process.execPath, ['tools/videos/pedidos-pesquisa.mjs', caminho]));
  assert.equal(r.comResultado, 1);
  assert.equal(r.pedidos.length, 1);
  assert.equal(r.pedidos[0].prioridade, 'alta');
  assert.equal(r.pedidos[0].agente, 'pesquisador-videos');
});
