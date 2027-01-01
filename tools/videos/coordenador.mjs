// Coordenador da curadoria. Somente o analista envia vídeo ao Gemini.
// Cada especialista recebe dados estruturados, sem permissões para editar o catálogo.
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {analisarVideo,consultarVideos} from './apis.mjs';
import {alvos,pesquisar} from './pesquisador.mjs';
import {especialidades,eficiencia} from './desempenho.mjs';
import {auditar} from './auditoria.mjs';
import {gravarEstado,lerEstado,modeloAtual} from './cota.mjs';

const versao=1;
export const responsaveis=Object.freeze({
  planejar:'supervisor-agentes', pesquisar:'pesquisador-videos', verificar:'verificador-videos',
  analisar:'analista-video', avaliar:'curador-posicoes', auditar:'professor-quiz',
  conferir:'verificador-integridade', encaminhar:'diretor-agentes',
  medirCelular:'medidor-celular',testarAcesso:'testador-acesso',vigiarDados:'guardiao-privacidade',conferirFontes:'conferidor-fontes',
  ...especialidades
});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const contar=itens=>Object.fromEntries(Object.entries(Object.groupBy(itens,x=>x.status)).map(([k,g])=>[k,g.length]));
const arquivo=dir=>join(dir,'agentes.json');
export function historicoAgentes(dir) {
  const dados=lerEstado(arquivo(dir),{versao,tarefas:[]});
  if(dados?.versao!==versao || !Array.isArray(dados.tarefas)) throw Error('Versão da memória de agentes incompatível.');
  return dados.tarefas;
}

function conferir(v,curadoria,quiz) {
  const alertas=[];
  if(!v.disponivel) alertas.push('Revalidar disponibilidade');
  if(curadoria.faltam.length) alertas.push('Técnica sem demonstração');
  if(curadoria.fracos.length) alertas.push('Qualidade abaixo de 70');
  if(curadoria.semNota.length) alertas.push('Qualidade pendente');
  if(quiz.divergencias.length) alertas.push('Conferir divergência nas respostas');
  if(quiz.contagens.parcial || quiz.contagens.sem_evidencia) alertas.push('Revisar evidência do quiz');
  if([...(v.trechos??[]),...(v.complemento?.trechos??[])].some(t=>t.inicio_seg<0 ||
      t.fim_seg>v.duracao_seg || t.fim_seg<=t.inicio_seg || t.fim_seg-t.inicio_seg>30 ||
      !v.tecnicas.some(x=>x.id===t.tecnica_id))) alertas.push('Conferir vínculo e intervalo');
  return {alertas};
}

function encaminhar(v,curadoria,integridade) {
  const proxima=v.status==='rejeitado'?'Respeitar rejeição':
    v.status==='aprovado'?'Preservar aprovação humana':
    !v.disponivel?'Rever disponibilidade':
    curadoria.alternativas.length?'Pesquisar substituição':
    integridade.alertas.length?'Revisar pendências com o professor':'Solicitar aprovação do professor';
  return {proxima,alertas:integridade.alertas,tecnicas:curadoria.alternativas};
}

export function coordenador({dir,tecnicas,conectores={}}) {
  const tarefas=dir?historicoAgentes(dir):[];
  const indice=new Map(tarefas.map(t=>[t.chave,t]));
  const porId=new Map(tecnicas.map(t=>[t.id,t]));
  const fichas=v=>v.tecnicas.map(t=>porId.get(t.id)).filter(Boolean);
  let alterado=false;
  function salvar() {
    if(!alterado || !dir) return false;
    gravarEstado(arquivo(dir),{versao,tarefas});
    alterado=false;
    return true;
  }
  function iniciar(etapa,entrada,assinatura) {
    const chave=hash([versao,etapa,entrada,assinatura]);
    let t=indice.get(chave);
    if(!t) {
      t={chave,versao,etapa,agente:responsaveis[etapa],entrada,tentativas:0};
      indice.set(chave,t);
      tarefas.push(t);
    }
    return t;
  }
  const inicio=new WeakMap();
  function abrir(t) {
    inicio.set(t,performance.now());
    delete t.fim;
    alterado=true;
    t.inicio=Date.now();
    t.estado='executando';
    t.tentativas++;
    delete t.erro;
  }
  function medir(t) {
    t.duracaoMs=(t.duracaoMs??0)+(performance.now()-inicio.get(t));
    inicio.delete(t);
  }
  function concluir(t,resultado,proxima) {
    medir(t);
    alterado=true;
    Object.assign(t,{estado:'concluida',resultado,proxima,fim:Date.now()});
  }
  function local(etapa,entrada,dados,proxima,executar) {
    const t=iniciar(etapa,entrada,dados);
    if(t.estado!=='concluida') {
      abrir(t);
      const resultado=executar();
      concluir(t,resultado,proxima??resultado.proxima);
    }
    return t.resultado;
  }

  // Uma execução interrompida após reservar a janela não deve reenviá-la às cegas.
  const emCurso=new Map();
  function externo(etapa,entrada,dados,proxima,executar,resumir) {
    const chave=hash([etapa,entrada,dados]);
    if (!emCurso.has(chave)) {
      const pedido=Promise.resolve().then(()=>enviar(etapa,entrada,dados,proxima,executar,resumir))
        .finally(()=>emCurso.delete(chave));
      emCurso.set(chave,pedido);
    }
    return emCurso.get(chave);
  }
  async function enviar(etapa,entrada,dados,proxima,executar,resumir) {
    const t=iniciar(etapa,entrada,dados);
    if(etapa==='analisar' && ['executando','concluida','incerta'].includes(t.estado)) {
      t.estado='incerta';
      t.proxima='Conferir reserva e janela manualmente';
      alterado=true;
      throw Object.assign(Error('Janela já reservada sem resultado recuperável. Revisão manual.'),{respostaInvalida:true});
    }
    abrir(t);
    t.proxima=proxima;
    try {
      const resposta=await executar();
      concluir(t,resumir(resposta),proxima);
      return resposta;
    } catch(e) {
      alterado=true;
      t.estado=e.ate?'pausada':'falha';
      t.erro=e.status?'HTTP '+e.status:e.ate?'Aguardar cota':e.respostaInvalida?'Resposta inválida':'Falha de processamento';
      t.proxima=e.respostaInvalida?'Revisão manual':'Retomar pela fila';
      medir(t);
      t.fim=Date.now();
      throw e;
    }
  }
  const verificar=ids=>externo('verificar',{videos:ids},null,'analisar',
    ()=>(conectores.verificar??consultarVideos)(ids),
    vs=>({disponiveis:vs.filter(v=>v.disponivel).length,total:vs.length}));
  const buscar=(alvo,lista)=>externo('pesquisar',{video:alvo.youtube_id,tecnica:alvo.tecnica_id},alvo.motivo,'verificar',
    ()=>(conectores.pesquisar??pesquisar)(alvo,lista,verificar),
    vs=>({candidatos:vs.map(v=>v.youtube_id)}));
  const analisar=(v,pasta,janela)=>{
    if(!v.disponivel || v.status==='rejeitado' || v.status==='aprovado')
      throw Object.assign(Error('Análise não autorizada para este vídeo.'),{respostaInvalida:true});
    const entrada={video:v.youtube_id,tecnicas:v.tecnicas.map(t=>t.id),janela,modelo:modeloAtual()};
    return externo('analisar',entrada,v.analiseVencida ? [v.vinculo,v.titulo,v.duracao_seg,v.revalidarDesde] : [v.vinculo,v.titulo,v.duracao_seg],'avaliar',
      ()=>(conectores.analisar??analisarVideo)(v,pasta,janela),
      r=>({trechos:r.trechos.length,tokens:r.uso?.totalTokenCount??null,pareceres:r.auditoria?.length??0}));
  };

  // A versão das fichas e dos recortes invalida somente os pareceres afetados.
  function revisar(lista) {
    const relatorios=[];
    for(const v of lista) {
      if(!v.modelo && !v.revisado && !v.trechos?.length && v.status!=='indisponivel') continue;
      const entrada={video:v.youtube_id,tecnicas:v.tecnicas.map(t=>t.id)};
      const base=fichas(v);
      const etapas=local('planejar',entrada,[v.status,v.oficial,v.disponivel], 'avaliar',()=>({
        quiz:v.oficial!==false && v.status!=='rejeitado' && !!v.disponivel
      }));
      const curadoria=local('avaliar',entrada,[v.status,v.oficial,v.trechos,v.complemento,v.qualidade,etapas.quiz],etapas.quiz?'auditar':'conferir',()=>{
        const ids=new Set([...(v.trechos??[]),...(v.complemento?.trechos??[])].map(t=>t.tecnica_id));
        return {faltam:entrada.tecnicas.filter(id=>!ids.has(id)),
          semNota:entrada.tecnicas.filter(id=>!v.qualidade?.[id]),
          fracos:entrada.tecnicas.filter(id=>v.qualidade?.[id]?.nota<70),
          alternativas:alvos([v]).map(a=>a.tecnica_id)};
      });
      const quiz=etapas.quiz?local('auditar',entrada,[base.map(t=>[t.perguntas,t.videos]),v.status,v.auditoria,v.trechos,v.complemento,v.duracao_seg],
        'conferir',()=>{
          const perguntas=auditar(base,[v]).filter(q=>!q.youtube_id || q.youtube_id===v.youtube_id);
          return {contagens:contar(perguntas),divergencias:perguntas.filter(q=>q.sugestao==='contraditoria' ||
            q.fontes.some(f=>f.status==='contraditoria')).map(q=>q.pergunta_id)};
        }):{contagens:{},divergencias:[]};
      const integridade=local('conferir',entrada,[curadoria,quiz,v.disponivel,v.duracao_seg,v.trechos,v.complemento],
        'encaminhar',()=>conferir(v,curadoria,quiz));
      const decisao=local('encaminhar',entrada,[v.status,v.disponivel,curadoria,integridade],null,
        ()=>encaminhar(v,curadoria,integridade));
      relatorios.push({...entrada,...decisao,quiz});
    }
    return relatorios;
  }
  // O relatório de CI traz apenas verificações do projeto e o cenário fictício.
  // A assinatura não inclui relógio, duração nem dados de autenticação.
  function registrarProjeto(relatorio) {
    const esperadas=new Set(Object.keys(especialidades).filter(k=>k!=='otimizar'));
    if(!Array.isArray(relatorio) || relatorio.length!==esperadas.size)
      throw Error('Relatório de projeto incompleto.');
    for(const r of relatorio) {
      if(!esperadas.delete(r.etapa) || r.agente!==responsaveis[r.etapa] ||
        !r.assinatura || !r.resultado || !r.entrada || !r.proxima ||
        !Number.isFinite(r.duracaoMs) || r.duracaoMs<0) throw Error('Relatório de projeto inválido.');
    }
    for(const {etapa,entrada,assinatura,duracaoMs,resultado,proxima} of relatorio) {
      const t=iniciar(etapa,entrada,assinatura);
      if(t.estado==='concluida') continue;
      abrir(t);
      concluir(t,resultado,proxima);
      t.duracaoMs=duracaoMs;
    }
  }
  function otimizar(historico,lista) {
    const dados=eficiencia(historico,lista,tarefas);
    return local('otimizar',{escopo:'curadoria'},dados,'Revisar consumo com o diretor',()=>dados);
  }
  // Uma ata por semana na memória cifrada. Não duplicar o histórico de semanas anteriores.
  function registrarConselho({historico,...ata}) {
    const t=iniciar('encaminhar',{escopo:'conselho',semana:ata.inicio},'ata-1');
    if(t.estado==='concluida' && hash(t.resultado)===hash(ata)) return;
    abrir(t);
    concluir(t,ata,'Conferir prioridades com o professor');
  }
  return {tarefas,salvar,verificar,buscar,analisar,revisar,registrarProjeto,otimizar,registrarConselho};
}
