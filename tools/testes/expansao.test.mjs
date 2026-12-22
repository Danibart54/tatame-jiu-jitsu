import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,mkdirSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {base,buscar} from '../../public/js/nucleo/dados.js';
import {curadoria} from '../videos/curadoria.mjs';
import {gravarEstado} from '../videos/cota.mjs';
import {ampliar,expansao} from '../videos/expansao.mjs';
import {temExtras} from '../videos/substituicoes.mjs';

test('busca por defesas, variações internacionais e posição preserva IDs e links',()=>{
  Object.assign(base,JSON.parse(readFileSync(new URL('../../public/data/tecnicas.json',import.meta.url))));
  const ids=termo=>buscar(termo).map(t=>t.id);
  for(const q of ['defesa de single leg','Single-leg defense','como defender o singleleg','defesa de uma perna com whizzer'])
    assert.deepEqual(ids(q),['NE08'],q);
  for(const q of ['defesa de double leg','double-leg defense','defesa de double','defender a baiana'])
    assert.deepEqual(ids(q).slice(0,2),['Q11','Q12'],q);
  for(const q of ['ezekiel','Ezequiel','ezekiel choke','sode guruma jime'])
    assert.deepEqual(ids(q),['G10','L09','M08']);
  assert.equal(ids('ezekiel da montada')[0],'M08');
  assert.equal(ids('defesa da kimura')[0],'S19');
  assert.equal(ids('single leg')[0],'Q07');
  assert.equal(ids('double leg')[0],'Q06');
  assert.equal(ids('NE08')[0],'NE08');
  assert.equal(ids('https://youtu.be/5SmCpBtNnRM')[0],'NE08');
  assert.equal(ids('single leg X')[0],'GM04');
});

test('lote privado filtra duplicados e indisponíveis sem editar a fila oficial ou aprovar aulas',async t=>{
  const raiz=mkdtempSync(join(tmpdir(),'expansao-'));
  t.after(()=>rmSync(raiz,{recursive:true,force:true}));
  const id='Q11',original='abcdefghijk',novo='abcdefghij1',restrito='abcdefghij2';
  mkdirSync(join(raiz,'public/data'),{recursive:true});
  gravarEstado(join(raiz,'public/data/tecnicas.json'),{tecnicas:[{id,nome:'Sprawl',videos:[{youtube_id:original}]}]});
  const b=curadoria(raiz);
  b.gerar();
  gravarEstado(join(raiz,'data/videos/analises.json'),{});
  const lote={pendentes:[original]};
  const itens=[original,novo,novo,restrito].map(youtube_id=>({id,youtube_id}));
  const consultar=async ids=>ids.map(youtube_id=>({youtube_id,titulo:'Teste',disponivel:youtube_id!==restrito,duracao_seg:60}));
  await assert.rejects(ampliar(b,lote,[{id:'X00',youtube_id:novo}],consultar));
  await assert.rejects(ampliar(b,lote,itens,async()=>[]));
  assert.equal(await ampliar(b,lote,itens,consultar),1);
  assert.equal(await ampliar(b,lote,itens,consultar),0);
  assert.deepEqual(lote,{pendentes:[original],expansao:[novo]});
  assert.equal(b.obter(novo).oficial,false);
  assert.equal(temExtras(b.listar(),lote),true);
  assert.equal(expansao(b.listar(),lote)[0].status,'Na fila de análise');
  assert.equal(b.exportar(),0);
  assert.equal(temExtras(b.listar(),{...lote,errosExtras:{[novo]:'revisar'}}),false);
});

test('defesa inédita fica privada, exige ataque válido e respeita duas fontes',async()=>{
  const lista=[{oficial:true,youtube_id:'abcdefghijk',tecnicas:[{id:'M08',nome:'Ezequiel'}]}];
  const banco={listar:()=>lista,candidato:(youtube_id,id,nome)=>lista.push({youtube_id,tecnicas:[{id,nome}],trechos:[]}),verificar(){}};
  const lote={};
  const consultar=async ids=>ids.map(youtube_id=>({youtube_id,disponivel:true}));
  const item={nova:true,ataque_id:'M08',id:'FA15',nome:'Defesa de Ezequiel',youtube_id:'abcdefghij1'};
  const inserir=x=>ampliar(banco,lote,[x],consultar);
  await assert.rejects(inserir({...item,ataque_id:'ZZ99'}));
  await assert.rejects(inserir({...item,id:'M08'}));
  assert.equal(await inserir(item),1);
  assert.equal(expansao(lista,lote)[0].ataque_id,'M08');
  assert.equal(await inserir(item),0);
  assert.equal(await inserir({...item,youtube_id:'abcdefghij2'}),1);
  await assert.rejects(inserir({...item,youtube_id:'abcdefghij3'}));
});

test('guias de leitura são localizáveis e ficam fora do sorteio do quiz',async()=>{
  const {buscarGuias}=await import('../../public/js/nucleo/dados.js');
  const {guias,tecnicas,redirecionados}=JSON.parse(readFileSync(new URL('../../public/data/tecnicas.json',import.meta.url)));
  const ids=new Set([...tecnicas.map(t=>t.id),...Object.keys(redirecionados)]);
  assert.ok(guias.length>=200);
  for(const g of guias) {
    assert.ok(!ids.has(g.id));
    ids.add(g.id);
    assert.equal(g.passos.length,3);
    assert.ok(!g.videos && !g.perguntas);
    assert.deepEqual(buscarGuias(g.id,guias).map(x=>x.id),[g.id]);
  }
  assert.ok(buscarGuias('guarda polvo',guias).some(g=>g.id==='GU01'));
});
