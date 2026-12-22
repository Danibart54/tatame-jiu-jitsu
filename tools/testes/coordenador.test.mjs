import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {coordenador,historicoAgentes,responsaveis} from '../videos/coordenador.mjs';
import {pilotoAgentes} from '../videos/piloto-agentes.mjs';
import {controle,aoReservar} from '../videos/cota.mjs';

const video={youtube_id:'abcdefghijk',status:'revisao',modelo:'gemini-3.6-flash',disponivel:true,oficial:true,
  duracao_seg:30,tecnicas:[{id:'G03',nome:'Armlock'}],trechos:[]};
const tecnicas=[{...video.tecnicas[0],videos:[{youtube_id:video.youtube_id}],perguntas:[]}];
function preparar(t){
  const dir=mkdtempSync(join(tmpdir(),'equipe-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  return dir;
}

test('todos os responsáveis existem e a triagem não altera vídeos ou aprovações',t=>{
  const perfis=readdirSync(new URL('../../.claude/agents/',import.meta.url));
  for(const p of Object.values(responsaveis)) assert.ok(perfis.includes(p+'.md'));
  const dir=preparar(t), equipe=coordenador({dir,tecnicas});
  const copia=structuredClone(video);
  const [r]=equipe.revisar([video]);
  assert.deepEqual(video,copia);
  assert.equal(r.proxima,'Pesquisar substituição');
  assert.deepEqual(r.tecnicas,['G03']);
  assert.equal(equipe.salvar(),true);
  const nova=coordenador({dir,tecnicas});
  assert.deepEqual(nova.revisar([video]),[r]);
  assert.equal(nova.salvar(),false);
  assert.equal(nova.tarefas.length,5);
  const [aprovada]=nova.revisar([{...video,status:'aprovado'}]);
  assert.equal(aprovada.proxima,'Preservar aprovação humana');
  const [rejeitada]=nova.revisar([{...video,status:'rejeitado'}]);
  assert.equal(rejeitada.proxima,'Respeitar rejeição');
  const piloto=pilotoAgentes(tecnicas,[video]);
  assert.ok(piloto.mesmaTriagem && piloto.retomadaIdentica && !piloto.duplicadas);
});

test('mudança na ficha invalida o parecer do quiz sem repetir a análise do vídeo',t=>{
  const dir=preparar(t);
  const equipe=coordenador({dir,tecnicas});
  equipe.revisar([video]);
  equipe.salvar();
  const alteradas=structuredClone(tecnicas);
  alteradas[0].perguntas.push({tipo:'detalhe',enunciado:'Onde apoiar?'});
  const nova=coordenador({dir,tecnicas:alteradas});
  const [r]=nova.revisar([video]);
  assert.equal(r.quiz.contagens.sem_evidencia,1);
  assert.equal(nova.tarefas.filter(t=>t.etapa==='auditar').length,2);
  assert.equal(nova.tarefas.filter(t=>t.etapa==='avaliar').length,1);
  assert.equal(nova.tarefas.filter(t=>t.etapa==='analisar').length,0);
});

test('interrupção logo após reserva impede novo envio da mesma janela e conserva a cota',async t=>{
  const dir=preparar(t);
  const env=process.env;
  process.env={...env,GEMINI_MODEL:video.modelo,GEMINI_API_KEY:'teste'};
  t.after(()=>{process.env=env;aoReservar(()=>{});});
  let agora=Date.now();
  t.mock.method(Date,'now',()=>agora);
  controle(dir).configurar({rpm:5,tpm:250000,rpd:20,gratuito:true});
  agora+=86400000;
  const equipe=coordenador({dir,tecnicas});
  let envios=0;
  t.mock.method(globalThis,'fetch',async()=>{envios++; throw Error();});
  aoReservar(()=>{equipe.salvar();throw Error('Interrupção simulada');});
  const janela={inicio:0,fim:30};
  await assert.rejects(equipe.analisar(video,dir,janela),/Interrupção/);
  const nova=coordenador({dir,tecnicas});
  await assert.rejects(nova.analisar(video,dir,janela),/Revisão manual/);
  nova.salvar();
  assert.equal(historicoAgentes(dir)[0].estado,'incerta');
  assert.equal(controle(dir).resumo().uso.rpd,1);
  assert.equal(envios,0);
});

test('pesquisador entrega candidatos ao verificador e só encaminha fontes elegíveis',async t=>{
  const dir=preparar(t),env=process.env;
  process.env={...env,YOUTUBE_API_KEY:'teste'};
  t.after(()=>{process.env=env;});
  t.mock.method(globalThis,'fetch',async()=>Response.json({items:[{id:{videoId:'abcdefghijl'}}]}));
  const equipe=coordenador({dir,tecnicas,conectores:{verificar:async ids=>ids.map(youtube_id=>({youtube_id,disponivel:false}))}});
  const lista=await equipe.buscar({youtube_id:video.youtube_id,tecnica_id:'G03',nome:'Armlock'},[video]);
  assert.deepEqual(lista,[]);
  assert.deepEqual(equipe.tarefas.map(t=>t.agente),['pesquisador-videos','verificador-videos']);
});
