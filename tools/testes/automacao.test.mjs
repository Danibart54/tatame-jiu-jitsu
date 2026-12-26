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
  // Cada rodada simulada começa dois minutos depois da anterior: a cota por minuto abre sem o teste esperar.
  env.RODADA=0;
  writeFileSync(join(dir,'mock.mjs'),`const relogio=Date.now; Date.now=()=>relogio()+Number(process.env.RODADA)*120000;
    globalThis.fetch=async url=>{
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
    env.RODADA++;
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

  // O quiz da F01 muda depois da análise e entra a F02, do exame, com vídeo por analisar.
  const outro='zyxwvutsrqp',alternativas=['Apoia o pé','Segura a manga','Levanta o quadril','Afasta os joelhos'];
  const explicacoes=['O apoio distribui o peso.','A manga está livre.','O quadril continua baixo.','As pernas ficam próximas.'];
  const perguntas=[{id:'F01-Q1',tipo:'detalhe',enunciado:'Como o atleta mantém a base?',alternativas,correta:0,explicacoes,explicacao:explicacoes[0]}];
  gravar('public/data/tecnicas.json',{tecnicas:[{id:'F01',nome:'Teste',bloco:1,videos:[{youtube_id:id}],perguntas},{id:'F02',nome:'Outra',bloco:1,videos:[{youtube_id:outro}]}]});
  writeFileSync(join(dir,'data/videos/analises.json'),git('show','trechos-liberados:data/videos/analises.json'));
  curadoria(dir).gerar();
  writeFileSync(join(dir,'mock.mjs'),readFileSync(join(dir,'mock.mjs'),'utf8').replace('async url=>{',`async (url,o)=>{
    if(o?.body?.includes('já foram conferidos')) return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(
      {auditoria:[{pergunta:0,inicio_seg:0,status:'confirmada',motivo:'Motivo privado'}]})}]}}],usageMetadata:{totalTokenCount:1}});`));
  cmd(dir,'git','add','-A');
  cmd(dir,'git','-c','user.name=T','-c','user.email=t@example.com','commit','-m','quiz novo');
  const saida=()=>{
    env.RODADA++;
    rmSync(join(dir,'videos'),{recursive:true,force:true});
    cmd(dir,'git','reset','--hard','main');
    return cmd(dir,process.execPath,'--import','./mock.mjs','tools/videos/automacao.mjs','executar');
  };
  const religadas=()=>Object.keys(JSON.parse(readFileSync(join(dir,'data/videos/quiz-automatico.json'),'utf8')));
  // Religa a F01 e, na mesma rodada, a fila do exame anda.
  const publica=saida();
  assert.match(publica,/Vídeo no quiz: 1 técnicas .* 1 vídeos reconferidos nesta rodada · 0 esperando$/);
  assert.deepEqual(religadas(),['F01']);
  assert.match(publica,/vídeos do exame na fila: 0/);
  assert.match(saida(),/Vídeo no quiz: 1 técnicas .* 0 vídeos reconferidos nesta rodada · 0 esperando$/);
  assert.ok(!publica.includes(id) && !publica.includes('privado'));
});

test('preparação distingue segredo ausente ou curto sem imprimir o valor',()=>{
  for(const [segredo,motivo] of [['',/ausente/],['exemplo-teste',/curta/]]) {
    assert.throws(()=>execFileSync(process.execPath,['tools/videos/automacao.mjs','publica'],{
      cwd:new URL('../../',import.meta.url),stdio:'pipe',
      env:{GITHUB_ACTIONS:'true',CURADORIA_CHAVE:segredo}
    }),e=>e.status===1 && motivo.test(e.stderr.toString()) && !e.stderr.toString().includes('exemplo-teste'));
  }
});

test('no Actions, quem grava recebe a credencial do Git e o resto da rodada não a vê',async()=>{
  const {ambienteGit}=await import('../videos/estado-remoto.mjs'),base={PATH:'x'};
  assert.equal(ambienteGit(['push','origin','a:b'],'senha',base).GIT_CONFIG_VALUE_0,'AUTHORIZATION: basic '+Buffer.from('x-access-token:senha').toString('base64'));
  for(const args of [['fetch'],['show'],['ls-remote'],['commit-tree']]) assert.ok(!JSON.stringify(ambienteGit(args,'senha',base)).includes('AUTHORIZATION'),args[0]);
  assert.ok(!('GIT_CONFIG_COUNT' in ambienteGit(['push'],undefined,base)),'no computador do dono vale o login dele');
  // Lido como texto: o passo que roda “executar” precisa da credencial, e só ele e o envio final podem tê-la.
  const passos=readFileSync(new URL('../../.github/workflows/curadoria.yml',import.meta.url),'utf8').replaceAll('\r\n','\n').split(/\n      - /).slice(1);
  const com=passos.filter(p=>p.split('\n').some(l=>/^\s+\w+: \$\{\{ github\.token \}\}/.test(l)) && !p.includes('gh workflow run'));
  assert.deepEqual(com.map(p=>/name: (.*)/.exec(p)[1]),['Processar fila privada','Enviar o commit conferido']);
  assert.match(com[0],/CREDENCIAL_GIT: [\s\S]*automacao\.mjs executar/);
  assert.match(passos[0],/persist-credentials: false/);
});

test('falha ao gravar o estado diz a etapa, sem mostrar endereço nem credencial',t=>{
  const dir=mkdtempSync(join(tmpdir(),'simulacao-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const env={PATH:process.env.PATH,HOME:dir,GIT_CONFIG_NOSYSTEM:'1',CREDENCIAL_GIT:'segredo-de-teste'};
  execFileSync('git',['init'],{cwd:dir,env,stdio:'pipe'});
  execFileSync('git',['remote','add','origin',join(dir,'nao-existe.git')],{cwd:dir,env,stdio:'pipe'});
  cpSync(new URL('../videos/',import.meta.url),join(dir,'tools/videos'),{recursive:true});
  writeFileSync(join(dir,'prova.mjs'),`import {gravarRemoto} from './tools/videos/estado-remoto.mjs';
    try { gravarRemoto(Buffer.alloc(32),'o',{}); } catch(e) { console.log(JSON.stringify([e.etapa,e.message,process.env.CREDENCIAL_GIT??null])); }`);
  const saida=execFileSync(process.execPath,['prova.mjs'],{cwd:dir,env,encoding:'utf8',stdio:'pipe'});
  assert.deepEqual(JSON.parse(saida),['gravar no GitHub (permissão de gravação)','Falha no Git.',null]);
});

test('repete o envio que falhou, sem passar por cima de quem gravou antes',async t=>{
  const {insistir}=await import('../videos/estado-remoto.mjs');
  let n=0;
  assert.equal(insistir(()=>{ if(++n<3) throw Error('rede'); return 'foi'; },3,1),'foi');
  n=0;
  assert.throws(()=>insistir(()=>{ n++; throw Error('fora do ar'); },3,1),/fora do ar/);
  assert.equal(n,3);
  // Já existe um estado que este computador não leu: a gravação é recusada e o que está lá não muda.
  const dir=mkdtempSync(join(tmpdir(),'simulacao-')),remoto=join(dir,'destino.git'),dono=join(dir,'dono'),outro=join(dir,'outro');
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const env={PATH:process.env.PATH,HOME:dir,GIT_CONFIG_NOSYSTEM:'1'};
  const rodar=(cwd,bin,...args)=>execFileSync(bin,args,{cwd,env,encoding:'utf8',stdio:'pipe'}).trim();
  rodar(dir,'git','init','--bare',remoto);
  for(const p of [dono,outro]) {
    mkdirSync(p);
    rodar(p,'git','init');
    rodar(p,'git','remote','add','origin',remoto);
    cpSync(new URL('../videos/',import.meta.url),join(p,'tools/videos'),{recursive:true});
    writeFileSync(join(p,'prova.mjs'),`import {gravarRemoto} from './tools/videos/estado-remoto.mjs';
      try { gravarRemoto(Buffer.alloc(32),'o',{}); console.log('gravou'); } catch(e) { console.log(e.etapa); }`);
  }
  assert.equal(rodar(dono,process.execPath,'prova.mjs'),'gravou');
  const antes=rodar(remoto,'git','rev-parse','estado-curadoria');
  assert.match(rodar(outro,process.execPath,'prova.mjs'),/gravar no GitHub/);
  assert.equal(rodar(remoto,'git','rev-parse','estado-curadoria'),antes);
});
