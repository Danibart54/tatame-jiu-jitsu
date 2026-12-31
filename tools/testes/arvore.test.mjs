import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { planoB, caminhoArvore, ramosArvore } from '../../public/js/regras/arvore.js';

const dados = JSON.parse(readFileSync(new URL('../../public/data/biblioteca.json', import.meta.url)));
const fichas = new Map(dados.tecnicas.map(t => [t.id,t]));
const resolver = id => fichas.get(id);
const caminho = param => caminhoArvore(param, 'todas', resolver).map(t => t.id);

test('a árvore só liga a reação à continuação prevista na ficha', () => {
  const t = resolver('G05');
  const lista = ramosArvore(t, 'todas', resolver);
  assert.deepEqual(lista.filter(r => r.reacao).map(r => [r.alvo.id,r.reacao]), [[t.continuacao,t.reacao_parceiro]]);
  assert.ok(lista.some(r => r.tipo === 'defesa'));
  assert.ok(lista.some(r => r.tipo === 'variacao'));
  assert.ok(lista.some(r => r.tipo === 'vem_antes'));
});

test('a defesa mostra o ataque de origem apenas com permissão no sentido correto', () => {
  const ataque = { id:'A', ligacoes:[{id:'B',tipo:'defesa'}], sugestoesJogo:[] };
  const defesa = { id:'B', ligacoes:[{id:'A',tipo:'ataque'}], sugestoesJogo:[] };
  const consultar = id => ({A:ataque,B:defesa})[id];
  assert.deepEqual(ramosArvore(defesa,'todas',consultar),[]);
  ataque.sugestoesJogo.push('B');
  assert.equal(ramosArvore(defesa,'todas',consultar)[0].alvo.id,'A');
  ataque.ligacoes[0].tipo = 'vizinho';
  assert.deepEqual(ramosArvore(defesa,'todas',consultar),[]);
  assert.deepEqual(ramosArvore(ataque,'todas',consultar),[]);
});

test('rotas não permitem ciclos, saltos arbitrários ou vínculos em revisão', () => {
  assert.deepEqual(caminho('inválido'),[]);
  assert.deepEqual(caminho('G02~G05~G02'),['G02','G05']);
  assert.deepEqual(caminho('G02~S15'),['G02','S15']);
  assert.deepEqual(caminho('G02~F01'),['G02']);
  assert.deepEqual(caminho('G02~G23'),['G02','G23']);
  // Vínculo pendente fica fora de sugestoesJogo e não abre caminho.
  const pendente = id => id==='G02' ? {...resolver(id), sugestoesJogo:resolver(id).sugestoesJogo.filter(x=>x!=='G23')} : resolver(id);
  assert.deepEqual(caminhoArvore('G02~G23','todas',pendente).map(t=>t.id),['G02']);
});

test('o catálogo compacto permite navegar todos os ramos sem duplicar nós e respeita o foco', () => {
  for (const t of fichas.values()) {
    const lista = ramosArvore(t, 'todas', resolver);
    assert.equal(new Set(lista.map(r => r.alvo.id)).size, lista.length);
    for (const {alvo} of lista) assert.deepEqual(caminho(t.id+'~'+alvo.id),[t.id,alvo.id]);
    for (const foco of ['gi','nogi']) {
      assert.ok(ramosArvore(t, foco, resolver).every(r => [foco,'ambos'].includes(r.alvo.modalidade)));
    }
  }
});

test('plano B exige reação explicitamente ligada ou variação compatível do mesmo lado',()=>{
  const t=resolver('G05'),ramos=ramosArvore(t,'todas',resolver);
  const p=planoB(t,ramos);
  assert.equal(p.alvo.id,t.continuacao);
  assert.ok(p.motivo.includes(t.reacao_parceiro));
  assert.equal(planoB(t,ramos.filter(r=>r.tipo==='defesa')),null);
  const alvo={...t,id:'X'};
  assert.equal(planoB(t,[{tipo:'variacao',alvo}]).alvo.id,'X');
  assert.equal(planoB(t,[{tipo:'variacao',alvo:{...alvo,posicao_partida:'outra'}}]),null);
});

import { desafioArvore } from '../../public/js/regras/arvore.js';
test('decisão exige reação explícita, continuação autorizada e alternativas distintas',()=>{
  const t=resolver('G02'), ramos=ramosArvore(t,'todas',resolver);
  const d=desafioArvore(t,ramos,1);
  assert.equal(d.certo.alvo.id,t.continuacao);
  assert.ok(d.opcoes.includes(d.certo));
  assert.equal(new Set(d.opcoes.map(r=>r.alvo.nome)).size,d.opcoes.length);
  assert.equal(desafioArvore(t,[d.certo],1),null);
  assert.equal(desafioArvore(t,ramos.map(r=>({...r,reacao:''})),1),null);
  assert.equal(desafioArvore(t,ramos.filter(r=>r!==d.certo),1),null);
});
