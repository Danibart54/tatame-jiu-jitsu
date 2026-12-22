import {test} from 'node:test';
import assert from 'node:assert/strict';
import {explorar} from '../../public/js/regras/explorador.js';
import {analisarBase} from '../videos/lacunas.mjs';

const base = [
  {id:'A',nome:'Triângulo',posicao_partida:'Guarda',objetivo_tipo:'finalizar',videos:[{youtube_id:'x'}],
    ligacoes:[{tipo:'defesa',id:'A'},{tipo:'variacao',id:'inexistente'}]},
  {id:'B',nome:'Raspagem',posicao_partida:'Guarda',objetivo_tipo:'inverter',videos:[{youtube_id:'x'},{youtube_id:'y'}],
    ligacoes:[{tipo:'defesa',id:'C'},{tipo:'familia',id:'C'}]},
  {id:'C',nome:'Defesa',posicao_partida:'Em pé',objetivo_tipo:'sair',ligacoes:[{tipo:'variacao',id:'B'}]}
];

test('conta vídeos distintos por posição e ignora vínculos inválidos',()=>{
  const antes = structuredClone(base);
  const {pedidos,posicoes} = explorar(base);
  assert.deepEqual(base,antes);
  assert.deepEqual(posicoes,[
    {nome:'Guarda',tecnicas:2,ataques:2,comDefesa:1,comVariacao:1,videos:2},
    {nome:'Em pé',tecnicas:1,ataques:0,comDefesa:0,comVariacao:1,videos:0}
  ]);
  assert.deepEqual(pedidos.map(p=>[p.tecnica_id,p.tipo,p.prioridade]),[
    ['A','defesa','alta'],['A','variacao','baixa']
  ]);
});

test('agrupa buscas locais e separa consultas pessoais da central',()=>{
  const {pedidos} = explorar(base,[
    {termo:'  Posição X ',vezes:2},{termo:'posicao    x',vezes:1},{termo:'Outra',vezes:2},
    {termo:'   '},{termo:'nome@dominio.com'},{termo:'erro',vezes:-1}
  ]);
  assert.deepEqual(pedidos.filter(p=>p.tipo==='busca').map(p=>[p.termo,p.vezes,p.prioridade]),[
    ['Posição X',3,'alta'],['Outra',2,'media']
  ]);
  assert.equal(pedidos[0].agente,'pesquisador-videos');
  const central = analisarBase(base);
  assert.equal(central.coberturaPosicoes.length,2);
  assert.deepEqual(central.lacunas.filter(l=>l.pedido).map(l=>l.pedido),explorar(base).pedidos);
  assert.ok(!JSON.stringify(central).includes('Posição X'));
});
