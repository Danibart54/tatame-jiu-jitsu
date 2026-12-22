// Este diagnóstico usa somente as reservas já contabilizadas. Não solicita
// testes de saúde ao provedor e nunca escolhe um modelo para a fila.
import {join} from 'node:path';
import {alternativaGratuita,controle,lerEstado,pasta} from './cota.mjs';

const hora=3600000;
const modelo='gemini-3.6-flash';

function recentes(historico,agora) {
  return historico.filter(h=>h.modelo===modelo && h.em>agora-24*hora && h.em<=agora);
}

function falhasSeguidas(itens) {
  let n=0;
  for(let i=itens.length-1;i>=0 && itens[i].estado===503;i--) n++;
  return n;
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
    '### Disponibilidade do Gemini 3.6 Flash',
    'Últimas 24 h · '+itens.filter(h=>h.estado===503).length+' HTTP 503 (serviço indisponível), '+
      itens.filter(h=>h.estado===429).length+' HTTP 429 (limite de uso), '+
      itens.filter(h=>h.estado==='recebido').length+' respostas recebidas.',
  ];
  if(n) linhas.push(n+' respostas HTTP 503 consecutivas nessa janela.');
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
  const alternativa=alternativaGratuita();
  if(alternativa) linhas.push('Alternativa confirmada · '+alternativa.modelo+
    '. Uso condicionado à janela de medição e ao teto compartilhado.');
  else if(n>=2) linhas.push('Para avaliação após confirmação das cotas e do conector · Gemini 3.8 Flash e 3.5 Flash-Lite. Troca automática desativada.');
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
