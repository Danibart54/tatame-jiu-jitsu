import {filaPostgres} from './fila-postgres.mjs';
const pg=filaPostgres(process.env.CURADORIA_DATABASE_URL);
delete process.env.CURADORIA_DATABASE_URL;
let ativa=false;
import {fileURLToPath} from 'node:url';
import {cifrar} from './cofre.mjs';
import {execFileSync} from 'node:child_process';
const raiz=fileURLToPath(new URL('../../',import.meta.url));
const ref='refs/heads/estado-curadoria';
// No GitHub, a credencial sai do ambiente assim que o programa abre e só volta para o comando que grava:
// o resto da rodada, que lê conteúdo de fora, nunca a vê.
const credencial=process.env.CREDENCIAL_GIT;
delete process.env.CREDENCIAL_GIT;
export function ambienteGit(args,senha,base=process.env) {
  const env={...base,GIT_AUTHOR_NAME:'Tatame',GIT_COMMITTER_NAME:'Tatame',
    GIT_AUTHOR_EMAIL:'curadoria@users.noreply.github.com',GIT_COMMITTER_EMAIL:'curadoria@users.noreply.github.com'};
  if(senha && args[0]==='push') Object.assign(env,{GIT_CONFIG_COUNT:'1',GIT_CONFIG_KEY_0:'http.https://github.com/.extraheader',
    GIT_CONFIG_VALUE_0:'AUTHORIZATION: basic '+Buffer.from('x-access-token:'+senha).toString('base64')});
  return env;
}
const chamar=(args,input)=>execFileSync('git',args,{cwd:raiz,input,encoding:'utf8',maxBuffer:32*1024*1024,
  stdio:['pipe','pipe','pipe'],env:ambienteGit(args,credencial)}).trim();
// Um soluço de rede não derruba a rodada: o envio do mesmo commit é repetido até duas vezes. Se ele já entrou,
// nada muda; se outra máquina gravou antes, o Git recusa de novo e a rodada para, como sempre.
export function insistir(fn,vezes=3,espera=2000) {
  for(let i=1;;i++) {
    try { return fn(); }
    catch(e) {
      if(i>=vezes) throw e;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,espera);
    }
  }
}
const git=(args,input)=>{
  try { return args[0]==='push' ? insistir(()=>chamar(args,input)) : chamar(args,input); }
  catch {
    // A mensagem do Git pode trazer endereço ou credencial: sai só o nome da etapa.
    throw Object.assign(Error('Falha no Git.'),{etapa:args[0]==='push'?'gravar no GitHub (permissão de gravação)':'ler do GitHub'});
  }
};
let anterior;
export function baixar() {
  git(['fetch','--no-tags','origin',ref]);
  anterior=git(['rev-parse','FETCH_HEAD']);
  const pacote=JSON.parse(git(['show',anterior+':estado.enc']));
  ativa=pacote.destino==='postgres-v1';
  if(ativa) return pg.carregar(pacote.fila);
  if(pacote.destino)throw Error('Destino desconhecido.');
  return pacote;
}
// Árvore isolada de um único arquivo. Uma corrida ou falha no push interrompe o lote.
export function gravarRemoto(chave,origem,dados) {
  const pacote=JSON.stringify({origem,conteudo:cifrar(chave,dados)});
  if(ativa)return pg.guardar(pacote,dados);
  publicarEstado(pacote);
}
// Só troca o apontador depois de ler a cópia de volta. O push normal rejeita corridas.
export function transferirPostgres(pacote,dados) {
  if(ativa)return;
  if(!anterior||!dados.cota?.historico||!dados.fila?.acervo)throw Error('Estado incompleto.');
  const fila=pg.iniciar(JSON.stringify(pacote),dados);
  publicarEstado(JSON.stringify({destino:'postgres-v1',fila}));
  ativa=true;
}
function publicarEstado(pacote){
  const blob=git(['hash-object','-w','--stdin'],pacote);
  const arvore=git(['mktree'],'100644 blob '+blob+'\testado.enc\n');
  const commit=git(['commit-tree',arvore,...(anterior?['-p',anterior]:[]),'-m','Salvar curadoria cifrada']);
  git(['push','origin',commit+':'+ref]);
  anterior=commit;
}
// Só o arquivo de trechos vai para uma branch de revisão. A main não é alterada pela automação.
const refTrechos='refs/heads/trechos-liberados',arquivoTrechos='data/videos/analises.json';
export function publicarTrechos() {
  git(['add',arquivoTrechos]);
  const blob=git(['rev-parse',':'+arquivoTrechos]);
  if(git(['ls-remote','origin',refTrechos])) {
    git(['fetch','--no-tags','origin',refTrechos]);
    if(git(['rev-parse','FETCH_HEAD:'+arquivoTrechos])===blob) return false;
  }
  const commit=git(['commit-tree',git(['write-tree']),'-p','HEAD','-m','Trechos de vídeo liberados pela regra automática']);
  git(['push','--force','origin',commit+':'+refTrechos]); // Branch exclusiva da automação, refeita sobre a main.
  return true;
}
export const destinoOcupado=()=>git(['ls-remote','origin',ref]);
