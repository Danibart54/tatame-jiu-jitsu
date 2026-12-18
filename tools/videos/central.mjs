import {spawnSync} from 'node:child_process';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {lerEstado} from './cota.mjs';
import {progresso} from './acervo.mjs';
import {memoria} from './memoria.mjs';
import {historicoAgentes,responsaveis} from './coordenador.mjs';
import {indicadores,eficiencia} from './desempenho.mjs';
import {auditar} from './auditoria.mjs';
import {propostas} from './substituicoes.mjs';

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

export function central(banco,tarefas,controle,dir,somenteLeitura) {
  const integridade=verificar();
  return ()=>{
    const lista=banco.listar(),lote=tarefas.ler(),cota=controle.resumo();
    const tecnicas=lerEstado(join(raiz,'public/data/tecnicas.json')).tecnicas;
    const quizzes=auditar(tecnicas,lista);
    const reservas=lerEstado(join(dir,'cota.json'),{historico:[]}).historico;
    const historico=consumo(reservas);
    const registros=historicoAgentes(dir);
    return {progresso:{...progresso(lista,lote,cota),tecnicas:tecnicas.length},cota,integridade,
      agentes:perfis().map(p=>({...p,ativo:Object.values(responsaveis).includes(p.nome)})),tarefas:registros,
      indicadores:indicadores(responsaveis,registros,reservas),eficiencia:eficiencia(reservas,lista,registros),
      quizzes,memoria:memoria(lista,lote,'',dir),historico,
      propostas:propostas(lista,lote),somenteLeitura};
  };
}
