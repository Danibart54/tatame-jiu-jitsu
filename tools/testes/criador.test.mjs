import test from 'node:test';
import assert from 'node:assert/strict';
import { buscarGuias } from '../../public/js/nucleo/dados.js';
import { lerJogo, caminhoJogo, retirarRamo, orientarJogo } from '../../public/js/regras/criador.js';
import { obter, migrar, lerBackup, mesclar } from '../../public/js/nucleo/estado.js';

const nos = [
  { id: 1, pai: 0, tecnicaId: 'A' },
  { id: 2, pai: 1, tecnicaId: 'B' },
  { id: 3, pai: 1, tecnicaId: 'C' },
  { id: 4, pai: 2, tecnicaId: 'D' },
];
const resolver = id => 'ABCD'.includes(id) ? { id } : null;

test('jogo pessoal preserva irmãos ao editar ou excluir um ramo', () => {
  const editado = lerJogo(nos.map(n => n.id === 2 ? { ...n, tecnicaId: 'A' } : n), resolver);
  assert.deepEqual(caminhoJogo(editado, 4).map(n => n.tecnicaId), ['A', 'A', 'D']);
  assert.deepEqual(retirarRamo(nos, 2), [nos[0], nos[2]]);
  assert.deepEqual(retirarRamo(nos, 1), []);
  assert.deepEqual(caminhoJogo(nos, 3), [nos[0], nos[2]]);
});

test('jogo pessoal rejeita ciclos, irmãos duplicados, dados ausentes e técnicas inexistentes', () => {
  assert.deepEqual(lerJogo(null), []);
  assert.deepEqual(lerJogo([...nos, null, nos[1], { id: 7, pai: 7, tecnicaId: 'C' },
    { id: 8, pai: 1, tecnicaId: 'B' }, { id: 9, pai: 3, tecnicaId: 'X' }], resolver), nos);
});

test('jogo pessoal participa do backup e da mescla das configurações', () => {
  const local = migrar({ ...obter(), config: { jogoPessoal: nos }, atualizadoEm: '2026-01-01T00:00:00Z' });
  assert.deepEqual(lerBackup(JSON.stringify(local)).estado.config.jogoPessoal, nos);
  assert.deepEqual(mesclar(local, obter()).config.jogoPessoal, nos);
});

test('busca de guias aceita código e combina posição e nome sem acentuação', () => {
  const guias = [{ id: 'GU01', posicao_partida: 'Meia guarda', nome: 'Transição' }];
  assert.deepEqual(buscarGuias('gu01', guias), guias);
  assert.deepEqual(buscarGuias('transicao guarda', guias), guias);
  assert.deepEqual(buscarGuias('outra', guias), []);
});

const dia = '2026-12-31';
const ficha = (id, tipo, extra = {}) => ({ id, tipo, nivel: 1, modalidade: 'ambos', posicao_partida: 'Guarda', ...extra });
const alvos = [ficha('B','continuacao'),ficha('C','defesa'),ficha('D','variacao'),ficha('E','continuacao',{nivel:4}),
  ficha('F','continuacao',{modalidade:'nogi'}),ficha('G','defesa'),ficha('H','continuacao'),ficha('I','vizinho'),
  ficha('J','variacao',{posicao_partida:'Outra'})];
const origem = ficha('A',null,{continuacao:'B',reacao_parceiro:'Reação',
  ligacoes:alvos.map(({id,tipo})=>({id,tipo})), sugestoesJogo: alvos.map(t=>t.id).filter(id=>id!=='H')});
const catalogo = id => [origem,...alvos].find(t=>t.id===id);

test('a resposta segue a ficha e a variação vira alternativa no mesmo ponto', () => {
  const plano = [nos[0]];
  const resultado = orientarJogo(plano,1,{config:{foco:'gi'}},dia,catalogo);
  assert.equal(resultado.reacao,'Reação');
  assert.deepEqual(resultado.sugestoes.map(s=>[s.tecnica.id,s.pai]), [['B',1],['D',0]]);
  const coberto = orientarJogo(nos,1,{config:{foco:'gi'}},dia,catalogo);
  assert.equal(coberto.coberta.id,'B');
  assert.deepEqual(coberto.sugestoes.map(s=>s.tecnica.id),['D']);
  assert.deepEqual(orientarJogo(plano,1,{},dia,id=>({ ...catalogo(id), sugestoesJogo:undefined })).sugestoes,[]);
  assert.deepEqual(orientarJogo(plano,1,{},dia,catalogo).sugestoes.map(s=>s.tecnica.id),['B','F','D']);
  const kimono = id => id==='A' ? {...origem,modalidade:'gi'} : catalogo(id);
  assert.deepEqual(orientarJogo(plano,1,{},dia,kimono).sugestoes.map(s=>s.tecnica.id),['B','D']);
});

test('dificuldade por treino, sem contar duas vezes o placar e os eventos ou datas fora da janela',()=>{
  const treino = { data:dia, placar:{sofri:[{resultado:'finalizacao',tecnicaId:'A'}]},
    rolas:{detalhes:[{eventos:[{tipo:'finalizacao_sofrida',tecnicaId:'A'}]}]},
    naoFuncionouIds:['B'],plano:{tecnicaId:'B',testou:'quase'} };
  const treinos = [treino,{...treino,data:'2026-12-01'},{...treino,data:'2027-01-01'}];
  const r=orientarJogo(nos,2,{treinos},dia,catalogo);
  assert.equal(r.defesa.vezes,1);
  assert.equal(r.defesa.no,3);
  assert.equal(r.revisar.id,2);
  assert.equal(r.revisar.vezes,1);
  assert.equal(orientarJogo([],0,{treinos,progresso:{G:{tentativas:1}}},dia,catalogo).defesa.alvo.id,'G');
});

test('sem defesa aceita, mantém o risco sem receitar um movimento',()=>{
  const treinos=[{data:dia,rolas:{detalhes:[{eventos:[{tipo:'finalizacao_sofrida',tecnicaId:'D'}]}]}}];
  const r=orientarJogo([],0,{treinos},dia,catalogo);
  assert.equal(r.defesa.ataque.id,'D');
  assert.equal(r.defesa.alvo,undefined);
  assert.equal(r.revisar,undefined);
  assert.equal(orientarJogo([],0,{},dia,catalogo).defesa,undefined);
});
