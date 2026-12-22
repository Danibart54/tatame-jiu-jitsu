import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { auditarPedagogia } from '../videos/pedagogia.mjs';

const base = {
  enunciado:'O parceiro recupera a postura durante o arrasto. Que ajuste cria um ângulo?',
  alternativas:['Deslocar o quadril para o lado','Segurar a manga sem sair do lugar','Afastar o quadril em linha reta','Soltar o controle antes do giro'],
  correta:0,
  explicacoes:['O deslocamento libera a entrada lateral.', 'A manga não muda o ângulo.', 'Recuar preserva o alinhamento.', 'O outro braço volta a bloquear a entrada.']
};
const conferir = q => auditarPedagogia([{id:'X01',perguntas:[{...base,...q}]}])[0];

test('triagem percebe a pista de posição e o destino repetido mesmo com opções embaralhadas',()=>{
  assert.equal(conferir({}).prioridade,'sem_alertas');
  for (const [enunciado,alternativas] of [
    ['Qual é o objetivo da raspagem da 50/50?', ['Girar na meia guarda','Subir da 50/50','Controlar a manga','Passar a guarda']],
    ['Qual é o objetivo de “Arm drag para as costas”?',['Usar a lapela','Puxar e ir para as costas','Derrubar','Pegar as costas da meia guarda']]
  ]) {
    const q = conferir({enunciado,alternativas,correta:1});
    assert.equal(q.prioridade,'alta');
    assert.match(q.alertas.join(' '),/pista/);
  }
});

test('repetição, opções incompatíveis e explicações insuficientes são sinais distintos',()=>{
  const q = {...base,alternativas:['Firmar a base','firmar a base!','Não fazer nada','Tentar o giro'],explicacoes:null,explicacao:'Firmar a base.'};
  const itens = auditarPedagogia([{id:'X01',perguntas:[q,{...q,id:'Q2'}]}]);
  assert.deepEqual(itens.map(x=>x.pergunta_id),['X01#0','Q2']);
  const alertas = itens[0].alertas.join(' ');
  for (const sinal of [/repetidas/,/mesmo enunciado/,/passiva/,/repetir/,/individualmente/]) assert.match(alertas,sinal);
  assert.equal(conferir({correta:8}).prioridade,'alta');
  assert.equal(conferir({alternativas:[]}).prioridade,'alta');
});

test('sinaliza alternativas provenientes de outras técnicas',()=>{
  const [p] = auditarPedagogia([{id:'X',perguntas:[base]},{id:'Y',objetivo:base.alternativas[1]},{id:'Z',erro_comum:base.alternativas[2]}]);
  assert.equal(p.prioridade,'media');
  assert.match(p.alertas[0],/outras fichas/);
});

test('audita todas as perguntas publicadas uma vez, sem modificar o catálogo',()=>{
  const {tecnicas} = JSON.parse(readFileSync(new URL('../../public/data/tecnicas.json',import.meta.url)));
  const antes = JSON.stringify(tecnicas);
  const itens = auditarPedagogia(tecnicas);
  assert.equal(itens.length,tecnicas.reduce((s,t)=>s+t.perguntas.length,0));
  assert.equal(new Set(itens.map(p=>p.tecnica_id+'/'+p.pergunta_id)).size,itens.length);
  assert.equal(JSON.stringify(tecnicas),antes);
});

test('catálogo mantém explicações completas e distintas e passa na triagem pedagógica',()=>{
  const {tecnicas} = JSON.parse(readFileSync(new URL('../../public/data/tecnicas.json',import.meta.url)));
  for (const t of tecnicas) for (const p of t.perguntas) {
    const ref = t.id + '/' + p.id;
    assert.equal(p.explicacoes.length,4,ref);
    assert.equal(new Set(p.explicacoes.map(e=>e.trim())).size,4,ref);
    assert.ok(p.explicacoes.every(e=>e.trim()),ref);
    assert.equal(p.explicacoes[p.correta],p.explicacao,ref);
    assert.doesNotMatch(JSON.stringify(p),/undefined|passo 0\b/i,ref);
  }
  assert.deepEqual(auditarPedagogia(tecnicas).filter(p=>p.alertas.length),[]);
});

test('verifica o gabarito de modelos com explicações e distingue questões autorais',()=>{
  const avaliar = p=>auditarPedagogia([{id:'X',prerequisito:'Deslocar o quadril para o lado',
    perguntas:[{...base,tipo:'prerequisito',...p}]}])[0].contexto;
  assert.deepEqual(avaliar({}).erros,[]);
  assert.match(avaliar({correta:2}).erros[0],/gabarito/);
  assert.deepEqual(avaliar({id:'X-Q1',correta:2}).erros,[]);
  assert.match(avaliar({explicacao:base.explicacoes[1]}).erros[0],/explicação geral/);
});

test('a origem de alternativas só é distante quando todas são rastreáveis, sem nenhuma vizinha',()=>{
  const t={id:'X',bloco:1,perguntas:[{...base,tipo:'objetivo',id:'X-Q1'}]};
  const outras=base.alternativas.slice(1).map((objetivo,i)=>({objetivo,id:'A'+i,bloco:2}));
  const origem = (...ts)=>auditarPedagogia([t,...ts])[0].contexto.origem;
  assert.equal(origem(),'inconclusiva');
  assert.equal(origem(outras[0]),'inconclusiva');
  assert.equal(origem(...outras),'distante');
  assert.equal(origem(...outras,{...outras[2],id:'B',bloco:1}),'proxima');
  t.conexoes=['A1'];
  assert.equal(origem(...outras),'proxima');
});

test('reconhece termos equivalentes sem apagar negações nem a ordem das ações',()=>{
  const q={...base,alternativas:['Puxar o pulso do parceiro','Puxar o punho do oponente',
    'Não puxar o punho do parceiro','Puxar o braço do parceiro']};
  const s=conferir(q).contexto.sinais;
  assert.equal(s.length,1);
  assert.match(s[0],/1 e 2/);
  assert.deepEqual(conferir({...q,alternativas:['Da montada para as costas','Das costas para a montada',
    'Puxar o punho do parceiro','Não puxar o punho do parceiro']}).contexto.sinais,[]);
  assert.match(conferir({...base,explicacoes:['Errado!','Correto.','Teste A','Teste B']}).contexto.sinais.join(' '),/negar.*confirmar/);
});

test('a sequência só é permutação válida se usa os três passos e a ordem da ficha',()=>{
  const passos=['Abraçar a perna','Controlar o pulso','Levantar em base'];
  const alternativas=[[0,1,2],[0,2,1],[2,1,0],[1,2,0]].map(ordem=>ordem.map(i=>passos[i]).join(' → '));
  const comparar = (correta=0)=>auditarPedagogia([{id:'X',passos,perguntas:[{...base,tipo:'situacao',
    enunciado:'Em que ordem entram os três primeiros movimentos?',alternativas,correta}]}])[0].contexto;
  assert.deepEqual(comparar().semelhantes,[1,2,3]);
  assert.equal(comparar().sequencia,true);
  assert.deepEqual(comparar().erros,[]);
  assert.match(comparar(1).erros[0],/gabarito/);
  alternativas[2]='Soltar a perna → Controlar o pulso → Levantar em base';
  assert.match(comparar().erros[0],/muda os movimentos/);
});

test('confronta opções com instruções e continuações da técnica',()=>{
  const q={...base,id:'X-Q1',tipo:'continuacao'};
  const ts=[{id:'X',continuacao:'Y',passos:[q.alternativas[2]],perguntas:[q]},
    {id:'Y',nome:q.alternativas[3]}];
  const contexto=auditarPedagogia(ts)[0].contexto;
  assert.match(contexto.sinais.join(' '),/opção 4.*ligada.*opção 3.*válida/);
});
