import {disponibilidade,prolongarPausa} from './disponibilidade.mjs';
import {recuperarServico} from './acervo.mjs';
import {ampliar} from './expansao.mjs';
import {baixar,gravarRemoto,destinoOcupado,publicarTrechos} from './estado-remoto.mjs';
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
  const r=curadoria(raiz,dir).exportarAutomatico(lerEstado(join(dir,'fila.json')).defesas);
  console.log(`${r.trechos} trechos liberados em ${r.videos} vídeos, para ${r.tecnicas} técnicas.`);
  console.log(`${r.naoPassaram} vídeos não passaram na regra · ${r.semVerificacao} sem análise ou com consulta vencida · ${r.retirados} retirados.`);
}
// Lotes versionados em inbox/pedidos entram na fila do Actions. Vídeo já conhecido é ignorado, então repetir não duplica.
async function receberLotes(banco) {
  const dir=join(raiz,'inbox/pedidos');
  const r={novos:0,recusados:0};
  if(!existsSync(dir)) return r;
  for(const nome of readdirSync(dir).filter(n=>/^\d{4}-\d{2}-\d{2}-lote-[\w-]+\.json$/.test(n)).sort()) {
    const arquivo=join(pasta,'fila.json'),lote=lerEstado(arquivo);
    try {
      const n=await ampliar(banco,lote,lerEstado(join(dir,nome)));
      if(n) gravarEstado(arquivo,lote);
      r.novos+=n;
    } catch { r.recusados++; }
  }
  return r;
}
// Grava os trechos liberados e envia só esse arquivo para a branch trechos-liberados.
function liberarTrechos(banco,lote) {
  const arquivo=join(raiz,'data/videos/analises.json');
  const antes=JSON.stringify(JSON.parse(readFileSync(arquivo,'utf8')));
  const r=banco.exportarAutomatico(lote.defesas);
  if(JSON.stringify(JSON.parse(readFileSync(arquivo,'utf8')))!==antes) publicarTrechos();
  return r;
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
  const {tecnicas,guias=[]}=lerEstado(join(raiz,'public/data/tecnicas.json'));
  const equipe=coordenador({dir:pasta,tecnicas});
  if(process.env.TATAME_RELATORIO) equipe.registrarProjeto(lerEstado(process.env.TATAME_RELATORIO));
  const checkpoint=()=>{equipe.salvar(); salvar(chave,origem);};
  aoReservar(checkpoint);
  // Não enviar textos, IDs de vídeo ou mensagens externas para logs públicos.
  console.log=console.warn=()=>{};
  const recebidos=await receberLotes(banco);
  if(recebidos.novos) checkpoint();
  const estado=cota.resumo();
  if(!estado.limites) throw Error('Sem cota.');
  const lote=tarefas.ler();
  const lista=banco.listar();
  if(recuperarServico(lote,lista)) {
    gravarEstado(join(pasta,'fila.json'),lote);
    checkpoint();
  }
  if(!estado.ate && !(lote.servicoAte>Date.now()) && (lote.pendentes.length || temExtras(lista,lote,guias))) {
    const persistir=()=>{checkpoint(); if(Date.now()>fim) throw pausa;};
    try {
      // Mantém evidências de vídeos já processados disponíveis durante filas longas.
      const vencidos=lista.filter(v=>v.modelo && v.status==='candidato' && v.motivo==='Verificação expirada').slice(0,50);
      if(vencidos.length) {
        banco.verificar(vencidos,await equipe.verificar(vencidos.map(v=>v.youtube_id)));
        persistir();
      }
      await complementarFila(banco,lote,pasta,persistir,equipe.buscar,equipe,guias);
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
  if(equipe.salvar()) salvar(chave,origem);
  const t=liberarTrechos(banco,filaAtual);
  const notas=atual.reduce((n,v)=>n+Object.keys(v.qualidade??{}).length,0);
  const extras=temExtras(atual,filaAtual,guias)?'Há complementos ou pesquisas pendentes.':'Sem complementos ou pesquisas pendentes.';
  const resumo=`### Curadoria gratuita\n${pareceres.length} vídeos triados · ${equipe.tarefas.length} tarefas registradas (inclui verificações e simulações)\n\n${p.processados}/${p.videos} vídeos · ${p.avaliadas}/${p.tecnicas} técnicas avaliadas · ${p.pendentes} pendentes · ${p.falhas} falhas\n\n${notas} avaliações de qualidade · ${filaAtual.pesquisas?.length??0} pesquisas registradas. ${extras}\n\nHoje, ${uso.rpd}/18 solicitações · ${uso.tokens} tokens informados · ${uso.semMedicao} sem medição.\n\n`+
    `Regra automática: ${t.trechos} trechos em ${t.videos} vídeos, para ${t.tecnicas} técnicas · ${t.naoPassaram} vídeos não passaram · ${t.semVerificacao} sem análise ou com consulta vencida\n\n`+
    `Lotes: ${recebidos.novos} candidatos novos · ${recebidos.recusados} lotes recusados\n`;
  if(process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY,resumo+
    '\n'+disponibilidade(filaAtual,extrato,reservas)+
    `\n### Conselho de ${p.inicio} a ${p.fim} (Pacífico)\n`+
    `${p.tarefas} tarefas concluídas · ${p.agentes} agentes · ${p.pedidos} pedidos · ${p.tokens} tokens informados · ${p.semMedicao} sem medição\n\n`+
    `Base atual com ${p.perguntas} perguntas e ${p.lacunas.alta} lacunas de prioridade alta. Revisão humana de ${p.aprovacoes.videos} vídeos, ${p.aprovacoes.propostas} propostas e ${p.aprovacoes.quizzes} perguntas.\n`);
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
