import {lerEstado} from './cota.mjs';
import {auditar} from './auditoria.mjs';
import {propostas} from './substituicoes.mjs';
import {analisarBase} from './lacunas.mjs';
import {progresso} from './acervo.mjs';

// Mesma fronteira de dia da cota. Cálculo de calendário sem somar horas ao instante local.
const dia=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Los_Angeles'});
const deslocar=(data,n)=>new Date(Date.parse(data)+n*86400000).toISOString().slice(0,10);
function segunda(em) {
  const data=dia.format(em);
  return deslocar(data,-((new Date(data).getUTCDay()+6)%7));
}
function semanas(tarefas,reservas,agora) {
  const porSemana=new Map();
  function linha(em) {
    const inicio=segunda(em);
    if(!porSemana.has(inicio)) porSemana.set(inicio,{inicio,agentes:new Set(),tarefas:0,pedidos:0,tokens:0,semMedicao:0});
    return porSemana.get(inicio);
  }
  linha(agora);
  for(const h of reservas) {
    if(!Number.isFinite(h.em) || h.em>agora) continue;
    const s=linha(h.em);
    s.pedidos++;
    if(h.total==null) s.semMedicao++;
    else s.tokens+=h.total;
  }
  for(const t of tarefas) {
    if(t.estado!=='concluida' || !Number.isFinite(t.fim) || t.fim>agora || t.entrada?.escopo==='conselho') continue;
    const s=linha(t.fim);
    s.tarefas++;
    s.agentes.add(t.agente);
  }
  return [...porSemana.values()].sort((a,b)=>b.inicio.localeCompare(a.inicio))
    .map(s=>({...s,agentes:s.agentes.size}));
}

export function consolidar({lista,progresso,quizzes,propostas,lacunas,tarefas,reservas,cota,agora=Date.now()}) {
  const [semana,...historico]=semanas(tarefas,reservas,agora);
  const aprovacoes={
    videos:lista.filter(v=>v.oficial && ['analisado','revisao'].includes(v.status)).length,
    propostas:propostas.filter(p=>['Aprovação pendente','Trecho aprovado, aguarda decisão do dono','Verificar critérios automáticos','Abaixo da nota automática'].includes(p.status)).length,
    quizzes:quizzes.filter(q=>['parcial','contraditoria'].includes(q.status)).length
  };
  const totais={alta:0,media:0,baixa:0};
  for(const l of lacunas) totais[l.prioridade]++;
  const recomendacoes=[];
  if(semana.semMedicao) recomendacoes.push('Conferir o consumo no AI Studio antes de qualquer reenvio.');
  if(!cota.limites) recomendacoes.push('Confirmar a cota gratuita antes de analisar.');
  else if(cota.ate) recomendacoes.push('Manter a pausa da fila até '+new Date(cota.ate).toISOString()+'.');
  if(aprovacoes.quizzes) recomendacoes.push('Excluir respostas parciais e contraditórias dos vínculos automáticos.');
  if(aprovacoes.videos || aprovacoes.propostas) recomendacoes.push('Aplicar os critérios automáticos de qualidade e segurança.');
  for(const tipo of new Set(lacunas.map(l=>l.tipo))) {
    const l=lacunas.find(x=>x.tipo===tipo);
    recomendacoes.push(l.agente+' • '+l.tecnica_id+' • '+l.acao);
  }
  return {...semana,fim:deslocar(semana.inicio,6),historico,...progresso,
    perguntas:quizzes.length,quizzes:Object.fromEntries(Object.entries(Object.groupBy(quizzes,q=>q.status)).map(([k,g])=>[k,g.length])),
    aprovacoes,lacunas:totais,recomendacoes,usoHoje:cota.uso,tetos:cota.limites};
}

export function relatorio({tecnicas,lista,lote,cota,tarefas,reservas,videosQuiz=lista}) {
  const dados=nome=>lerEstado(new URL('../../public/data/'+nome+'.json',import.meta.url),{});
  const {lacunas,coberturaPosicoes}=analisarBase(tecnicas,lista,dados('posicoes').posicoes,dados('trilhas').sequencia);
  const base={progresso:{...progresso(lista,lote,cota),tecnicas:tecnicas.length},
    quizzes:auditar(tecnicas,videosQuiz),propostas:propostas(lista,lote),lacunas,coberturaPosicoes};
  return {...base,conselho:consolidar({...base,lista,cota,tarefas,reservas})};
}
