// Executa os comandos em uma cópia temporária. Nenhum vídeo ou serviço real é consultado.
import {controle} from '../videos/cota.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cpSync,mkdtempSync,rmSync,writeFileSync,readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {curadoria,ler,piloto} from '../videos/curadoria.mjs';

test('piloto de ponta a ponta sem cota, sem repetir análises e sem aprovar automaticamente', t=>{
  const origem=fileURLToPath(new URL('../../', import.meta.url));
  const dir=mkdtempSync(join(tmpdir(),'tatame-piloto-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  for (const f of ['tools/videos.mjs','tools/videos','tools/boneco/biomecanica.mjs','tools/boneco/triagem.mjs','tools/boneco/confrontar.mjs','tools/boneco/folha.mjs','public/js/jogos/boneco3d.js','public/js/jogos/apoios.js','tools/catalogo.mjs','public/js/regras/comparar.js','public/js/jogos/acervo.js','public/js/jogos/boneco.js','public/data/tecnicas.json','public/js/regras/explorador.js','data/videos'])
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
      if (partes[0].fileData.fileUri.endsWith('ofRn_1RHCcg')) trechos.push({...trechos[0],fim_seg:130});
      return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify({trechos})}]}}]});
    };
  `);
  controle(join(dir,'videos'),()=>Date.now()-2*86400000).configurar({gratuito:true,rpm:100,rpd:100,tpm:2000000});
  const rodar = (...args)=>execFileSync(process.execPath,['--import','./simular.mjs','tools/videos.mjs',...args],
    {cwd:dir,env:{GEMINI_MODEL:'outro-modelo-da-sessao',YOUTUBE_API_KEY:'mock',GEMINI_API_KEY:'mock'}});
  for (let i=0;i<2;i++) {
    rodar('verificar','--piloto');
    rodar('analisar','--piloto');
  }
  assert.equal(readFileSync(join(dir,'chamadas'),'utf8').trim().split('\n').length,10);
  const b=curadoria(dir);
  const lote=b.listar().filter(v=>piloto.includes(v.youtube_id));
  assert.equal(lote.length,10);
  assert.ok(lote.every(v=>v.tecnicas.length===v.trechos.length));
  assert.equal(lote.filter(v=>v.status==='analisado').length,9);
  const v=lote.find(x=>x.youtube_id==='ofRn_1RHCcg');
  assert.equal(v.status,'revisao');
  assert.match(v.avisos[0],/fim_seg/);
  assert.equal(b.exportar(),0);
  b.revisar({...v,status:'aprovado',confirmado:true});
  rodar('exportar');
  const publicados=ler(join(dir,'data/videos/analises.json'));
  assert.equal(publicados[v.youtube_id].status,'aprovado');
  assert.ok(lote.filter(x=>x!==v).every(x=>!publicados[x.youtube_id]));
});
