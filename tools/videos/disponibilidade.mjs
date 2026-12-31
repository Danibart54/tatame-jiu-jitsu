// Este diagnóstico usa somente as reservas já contabilizadas. Não solicita
// testes de saúde ao provedor e nunca escolhe um modelo para a fila.
import {join} from 'node:path';
import {esperaServico,alternativaGratuita,controle,lerEstado,pasta,temporaria} from './cota.mjs';

const hora=3600000;
const modelo='gemini-3.6-flash';

function recentes(historico,agora,nome=modelo) {
  return historico.filter(h=>h.modelo===nome && h.em>agora-24*hora && h.em<=agora);
}

function falhasSeguidas(itens) {
  let n=0;
  for(let i=itens.length-1;i>=0 && temporaria(itens[i].estado);i--) n++;
  return n;
}

// Uma linha por modelo, só com contagens: o registro da rodada é público.
function resultado(nome,itens) {
  const n=(...e)=>itens.filter(h=>e.includes(h.estado)).length;
  const conhecidos=n('recebido',504,500,502,503,429);
  return nome+' · '+itens.length+' pedidos em 24 h: '+n('recebido')+' respondidos, '+n(500,502,503)+' fora do ar (HTTP 5xx), '+
    n(504)+' sem resposta no prazo, '+n(429)+' no limite de uso (HTTP 429), '+(itens.length-conhecidos)+' com outra falha.';
}

// Ampliar somente uma pausa já aberta nesta execução. Nunca mexer na cota,
// reagendar chamadas nem prolongar o prazo só por consultar o diagnóstico.
export function prolongarPausa(lote,historico,inicio,agora=Date.now()) {
  if(!(lote.servicoAte>agora) || historico.length<=inicio) return false;
  const itens=recentes(historico,agora);
  const n=falhasSeguidas(itens);
  const ultimo=historico.at(-1);
  if(n<3 || itens.at(-1)!==ultimo) return false;
  const fim=ultimo.em+(n>=5?4:2)*hora;
  if(fim<=lote.servicoAte) return false;
  lote.servicoAte=fim;
  return true;
}

export function disponibilidade(lote,cota,historico,agora=Date.now()) {
  const itens=recentes(historico,agora);
  const n=falhasSeguidas(itens);
  const servico=lote.servicoAte>agora?lote.servicoAte:0;
  const limite=cota.ate>agora?cota.ate:0;
  const ate=Math.max(servico,limite);
  const linhas=[
    '### Disponibilidade do Gemini',
    resultado('Principal '+modelo,itens),
  ];
  const alternativa=alternativaGratuita();
  if(alternativa) linhas.push(resultado('Reserva '+alternativa.modelo,recentes(historico,agora,alternativa.modelo)));
  if(n) linhas.push(n+' falhas seguidas do principal nessa janela.');
  if(!cota.limites || lote.modelo!==modelo || cota.modelo!==modelo) {
    linhas.push('Configuração incompatível. Confira o modelo autorizado e os limites gratuitos.');
  } else {
    const {uso,limites}=cota;
    linhas.push('Reservas · '+uso.rpd+'/'+limites.rpd+' pedidos no dia, '+
      uso.rpm+'/'+limites.rpm+' pedidos e '+uso.tpm+'/'+limites.tpm+' tokens de entrada no último minuto. '+
      'Vídeo reservado · '+cota.videoSeg+'/'+cota.tetoVideo+' segundos.');
    if(servico) linhas.push('Pausa do serviço.');
    if(limite) linhas.push('Pausa da cota ou da janela de medição.');
    linhas.push(ate?'Próxima rodada elegível a partir de '+new Date(ate).toISOString()+', sujeita à agenda e ao orçamento do vídeo.':
      'Sem pausa registrada. Cada janela ainda depende da reserva de cota.');
  }
  if(!alternativa && n>=2) linhas.push('Para avaliação após confirmação das cotas e do conector · Gemini 3.8 Flash e 3.5 Flash-Lite. Troca automática desativada.');
  return linhas.join('\n\n')+'\n';
}

if(import.meta.main) {
  const dir=join(pasta,'remoto');
  const lote=lerEstado(join(dir,'fila.json'));
  const dados=lerEstado(join(dir,'cota.json'));
  if(!lote || !dados) {
    console.error('Cópia privada da fila indisponível.');
    process.exitCode=1;
  } else {
    // Define o modelo só para leitura do extrato neste processo isolado.
    process.env.GEMINI_MODEL=modelo;
    console.log(disponibilidade(lote,controle(dir).resumo(dados),dados.historico));
  }
}

// Projeção da fila atual com o ritmo observado, incluindo os dias sem avanço.
export function saudeFila(lista,lote,cota,historico,tecnicas,agora=Date.now()) {
  const dia=24*hora;
  const ultimas=historico.filter(h=>h.em>agora-dia && h.em<=agora);
  const semana=lista.filter(v=>v.oficial && Date.parse(v.avaliadoEm)>agora-7*dia && Date.parse(v.avaliadoEm)<=agora);
  const pendentes=new Set(lote.pendentes??[]);
  const exame=tecnicas.filter(t=>t.bloco<=10);
  const faltam=exame.filter(t=>!t.videos?.some(v=>v.recortes?.length));
  const comCandidato=faltam.filter(t=>t.videos?.some(v=>pendentes.has(v.youtube_id)));
  const pausa=Math.max(lote.servicoAte??0,cota.ate??0,
    alternativaGratuita()?0:esperaServico(historico,agora,cota.modelo));
  return {
    pedidos:ultimas.length, recebidos:ultimas.filter(h=>h.estado==='recebido').length,
    temporarias:ultimas.filter(h=>temporaria(h.estado)).length,
    limites:ultimas.filter(h=>h.estado===429).length,
    ate:pausa>agora?pausa:null, semana:semana.length, pendentes:pendentes.size,
    dias:!pendentes.size?0:semana.length?Math.ceil(7*pendentes.size/semana.length):null,
    exame:exame.length, faltam:faltam.length, comCandidato:comCandidato.length,
  };
}
