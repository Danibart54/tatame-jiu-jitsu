// Uma instalação por projeto. Nenhuma chave ou conteúdo de vídeo entra no histórico.
import {readFileSync, writeFileSync, renameSync, mkdirSync, rmdirSync, unlinkSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

export const pasta = fileURLToPath(new URL('../../videos/',import.meta.url));
export const modeloAtual = () => process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash';
const calendario = new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Los_Angeles'});
const dia = ms => calendario.format(ms);
export function renovacao(ms) {
  // Busca o primeiro segundo do dia seguinte inclusive nas mudanças de horário de verão.
  let a=Math.floor(ms/1000), b=a+26*3600;
  while (b-a>1) {
    const meio=Math.floor((a+b)/2);
    if (dia(meio*1000) === dia(ms)) a=meio;
    else b=meio;
  }
  return b*1000;
}
export function lerEstado(arquivo,padrao) {
  try { return JSON.parse(readFileSync(arquivo,'utf8')); }
  catch (e) { if (e.code==='ENOENT') return padrao; throw e; }
}
export function gravarEstado(arquivo,dados) {
  const tmp=arquivo+'.'+process.pid+'.tmp';
  writeFileSync(tmp,JSON.stringify(dados,null,2)+'\n',{mode:0o600,flush:true});
  renameSync(tmp,arquivo);
}
export function bloquear(dir,nome) {
  mkdirSync(dir,{recursive:true});
  const trava=join(dir,nome+'.lock');
  const dono=join(trava,'pid');
  try { mkdirSync(trava); }
  catch(e) {
    if(e.code!=='EEXIST') throw e;
    const pid=Number(lerEstado(dono,0));
    let vivo=true;
    if(Number.isSafeInteger(pid) && pid>0) {
      try { process.kill(pid,0); }
      catch(erro) { vivo=erro.code!=='ESRCH'; }
    }
    if(vivo) throw Error('Outra operação em andamento ou trava pendente: '+nome);
    // Se um processo foi encerrado sem executar o manipulador de saída,
    // só recupere a trava se o PID salvo ainda for o que foi verificado.
    if(lerEstado(dono,null)!==pid) throw Error('Trava alterada: '+nome);
    unlinkSync(dono);
    rmdirSync(trava);
    mkdirSync(trava);
  }
  writeFileSync(dono,String(process.pid),{flag:'wx',mode:0o600});
  const remover=()=>{unlinkSync(dono);rmdirSync(trava);};
  process.once('exit',remover);
  return ()=>{
    process.off('exit',remover);
    remover();
  };
}
// A janela móvel também cobre dias que mudam de fuso ou de horário de verão.
export const tetoVideo = 8*3600*0.9;
const janela = 86400000;
const inteiro = n=>Number.isSafeInteger(n) && n>0;
const teto = n=>Math.max(1,Math.floor(n*0.9));
// O modelo alternativo não amplia o orçamento do projeto. Exige confirmação
// explícita do plano, dos limites e do suporte a vídeo com a estrutura do conector.
export function alternativaGratuita() {
  let a;
  try { a=JSON.parse(process.env.GEMINI_ALTERNATIVA_GRATUITA); } catch { return null; }
  if(!['gemini-3.8-flash','gemini-3.5-flash-lite'].includes(a?.modelo) ||
    a.gratuito!==true || a.videoConfirmado!==true || ![a.rpm,a.tpm,a.rpd].every(inteiro)) return null;
  return {modelo:a.modelo,rpm:a.rpm,tpm:a.tpm,rpd:a.rpd};
}

const hora=3600000;
// Queda ou demora do serviço. 504 também marca a resposta que não chegou no prazo do conector.
export const temporaria = estado => [500,502,503,504].includes(estado);

// O reserva, se puder ser usado agora. Queda dele libera nova tentativa em uma hora,
// na rodada seguinte. Recusa do pedido ou reserva interrompida bloqueia por um dia.
function reservaLivre(d,agora,uso,entrada) {
  const principal=modeloAtual();
  const a=alternativaGratuita();
  if(!a || principal!=='gemini-3.6-flash') { delete d.alternativa; return null; }
  const assinatura=JSON.stringify(a);
  if(d.alternativa?.assinatura!==assinatura) d.alternativa={assinatura,inicio:renovacao(agora)};
  if(!(d.alternativa.inicio<=agora) || uso.rpd>=teto(a.rpd) || uso.rpm>=teto(a.rpm) ||
      uso.tpm+entrada>teto(a.tpm)) return null;
  const ultima=d.historico.findLast(h=>h.modelo===a.modelo);
  if(ultima && ultima.estado!=='recebido' && agora-ultima.em<(temporaria(ultima.estado)?hora:janela)) return null;
  return a.modelo;
}

// Duas quedas seguidas do principal fazem o reserva ir primeiro. Após sucesso
// do reserva, o principal volta a ser tentado em uma hora.
function escolherModelo(d,agora,uso,entrada) {
  const principal=modeloAtual(), reserva=reservaLivre(d,agora,uso,entrada);
  if(!reserva) return principal;
  const recentes=d.historico.filter(h=>h.em>agora-janela);
  const ultima=recentes.findLast(h=>h.modelo===reserva);
  const principais=recentes.filter(h=>h.modelo===principal);
  const falha=principais.at(-1);
  if(!temporaria(falha?.estado) || !temporaria(principais.at(-2)?.estado)) return principal;
  return agora-falha.em<hora || !ultima || ultima.em<falha.em ? reserva : principal;
}

export function pausa(motivo,ate) {
  return Object.assign(Error(motivo),{ate});
}
export async function erroLimite(resposta,agora=Date.now()) {
  const info=await resposta.json().catch(()=>null);
  const detalhes=info?.error?.details;
  const texto=JSON.stringify(info?.error ?? {});
  const diario=/per.?day|daily/i.test(texto);
  const minuto=/per.?minute|per.?min\b/i.test(texto);
  const retry=Array.isArray(detalhes) && detalhes.find(d=>typeof d?.retryDelay==='string')?.retryDelay;
  const segundos=Number(/^([0-9.]+)s$/.exec(retry)?.[1]) || 0;
  const header=resposta.headers.get('retry-after');
  const espera=Number(header)*1000 || Date.parse(header)-agora || 0;
  // Se o tipo for desconhecido, não testar a cota a cada minuto.
  const ate=Math.max(diario || !minuto ? renovacao(agora) : agora+60000,
    agora+segundos*1000,agora+espera)+2000;
  return Object.assign(pausa('Gemini HTTP 429 • limite '+(diario?'diário':minuto?'por minuto':'não identificado'),ate),{status:429});
}

// O executor remoto precisa persistir a reserva antes de qualquer envio ao Gemini.
let registrarReserva = () => {};
export function aoReservar(fn) { registrarReserva=fn; }

// Reabre na próxima execução elegível. Nunca faz sondagens nem apaga reservas.
export function esperaServico(historico,agora,modelo) {
  let n=0, ultima=0;
  for(let i=historico.length-1;i>=0;i--) {
    const h=historico[i];
    if(h.modelo!==modelo) continue;
    if(h.em>agora || agora-h.em>=24*hora || !temporaria(h.estado)) break;
    if(!n) ultima=h.em;
    n++;
  }
  const fim=ultima+(n>=5?4:n>=3?2:n>=2?1:0)*hora;
  return fim>agora?fim:0;
}

export function controle(dir=pasta,relogio=Date.now) {
  const arquivo=join(dir,'cota.json');
  function ler(){
    const dados=lerEstado(arquivo,{historico:[]});
    if (!Array.isArray(dados?.historico)) throw Error('Histórico de cota inválido.');
    return dados;
  }
  function alterar(fn) {
    const liberar=bloquear(dir,'cota');
    try {
      const d=ler();
      const resultado=fn(d);
      gravarEstado(arquivo,d);
      return resultado;
    } finally { liberar(); }
  }
  function configurar({rpm,tpm,rpd,gratuito}) {
    if (gratuito!==true || ![rpm,tpm,rpd].every(inteiro))
      throw Error('Confirme o plano gratuito e informe RPM, TPM e RPD positivos do AI Studio.');
    alterar(d=>{
      // O consumo anterior à ativação ou à troca de modelo é desconhecido.
      if (d.limites?.modelo!==modeloAtual() || !inteiro(d.inicio)) d.inicio=renovacao(relogio());
      d.limites={rpm,tpm,rpd,modelo:modeloAtual(),gratuito:true};
    });
  }
  // O painel do Google inclui outros computadores. Nunca diminua a contagem local.
  function sincronizar(usadas) {
    if (!Number.isSafeInteger(usadas) || usadas<0) throw Error('RPD utilizado inválido.');
    alterar(d=>{
      if (d.limites?.modelo!==modeloAtual()) throw Error('Configure primeiro os limites do modelo.');
      const agora=relogio();
      const local=d.historico.filter(h=>dia(h.em)===dia(agora)).length;
      const anterior=d.externo?.dia===dia(agora) ? d.externo.extra : 0;
      d.externo={dia:dia(agora),extra:Math.max(anterior,usadas-local)};
    });
  }
  function resumo(d=ler()) {
    const agora=relogio(), modelo=modeloAtual(), l=d.limites;
    const ativo=l?.gratuito===true && l.modelo===modelo && [l.rpm,l.tpm,l.rpd,d.inicio].every(inteiro);
    const limites=ativo ? {rpm:teto(l.rpm),tpm:teto(l.tpm),rpd:teto(l.rpd)} : null;
    const hoje=d.historico.filter(h=>dia(h.em)===dia(agora));
    const minuto=d.historico.filter(h=>h.em>agora-60000);
    const extra=d.externo?.dia===dia(agora)?d.externo.extra:0;
    const uso={rpd:hoje.length+extra,rpm:minuto.length,tpm:minuto.reduce((n,h)=>n+h.entrada,0),
      tokens:hoje.reduce((n,h)=>n+(h.total??0),0),semMedicao:hoje.filter(h=>h.total==null).length};
    // Ler o estado não inicia a janela de confirmação nem grava uma reserva.
    const reserva=reservaLivre({...d},agora,uso,1);
    const servico=process.env.CURADORIA_AUTONOMA==='sim' && !reserva
      ? esperaServico(d.historico,agora,modelo) : 0;
    const ate=Math.max(d.ate||0,d.inicio||0,servico,
      ativo && uso.rpd>=limites.rpd ? renovacao(agora) : 0,
      ativo && uso.rpm>=limites.rpm ? minuto.at(-1).em+60001 : 0);
    const videoSeg=d.historico.filter(h=>h.em>agora-janela || dia(h.em)===dia(agora))
      .reduce((s,h)=>s+(h.videoSeg??0),0);
    return {modelo,limites,uso,extra,videoSeg,tetoVideo,reserva,renova:renovacao(agora),ate:ate>agora?ate:null,
      motivo:!ativo?'Análises pausadas. Confirme o plano gratuito e configure RPM, TPM e RPD.':
      d.ate>agora?d.motivo:d.inicio>agora?'Aguardando o primeiro dia completo de medição.':
      servico?'Pausa automática após falhas temporárias do Gemini.':
      ate>agora?'Teto local de requisições atingido.':''};
  }
  // Queda de um modelo: tenta o outro uma única vez, com nova reserva no mesmo teto diário.
  async function executar(id,estimativa,consulta,videoSeg=0) {
    if(lerEstado(join(dir,'transferencia.json'),null)) throw Error('A fila foi transferida para o Actions.');
    const primeira=reservar(id,estimativa,videoSeg);
    try { return await chamar(primeira,consulta,videoSeg); }
    catch(erro) {
      if(!videoSeg || erro.ate || !temporaria(erro.status)) throw erro;
      let outra;
      try { outra=reservar(id,estimativa,videoSeg,primeira.modelo); }
      catch { throw erro; } // sem cota ou sem reserva: vale a falha original
      return chamar(outra,consulta,videoSeg);
    }
  }
  function reservar(id,estimativa,videoSeg,falhou) {
    return alterar(d=>{
      const {limites,uso,ate,motivo,videoSeg:reservado}=resumo(d);
      if(!limites) throw Error(motivo);
      if(!inteiro(estimativa) || estimativa>limites.tpm)
        throw Error('Estimativa de entrada excede o teto por minuto. Use análise local ou revisão manual.');
      if(ate) throw pausa(motivo,ate);
      if(!Number.isSafeInteger(videoSeg) || videoSeg<0 || videoSeg>tetoVideo) throw Error('Duração fora do orçamento de vídeo.');
      if(reservado+videoSeg>tetoVideo) {
        const agora=relogio();
        const primeiro=d.historico.find(h=>h.videoSeg && (h.em>agora-janela || dia(h.em)===dia(agora)));
        throw pausa('Reserva diária de horas do YouTube atingida.',Math.max(primeiro.em+janela,renovacao(primeiro.em))+1000);
      }
      if(uso.tpm+estimativa>limites.tpm)
        throw pausa('Reserva de tokens do minuto esgotada.',d.historico.at(-1).em+60001);
      const em=relogio(), principal=modeloAtual();
      const modelo=!videoSeg && id!=='prova-cega' ? principal : !falhou ? escolherModelo(d,em,uso,estimativa) :
        falhou===principal ? reservaLivre(d,em,uso,estimativa) : principal;
      if(!modelo) throw Error('Sem modelo reserva disponível.');
      if(process.env.CURADORIA_AUTONOMA==='sim' && modelo===principal && !falhou) {
        const fim=esperaServico(d.historico,em,principal);
        if(fim && !reservaLivre(d,em,uso,estimativa)) throw pausa('Aguardando recuperação do Gemini.',fim);
      }
      const indice=d.historico.push({em,id,videoSeg,modelo,entrada:estimativa,estado:'reservado'})-1;
      return {indice,modelo,prova:id==='prova-cega'};
    });
  }
  async function chamar({indice,modelo,prova},consulta,videoSeg) {
    registrarReserva();
    let resposta,erro;
    try { resposta=videoSeg || prova ? await consulta(modelo) : await consulta(); }
    catch(e) { erro=e; }
    alterar(d=>{
      const h=d.historico[indice], u=resposta?.usageMetadata;
      h.estado=erro ? (erro.status||'falha') : 'recebido';
      if(inteiro(u?.promptTokenCount)) h.entrada=u.promptTokenCount;
      if(inteiro(u?.totalTokenCount)) h.total=u.totalTokenCount;
      if(erro?.ate && erro.ate>(d.ate||0)) {
        d.ate=erro.ate;
        d.motivo=erro.message;
      }
    });
    if(erro) throw erro;
    return resposta;
  }
  function modeloConfigurado() {
    const l=ler().limites;
    return l?.gratuito===true && /^[a-zA-Z0-9_.-]+$/.test(l.modelo ?? '') ? l.modelo : null;
  }
  return {resumo,configurar,sincronizar,executar,modeloConfigurado};
}
