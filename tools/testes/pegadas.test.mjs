import test from 'node:test';
import assert from 'node:assert/strict';
import { posesMontadas, sequencias } from '../boneco/montar.mjs';
import { mao, modelarCorpo } from '../../public/js/jogos/maos.js';
import { imagemPegada, pegadas } from '../../public/js/jogos/pegada.js';
import { partes3d } from '../../public/js/jogos/boneco3d.js';

const poses = posesMontadas();
test('a flexão mantém o comprimento das falanges, inclusive do polegar', () => {
  function medidas(flexao) {
    const distancias = [];
    mao((nome,a,b) => {
      if (nome !== 'palma') distancias.push(Math.hypot(...a.map((v,i)=>v-b[i])));
    },flexao);
    return distancias;
  }
  const abertas = medidas(0);
  assert.equal(abertas.length,15);
  for (const f of [0.2,0.6,1])
    medidas(f).forEach((d,i)=>assert.ok(Math.abs(d-abertas[i]) < 1e-8));
});

test('cada pegada usa um quadro existente e preserva os índices das mãos e da roupa', () => {
  const lista = sequencias();
  for (const [id,opcoes] of Object.entries(pegadas)) {
    const seq = lista.find(s=>s.tecnica_id===id);
    for (const [,i] of opcoes) {
      const partes = partes3d(poses[seq.quadros[i].pose]);
      const antes = partes.slice();
      modelarCorpo(partes);
      assert.ok(partes.length < 256);
      for (const p of partes.slice(antes.length)) {
        assert.equal(p.parte,antes[p.origem].parte);
        assert.equal(p.corpo,antes[p.origem].corpo);
        assert.ok([...p.a,...p.b].every(Number.isFinite));
      }
    }
  }
});

for (const tipo of new Set(Object.values(pegadas).flat().map(([tipo])=>tipo))) {
  test(tipo+' · os cinco dedos aparecem nos dois ângulos, abertos e fechados', () => {
    for (const fechada of [true,false]) for (const verso of [true,false]) {
      const { pixels, partes } = imagemPegada(poses['r01-0'],tipo,fechada,verso);
      assert.ok(partes.length<256);
      const areas = new Map();
      for (const indice of pixels.dono) if (indice) {
        const nome = partes[indice-1].parte;
        areas.set(nome,(areas.get(nome)||0)+1);
      }
      for (const nome of ['dedo0','dedo1','dedo2','dedo3','polegar','tecido'])
        assert.ok(areas.get(nome)>1000, JSON.stringify({tipo,fechada,verso,nome,area:areas.get(nome)}));
    }
  });
}
