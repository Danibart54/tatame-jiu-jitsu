// O livro de reservas é a fonte do consumo, inclusive antes da coordenação.
// O mesmo pedido de vídeo pode produzir recortes, notas e respostas de quiz.
const treino={
  estrategiaEvento:'estrategista-combate',refeicoesDaAula:'planejador-alimentar',
  auditarAjuste:'auditor-recomendacoes',compararRevisao:'analista-eficacia',
  coordenarDia:'coordenador-pessoal',descobrirPadroes:'analista-padroes',
  analisarEvolucao:'analista-evolucao',analisarRecuperacao:'analista-recuperacao',
  desempenhoIntegrado:'analista-desempenho-integrado',planejarSemana:'planejador-semanal',
  diagnosticar:'analista-jogo',contextualizar:'analista-lutas',proporMissao:'designer-gamificacao',
  planejarCombate:'estrategista',identificarPadrao:'analista-derrotas',simularCombate:'simulador',
  prepararCompeticao:'preparador-competicao',medirProjecao:'analista-biomecanico',personalizar:'personalizador',
  explorarLacunas:'explorador-lacunas',orientarAluno:'professor-particular'
};
export const especialidades=Object.freeze({
  auditarNutricao:'auditor-nutricional',
  auditarVisual:'auditor-visual',arquitetura:'arquiteto-projeto',interface:'designer-visual',organizar:'organizador-base',fiscalizar:'fiscal-qualidade',
  ...treino,
  otimizar:'otimizador-eficiencia'
});
const ambitos={
  auditarNutricao:'Projeto',auditarVisual:'Projeto',arquitetura:'Projeto',interface:'Projeto',organizar:'Projeto',fiscalizar:'Projeto',
  medirCelular:'Projeto',testarAcesso:'Projeto',vigiarDados:'Projeto',conferirFontes:'Projeto',
  ...Object.fromEntries(Object.keys(treino).map(k=>[k,'Simulação local'])),
  otimizar:'Eficiência'
};

export function eficiencia(historico,lista,tarefas) {
  const ids=new Set(historico.map(h=>h.id));
  const aprovados=lista.filter(v=>v.status==='aprovado' && ids.has(v.youtube_id)).length;
  const tokens=historico.reduce((n,h)=>n+(h.total??0),0);
  const semMedicao=historico.filter(h=>h.total==null).length;
  const pendentes=lista.filter(v=>['analisado','revisao'].includes(v.status)).length;
  const incertas=tarefas.filter(t=>t.estado==='incerta').length;
  const falhas=tarefas.filter(t=>t.estado==='falha').length;
  const alertas=[];
  if(incertas) alertas.push(`Conferir ${incertas} tarefas com reserva incerta antes de reenviar.`);
  if(falhas) alertas.push(`Inspecionar as ${falhas} tarefas em falha antes de ampliar a fila.`);
  if(semMedicao) alertas.push(`${semMedicao} pedidos sem medição. Consumo total incompleto.`);
  if(pendentes) alertas.push(`Priorizar a revisão de ${pendentes} vídeos com análise pronta.`);
  return {pedidos:historico.length,tokens,semMedicao,aprovados,pendentes,alertas,
    tokensPorAprovado:aprovados && !semMedicao?Math.round(tokens/aprovados):null};
}

export function indicadores(responsaveis,tarefas,historico) {
  return Object.entries(responsaveis).map(([etapa,agente])=>{
    const grupo=tarefas.filter(t=>t.agente===agente);
    const quantidade=estado=>grupo.filter(t=>t.estado===estado).length;
    const tempos=grupo.flatMap(t=>{
      const valor=t.duracaoMs??(t.fim-t.inicio);
      return Number.isFinite(valor) && valor>=0?[valor]:[];
    });
    const duracaoMs=tempos.reduce((a,b)=>a+b,0);
    const execucoes=grupo.reduce((n,t)=>n+t.tentativas,0);
    const medicoes=etapa==='analisar'?historico:[];
    const encerradas=quantidade('concluida')+quantidade('falha');
    const recentes=[...grupo].sort((a,b)=>(b.fim??b.inicio)-(a.fim??a.inicio)).slice(0,5)
      .map(t=>({etapa:t.etapa,estado:t.estado,em:t.fim??t.inicio}));
    return {taxaConclusao:encerradas?Math.round(100*quantidade('concluida')/encerradas):null,recentes,agente,escopo:ambitos[etapa]??'Curadoria',
      total:grupo.length,concluidas:quantidade('concluida'),falhas:quantidade('falha'),
      pausadas:quantidade('pausada'),incertas:quantidade('incerta'),execucoes,
      repeticoes:execucoes-grupo.length,duracaoMs,mediaMs:tempos.length?duracaoMs/tempos.length:null,
      tokens:medicoes.reduce((n,h)=>n+(h.total??0),0),
      semMedicao:medicoes.filter(h=>h.total==null).length,
      alertas:grupo.reduce((n,t)=>n+(t.resultado?.total!=null && ambitos[t.etapa]==='Projeto'?t.resultado.total:t.resultado?.alertas?.length??0),0),
      ultima:grupo.reduce((m,t)=>Math.max(m,t.fim??t.inicio),0)||null};
  });
}
