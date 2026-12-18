// CLI administrativa local. As chaves só são lidas pelos conectores em operações explícitas.
import {fileURLToPath} from 'node:url';
import {curadoria, piloto, ler} from './videos/curadoria.mjs';
import {consultarVideos, analisarVideo} from './videos/apis.mjs';
import {criarServidor} from './videos/servidor.mjs';

const banco = curadoria(fileURLToPath(new URL('../',import.meta.url)));
const uso = `node tools/videos.mjs
  catalogar | resumo | painel | exportar
  candidato ID_YOUTUBE ID_TECNICA [NOME]
  verificar --piloto | --todos | ID_YOUTUBE ...
  analisar --piloto | ID_YOUTUBE ...   (até dez, pode consumir créditos)
  importar caminho/rascunho.json`;

async function executar([acao,...args]) {
  if (acao === 'catalogar') return console.log(banco.gerar(), 'vídeos distintos.');
  if (acao === 'candidato' && [2,3].includes(args.length)) return banco.candidato(...args);
  if (acao === 'exportar') return console.log(banco.exportar(),'análises aprovadas no arquivo de autoria.');
  if (acao === 'importar' && args.length === 1) {
    const {youtube_id,trechos} = ler(args[0]);
    const v = banco.analisar(banco.obter(youtube_id),{trechos,modelo:'local'});
    return console.log(v.youtube_id,v.status);
  }
  const lista = banco.listar();
  if (acao === 'painel') {
    criarServidor(banco).on('error', () => {
      console.error('Não foi possível abrir a porta local 8787.'); process.exitCode = 1;
    }).listen(8787,'127.0.0.1',()=> console.log('Curadoria em http://127.0.0.1:8787/ • Ctrl+C encerra'));
    return;
  }
  if (acao === 'resumo') {
    console.table(Object.entries(Object.groupBy(lista,v=>v.status)).map(([status,vs]) =>
      ({status,videos:vs.length,trechos:vs.reduce((n,v)=>n+v.trechos.length,0)})));
    console.log('Piloto • segundos, trechos e tokens informados na última análise');
    console.table(lista.filter(v=>piloto.includes(v.youtube_id)).map(v=>({
      video:v.youtube_id,status:v.status,segundos:v.duracao_seg ?? "—",trechos:v.trechos.length,tokens:v.uso?.totalTokenCount ?? "—"
    })));
    return;
  }
  if (!acao || acao === '--help') return console.log(uso);
  if (!['verificar','analisar'].includes(acao) || !args.length) throw Error(uso);
  const ids = args.length === 1 && args[0] === '--piloto' ? piloto :
    acao === 'verificar' && args.length === 1 && args[0] === '--todos' ?
      lista.map(v=>v.youtube_id) : [...new Set(args)];
  const alvos = ids.map(id=>lista.find(v=>v.youtube_id===id));
  if (alvos.includes(undefined)) throw Error('ID fora do catálogo. Use candidato para propor um vídeo.');
  if (acao === 'verificar') {
    const dados = await consultarVideos(ids);
    banco.verificar(alvos,dados).forEach(v=>{
      console.log(v.youtube_id,v.status,v.motivo || v.duracao_seg+'s');
    });
    return;
  }
  if (ids.length > 10) throw Error('Limite de dez análises por execução.');
  for (const v of alvos) {
    if (v.status !== 'disponivel') {
      console.log(v.youtube_id,'ignorado •',v.status);
      if (v.status === 'candidato') {
        console.error('Execute verificar primeiro.'); process.exitCode = 1;
      }
      continue;
    }
    try {
      const resultado = await analisarVideo(v);
      const salvo = banco.analisar(v,resultado);
      for (const aviso of salvo.avisos) console.warn(v.youtube_id, aviso);
      console.log(v.youtube_id,salvo.status,salvo.trechos.length,'trechos',salvo.uso);
    } catch (e) {
      // Interromper em vez de repetir cobranças após uma falha.
      throw Error(v.youtube_id+' • '+e.message);
    }
  }
}
executar(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1;});
