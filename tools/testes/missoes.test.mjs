import assert from 'node:assert/strict';
import test from 'node:test';
import { proximasMissoes, historicoMissoes } from '../../public/js/regras/missoes.js';

const data = '2026-12-19';
const base = [
  {id:'a', nome:'Ataque', ligacoes:[{tipo:'defesa', id:'d'}]},
  {id:'d', nome:'Defesa'},
  {id:'p', nome:'Plano'},
  {id:'r', nome:'Revisão'},
];
const gerar = estado => proximasMissoes(estado, base, data);

test('sem histórico há três missões opcionais e sem progresso inventado', () => {
  const m = gerar({});
  assert.equal(m.length,3);
  assert.ok(m.every(x => x.feito === null && x.meta > 0));
  assert.deepEqual(historicoMissoes([{data,missoes:m}]), []);
});

test('missões usam defesa do golpe sofrido no detalhe, dificuldade e plano antes do quiz', () => {
  const treinos = [{data,rolas:{dificuldades:['Costas'],detalhes:[{eventos:[{tipo:'finalizacao_sofrida',tecnicaId:'a'}]}]}}];
  const [defesa,posicao,plano] = gerar({treinos, planos:{[data]:{tecnicaId:'p'}}, analises:[{data,tecnicaId:'r'}]});
  assert.equal(defesa.tecnicaId,'d');
  assert.match(posicao.texto,/Costas/);
  assert.equal(plano.tecnicaId,'p');
});

test('só registros informados ajustam metas, sem alterar o histórico', () => {
  const missoes = gerar({});
  missoes[0].feito = 2;
  missoes[1].feito = 1;
  const treinos = [{data,missoes}, {data:'2026-12-20',missoes:[]}, {data}];
  const antes = structuredClone(treinos);
  const m = gerar({treinos});
  assert.deepEqual(m.map(x=>x.meta),[3,1,1]);
  assert.deepEqual(treinos,antes);
  assert.equal(historicoMissoes(treinos,data)[0].itens.length,2);
});

test('sem defesa aprovada pede orientação e não transforma pergunta em várias repetições', () => {
  const t = {data,placar:{sofri:[{resultado:'finalizacao',tecnicaId:'r'}]}};
  const m = gerar({treinos:[t]})[0];
  t.missoes = [{...m,feito:1}];
  const nova = gerar({treinos:[t]})[0];
  assert.match(nova.texto,/orientação/);
  assert.equal(nova.meta,1);
});

test('ignora resultados antigos, impossíveis e posteriores à sessão', () => {
  const missoes = gerar({}).map(m=>({...m,feito:m.meta}));
  const treinos = [{data:'2026-11-19',missoes},{data:'2026-12-20',missoes},
    {data,missoes:[{...missoes[0],feito:999},null]}];
  const semMotivo = l => l.map(({motivo, ...m}) => m);
  assert.deepEqual(semMotivo(gerar({treinos})),semMotivo(gerar({})));
});

test('a segunda missão trabalha o primeiro sinal que antecede uma derrota recorrente',()=>{
  const eventos=[{tipo:'perda'}, {tipo:'isolamento'}, {tipo:'finalizacao_sofrida',tecnicaId:'a'}];
  const t={data,rolas:{detalhes:[{eventos},{eventos}]}};
  const metas=gerar({treinos:[t]});
  assert.equal(metas[1].chave,'prevenir-perda');
  assert.match(metas[1].motivo,/2 de 2/);
  assert.equal(gerar({treinos:[{data,rolas:{detalhes:[{eventos}]}}]})[1].chave,'raspagem');
});
