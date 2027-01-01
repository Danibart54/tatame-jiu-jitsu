import {saudeFila} from './disponibilidade.mjs';
import {fontesVerificadas,integrar} from './integrada.mjs';
import {cobertura} from './saude.mjs';
import {triagem} from '../boneco/triagem.mjs';
import {biomecanica} from '../boneco/biomecanica.mjs';
import {lerCatalogo} from '../catalogo.mjs';
import {auditarPedagogia} from './pedagogia.mjs';
import {expansao} from './expansao.mjs';
import {execFile,spawnSync} from 'node:child_process';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {lerEstado} from './cota.mjs';
import {relatorio} from './conselho.mjs';
import {memoria} from './memoria.mjs';
import {historicoAgentes,responsaveis} from './coordenador.mjs';
import {indicadores,eficiencia} from './desempenho.mjs';

const raiz=fileURLToPath(new URL('../../',import.meta.url));
export function perfis() {
  const dir=join(raiz,'.claude/agents');
  return readdirSync(dir).filter(x=>x.endsWith('.md')).sort().map(x=>{
    const texto=readFileSync(join(dir,x),'utf8');
    return {nome:x.slice(0,-3),descricao:texto.match(/^description:\s*(.+)$/m)?.[1]??''};
  });
}

// Verifica somente os arquivos locais, sem consumir cota das APIs.
function verificar() {
  const r=spawnSync(process.execPath,['reports/integridade/verificar.mjs','--json'],
    {cwd:raiz,encoding:'utf8',timeout:30000,maxBuffer:8*1024*1024});
  if(![0,1].includes(r.status)) return null;
  try { return JSON.parse(r.stdout).total??null; } catch { return null; }
}
export function consumo(historico) {
  const dia=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Los_Angeles'});
  return Object.entries(Object.groupBy(historico,h=>dia.format(h.em))).sort(([a],[b])=>b.localeCompare(a))
    .map(([dia,itens])=>({dia,pedidos:itens.length,tokens:itens.reduce((s,h)=>s+(h.total??0),0),
      semMedicao:itens.filter(h=>h.total==null).length}));
}

// O painel é local. Só consulta o estado do workflow, sem buscar logs ou dados de contas.
export function resumoRodadas(lista, agora = Date.now()) {
  const recentes = lista.slice(0, 12).map(({databaseId,event,createdAt,updatedAt,status,conclusion}) => ({
    id: databaseId, event, createdAt, status, conclusion,
    minutos: status === 'completed' ? Math.max(0, Math.round((Date.parse(updatedAt)-Date.parse(createdAt))/60000)) : null
  }));
  const agendadas = recentes.filter(r=>r.event === 'schedule');
  const ultima = agendadas[0];
  const ok = agendadas.find(r=>r.conclusion==='success');
  const avisos = [];
  if (!ultima) avisos.push('Sem agendamento nas últimas execuções.');
  if (ultima && agora-Date.parse(ultima.createdAt)>9*3600000) avisos.push('Mais de 9 h sem execução agendada.');
  if (ultima?.status==='completed' && ultima.conclusion!=='success') avisos.push('A última execução agendada não concluiu com sucesso.');
  const alerta = avisos.join(' ');
  return {recentes, alerta, sucesso: ok?.createdAt, falhas: recentes.filter(r=>r.conclusion==='failure').length};
}
function rodadas() {
  const r=spawnSync('gh',['run','list','--repo','Danibart54/tatame-jiu-jitsu','--workflow','curadoria.yml',
    '--branch','main','--limit','12','--json','databaseId,event,status,conclusion,createdAt,updatedAt'],{encoding:'utf8',timeout:5000});
  if(r.status!==0) return null;
  try { return resumoRodadas(JSON.parse(r.stdout)); } catch { return null; }
}
export function situacaoOperacional(lote, registros, cota, agora=Date.now()) {
  const fila=new Set(lote.pendentes??[]);
  const recentes=registros.filter(t=>t.inicio>=agora-86400000 && t.inicio<=agora);
  const ate=Math.max(lote.servicoAte??0,cota.ate??0);
  return {
    pendentes:fila.size, parciais:[...fila].filter(id=>lote.parciais?.[id]?.resultados?.length).length,
    falhas:recentes.filter(t=>t.estado==='falha').length,
    incertas:registros.filter(t=>t.estado==='incerta').length,
    rpd:cota.limites ? Math.max(0,cota.limites.rpd-cota.uso.rpd) : null,
    tpm:cota.limites ? Math.max(0,cota.limites.tpm-cota.uso.tpm) : null,
    ate:ate>agora?ate:null
  };
}

export function central(banco,tarefas,controle,dir,somenteLeitura,painel=false) {
  const integridade=verificar();
  const geometria = {};
  const concluir = poses => Object.assign(geometria,{
    geometria:'pronta', fontes:poses.filter(x=>!x.esquema).length,
    sinais:poses.filter(x=>x.avisos.length).map(x=>x.id)
  });
  if(painel) {
    geometria.geometria='calculando';
    execFile(process.execPath,['tools/boneco/biomecanica.mjs','--json'],{cwd:raiz,timeout:300000,maxBuffer:4*1024*1024},(erro,texto)=>{
      try { if(erro) throw erro; concluir(JSON.parse(texto)); }
      catch { geometria.geometria='erro'; }
    });
  } else concluir(biomecanica());
  const saude={
    ...cobertura(lerEstado(join(raiz,'public/data/tecnicas.json')).tecnicas),
    selo:lerCatalogo().filter(t=>t.quiz?.entendimento).length,
    sincronizado:spawnSync(process.platform==='win32'?'python':'python3',['tools/importar-agentes.py','--verificar'],{cwd:raiz}).status===0
  };
  return ()=>{
    const lista=banco.listar(),lote=tarefas.ler(),cota=controle.resumo();
    const {tecnicas,versao,guias,principios}=lerEstado(join(raiz,'public/data/tecnicas.json'));
    const reservas=lerEstado(join(dir,'cota.json'),{historico:[]}).historico;
    const historico=consumo(reservas);
    const registros=historicoAgentes(dir);
    const analises=lerEstado(join(raiz,'data/videos/analises.json'),{});
    const dados=relatorio({tecnicas,lista,lote,cota,tarefas:registros,reservas,videosQuiz:fontesVerificadas(lista,analises)});
    const revisao=auditarPedagogia(tecnicas,principios);
    const integrada=integrar({tecnicas,lista,pedagogia:revisao,
      analises,quizzes:dados.quizzes,
      provas:lerEstado(join(raiz,'data/videos/prova-cega.json'),{})});
    const fichas=new Map(tecnicas.map(t=>[t.id,t]));
    const quizzes=dados.quizzes.map((q,i)=>{
      const p=fichas.get(q.tecnica_id).perguntas[q.numero-1];
      const {prioridade,alertas,pergunta_id}=revisao[i];
      if(revisao[i].tecnica_id!==q.tecnica_id || revisao[i].enunciado!==q.enunciado)
        throw Error('Ordem divergente na auditoria de perguntas.');
      return {...q,triagem:integrada.perguntas[i],prioridade,alertas,chave:pergunta_id,alternativas:p.alternativas,explicacoes:p.explicacoes,explicacao:p.explicacao};
    });
    const execucoes=(painel || somenteLeitura) ? rodadas() : null;
    const balanco=triagem(tecnicas,lista,lote);
    const pareceres=Object.values(lote.biomecanica??{});
    const divergencias=balanco.resultado.filter(x=>x.estado==='diverge').map(x=>x.id);
    return {...dados,operacao:situacaoOperacional(lote,registros,cota),integrada:integrada.resumo,vinculosAuditados:integrada.vinculos,saude:{fila:saudeFila(lista,lote,cota,reservas,tecnicas),...saude,...geometria,bonecos:balanco.resumo,rodada:lote.saude,execucoes,actions:execucoes?.recentes[0]??null,comparacoes:pareceres.length,divergencias},quizzes,versaoBase:versao,cota,integridade,
      agentes:perfis().map(p=>({...p,ativo:Object.values(responsaveis).includes(p.nome)})),tarefas:registros,
      indicadores:indicadores(responsaveis,registros,reservas),eficiencia:eficiencia(reservas,lista,registros),
      memoria:memoria(lista,lote,'',dir),historico,
      expansao:expansao(lista,lote,guias),somenteLeitura};
  };
}
