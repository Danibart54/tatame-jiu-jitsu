import {fileURLToPath} from 'node:url';
import {cifrar} from './cofre.mjs';
import {execFileSync} from 'node:child_process';
const raiz=fileURLToPath(new URL('../../',import.meta.url));
const ref='refs/heads/estado-curadoria';
const git=(args,input)=>execFileSync('git',args,{cwd:raiz,input,encoding:'utf8',maxBuffer:32*1024*1024,
  stdio:['pipe','pipe','pipe'],env:{...process.env,GIT_AUTHOR_NAME:'Tatame',GIT_COMMITTER_NAME:'Tatame',
    GIT_AUTHOR_EMAIL:'curadoria@users.noreply.github.com',GIT_COMMITTER_EMAIL:'curadoria@users.noreply.github.com'}}).trim();
let anterior;
export function baixar() {
  git(['fetch','--no-tags','origin',ref]);
  anterior=git(['rev-parse','FETCH_HEAD']);
  return JSON.parse(git(['show',anterior+':estado.enc']));
}
// Árvore isolada de um único arquivo. Uma corrida ou falha no push interrompe o lote.
export function gravarRemoto(chave,origem,dados) {
  const pacote=JSON.stringify({origem,conteudo:cifrar(chave,dados)});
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
