import {cobertura} from './saude.mjs';
import {triagem} from '../boneco/triagem.mjs';
import {biomecanica} from '../boneco/biomecanica.mjs';
import {lerCatalogo} from '../catalogo.mjs';
import {auditarPedagogia} from './pedagogia.mjs';
import {expansao} from './expansao.mjs';
import {spawnSync} from 'node:child_process';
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
function ultimaRodada() {
  const r=spawnSync('gh',['run','list','--repo','Danibart54/tatame-jiu-jitsu','--workflow','curadoria.yml',
    '--branch','main','--limit','1','--json','status,conclusion,createdAt'],{encoding:'utf8',timeout:5000});
  if(r.status!==0) return null;
  try { return JSON.parse(r.stdout)[0]??null; } catch { return null; }
}
export function central(banco,tarefas,controle,dir,somenteLeitura) {
  const integridade=verificar();
  const poses=biomecanica();
  const saude={
    ...cobertura(lerEstado(join(raiz,'public/data/tecnicas.json')).tecnicas),
    selo:lerCatalogo().filter(t=>t.quiz?.entendimento).length,
    fontes:poses.filter(x=>!x.esquema).length,
    sinais:poses.filter(x=>x.avisos.length).map(x=>x.id),
    sincronizado:spawnSync(process.platform==='win32'?'python':'python3',['tools/importar-agentes.py','--verificar'],{cwd:raiz}).status===0
  };
  return ()=>{
    const lista=banco.listar(),lote=tarefas.ler(),cota=controle.resumo();
    const {tecnicas,versao,guias}=lerEstado(join(raiz,'public/data/tecnicas.json'));
    const reservas=lerEstado(join(dir,'cota.json'),{historico:[]}).historico;
    const historico=consumo(reservas);
    const registros=historicoAgentes(dir);
    const dados=relatorio({tecnicas,lista,lote,cota,tarefas:registros,reservas});
    const revisao=auditarPedagogia(tecnicas);
    const fichas=new Map(tecnicas.map(t=>[t.id,t]));
    const quizzes=dados.quizzes.map((q,i)=>{
      const p=fichas.get(q.tecnica_id).perguntas[q.numero-1];
      const {prioridade,alertas,pergunta_id}=revisao[i];
      if(revisao[i].tecnica_id!==q.tecnica_id || revisao[i].enunciado!==q.enunciado)
        throw Error('Ordem divergente na auditoria de perguntas.');
      return {...q,prioridade,alertas,chave:pergunta_id,alternativas:p.alternativas,explicacoes:p.explicacoes,explicacao:p.explicacao};
    });
    const balanco=triagem(tecnicas,lista,lote);
    const pareceres=Object.values(lote.biomecanica??{});
    const divergencias=balanco.resultado.filter(x=>x.estado==='diverge').map(x=>x.id);
    return {...dados,saude:{...saude,bonecos:balanco.resumo,rodada:lote.saude,actions:somenteLeitura?ultimaRodada():null,comparacoes:pareceres.length,divergencias},quizzes,versaoBase:versao,cota,integridade,
      agentes:perfis().map(p=>({...p,ativo:Object.values(responsaveis).includes(p.nome)})),tarefas:registros,
      indicadores:indicadores(responsaveis,registros,reservas),eficiencia:eficiencia(reservas,lista,registros),
      memoria:memoria(lista,lote,'',dir),historico,
      expansao:expansao(lista,lote,guias),somenteLeitura};
  };
}
