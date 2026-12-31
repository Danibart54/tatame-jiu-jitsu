import {integrar} from './videos/integrada.mjs';
// CLI administrativa local. As chaves só são lidas pelos conectores em operações explícitas.
import {fileURLToPath} from 'node:url';
import {curadoria, piloto, ler} from './videos/curadoria.mjs';
import {consultarVideos} from './videos/apis.mjs';
import {criarServidor} from './videos/servidor.mjs';

import {join} from 'node:path';
import {revisaoPrivada} from './videos/revisao-privada.mjs';
import {existsSync,writeFileSync} from 'node:fs';
import {controle,pasta} from './videos/cota.mjs';
import {expansao} from './videos/expansao.mjs';
import {progresso} from './videos/acervo.mjs';
import {indicadores,eficiencia} from './videos/desempenho.mjs';
import {responsaveis,historicoAgentes} from './videos/coordenador.mjs';
import {pilotoAgentes} from './videos/piloto-agentes.mjs';
import {central} from './videos/central.mjs';
import {memoria} from './videos/memoria.mjs';
import {fila} from './videos/fila.mjs';
import {vinculos} from './videos/vinculos.mjs';
import {lerAnalises} from './videos/evidencia.mjs';

// Fecha as travas da fila ao encerrar o processo durante uma espera.
process.once('SIGINT',()=>process.exit(130));
process.once('SIGTERM',()=>process.exit(143));
const remoto=existsSync(join(pasta,'transferencia.json'));
const dir=remoto ? join(pasta,'remoto') : pasta;
const banco = curadoria(fileURLToPath(new URL('../',import.meta.url)),dir);
const tarefas=fila(banco,dir);
const cota=controle(dir);
// A escolha explícita feita em limites vale para as próximas sessões desta CLI.
if (process.argv[2] !== 'limites') {
  const escolhido=cota.modeloConfigurado();
  if (escolhido) process.env.GEMINI_MODEL=escolhido;
}
const situacao=()=>({...cota.resumo(),pendentes:tarefas.ler().pendentes});
const uso = `node tools/videos.mjs
  integrada [--json] | catalogar | revisao-privada | expansao [ID] | resumo | conselho | lacunas [tipo] | memoria [ID ou termo] | painel | indicadores | agentes [perfil ou ID] | piloto-agentes | auditoria [status] | vinculos [--pendentes ou --propostas] | propostas | exportar | cota | cobertura
  limites RPM TPM RPD --gratuito
  sincronizar RPD_USADO
  acervo [--aguardar] | andamento
  retomar [--aguardar] | cancelar-fila
  candidato ID_YOUTUBE ID_TECNICA [NOME]
  verificar --piloto | --todos | ID_YOUTUBE ...
  analisar --piloto | ID_YOUTUBE ... [--aguardar] (até dez)
  importar caminho/rascunho.json`;

async function executar([acao,...args]) {
  if(remoto && (!['integrada','revisao-privada','expansao','conselho','lacunas','indicadores','agentes','piloto-agentes','painel','auditoria','vinculos','propostas','memoria','resumo','andamento','cota','cobertura'].includes(acao) || !existsSync(join(dir,'fila.json'))))
    throw Error('Fila transferida. Execute node tools/videos/automacao.mjs consultar e use somente comandos de leitura.');
  if(acao==='integrada'){
    const {tecnicas,principios}=ler(new URL('../public/data/tecnicas.json',import.meta.url));
    const r=integrar({tecnicas,principios,lista:banco.listar(),analises:lerAnalises(),provas:ler(new URL('../data/videos/prova-cega.json',import.meta.url))});
    return console.log(JSON.stringify(args[0]==='--json'?r:r.resumo,null,2));
  }
  if (acao==='vinculos') {
    if(args.length>1 || (args.length && !['--pendentes','--propostas'].includes(args[0])))
      throw Error('Use vinculos, vinculos --pendentes ou vinculos --propostas.');
    const {tecnicas}=ler(new URL('../public/data/tecnicas.json',import.meta.url));
    const dados=vinculos(tecnicas,banco.listar(),lerAnalises());
    return console.log(JSON.stringify(dados[args[0]?.slice(2)??'resumo'],null,2));
  }
  if (acao==='conselho' || acao==='lacunas') {
    const dados=central(banco,tarefas,cota,dir,remoto)();
    const itens=acao==='conselho'?dados.conselho:dados.lacunas.filter(l=>!args[0] || l.tipo===args[0]);
    return console.log(JSON.stringify(itens,null,2));
  }
  if (acao==='indicadores') {
    const tarefas=historicoAgentes(dir);
    const reservas=existsSync(join(dir,'cota.json'))?ler(join(dir,'cota.json')).historico:[];
    return console.log(JSON.stringify({indicadores:indicadores(responsaveis,tarefas,reservas),
      eficiencia:eficiencia(reservas,banco.listar(),tarefas)},null,2));
  }
  if (acao==='piloto-agentes') {
    const tecnicas=ler(new URL('../public/data/tecnicas.json',import.meta.url)).tecnicas;
    return console.log(JSON.stringify(pilotoAgentes(tecnicas,banco.listar()),null,2));
  }
  if (acao==='agentes') {
    const tarefas=historicoAgentes(dir).filter(t=>!args[0] || t.agente===args[0] ||
      t.entrada.video===args[0] || t.entrada.videos?.includes(args[0]) || t.entrada.tecnicas?.includes(args[0]) || t.entrada.tecnica===args[0]);
    return console.log(JSON.stringify(tarefas,null,2));
  }
  if (acao === 'memoria') return console.log(JSON.stringify(memoria(banco.listar(),tarefas.ler(),args.join(' '),dir),null,2));
  if (acao === 'limites') {
    if(args.length!==4 || args[3]!=='--gratuito') throw Error(uso);
    const [rpm,tpm,rpd]=args.slice(0,3).map(Number);
    cota.configurar({rpm,tpm,rpd,gratuito:true});
    acao='cota';
  }
  if (acao === 'sincronizar' && args.length===1) {
    cota.sincronizar(Number(args[0]));
    acao='cota';
  }
  if (acao === 'cota') {
    const s=situacao();
    return console.log({...s,pendentes:s.pendentes.length,proximos:s.pendentes.slice(0,3),renova:new Date(s.renova).toISOString(),ate:s.ate && new Date(s.ate).toISOString()});
  }
  const aguardar=args.includes('--aguardar');
  if(aguardar) args=args.filter(a=>a!=='--aguardar');
  if(acao==='cancelar-fila') return tarefas.cancelar();
  if(acao==='andamento') {
    const lote=tarefas.ler();
    console.log(progresso(banco.listar(),lote,cota.resumo()),lote.falhas??{});
    return;
  }
  if(acao==='acervo') {
    tarefas.acervo();
    await executar(['andamento']);
    return tarefas.rodar(aguardar);
  }
  if(acao==='retomar') return tarefas.rodar(aguardar);
  if (acao === 'catalogar') return console.log(banco.gerar(), 'vídeos distintos.');
  if (acao === 'candidato' && [2,3].includes(args.length)) return banco.candidato(...args);
  if (acao === 'exportar') return console.log(banco.exportar(),'análises aprovadas no arquivo de autoria.');
  if (acao === 'importar' && args.length === 1) {
    const {youtube_id,trechos} = ler(args[0]);
    const v = banco.analisar(banco.obter(youtube_id),{trechos,modelo:'local'});
    return console.log(v.youtube_id,v.status);
  }
  const lista = banco.listar();
  if(acao==='revisao-privada') {
    const dados=central(banco,tarefas,cota,dir,remoto)();
    const destino=join(pasta,'revisao-'+Date.now()+'.html');
    writeFileSync(destino,revisaoPrivada(dados,lista),{flag:'wx',mode:0o600});
    return console.log(destino);
  }
  if(acao==='expansao') return console.log(JSON.stringify(expansao(lista,tarefas.ler())
    .filter(x=>!args[0] || x.tecnica_id===args[0]),null,2));
  if (acao==='auditoria' || acao==='propostas') {
    const dados=central(banco,tarefas,cota,dir,remoto)();
    const itens=acao==='auditoria'?dados.quizzes:dados.propostas;
    return console.log(JSON.stringify(itens.filter(x=>!args[0]||x.status===args[0]),null,2));
  }
  if (acao === 'painel') {
    criarServidor({...banco,situacao,central:central(banco,tarefas,cota,dir,remoto,true),somenteLeitura:remoto}).on('error', () => {
      console.error('Não foi possível abrir a porta local 8787.'); process.exitCode = 1;
    }).listen(8787,'127.0.0.1',()=> console.log('Curadoria em http://127.0.0.1:8787/ • Ctrl+C encerra'));
    return;
  }
  if (acao === 'cobertura') {
    const vistos=lista.filter(v=>['analisado','revisao','aprovado'].includes(v.status));
    console.table(vistos.map(v=>({video:v.youtube_id,tecnicas:v.tecnicas.length,
      comRecorte:v.cobertura.comRecorte,semTrecho:v.cobertura.faltam.join(', '),
      recortar:v.cobertura.longos.map(i=>'#'+i).join(', ')})));
    return;
  }
  if (acao === 'resumo') {
    await executar(['cota']);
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
  for(const v of alvos) {
    if(v.status==='candidato') throw Error('Execute verificar primeiro para '+v.youtube_id);
    if(v.status!=='disponivel') console.log(v.youtube_id,'ignorado •',v.status);
  }
  tarefas.adicionar(ids);
  return tarefas.rodar(aguardar);
}
executar(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1;});
