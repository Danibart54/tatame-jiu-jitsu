import {integrar,prioridades} from './integrada.mjs';
import {escrever,integrarSelo,aprovada,retomar,anotar} from './selo.mjs';
import {monitorarVideos} from './monitor.mjs';
import {aulasAutomaticas,exportarAlternativas} from './aulas-auto.mjs';
import {gerarQuizAutomatico} from './quiz-auto.mjs';
import {disponibilidade,prolongarPausa} from './disponibilidade.mjs';
import {restaurarConcluidos,ordenarPendentes,recuperarServico,semTrecho,vagasDoDia} from './acervo.mjs';
import {ampliar,vincularDefesas} from './expansao.mjs';
import {transferirPostgres,baixar,gravarRemoto,destinoOcupado,publicarTrechos} from './estado-remoto.mjs';
import {createECDH} from 'node:crypto';
import {mkdtempSync,rmSync,mkdirSync,writeFileSync,appendFileSync,existsSync,renameSync,readdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {abrir,acordo,executor} from './cofre.mjs';
import {aoReservar,bloquear,controle,gravarEstado,lerEstado,pasta} from './cota.mjs';
import {curadoria} from './curadoria.mjs';
import {fila} from './fila.mjs';
import {complementarFila,temExtras} from './substituicoes.mjs';
import {coordenador} from './coordenador.mjs';
import {relatorio} from './conselho.mjs';
import {loteProva,podeHoje,provar} from './prova-cega.mjs';
import {aReconferir,reconferir,POR_RODADA} from './reconferir.mjs';
import {resumo as selo} from '../quiz-qualidade.mjs';
import {lerCatalogo} from '../catalogo.mjs';

const raiz=fileURLToPath(new URL('../../',import.meta.url));
const arquivos=['cota','curadoria','fila','agentes'];
const local=join(pasta,'transferencia.json');
function ler(dir=pasta) {
  return Object.fromEntries(arquivos.map(nome=>[nome,lerEstado(join(dir,nome+'.json'),nome==='agentes'?{versao:1,tarefas:[]}:undefined)]));
}
function restaurar(dados,dir) {
  if(!dados.fila?.acervo || !dados.curadoria || !dados.cota?.historico) throw Error('Estado incompleto.');
  mkdirSync(dir,{recursive:true});
  dados.agentes??={versao:1,tarefas:[]};
  for(const nome of arquivos) gravarEstado(join(dir,nome+'.json'),dados[nome]);
}
function salvar(chave,origem) { gravarRemoto(chave,origem,ler()); }
function transferir(publica) {
  const liberar=bloquear(pasta,'executor');
  try {
    const dados=ler();
    if(!dados.fila.acervo || !dados.cota?.historico || !dados.curadoria) throw Error('Fila ausente.');
    if(destinoOcupado()) throw Error('Destino ocupado.');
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
async function consultar(concluir=false,arquivo) {
  const {privada,publica}=lerEstado(local);
  const par=createECDH('prime256v1');
  par.setPrivateKey(privada,'hex');
  const pacote=baixar();
  if(pacote.origem!==par.getPublicKey('hex')) throw Error('Origem diferente.');
  const chave=acordo(par,publica);
  const dados=abrir(chave,pacote.conteudo);
  if(arquivo) {
    const liberar=bloquear(pasta,'executor');
    const dir=mkdtempSync(join(pasta,'lote-'));
    try {
      restaurar(dados,dir);
      const n=await ampliar(curadoria(raiz,dir),dados.fila,lerEstado(arquivo));
      if(n) {
        dados.curadoria=lerEstado(join(dir,'curadoria.json'));
        gravarRemoto(chave,pacote.origem,dados);
      }
      console.log(n,'novos candidatos verificados na fila privada.');
    } finally { rmSync(dir,{recursive:true,force:true}); liberar(); }
  }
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
// Atualiza a cópia de leitura e grava em data/videos/analises.json só o que passa na regra automática.
async function trechos() {
  const transferida=existsSync(local);
  if(transferida) await consultar();
  const dir=transferida?join(pasta,'remoto'):pasta;
  const r=liberarTrechos(curadoria(raiz,dir),lerEstado(join(dir,'fila.json')),false);
  console.log(`${r.trechos} trechos liberados em ${r.videos} vídeos, para ${r.tecnicas} técnicas.`);
  console.log(`${r.naoPassaram} vídeos não passaram na regra · ${r.semVerificacao} sem análise ou com consulta vencida · ${r.retirados} retirados.`);
}
// Lotes versionados em inbox/pedidos entram na fila do Actions. Vídeo já conhecido é ignorado, então repetir não duplica.
async function receberLotes(banco) {
  const dir=join(raiz,'inbox/pedidos');
  const r={novos:0,recusados:0,itens:0,motivos:[]};
  if(!existsSync(dir)) return r;
  for(const nome of readdirSync(dir).filter(n=>/^\d{4}-\d{2}-\d{2}-lote-[\w-]+\.json$/.test(n)).sort()) {
    const arquivo=join(pasta,'fila.json'),lote=lerEstado(arquivo);
    try {
      const n=await ampliar(banco,lote,lerEstado(join(dir,nome)),undefined,(item,motivo)=>{
        r.itens++;
        r.motivos.push(`Item recusado: ${nome}, item ${item} · ${motivo}`);
      });
      if(n) gravarEstado(arquivo,lote);
      r.novos+=n;
    } catch(e) {
      r.recusados++;
      // O nome do lote já é público. Do erro, só passam as frases fixas da ampliação.
      const motivo=/^(Envie de|Proposta de defesa|Técnica ou vídeo|Resposta divergente|A técnica já tem)/.test(e.message)?e.message:'Falha ao consultar os vídeos.';
      r.motivos.push('Lote recusado: '+nome+' · '+motivo);
    }
  }
  return r;
}
const comTrechoPublicado=()=>new Set([...Object.keys(lerEstado(join(raiz,'data/videos/alternativas.json'),{})),...Object.values(lerEstado(join(raiz,'data/videos/analises.json'),{})).flatMap(v=>v.trechos.map(x=>x.tecnica_id))]);
// Somente os dados públicos derivados entram na geração. Consulta local nunca faz push.
function liberarTrechos(banco,lote,legado,atualizadas) {
  const dir=join(raiz,'data/videos');
  const arquivo=join(dir,'analises.json');
  const antes=JSON.stringify(lerEstado(arquivo));
  const {tecnicas}=lerEstado(join(raiz,'public/data/tecnicas.json'));
  const guias=lerEstado(join(raiz,'data/guias.json'),[]);
  const ids=new Set(guias.map(g=>g.id));
  const r=banco.exportarAutomatico(Object.fromEntries(Object.entries(lote.defesas??{}).filter(([id])=>!ids.has(id))));
  const lista=banco.listar(),analises=lerEstado(arquivo);
  const salvarPublico=(nome,obj)=>{
    const arq=join(dir,nome+'.json');
    if(Object.keys(obj).length || existsSync(arq)) writeFileSync(arq,JSON.stringify(obj,null,2)+'\n');
    return Object.keys(obj).length;
  };
  r.aulas=salvarPublico('aulas',aulasAutomaticas(lista,lote,guias));
  r.alternativas=salvarPublico('alternativas',exportarAlternativas(lista,lote,tecnicas));
  r.quizzes=salvarPublico('quiz-automatico',gerarQuizAutomatico((atualizadas??tecnicas).filter(t=>t.perguntas?.length),lista,analises));
  if(legado && JSON.stringify(analises)!==antes) publicarTrechos();
  return r;
}
const catalogo=()=>{ try { return lerCatalogo(); } catch { return []; } };
// Prova cega das perguntas. Uma falha aqui nunca para a fila de vídeos.
async function provarPerguntas(tecnicas,cota,persistir,lote,principios,autoria=true,ordem) {
  const inicio=Date.now();
  const arq=join(raiz,'data/videos/prova-cega.json'),registro=lerEstado(arq,{});
  const comSelo=new Set(catalogo().filter(t=>t.quiz?.entendimento).map(t=>t.id));
  const historico=lerEstado(join(pasta,'cota.json')).historico;
  let proposta;
  const recuperando=retomar(lote);
  const liberado=()=>!(lote.servicoAte>Date.now()) && !cota.resumo().ate;
  if(process.env.CURADORIA_AUTONOMA==='sim' && (recuperando || (autoria && podeHoje(historico) && liberado()))) {
    try { proposta=await escrever({tecnicas,catalogo:catalogo(),cota,historico,lote,principios,registro}); }
    catch { /* a ficha antiga fica intacta */ }
    if(proposta && aprovada(proposta,lote.seloPendente?.parecer??{})) {
      // Sem encaixe na ficha, o quiz é descartado e a fila de vídeos segue.
      if(integrarSelo(raiz,proposta,lote.seloPendente.parecer)) {
        Object.assign(registro,lote.seloPendente.parecer);
        writeFileSync(arq,JSON.stringify(registro,null,2)+'\n');
        anotar(lote,proposta.t.id,'entrou na base');
      } else delete lote.seloPendente;
      proposta=null;
    }
    gravarEstado(join(pasta,'fila.json'),lote);
    persistir();
  }
  const {limites,uso}=cota.resumo();
  const itens=loteProva({tecnicas,registro,comSelo,ordem,proposta,ultima:lote.ultimaProva,
    disponivel:(limites?.tpm??0)-(uso?.tpm??0)});
  let feitas=0;
  if(itens.length && liberado() && podeHoje(lerEstado(join(pasta,'cota.json')).historico)) {
    let novas;
    try { novas=await provar(itens,pasta); }
    catch { /* ausência de resposta não aprova nem descarta a proposta */ }
    const tentativa=lerEstado(join(pasta,'cota.json')).historico.at(-1);
    if(tentativa?.id==='prova-cega' && tentativa.em>=inicio && tentativa.estado==='recebido') {
      lote.ultimaProva={enviadas:itens.length,validas:Object.keys(novas??{}).length};
      gravarEstado(join(pasta,'fila.json'),lote);
    }
    if(novas) {
      if(proposta) {
        const pendente=lote.seloPendente;
        if(aprovada(proposta,novas) && integrarSelo(raiz,proposta,novas)) {
          // Uma retomada após conflito de push reaproveita o parecer aprovado da mesma versão.
          pendente.parecer=Object.fromEntries(proposta.itens.map(({p})=>[p.id,novas[p.id]]));
          anotar(lote,proposta.t.id,'entrou na base');
        } else {
          if(proposta.itens.every(({p})=>novas[p.id])) {
            delete lote.seloPendente;
            const motivo='outro leitor discordou do gabarito ou viu duas respostas possíveis';
            anotar(lote,proposta.t.id,'recusado · '+motivo,motivo);
          }
          for(const {p} of proposta.itens) delete novas[p.id];
        }
        gravarEstado(join(pasta,'fila.json'),lote);
      }
      feitas=Object.keys(novas).length;
      if(feitas) writeFileSync(arq,JSON.stringify({...registro,...novas},null,2)+'\n');
    }
    persistir();
  }
  const estados=Object.values(lerEstado(arq,{})).map(x=>x.estado),conta=e=>estados.filter(x=>x===e).length;
  const u=lote.seloUltimo;
  return {selo:u?.em>=inicio?u.id+' · '+u.resultado:'nenhum pedido nesta rodada',feitas,confere:conta('confere'),diverge:conta('diverge'),ambigua:conta('ambigua')};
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
  if(process.env.CURADORIA_POSTGRES==='sim')
    transferirPostgres({origem,conteudo},dados);
  const guias=lerEstado(join(raiz,'data/guias.json'),[]);
  const migrados=vincularDefesas(dados,guias);
  restaurar(dados,pasta);
  const banco=curadoria(raiz);
  const cota=controle();
  // Um vídeo pode levar até 8 minutos (principal e depois reserva). O job tem 40.
  const fim=Date.now()+22*60000;
  const pausa=Symbol('pausa');
  const tarefas=fila(banco,pasta,async ms=>{
    if(ms>125000 || Date.now()+ms>fim) throw pausa;
    await new Promise(resolve=>setTimeout(resolve,ms));
  });
  const {tecnicas}=lerEstado(join(raiz,'public/data/tecnicas.json'));
  const equipe=coordenador({dir:pasta,tecnicas});
  if(process.env.TATAME_RELATORIO) equipe.registrarProjeto(lerEstado(process.env.TATAME_RELATORIO));
  const checkpoint=()=>{equipe.salvar(); salvar(chave,origem);};
  aoReservar(checkpoint);
  // Não enviar textos, IDs de vídeo ou mensagens externas para logs públicos.
  console.log=console.warn=()=>{};
  const recebidos=await receberLotes(banco);
  if(migrados || recebidos.novos) checkpoint();
  const estado=cota.resumo();
  if(!estado.limites) throw Error('Sem cota.');
  const lote=tarefas.ler();
  if(restaurarConcluidos(banco,lote,estado)) {
    gravarEstado(join(pasta,'fila.json'),lote);
    checkpoint();
  }
  const monitor=await monitorarVideos(banco,lote,pasta,checkpoint,equipe.verificar);
  const lista=banco.listar();
  if(recuperarServico(lote,lista)) {
    gravarEstado(join(pasta,'fila.json'),lote);
    checkpoint();
  }
  const publicados=new Set(tecnicas.filter(t=>t.videos?.some(v=>v.recortes?.length)).map(t=>t.id));
  if(ordenarPendentes(lote,banco.listar(),tecnicas,publicados,dados.cota.historico)) {
    gravarEstado(join(pasta,'fila.json'),lote);
    checkpoint();
  }
  // Guias, trocas de fora do exame, quiz novo e comparação de boneco esperam enquanto houver vídeo do exame na fila.
  const faltam=semTrecho(tecnicas,publicados),porVideo=new Map(lista.map(v=>[v.youtube_id,v]));
  const doExame=()=>tarefas.ler().pendentes.filter(id=>porVideo.get(id)?.tecnicas.some(t=>faltam.has(t.id))).length;
  const foco=doExame()?faltam:undefined;
  const vagas=vagasDoDia(!!foco,lerEstado(join(pasta,'cota.json')).historico,POR_RODADA);
  const principiosBase=lerEstado(join(raiz,'public/data/tecnicas.json')).principios;
  const cruzada=integrar({tecnicas,principios:principiosBase,lista:banco.listar(),
    analises:lerEstado(join(raiz,'data/videos/analises.json'),{}),provas:lerEstado(join(raiz,'data/videos/prova-cega.json'),{})});
  const prova=await provarPerguntas(tecnicas,cota,checkpoint,lote,principiosBase,vagas.autoria,prioridades(cruzada.perguntas));
  // Pergunta que mudou perde a ligação com o vídeo. Vai na frente da fila, dentro das vagas do dia.
  const analises=()=>lerEstado(join(raiz,'data/videos/analises.json'),{});
  let religados=0;
  if(!(lote.servicoAte>Date.now())) {
    religados=await reconferir({banco,lote,dir:pasta,tecnicas,analises:analises(),fim,limite:vagas.reconferir,
      persistir:()=>{gravarEstado(join(pasta,'fila.json'),lote); checkpoint();}});
  }
  // Reserva uma comparação por dia. Mesmos limites de tokens, horas e requisições da fila.
  if(vagas.comparacao && process.env.CURADORIA_AUTONOMA==='sim' && !cota.resumo().ate && !(lote.servicoAte>Date.now()) && Date.now()+480000<fim && catalogo().length) {
    const {confrontar}=await import('../boneco/confrontar.mjs');
    try { await confrontar({tecnicas,lista,lote,historico:lerEstado(join(pasta,'cota.json')).historico,cota}); }
    catch { process.stdout.write('Comparação visual adiada.\n'); }
    gravarEstado(join(pasta,'fila.json'),lote);
    checkpoint();
  }
  // Só o limite por minuto: espera ele abrir para a fila do exame andar na mesma rodada.
  const espere=(cota.resumo().ate??0)-Date.now();
  if(espere>0 && espere<65000) await new Promise(ok=>setTimeout(ok,espere+500));
  if(!cota.resumo().ate && !(lote.servicoAte>Date.now()) && (lote.pendentes.length || temExtras(lista,lote,guias,tecnicas))) {
    const persistir=()=>{checkpoint(); if(Date.now()>fim) throw pausa;};
    try {
      await complementarFila(banco,lote,pasta,persistir,equipe.buscar,equipe,guias,tecnicas,{publicados,foco});
      if(lote.pendentes.length) await tarefas.rodar(true,persistir,equipe);
    }
    catch(e) { if(e!==pausa) throw e; }
    finally { checkpoint(); }
  }
  const extrato=cota.resumo();
  const {uso}=extrato;
  const atual=banco.listar(),filaAtual=tarefas.ler();
  const reservas=lerEstado(join(pasta,'cota.json')).historico;
  if(prolongarPausa(filaAtual,reservas,dados.cota.historico.length)) {
    gravarEstado(join(pasta,'fila.json'),filaAtual);
    checkpoint();
  }
  // Pareceres locais também podem avançar em dias sem orçamento de API.
  const pareceres=equipe.revisar(atual);
  equipe.otimizar(reservas,atual);
  const {conselho:p}=relatorio({tecnicas,lista:atual,lote:filaAtual,cota:cota.resumo(),tarefas:equipe.tarefas,reservas});
  equipe.registrarConselho(p);
  equipe.salvar();
  const avancou=!!(religados || filaAtual.pendentes.length<dados.fila.pendentes.length ||
    Object.keys(filaAtual.biomecanica??{}).length>Object.keys(dados.fila.biomecanica??{}).length ||
    (filaAtual.pesquisas?.length??0)>(dados.fila.pesquisas?.length??0) ||
    JSON.stringify(filaAtual.parciais)!==JSON.stringify(dados.fila.parciais));
  const agora=Date.now(),avanco=avancou?agora:(filaAtual.saude?.avanco??agora);
  filaAtual.saude={em:agora,avanco};
  gravarEstado(join(pasta,'fila.json'),filaAtual);
  checkpoint();
  if(filaAtual.pendentes.length && agora-avanco>=86400000)
    process.stdout.write('::warning::Curadoria sem avanço há 24 horas. Consulte a cota e o estado do serviço.\n');
  const t=liberarTrechos(banco,filaAtual,process.env.CURADORIA_AUTONOMA!=='sim',tecnicas);
  const notas=atual.reduce((n,v)=>n+Object.keys(v.qualidade??{}).length,0);
  const extras=temExtras(atual,filaAtual,guias,tecnicas)?'Há complementos ou pesquisas pendentes.':'Sem complementos ou pesquisas pendentes.';
  const {resumo:auditada}=cruzada;
  const resumo=`### Triagem antes da rodada\n${auditada.perguntas} perguntas · ${auditada.videos} vídeos únicos · ${auditada.acoes.conflito??0} conflitos · ${auditada.acoes.corrigir_vinculo??0} vínculos inválidos\n\n`+
    `### Curadoria gratuita\n${pareceres.length} vídeos triados · ${equipe.tarefas.length} tarefas registradas (inclui verificações e simulações)\n\n${p.processados}/${p.videos} vídeos · ${p.avaliadas}/${p.tecnicas} técnicas avaliadas · ${p.pendentes} pendentes · ${p.falhas} falhas\n\n${notas} avaliações de qualidade · ${filaAtual.pesquisas?.length??0} pesquisas registradas. ${extras}\n\nHoje, ${uso.rpd}/18 solicitações · ${uso.tokens} tokens informados · ${uso.semMedicao} sem medição.\n\n`+
    `Regra automática: ${t.trechos} trechos em ${t.videos} vídeos, para ${t.tecnicas} técnicas · ${t.naoPassaram} vídeos não passaram · ${t.semVerificacao} sem análise ou com consulta vencida\n\n`+
    `Lotes: ${migrados} vínculos migrados · ${recebidos.novos} candidatos novos · ${recebidos.recusados} lotes recusados · ${recebidos.itens} itens recusados\n`+recebidos.motivos.map(m=>m+'\n').join('');
  // Só contagens: o registro da rodada é público e o resumo exige login.
  const falta=ids=>ids.filter(id=>!comTrecho.has(id)).length;
  const comTrecho=comTrechoPublicado();
  const exame=tecnicas.filter(x=>x.bloco<=10),q=selo(tecnicas,catalogo());
  process.stdout.write(resumo+`Exame: ${falta(exame.map(x=>x.id))} de ${exame.length} técnicas sem trecho · obrigatórias sem trecho: ${falta(exame.filter(x=>x.obrigatoria).map(x=>x.id))} · vídeos do exame na fila: ${doExame()}\n\n`+
    `Perguntas: prova cega com ${prova.feitas} novas · ${prova.confere} conferem · ${prova.diverge} divergem · ${prova.ambigua} com duas respostas possíveis · selo de entendimento em ${q.comSelo} de ${q.tecnicas} técnicas · chute ${Math.round(q.chuteComSelo*100)}% com selo e ${Math.round(q.chuteSemSelo*100)}% sem (acaso 25%)\n\n`+disponibilidade(filaAtual,extrato,reservas)+'\n');
  const espera=aReconferir(tecnicas,banco.listar(),analises()).length;
  const m=t.motivos;
  process.stdout.write(`Não passaram: ${m.semTrecho} sem demonstração achada · ${m.aviso} com aviso na análise · ${m.longo} só com trecho acima de 30 s · ${m.confianca} sem confiança alta · ${m.nota} com nota abaixo de 85\n\n`);
  process.stdout.write(`Quiz automático: ${vagas.autoria || !prova.selo.startsWith('nenhum')?prova.selo:'espera a fila do exame'}\n\n`);
  process.stdout.write(`Vídeo no quiz: ${t.quizzes} técnicas com pergunta ligada a trecho · ${religados} vídeos reconferidos nesta rodada · ${espera} esperando\n\n`);
  if(process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY,resumo+
    `\nReconferência · ${religados} concluídas · ${espera} na fila · cota renova em ${new Date(extrato.renova).toISOString()}\n`+
    '\n'+disponibilidade(filaAtual,extrato,reservas)+
    `\n### Conselho de ${p.inicio} a ${p.fim} (Pacífico)\n`+
    `${p.tarefas} tarefas concluídas · ${p.agentes} agentes · ${p.pedidos} pedidos · ${p.tokens} tokens informados · ${p.semMedicao} sem medição\n\n`+
    `Base atual com ${p.perguntas} perguntas e ${p.lacunas.alta} lacunas de prioridade alta.\n\nYouTube · ${monitor.verificados} verificados · ${monitor.indisponiveis} indisponíveis · ${monitor.recuperados} recuperados · ${monitor.falhas} lotes com falha\n\n${t.aulas} guias com aula · ${t.alternativas} técnicas com alternativas · ${t.quizzes} técnicas com vínculo automático.\n`);
}
try {
  const [, ,acao,arg]=process.argv;
  if(acao==='publica') console.log('Chave pública de transferência',executor(process.env.CURADORIA_CHAVE).getPublicKey('hex'));
  else if(acao==='transferir' && /^04[0-9a-f]{128}$/.test(arg)) transferir(arg);
  else if(acao==='ampliar' && arg) await consultar(false,arg);
  else if(acao==='consultar' || acao==='concluir') await consultar(acao==='concluir');
  else if(acao==='trechos') await trechos();
  else if(acao==='executar') await executar();
  else throw Error('Ação inválida.');
} catch(e) {
  if(process.argv[2]==='publica') {
    const segredo=process.env.CURADORIA_CHAVE;
    const motivo=!segredo ? 'CURADORIA_CHAVE ausente. Confira os segredos do repositório.'
      : segredo.length<32 ? 'CURADORIA_CHAVE curta. Use pelo menos 32 caracteres aleatórios.'
      : 'Falha ao gerar a chave pública. Confira o suporte a scrypt e ECDH no Node.js.';
    console.error((process.env.GITHUB_ACTIONS==='true'?'::error::':'')+motivo);
  } else console.error('Curadoria interrompida. Confira as chaves, a fila, as travas e a permissão de gravação do estado. Não reinicie a cota.'+(e.etapa?' Parou ao '+e.etapa+'.':''));
  process.exitCode=1;
}
