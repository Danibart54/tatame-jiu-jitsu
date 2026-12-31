// O modelo avalia o que é observável. A aplicação calcula a nota e a faixa.
export const pesos = Object.freeze({
  compatibilidade:30, clareza:20, explicacao:20, detalhes:15, seguranca:10, audio:5
});
const chaves = Object.keys(pesos);

export const instrucaoQualidade = ' Em qualidade, envie uma avaliação por técnica demonstrada nesta janela com trecho correspondente. ' +
  'Avalie de 0 (péssimo ou ausente) a 100 (excelente) a compatibilidade com a técnica pedida, clareza visual, ' +
  'explicação didática, demonstração dos detalhes, segurança da execução e qualidade do áudio. ' +
  'Se algum critério não puder ser avaliado, omita essa avaliação. Justifique em português com uma observação concreta em até 300 caracteres.';

export function formatoQualidade(tecnicas) {
  return {type:'ARRAY',items:{type:'OBJECT',required:['tecnica_id','criterios','justificativa'], properties:{
    tecnica_id:{type:'STRING',enum:tecnicas.map(t=>t.id)},
    criterios:{type:'OBJECT',required:chaves,properties:Object.fromEntries(
      chaves.map(k=>[k,{type:'INTEGER',minimum:0,maximum:100}]))},
    justificativa:{type:'STRING'}
  }}};
}

// Notas antigas podem ter somente a média. Dimensões ausentes não recebem nota inventada.
export function pisoTecnico(q) {
  return Math.min(...[q?.nota,q?.criterios?.seguranca,q?.criterios?.compatibilidade].filter(Number.isFinite));
}
function pontuar(criterios,justificativa) {
  const nota=Math.round(chaves.reduce((total,k)=>total+criterios[k]*pesos[k],0)/100);
  return {nota,criterios,justificativa,classe:pisoTecnico({nota,criterios})>=85?'excelente':pisoTecnico({nota,criterios})>=70?'revisao':'alternativa'};
}

function valida(q) {
  return typeof q?.justificativa==='string' && q.justificativa.trim().length>0 && q.justificativa.length<=300 &&
    chaves.every(k=>Number.isInteger(q.criterios?.[k]) && q.criterios[k]>=0 && q.criterios[k]<=100);
}

// Não aceitar uma segunda avaliação da mesma técnica ou uma nota sem trecho.
export function lerQualidade(itens,trechos,avisos) {
  if(itens===undefined) return {}; // respostas anteriores à coleta de notas
  if(!Array.isArray(itens)) {
    avisos.push('Formato da avaliação de qualidade inválido.');
    return {};
  }
  const ids=new Set(trechos.map(t=>t.tecnica_id));
  const qualidade={};
  for(const id of ids) {
    const notas=itens.filter(x=>x?.tecnica_id===id);
    if(notas.length!==1 || !valida(notas[0])) {
      avisos.push('Qualidade de '+id+' sem avaliação válida única.');
      continue;
    }
    const {criterios,justificativa}=notas[0];
    qualidade[id]=pontuar(Object.fromEntries(chaves.map(k=>[k,criterios[k]])),justificativa.trim());
  }
  if(itens.some(x=>!ids.has(x?.tecnica_id))) avisos.push('Avaliação sem trecho correspondente descartada.');
  return qualidade;
}

// Cada janela com evidência da técnica tem o mesmo peso. Repetições dentro da
// janela e janelas sem a técnica não mudam a média. O arredondamento é por critério.
export function consolidarQualidade(resultados) {
  const grupos=new Map();
  for(const r of resultados) {
    for(const id of new Set(r.trechos.map(t=>t.tecnica_id))) {
      const q=r.qualidade?.[id];
      if(!valida(q)) continue;
      if(!grupos.has(id)) grupos.set(id,[]);
      grupos.get(id).push(q);
    }
  }
  return Object.fromEntries([...grupos].map(([id,notas])=>{
    const criterios=Object.fromEntries(chaves.map(k=>[k,Math.round(notas.reduce((s,q)=>s+q.criterios[k],0)/notas.length)]));
    const justificativa=[...new Set(notas.map(q=>q.justificativa))].join(' • ');
    return [id,pontuar(criterios,justificativa)];
  }));
}
