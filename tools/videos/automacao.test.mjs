import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,mkdirSync,writeFileSync,readFileSync,cpSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {executor,abrir,acordo} from './cofre.mjs';
import {curadoria} from './curadoria.mjs';
import {memoria} from './memoria.mjs';

test('transferência cifrada, reserva durável, retomada e consulta sem duplicar chamada',t=>{
  const raiz=mkdtempSync(join(tmpdir(),'simulacao-'));
  t.after(()=>rmSync(raiz,{recursive:true,force:true}));
  const remoto=join(raiz,'destino.git');
  const env={PATH:process.env.PATH,HOME:raiz,GIT_CONFIG_NOSYSTEM:'1',CURADORIA_CHAVE:'x'.repeat(48),
    GEMINI_API_KEY:'teste',YOUTUBE_API_KEY:'teste',GITHUB_STEP_SUMMARY:join(raiz,'relatorio')};
  const cmd=(cwd,bin,...args)=>execFileSync(bin,args,{cwd,env,encoding:'utf8',stdio:'pipe'}).trim();
  cmd(raiz,'git','init','--bare',remoto);
  const id='1234567890b',modelo='gemini-3.6-flash';
  const gravar=(a,v)=>writeFileSync(join(raiz,a),JSON.stringify(v));
  for(const a of ['local','runner']) {
    const dir=join(raiz,a);
    mkdirSync(dir);
    cmd(dir,'git','init');
    cmd(dir,'git','remote','add','origin',remoto);
    cpSync(new URL('./',import.meta.url),join(dir,'tools/videos'),{recursive:true});
    cpSync(new URL('../../public/js/explorador.js',import.meta.url),join(dir,'public/js/explorador.js'));
    mkdirSync(join(dir,'public/data'),{recursive:true});
    mkdirSync(join(dir,'data/videos'),{recursive:true});
    gravar(a+'/public/data/tecnicas.json',{tecnicas:[{id:'F01',nome:'Teste',videos:[{youtube_id:id}]}]});
    gravar(a+'/data/videos/analises.json',{});
    curadoria(dir).gerar();
  }
  const banco=curadoria(join(raiz,'local'));
  banco.verificar(banco.listar(),[{youtube_id:id,disponivel:true,duracao_seg:15,titulo:'Privado'}]);
  gravar('local/videos/cota.json',{inicio:1,limites:{modelo,rpm:5,rpd:20,tpm:250000,gratuito:true},historico:[]});
  gravar('local/videos/fila.json',{acervo:true,modelo,pendentes:[id],falhas:{},tentativas:{},parciais:{}});
  const local=(...args)=>cmd(join(raiz,'local'),process.execPath,'tools/videos/automacao.mjs',...args);
  local('transferir',local('publica').split(' ').at(-1));
  writeFileSync(join(raiz,'runner/mock.mjs'),`globalThis.fetch=async url=>String(url).includes('/search?')?Response.json({items:[]}):Response.json({
    candidates:[{finishReason:'STOP',content:{parts:[{text:'{"trechos":[]}'}]}}],usageMetadata:{totalTokenCount:123}});`);
  const rodar=()=>cmd(join(raiz,'runner'),process.execPath,'--import','./mock.mjs','tools/videos/automacao.mjs','executar');
  const git=(...args)=>cmd(remoto,'git',...args);
  const ver=ref=>{
    const texto=git('show',ref+':estado.enc');
    assert.ok(!texto.includes(id) && !texto.includes('Privado'));
    const {origem,conteudo}=JSON.parse(texto);
    assert.throws(()=>abrir(acordo(executor('y'.repeat(48)),origem),conteudo));
    return abrir(acordo(executor(env.CURADORIA_CHAVE),origem),conteudo);
  };
  assert.throws(()=>local('concluir'));
  rodar();
  const reserva=git('rev-list','--reverse','estado-curadoria').split('\n')[1];
  const durante=ver(reserva);
  assert.equal(durante.cota.historico[0].estado,'reservado');
  assert.equal(durante.agentes.tarefas.find(t=>t.etapa==='analisar').estado,'executando');
  rmSync(join(raiz,'runner/videos'),{recursive:true});
  rodar();
  const depois=ver('estado-curadoria');
  assert.equal(depois.cota.historico.length,1);
  assert.equal(depois.agentes.tarefas.find(t=>t.etapa==='analisar').resultado.tokens,123);
  assert.equal(depois.agentes.tarefas.filter(t=>t.etapa==='analisar').length,1);
  assert.equal(depois.agentes.tarefas.find(t=>t.etapa==='encaminhar').proxima,'Pesquisar substituição');
  local('consultar');
  const dir=join(raiz,'local/videos/remoto');
  const resultado=memoria(curadoria(join(raiz,'local'),dir).listar(),{},'F01',dir);
  assert.equal(resultado.videos[0].tokens,123);
  local('concluir');
  assert.equal(banco.obter(id).status,'revisao');
  assert.ok(!readFileSync(env.GITHUB_STEP_SUMMARY,'utf8').includes(id));
});

test('preparação distingue segredo ausente ou curto sem imprimir o valor',()=>{
  for(const [segredo,motivo] of [['',/ausente/],['exemplo-teste',/curta/]]) {
    assert.throws(()=>execFileSync(process.execPath,['tools/videos/automacao.mjs','publica'],{
      cwd:new URL('../../',import.meta.url),stdio:'pipe',
      env:{GITHUB_ACTIONS:'true',CURADORIA_CHAVE:segredo}
    }),e=>e.status===1 && motivo.test(e.stderr.toString()) && !e.stderr.toString().includes('exemplo-teste'));
  }
});
