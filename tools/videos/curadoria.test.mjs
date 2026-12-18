import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {curadoria,ler,piloto} from './curadoria.mjs';
import {erroEvidencia} from './evidencia.mjs';

const youtube_id = '1234567890a';
const meta = {youtube_id,disponivel:true,duracao_seg:85,titulo:'Aula'};
const trecho = {tecnica_id:'G01',inicio_seg:0,fim_seg:8,evidencia:'Gola cruzada',confianca:'alta'};
function preparar(t) {
  const raiz = mkdtempSync(join(tmpdir(),'curadoria-'));
  t.after(()=>rmSync(raiz,{recursive:true,force:true}));
  const dados = join(raiz,'public/data');
  mkdirSync(dados,{recursive:true});
  const tecnicas = ['G01','G02'].map(id=>({id,nome:id,videos:[{youtube_id}]}));
  writeFileSync(join(dados,'tecnicas.json'), JSON.stringify({tecnicas}));
  const b = curadoria(raiz);
  assert.equal(b.gerar(),1);
  const arquivo = join(raiz,'data/videos/analises.json');
  writeFileSync(arquivo,'{}');
  return {b,arquivo};
}

test('piloto tem dez vídeos distintos do catálogo',()=>{
  const catalogo = ler(new URL('../../data/videos/catalogo.json',import.meta.url));
  assert.equal(new Set(piloto).size,10);
  assert.ok(piloto.every(id=>catalogo[id]));
});
test('um vídeo para duas técnicas, rascunho isolado, aprovação humana, exportação e revogação', t=>{
  const {b,arquivo} = preparar(t);
  const [c] = b.listar();
  assert.equal(c.tecnicas.length,2);
  assert.throws(()=>b.analisar(c,{trechos:[]}),/Verifique/);
  b.verificar([c],[meta]);
  const r = b.analisar(b.obter(youtube_id),{trechos:[trecho],modelo:'local'});
  assert.equal(r.status,'revisao');
  assert.deepEqual(r.cobertura.faltam,['G02']);
  assert.equal(b.exportar(),0);
  assert.throws(()=>b.analisar(r,{trechos:[]}),/existe/);
  const pedido = {...r,status:'aprovado'};
  assert.throws(()=>b.revisar(pedido),/Confira/);
  const ok = b.revisar({...pedido,confirmado:true});
  assert.throws(()=>b.revisar(pedido),/alterados/);
  assert.equal(b.exportar(),1);
  const p = {tipo:'video',youtube_id,timestamp_seg:0};
  assert.equal(erroEvidencia(p,'G01',ler(arquivo)),null);
  assert.ok(erroEvidencia(p,'G02',ler(arquivo)));
  assert.ok(erroEvidencia({...p,timestamp_seg:8},'G01',ler(arquivo)));
  b.verificar([ok],[meta]);
  assert.equal(b.obter(youtube_id).status,'aprovado');
  b.verificar(b.listar(),[{...meta,duracao_seg:22}]);
  assert.equal(b.obter(youtube_id).status,'revisao');
  assert.equal(b.exportar(),0);
});
test('candidato externo não altera catálogo e não pode aprovar intervalos inválidos', t=>{
  const {b} = preparar(t);
  const id = '1234567890b';
  b.candidato(id,'G02');
  b.verificar([b.obter(id)],[{...meta,youtube_id:id}]);
  const v = b.obter(id);
  assert.equal(v.oficial,false);
  for (const parte of [{tecnica_id:'G01'},{fim_seg:86},{inicio_seg:-1},{inicio_seg:8},{evidencia:' '}]) {
    assert.throws(()=>b.revisar({...v,trechos:[{...trecho,tecnica_id:'G02',...parte}],status:'aprovado',confirmado:true}));
  }
  const r = b.analisar(v,{trechos:[]});
  assert.equal(r.status,'revisao');
  assert.throws(()=>b.revisar({...r,status:'rejeitado'}),/motivo/);
  const rejeitado=b.revisar({...r,status:'rejeitado',nota:'Sem demonstração'});
  assert.equal(rejeitado.decisoes[0].nota,'Sem demonstração');
  assert.equal(b.exportar(),0);
});
test('trecho longo fica para revisão até ser recortado pelo dono',t=>{
  const {b}=preparar(t);
  b.verificar(b.listar(),[meta]);
  const v=b.analisar(b.obter(youtube_id),{trechos:[{...trecho,fim_seg:31},{...trecho,tecnica_id:'G02'}]});
  assert.deepEqual(v.cobertura,{longos:[1],faltam:[],comRecorte:1});
  assert.equal(v.status,'revisao');
  const pedido={...v,status:'aprovado',confirmado:true};
  assert.throws(()=>b.revisar(pedido),/30 segundos/);
  pedido.trechos[0].fim_seg=30;
  assert.equal(b.revisar(pedido).status,'aprovado');
});
test('o complemento privado só roda uma vez e preserva a revisão, o uso e os trechos originais',t=>{
  const {b,arquivo}=preparar(t);
  b.verificar(b.listar(),[meta]);
  const oficial=b.revisar({...b.obter(youtube_id),status:'aprovado',trechos:[trecho],confirmado:true});
  const resultado={modelo:'teste',trechos:[{...trecho,inicio_seg:3}],uso:{totalTokenCount:42},qualidade:{},auditoria:[]};
  const r=b.complementar(oficial,resultado);
  assert.ok(Date.parse(r.avaliadoEm));
  assert.equal(r.status,'aprovado');
  assert.deepEqual(r.trechos,[trecho]);
  assert.deepEqual(r.decisoes,oficial.decisoes);
  assert.deepEqual(r.uso,oficial.uso);
  assert.deepEqual(r.complemento.trechos,resultado.trechos);
  assert.deepEqual(r.complemento.uso,resultado.uso);
  assert.throws(()=>b.complementar(r,resultado),/elegível/);
  b.exportar();
  assert.deepEqual(ler(arquivo)[youtube_id].trechos,[trecho]);
  assert.equal(ler(arquivo)[youtube_id].complemento,undefined);
});
