import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { expandir } from '../../public/js/jogos/acervo.js';
import { paresDoPasso } from '../../public/js/jogos/comparar.js';
const carregar = (nome) =>
  JSON.parse(readFileSync(new URL('../../public/data/' + nome + '.json', import.meta.url)));
test('exame completo tem pares distintos do mesmo passo, com texto de correção', () => {
  const { blocos, tecnicas } = carregar('tecnicas');
  let total = 0;
  for (const bloco of blocos.filter((x) => x.fase === 'exame')) {
    const { poses, sequencias } = carregar('bonecos-' + String(bloco.id).padStart(2, '0'));
    const banco = Object.fromEntries(Object.entries(poses).map(([id, p]) => [id, expandir(p)]));
    for (const t of tecnicas.filter((t) => t.bloco === bloco.id)) {
      const s = sequencias.find((x) => x.tecnica_id === t.id),
        pares = paresDoPasso(s, banco);
      assert.ok(pares.length && s.erro.fim, t.id);
      for (const p of pares) {
        assert.equal(p.erro.passo, p.certo.passo);
        assert.ok(t.passos[p.passo]);
        assert.notDeepEqual(banco[p.erro.pose].voce, banco[p.certo.pose].voce);
      }
      total++;
    }
  }
  assert.ok(total >= 198);
});
