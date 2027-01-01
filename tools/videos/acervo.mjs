import {consolidarQualidade} from './qualidade.mjs';
import {analisarVideo,consultarVideos} from './apis.mjs';
import {controle,modeloAtual,pausa,renovacao,temporaria} from './cota.mjs';

// Reserva 15 mil tokens para instruções e segurança. A última validação é feita no conector.
export function janelas(duracao,tpm) {
  const max=Math.min(1400,Math.floor((tpm-15000)/150));
  if(max<60) throw Error('TPM insuficiente para o acervo.');
  const partes=[];
  for(let inicio=0;inicio<duracao;inicio+=max-15) {
    const fim=Math.min(inicio+max,duracao);
    partes.push({inicio,fim});
    if(fim===duracao) break;
  }
  return partes;
}

function curtas(v) {
  return v.trechos.filter(t=>t.fim_seg-t.inicio_seg<=30).map(t=>t.tecnica_id);
}

// Uma primeira passagem sobre o maior número de técnicas possível antes das variações.
export function ordenar(lista,prioridade=[]) {
  const vistos=new Set(lista.flatMap(curtas));
  const disponiveis=lista.filter(v=>v.oficial && ['disponivel','candidato'].includes(v.status)
    && !v.revisado && !v.modelo && !v.trechos.length);
  const ids=[];
  function incluir(v) {
    ids.push(v.youtube_id);
    v.tecnicas.forEach(t=>vistos.add(t.id));
    disponiveis.splice(disponiveis.indexOf(v),1);
  }
  for(const id of prioridade) {
    const v=disponiveis.find(x=>x.youtube_id===id);
    if(v) incluir(v);
  }
  const ganho=v=>v.tecnicas.filter(t=>!vistos.has(t.id)).length;
  while(disponiveis.length) {
    const v=disponiveis.reduce((a,b)=>ganho(b)>ganho(a) ||
      (ganho(b)===ganho(a) && b.duracao_seg<a.duracao_seg) ? b:a);
    incluir(v);
  }
  return ids;
}

// Técnicas do exame (blocos 1 a 10) que ainda não têm trecho.
export const semTrecho=(tecnicas,comTrecho)=>new Set(tecnicas.filter(t=>t.bloco<=10 && !comTrecho.has(t.id)).map(t=>t.id));

// Quem gasta os pedidos do dia além da fila. Enquanto o exame tem vídeo na fila, quiz novo dos blocos 11 a 18 e
// comparação de boneco esperam, e uma só reconferência por dia passa na frente. Sem isso, de 18 pedidos sobravam 2 ou 3.
export const RECONFERIR_DIA=12;
export function vagasDoDia(exame,historico,porRodada,agora=Date.now()) {
  const hoje=historico.filter(h=>h.id==='reconferir' && renovacao(h.em)===renovacao(agora)).length;
  if(!exame) return {autoria:true,comparacao:true,reconferir:Math.max(0,Math.min(porRodada,RECONFERIR_DIA-hoje))};
  return {autoria:false,comparacao:false,reconferir:hoje?0:1};
}

// Exame na frente: primeiro o que ainda não tem trecho, na ordem do plano de estudo do app (obrigatórias e depois
// bloco 1 ao 10, como em public/js/regras/exame.js), para o trecho chegar perto da semana do bloco. No mesmo bloco,
// o vídeo que cobre mais técnicas que faltam por pedido. Depois as segundas opções, o resto do roteiro e o resto.
export function priorizarExame(lista,tecnicas,publicados,historico=[],agora=Date.now()) {
  // Uma falha do provedor não reprova a fonte. Só desempata as próximas 24 h.
  const instaveis=new Set();
  for(const h of historico) {
    if(h.em>agora || h.em<=agora-86400000) continue;
    if(temporaria(h.estado)) instaveis.add(h.id);
    if(h.estado==='recebido') instaveis.delete(h.id);
  }
  const custo=v=>[Number(instaveis.has(v.youtube_id)),v.duracao_seg||Infinity];
  const porId=new Map(tecnicas.map(t=>[t.id,t]));
  const faltam=semTrecho(tecnicas,publicados??new Set(lista.filter(v=>v.trechos).flatMap(curtas)));
  const peso=v=>Math.min(...v.tecnicas.map(({id})=>{
    const t=porId.get(id);
    return (faltam.has(id)?0:t?.bloco<=10?2:4)+Number(!t?.obrigatoria);
  }),6);
  const pesos=new Map(lista.map(v=>[v,peso(v)]));
  const restantes=new Set(faltam),escolhidos=[];
  const livres=new Set(lista.filter(v=>!v.modelo && pesos.get(v)<2));
  while(livres.size) {
    let melhor,nota=-Infinity;
    for(const v of livres) {
      const novas=v.tecnicas.filter(t=>restantes.has(t.id));
      // Vídeo longo gasta mais de um pedido.
      if(!novas.length) continue;
      const vez=novas.some(t=>porId.get(t.id).obrigatoria) ? 0 : Math.min(...novas.map(t=>porId.get(t.id).bloco));
      const n=novas.length/Math.max(1,Math.ceil((v.duracao_seg||0)/1385))-vez*1000;
      if(n===nota && melhor) {
        const [falhou,duracao]=custo(v),[anterior,tempo]=custo(melhor);
        if(falhou<anterior || (falhou===anterior && duracao<tempo)) melhor=v;
      } else if(n>nota) { melhor=v; nota=n; }
    }
    if(!melhor) break;
    escolhidos.push(melhor);
    livres.delete(melhor);
    melhor.tecnicas.forEach(t=>restantes.delete(t.id));
  }
  const ja=new Set(escolhidos);
  return [...escolhidos,...lista.filter(v=>!ja.has(v)).sort((a,b)=>pesos.get(a)-pesos.get(b))];
}

// Só muda a ordem dos pendentes. Vídeo com janelas já analisadas termina primeiro: a cota dele já foi gasta.
export function ordenarPendentes(lote,lista,tecnicas,publicados,historico=[]) {
  // Só os da fila contam na cobertura: vídeo que já falhou não pode esconder a outra opção da mesma técnica.
  const naFila=new Set(lote.pendentes);
  publicados??=new Set(lista.filter(v=>v.trechos).flatMap(curtas));
  const posicao=new Map(priorizarExame(lista.filter(v=>naFila.has(v.youtube_id)),tecnicas,publicados,historico).map((v,i)=>[v.youtube_id,i]));
  const comecou=id=>Number(!!lote.parciais?.[id]?.resultados?.length);
  const antes=lote.pendentes.join();
  lote.pendentes.sort((a,b)=>comecou(b)-comecou(a) || (posicao.get(a)??Infinity)-(posicao.get(b)??Infinity) || 0);
  return lote.pendentes.join()!==antes;
}

export function progresso(lista,lote,cota) {
  const oficiais=lista.filter(v=>v.oficial);
  const porId=new Map(oficiais.map(v=>[v.youtube_id,v]));
  const todas=new Set(oficiais.flatMap(v=>v.tecnicas.map(t=>t.id)));
  const recortes=new Set(oficiais.flatMap(curtas));
  const vistos=oficiais.filter(v=>v.modelo || v.trechos.length);
  const avaliadas=new Set(vistos.flatMap(v=>v.tecnicas.map(t=>t.id)));
  let pedidos=0,segundos=0;
  for(const id of lote.pendentes) {
    const v=porId.get(id);
    if(!v?.duracao_seg || !cota.limites || cota.limites.tpm<24000) continue;
    const n=janelas(v.duracao_seg,cota.limites.tpm).length-(lote.parciais?.[id]?.resultados.length||0);
    pedidos+=n;
    segundos+=n*v.duracao_seg;
  }
  return {tecnicas:todas.size,avaliadas:avaliadas.size,comRecorte:recortes.size,
    videos:oficiais.length,processados:vistos.length,pendentes:lote.pendentes.length,
    falhas:Object.keys(lote.falhas??{}).length,pedidosPrevistos:pedidos,
    diasMinimos:cota.limites?Math.max(Math.ceil(pedidos/cota.limites.rpd),Math.ceil(segundos/cota.tetoVideo)):null};
}

const chaveJanelas=(v,partes)=>JSON.stringify([v.vinculo,v.titulo,v.duracao_seg,partes]);

// Executado sob a trava da automação. Só consolida respostas completas do mesmo
// vídeo e da mesma configuração. Nunca dispara uma chamada ao provedor.
export function restaurarConcluidos(banco,lote,cota) {
  if (!lote.acervo || lote.modelo!==cota.modelo || !cota.limites) return 0;
  const antes=lote.pendentes.length;
  const fila=[];
  for (const id of new Set(lote.pendentes)) {
    const parcial=lote.parciais?.[id];
    if (parcial?.resultados?.length) {
      const v=banco.obter(id);
      if (v.status==='disponivel' && v.duracao_seg>0) {
        const partes=janelas(v.duracao_seg,cota.limites.tpm);
        if (partes.length===parcial.resultados.length && parcial.assinatura===chaveJanelas(v,partes)) {
          banco.analisar(v,consolidarResultados(parcial.resultados));
          delete lote.parciais[id];
          if(lote.tentativas) delete lote.tentativas[id];
          continue;
        }
      }
    }
    fila.push(id);
  }
  lote.pendentes=fila;
  return antes-fila.length;
}

export async function processar(banco,lote,dir,gravar,equipe={}) {
  const id=lote.pendentes[0];
  const cota=controle(dir).resumo();
  if(!cota.limites || cota.modelo!=='gemini-3.6-flash') throw Error('Acervo exige Gemini 3.6 Flash com limites gratuitos confirmados.');
  let v=banco.obter(id);
  if(cota.ate && v.status==='candidato') throw pausa(cota.motivo,cota.ate);
  if(v.status==='candidato') {
    // Apenas IDs já presentes na fila e no catálogo, em lotes de até 50.
    const ids=new Set(lote.pendentes.slice(0,50));
    const expirados=banco.listar().filter(x=>ids.has(x.youtube_id) && x.status==='candidato');
    banco.verificar(expirados,await (equipe.verificar??consultarVideos)(expirados.map(x=>x.youtube_id)));
    v=banco.obter(id);
  }
  if(v.status==='indisponivel') {
    lote.falhas[id]='YouTube indisponível';
    return;
  }
  if(v.status!=='disponivel') return;
  const partes=janelas(v.duracao_seg,cota.limites.tpm);
  const assinatura=chaveJanelas(v,partes);
  const parcial=lote.parciais[id]??={assinatura,resultados:[]};
  if(parcial.assinatura!==assinatura) throw Error('Vídeo ou limites mudaram durante a análise. Confira os recortes salvos.');
  // Um encerramento entre o último checkpoint e a consolidação não exige nova reserva.
  if(parcial.resultados.length>partes.length) throw Error('Quantidade de janelas incompatível.');
  for(const janela of partes.slice(parcial.resultados.length)) {
    if(cota.ate) throw pausa(cota.motivo,cota.ate);
    const resultado=await (equipe.analisar??analisarVideo)(v,dir,janela);
    parcial.resultados.push(resultado);
    gravar();
  }
  const resultado=consolidarResultados(parcial.resultados);
  const salvo=banco.analisar(v,resultado);
  console.log(id,salvo.status,resultado.trechos.length,'trechos',resultado.uso.totalTokenCount,'tokens');
}

export function consolidarResultados(resultados) {
  const trechos=[], avisos=[], uso={};
  for(const r of resultados) {
    avisos.push(...r.avisos);
    for(const [k,n] of Object.entries(r.uso)) uso[k]=(uso[k]||0)+n;
    for(const t of r.trechos) {
      if(!trechos.some(x=>x.tecnica_id===t.tecnica_id && x.inicio_seg===t.inicio_seg && x.fim_seg===t.fim_seg))
        trechos.push(t);
    }
  }
  const qualidade=consolidarQualidade(resultados);
  const auditoria=resultados.flatMap(r=>r.auditoria??[]);
  const quizGuia=resultados.flatMap(r=>r.quizGuia??[]);
  const modelo=[...new Set(resultados.map(r=>r.modelo??modeloAtual()))].join(' + ');
  return {trechos,avisos,uso,qualidade,auditoria,modelo,...(quizGuia.length?{quizGuia}:{})};
}


// Recupera somente falhas de infraestrutura da fila antiga. Uma rejeição,
// indisponibilidade do YouTube ou decisão de revisão nunca volta à fila.
export function recuperarServico(lote,lista) {
  const ids = new Set(lista.filter(v=>v.oficial && !v.revisado && !v.modelo && !v.trechos.length &&
    ['disponivel','candidato'].includes(v.status)).map(v=>v.youtube_id));
  let n=0;
  for(const [id,motivo] of Object.entries(lote.falhas??{})) {
    if(motivo!=='Serviço indisponível após três tentativas' || !ids.has(id)) continue;
    if(!lote.pendentes.includes(id)) lote.pendentes.push(id);
    delete lote.falhas[id];
    delete lote.tentativas[id];
    n++;
  }
  return n;
}

export const falhaTemporaria = e => temporaria(e.status);
export const pausarServico = lote => lote.servicoAte=Date.now()+3600000;
