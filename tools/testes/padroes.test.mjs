import test from 'node:test';
import assert from 'node:assert/strict';
import { historicoRolas, lerPadroes } from '../../public/js/regras/padroes.js';
import { normalizarRolas } from '../../public/js/regras/rolas.js';

const perda = { tipo: 'perda' };
const golpe = { tipo: 'finalizacao_sofrida', tecnicaId: 'L01' };
const serie = [perda, { tipo: 'passagem_sofrida' }, { tipo: 'isolamento' }, golpe];

test('agrupa apelidos, mantém anonimato e ignora placares antigos e lançamentos futuros', () => {
  const rolas = normalizarRolas({ faixas:['azul','roxa','branca'], detalhes:[
    { apelido:' Sol ', eventos:serie }, { apelido:'sol' }, { eventos:[golpe] },
  ] });
  const lista = historicoRolas([
    {data:'2025-02-02', rolas}, { data:'2025-02-01', placar:{sofri:[golpe]} },
    {data:'2025-02-03', rolas},
  ], '2025-02-02');
  assert.equal(lista.length,3);
  const comSol = lista.filter(r => r.chave === 'sol');
  assert.deepEqual(comSol.map(x=>x.faixa),['roxa','azul']);
  assert.equal(lerPadroes(comSol).sofridas,1);
  assert.equal(lerPadroes(lista).sofridas,2);
  assert.equal(lerPadroes(lista).comEventos,2);
});

test('reconhece padrão mais longo em quatro de cinco finalizações e separa golpes', () => {
  const r = lerPadroes([{eventos:[...serie,...serie,...serie,...serie,golpe,{...golpe, tecnicaId:'G03'}, {tipo:'finalizacao'}]}]);
  assert.equal(r.feitas,1);
  assert.equal(r.sofridas,6);
  assert.deepEqual(r.ataques[0], {id:'L01',total:5,padrao:{serie:['perda','passagem_sofrida','isolamento'],n:4}});
  assert.equal(r.ataques[1].padrao,null);
});

test('não atravessa recuperação, defesa, outra finalização ou limite do rola', () => {
  const { ataques } = lerPadroes([{ eventos:[perda,perda,golpe,golpe,perda,{tipo:'recuperacao'},golpe,
    perda,{tipo:'defesa'},golpe,perda] }, { eventos:[golpe] }]);
  assert.deepEqual(ataques,[{id:'L01',total:5,padrao:null}]);
});

test('não conta duas vezes a mesma dificuldade em uma única finalização', () => {
  const { ataques } = lerPadroes([{eventos:[perda,perda,golpe,perda,{tipo:'isolamento'},golpe]}]);
  assert.deepEqual(ataques[0].padrao,{serie:['perda'],n:2});
});
