import {execFileSync} from 'node:child_process';
import {createECDH} from 'node:crypto';
import {mkdirSync,writeFileSync,appendFileSync,existsSync,renameSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {abrir,acordo,cifrar,executor} from './cofre.mjs';
import {aoReservar,bloquear,controle,gravarEstado,lerEstado,pasta} from './cota.mjs';
import {curadoria} from './curadoria.mjs';
import {fila} from './fila.mjs';
import {complementarFila,temExtras} from './substituicoes.mjs';
import {coordenador} from './coordenador.mjs';
import {progresso} from './acervo.mjs';

const raiz=fileURLToPath(new URL('../../',import.meta.url));
const ref='refs/heads/estado-curadoria';
const arquivos=['cota','curadoria','fila','agentes'];
const local=join(pasta,'transferencia.json');
const git=(args,input)=>execFileSync('git',args,{cwd:raiz,input,encoding:'utf8',maxBuffer:32*1024*1024,
  stdio:['pipe','pipe','pipe'],env:{...process.env,GIT_AUTHOR_NAME:'Tatame',GIT_COMMITTER_NAME:'Tatame',
    GIT_AUTHOR_EMAIL:'curadoria@users.noreply.github.com',GIT_COMMITTER_EMAIL:'curadoria@users.noreply.github.com'}}).trim();
let anterior;
function baixar() {
  git(['fetch','--no-tags','origin',ref]);
  anterior=git(['rev-parse','FETCH_HEAD']);
  return JSON.parse(git(['show',anterior+':estado.enc']));
}
function ler(dir=pasta) {
  return Object.fromEntries(arquivos.map(nome=>[nome,lerEstado(join(dir,nome+'.json'),nome==='agentes'?{versao:1,tarefas:[]}:undefined)]));
}
function restaurar(dados,dir) {
  if(!dados.fila?.acervo || !dados.curadoria || !dados.cota?.historico) throw Error('Estado incompleto.');
  mkdirSync(dir,{recursive:true});
  dados.agentes??={versao:1,tarefas:[]};
  for(const nome of arquivos) gravarEstado(join(dir,nome+'.json'),dados[nome]);
}
// Árvore isolada de um único arquivo. Uma corrida ou falha no push interrompe o lote.
function salvar(chave,origem) {
  const pacote=JSON.stringify({origem,conteudo:cifrar(chave,ler())});
  const blob=git(['hash-object','-w','--stdin'],pacote);
  const arvore=git(['mktree'],'100644 blob '+blob+'\testado.enc\n');
  const commit=git(['commit-tree',arvore,...(anterior?['-p',anterior]:[]),'-m','Salvar curadoria cifrada']);
  git(['push','origin',commit+':'+ref]);
  anterior=commit;
}
function transferir(publica) {
  const liberar=bloquear(pasta,'executor');
  try {
    const dados=ler();
    if(!dados.fila.acervo || !dados.cota?.historico || !dados.curadoria) throw Error('Fila ausente.');
    if(git(['ls-remote','origin',ref])) throw Error('Destino ocupado.');
    const par=createECDH('prime256v1');
    const salvo=lerEstado(local,null);
    if(salvo) {
      if(salvo.publica!==publica) throw Error('Destino diferente.');
      par.setPrivateKey(salvo.privada,'hex');
    } else par.generateKeys();
    const chave=acordo(par,publica);
    if(!salvo) writeFileSync(local,JSON.stringify({publica,privada:par.getPrivateKey('hex')}),{mode:0o600,flag:'wx'});
    salvar(chave,par.getPublicKey('hex'));
    console.log('Transferência concluída. Fila local bloqueada.');
  } finally { liberar(); }
}
function consultar(concluir=false) {
  const {privada,publica}=lerEstado(local);
  const par=createECDH('prime256v1');
  par.setPrivateKey(privada,'hex');
  const pacote=baixar();
  if(pacote.origem!==par.getPublicKey('hex')) throw Error('Origem diferente.');
  const dados=abrir(acordo(par,publica),pacote.conteudo);
  restaurar(dados,join(pasta,'remoto'));
  if(concluir) {
    if(dados.fila.pendentes.length || temExtras(curadoria(raiz,join(pasta,'remoto')).listar(),dados.fila)) throw Error('Ainda há vídeos pendentes.');
    restaurar(dados,pasta);
    renameSync(local,join(pasta,'transferencia-concluida.json'));
    console.log('Fila concluída. Painel local liberado para revisão.');
    return;
  }
  console.log('Cópia local atualizada. Use node tools/videos.mjs memoria para consultar.');
}
async function executar() {
  if(!process.env.GEMINI_API_KEY || !process.env.YOUTUBE_API_KEY || existsSync(join(pasta,'fila.json')))
    throw Error('Exige runner limpo e chaves das APIs.');
  const {origem,conteudo}=baixar();
  const chave=acordo(executor(process.env.CURADORIA_CHAVE),origem);
  const dados=abrir(chave,conteudo);
  process.env.GEMINI_MODEL='gemini-3.6-flash';
  const l=dados.cota.limites;
  if(!l?.gratuito || l.modelo!==process.env.GEMINI_MODEL || l.rpm!==5 || l.tpm!==250000 || l.rpd!==20 ||
    dados.fila.modelo!==l.modelo) throw Error('Limites não confirmados.');
  restaurar(dados,pasta);
  const banco=curadoria(raiz);
  const cota=controle();
  const fim=Date.now()+27*60000;
  const pausa=Symbol('pausa');
  const tarefas=fila(banco,pasta,async ms=>{
    if(ms>125000 || Date.now()+ms>fim) throw pausa;
    await new Promise(resolve=>setTimeout(resolve,ms));
  });
  const tecnicas=lerEstado(join(raiz,'public/data/tecnicas.json')).tecnicas;
  const equipe=coordenador({dir:pasta,tecnicas});
  if(process.env.TATAME_RELATORIO) equipe.registrarProjeto(lerEstado(process.env.TATAME_RELATORIO));
  const checkpoint=()=>{equipe.salvar(); salvar(chave,origem);};
  aoReservar(checkpoint);
  // Não enviar textos, IDs de vídeo ou mensagens externas para logs públicos.
  console.log=console.warn=()=>{};
  const estado=cota.resumo();
  if(!estado.limites) throw Error('Sem cota.');
  const lote=tarefas.ler();
  const lista=banco.listar();
  if(!estado.ate && (lote.pendentes.length || temExtras(lista,lote))) {
    const persistir=()=>{checkpoint(); if(Date.now()>fim) throw pausa;};
    try {
      // Mantém evidências de vídeos já processados disponíveis durante filas longas.
      const vencidos=lista.filter(v=>v.modelo && v.status==='candidato' && v.motivo==='Verificação expirada').slice(0,50);
      if(vencidos.length) {
        banco.verificar(vencidos,await equipe.verificar(vencidos.map(v=>v.youtube_id)));
        persistir();
      }
      await complementarFila(banco,lote,pasta,persistir,equipe.buscar,equipe);
      if(lote.pendentes.length) await tarefas.rodar(true,persistir,equipe);
    }
    catch(e) { if(e!==pausa) throw e; }
    finally { checkpoint(); }
  }
  const {uso,ate}=cota.resumo();
  const atual=banco.listar(),filaAtual=tarefas.ler();
  // Pareceres locais também podem avançar em dias sem orçamento de API.
  const pareceres=equipe.revisar(atual);
  equipe.otimizar(lerEstado(join(pasta,'cota.json')).historico,atual);
  if(equipe.salvar()) salvar(chave,origem);
  const p=progresso(atual,filaAtual,cota.resumo());
  const notas=atual.reduce((n,v)=>n+Object.keys(v.qualidade??{}).length,0);
  const extras=temExtras(atual,filaAtual)?'Há complementos ou pesquisas pendentes.':'Sem complementos ou pesquisas pendentes.';
  const resumo=`### Curadoria gratuita\n${pareceres.length} vídeos triados · ${equipe.tarefas.length} tarefas registradas (inclui verificações e simulações)\n\n${p.processados}/${p.videos} vídeos · ${p.avaliadas}/${p.tecnicas} técnicas avaliadas · ${p.pendentes} pendentes · ${p.falhas} falhas\n\n${notas} avaliações de qualidade · ${filaAtual.pesquisas?.length??0} pesquisas registradas. ${extras}\n\nHoje, ${uso.rpd}/18 solicitações · ${uso.tokens} tokens informados · ${uso.semMedicao} sem medição. ${ate?'Pausa até '+new Date(ate).toISOString():''}\n`;
  if(process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY,resumo);
}
try {
  const [, ,acao,arg]=process.argv;
  if(acao==='publica') console.log('Chave pública de transferência',executor(process.env.CURADORIA_CHAVE).getPublicKey('hex'));
  else if(acao==='transferir' && /^04[0-9a-f]{128}$/.test(arg)) transferir(arg);
  else if(acao==='consultar' || acao==='concluir') consultar(acao==='concluir');
  else if(acao==='executar') await executar();
  else throw Error('Ação inválida.');
} catch {
  if(process.argv[2]==='publica') {
    const segredo=process.env.CURADORIA_CHAVE;
    const motivo=!segredo ? 'CURADORIA_CHAVE ausente. Confira os segredos do repositório.'
      : segredo.length<32 ? 'CURADORIA_CHAVE curta. Use pelo menos 32 caracteres aleatórios.'
      : 'Falha ao gerar a chave pública. Confira o suporte a scrypt e ECDH no Node.js.';
    console.error((process.env.GITHUB_ACTIONS==='true'?'::error::':'')+motivo);
  } else console.error('Curadoria interrompida. Confira as chaves, a fila, as travas e a permissão de gravação do estado. Não reinicie a cota.');
  process.exitCode=1;
}
