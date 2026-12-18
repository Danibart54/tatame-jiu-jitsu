// Executa os comandos em uma cópia temporária. Nenhum vídeo ou serviço real é consultado.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cpSync,mkdtempSync,rmSync,writeFileSync,readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {curadoria,ler,piloto} from './curadoria.mjs';

test('piloto de ponta a ponta sem cota, sem repetir análises e sem aprovar automaticamente', t=>{
  const origem=fileURLToPath(new URL('../../', import.meta.url));
  const dir=mkdtempSync(join(tmpdir(),'tatame-piloto-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  for (const f of ['tools/videos.mjs','tools/videos','public/data/tecnicas.json','data/videos'])
    cpSync(join(origem,f),join(dir,f),{recursive:true});
  writeFileSync(join(dir,'data/videos/analises.json'),'{}');
  writeFileSync(join(dir,'simular.mjs'), `
    import {appendFileSync} from 'node:fs';
    globalThis.fetch = async (url,opcoes)=>{
      if(url instanceof URL) return Response.json({items:url.searchParams.get('id').split(',').map(id=>({
        id,snippet:{title:'Teste'},contentDetails:{duration:'PT2M'},
        status:{embeddable:true,privacyStatus:'public',uploadStatus:'processed'}
      }))});
      const partes = JSON.parse(opcoes.body).contents[0].parts;
      appendFileSync('chamadas',partes[0].fileData.fileUri+'\\n');
      const trechos = JSON.parse(partes[1].text).tecnicas.map(({id})=>({
        tecnica_id:id,inicio_seg:0,fim_seg:12,evidencia:'Simulação',confianca:'alta'
      }));
      return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify({trechos})}]}}]});
    };
  `);
  const rodar = (...args)=>execFileSync(process.execPath,['--import','./simular.mjs','tools/videos.mjs',...args],
    {cwd:dir,env:{YOUTUBE_API_KEY:'mock',GEMINI_API_KEY:'mock'}});
  for (let i=0;i<2;i++) {
    rodar('verificar','--piloto');
    rodar('analisar','--piloto');
  }
  assert.equal(readFileSync(join(dir,'chamadas'),'utf8').trim().split('\n').length,10);
  const b=curadoria(dir);
  const lote=b.listar().filter(v=>piloto.includes(v.youtube_id));
  assert.equal(lote.length,10);
  assert.ok(lote.every(v=>v.status==='analisado' && v.tecnicas.length===v.trechos.length));
  const v=lote[0];
  b.revisar({...v,status:'aprovado',confirmado:true});
  rodar('exportar');
  const publicados=ler(join(dir,'data/videos/analises.json'));
  assert.equal(publicados[v.youtube_id].status,'aprovado');
  assert.ok(lote.slice(1).every(x=>!publicados[x.youtube_id]));
});
