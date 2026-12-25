import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,mkdirSync,writeFileSync,readFileSync,cpSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {executor,abrir,acordo} from '../videos/cofre.mjs';
import {curadoria} from '../videos/curadoria.mjs';
import {memoria} from '../videos/memoria.mjs';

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
    cpSync(new URL('../videos/',import.meta.url),join(dir,'tools/videos'),{recursive:true});
    for(const n of ['quiz-qualidade','catalogo']) cpSync(new URL('../'+n+'.mjs',import.meta.url),join(dir,'tools',n+'.mjs'));
    cpSync(new URL('../../public/js/regras/explorador.js',import.meta.url),join(dir,'public/js/regras/explorador.js'));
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
  const reserva=git('rev-list','--reverse','estado-curadoria').split('\n').find(ref=>ver(ref).cota.historico.length);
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

test('Actions recebe o lote uma vez e publica só o arquivo de trechos em branch própria',t=>{
  const raiz=mkdtempSync(join(tmpdir(),'simulacao-'));
  t.after(()=>rmSync(raiz,{recursive:true,force:true}));
  const env={PATH:process.env.PATH,HOME:raiz,GIT_CONFIG_NOSYSTEM:'1',CURADORIA_CHAVE:'x'.repeat(48),
    GEMINI_API_KEY:'teste',YOUTUBE_API_KEY:'teste',GITHUB_STEP_SUMMARY:join(raiz,'relatorio')};
  const cmd=(cwd,bin,...args)=>execFileSync(bin,args,{cwd,env,encoding:'utf8',stdio:'pipe'}).trim();
  const remoto=join(raiz,'destino.git'),dir=join(raiz,'runner'),origem=join(raiz,'local');
  cmd(raiz,'git','init','--bare',remoto);
  const id='1234567890b',novo='abcdefghijk',modelo='gemini-3.6-flash';
  const gravar=(a,v)=>writeFileSync(join(dir,a),JSON.stringify(v));
  mkdirSync(dir);
  cmd(dir,'git','init','-b','main');
  cmd(dir,'git','remote','add','origin',remoto);
  cpSync(new URL('../videos/',import.meta.url),join(dir,'tools/videos'),{recursive:true});
  for(const n of ['quiz-qualidade','catalogo']) cpSync(new URL('../'+n+'.mjs',import.meta.url),join(dir,'tools',n+'.mjs'));
  cpSync(new URL('../../public/js/regras/explorador.js',import.meta.url),join(dir,'public/js/regras/explorador.js'));
  for(const p of ['public/data','data/videos','inbox/pedidos']) mkdirSync(join(dir,p),{recursive:true});
  writeFileSync(join(dir,'.gitignore'),'videos/\n!tools/videos/\n!data/videos/\n');
  gravar('public/data/tecnicas.json',{tecnicas:[{id:'F01',nome:'Teste',videos:[{youtube_id:id}]}]});
  gravar('data/videos/analises.json',{});
  gravar('data/guias.json',[]);
  gravar('inbox/pedidos/2026-01-01-lote-teste.json',[{id:'DF01',youtube_id:novo,nova:true,nome:'Defesa de teste',ataque_id:'F01'}]);
  curadoria(dir).gerar();
  writeFileSync(join(dir,'mock.mjs'),`globalThis.fetch=async url=>{
    const u=new URL(String(url));
    if(u.pathname.endsWith('/videos')) return Response.json({items:u.searchParams.get('id').split(',').map(id=>({id,
      snippet:{title:'Privado',channelTitle:'Canal',channelId:'c'},contentDetails:{duration:'PT1M'},status:{privacyStatus:'public',uploadStatus:'processed',embeddable:true}}))});
    return u.pathname.endsWith('/search')?Response.json({items:[]}):Response.json({
      candidates:[{finishReason:'STOP',content:{parts:[{text:'{"trechos":[]}'}]}}],usageMetadata:{totalTokenCount:1}});};`);
  cmd(dir,'git','add','-A');
  cmd(dir,'git','-c','user.name=T','-c','user.email=t@example.com','commit','-m','base');
  cmd(dir,'git','push','origin','main');
  cpSync(dir,origem,{recursive:true});
  // A origem já tem um vídeo analisado que cumpre a regra.
  const banco=curadoria(origem),nota=90;
  banco.verificar(banco.listar(),[{youtube_id:id,disponivel:true,duracao_seg:60,titulo:'Privado'}]);
  banco.analisar(banco.obter(id),{modelo,qualidade:{F01:{nota,classe:'excelente',justificativa:'Teste',
    criterios:{compatibilidade:nota,clareza:nota,explicacao:nota,detalhes:nota,seguranca:nota,audio:nota}}},
    trechos:[{tecnica_id:'F01',inicio_seg:0,fim_seg:20,evidencia:'Demonstração',confianca:'alta'}]});
  writeFileSync(join(origem,'videos/cota.json'),JSON.stringify({inicio:1,limites:{modelo,rpm:5,rpd:20,tpm:250000,gratuito:true},historico:[]}));
  writeFileSync(join(origem,'videos/fila.json'),JSON.stringify({acervo:true,modelo,pendentes:[],falhas:{},tentativas:{},parciais:{}}));
  const local=(...args)=>cmd(origem,process.execPath,'tools/videos/automacao.mjs',...args);
  local('transferir',local('publica').split(' ').at(-1));
  const rodar=()=>{
    rmSync(join(dir,'videos'),{recursive:true,force:true});
    cmd(dir,'git','reset','--hard','main');
    cmd(dir,process.execPath,'--import','./mock.mjs','tools/videos/automacao.mjs','executar');
  };
  rodar();
  const git=(...args)=>cmd(remoto,'git',...args);
  const {origem:par,conteudo}=JSON.parse(git('show','estado-curadoria:estado.enc'));
  const dados=abrir(acordo(executor(env.CURADORIA_CHAVE),par),conteudo);
  assert.deepEqual(dados.fila.defesas,{DF01:'F01'});
  assert.deepEqual(dados.fila.expansao,[novo]);
  assert.equal(git('diff','--name-only','main','trechos-liberados'),'data/videos/analises.json');
  assert.deepEqual(Object.keys(JSON.parse(git('show','trechos-liberados:data/videos/analises.json'))),[id]);
  const commit=git('rev-parse','trechos-liberados');
  rodar();
  assert.equal(git('rev-parse','trechos-liberados'),commit); // sem mudança, sem novo envio
  const resumo=readFileSync(env.GITHUB_STEP_SUMMARY,'utf8');
  assert.match(resumo,/1 candidatos novos · 0 lotes recusados/);
  assert.match(resumo,/0 candidatos novos · 0 lotes recusados/);
  assert.ok(!resumo.includes(novo));
});

test('preparação distingue segredo ausente ou curto sem imprimir o valor',()=>{
  for(const [segredo,motivo] of [['',/ausente/],['exemplo-teste',/curta/]]) {
    assert.throws(()=>execFileSync(process.execPath,['tools/videos/automacao.mjs','publica'],{
      cwd:new URL('../../',import.meta.url),stdio:'pipe',
      env:{GITHUB_ACTIONS:'true',CURADORIA_CHAVE:segredo}
    }),e=>e.status===1 && motivo.test(e.stderr.toString()) && !e.stderr.toString().includes('exemplo-teste'));
  }
});
