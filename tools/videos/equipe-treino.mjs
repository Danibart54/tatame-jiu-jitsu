// A central recebe só resultados de um ensaio fixo. Nenhuma leitura de backups ou vídeo.
import {base} from '../../public/js/nucleo/dados.js';
import {explorar} from '../../public/js/regras/explorador.js';
import {responderProfessor} from '../../public/js/regras/professor-particular.js';
import {lerPadroes} from '../../public/js/regras/padroes.js';
import {proximasMissoes} from '../../public/js/regras/missoes.js';
import {roteiro,decisao,avaliar,estilos} from '../../public/js/jogos/simulador.js';
import {somarDias,diferencaDias} from '../../public/js/nucleo/datas.js';
import {especialidades} from './desempenho.mjs';

export function estrategia(golpe,porId,preferida) {
  const defesas=(porId.get(golpe.id)?.ligacoes??[])
    .filter(l=>l.tipo==='defesa' && porId.has(l.id) && l.id!==golpe.id).map(l=>l.id);
  const defesaId=defesas.includes(preferida)?preferida:defesas[0]??null;
  return {ataqueId:golpe.id,observar:golpe.padrao?.serie[0]??null,defesaId,
    objetivo:defesaId?porId.get(defesaId).objetivo:'Pedir orientação ao professor'};
}

export function prepararCompeticao(data,evento,plano) {
  for(const dia of [data,evento]) {
    if(typeof dia!=='string' || somarDias(dia,0)!==dia) throw Error('Data inválida.');
  }
  const dias=diferencaDias(data,evento);
  if(!Number.isInteger(dias) || dias<=0 || dias>366) throw Error('Confira a data da competição.');
  const blocos=[];
  for(let faltam=dias;faltam>0;) {
    const n=(faltam-1)%7+1;
    const foco=faltam>21?'Revisar fundamentos':faltam>14?'Ensaiar resposta':
      faltam>7?'Simular decisões':'Rever o plano com o professor';
    blocos.push({inicio:somarDias(evento,-faltam),dias:n,foco});
    faltam-=n;
  }
  return {dias,blocos,defesaId:plano.defesaId,regulamento:'Confirmar com o professor'};
}

// Ângulo projetado em B. Pontos no mesmo plano, pessoa e escala, sem inferência clínica.
export function anguloProjetado(a,b,c) {
  if([a,b,c].some(p=>!p || ![p.x,p.y,p.visibilidade].every(Number.isFinite) ||
      p.visibilidade<0.8 || p.visibilidade>1)) return null;
  const x=a.x-b.x,y=a.y-b.y,u=c.x-b.x,v=c.y-b.y;
  if(!Math.hypot(x,y) || !Math.hypot(u,v)) return null;
  const graus=Math.atan2(Math.abs(x*v-y*u),x*u+y*v)*180/Math.PI;
  return Number.isFinite(graus)?Math.round(graus):null;
}

function ensaiar(porId,plano) {
  const candidatos=[plano.defesaId,...estilos.pressao.inicios];
  const passos=candidatos.map(id=>roteiro(porId,id,1)).find(p=>p.length);
  if(!passos) throw Error('Sem cenário para o simulador.');
  const jogadas=[];
  while(jogadas.length<passos.length) {
    const atual=decisao(passos,jogadas);
    const escolha=(atual.pergunta.correta+(jogadas.length?0:1))%4;
    jogadas.push(avaliar(atual,escolha));
  }
  if(!jogadas[1].recuperacao || !jogadas[0].ajuste) throw Error('Revisar recuperação após erro.');
  return {inicio:passos[0].t.id,total:jogadas.length,acertos:jogadas.filter(j=>j.acertou).length,
    recuperacoes:jogadas.filter(j=>j.recuperacao).length};
}

export function simularEquipe(tecnicas,jogo,data) {
  const tarefas=[];
  function rodar(etapa,avaliar,proxima) {
    const inicio=performance.now();
    const resultado=avaliar();
    tarefas.push({agente:especialidades[etapa],etapa,resultado,proxima,duracaoMs:performance.now()-inicio});
    return resultado;
  }
  const porId=new Map(tecnicas.map(t=>[t.id,t]));
  const detalhes=Array.from({length:2},()=>({eventos:[
    {tipo:'perda'},{tipo:'controle_sofrido'},{tipo:'finalizacao_sofrida',tecnicaId:jogo.ataqueId}
  ]}));
  const golpe=rodar('identificarPadrao',()=>lerPadroes(detalhes).ataques[0],
    'Levar o primeiro evento recorrente ao estrategista');
  const plano=rodar('planejarCombate',()=>estrategia(golpe,porId,jogo.defesaId),
    'Conferir o plano e ensaiar as decisões');
  rodar('simularCombate',()=>ensaiar(porId,plano),'Revisar decisões após o erro');
  rodar('prepararCompeticao',()=>prepararCompeticao(data,somarDias(data,28),plano),
    'Validar calendário e regulamento com o treinador');
  rodar('medirProjecao',()=>{
    const a={x:0,y:0,visibilidade:1},b={...a,x:10},c={...b,y:10};
    return {graus2D:anguloProjetado(a,b,c),oclusaoDescartada:anguloProjetado(a,b,{...c,visibilidade:0})===null};
  },'Verificar projeção e oclusões antes de interpretar');
  rodar('personalizar',()=>{
    const metas=proximasMissoes({treinos:[{data,rolas:{detalhes}}]},tecnicas,data);
    if(!metas.some(m=>m.tecnicaId===plano.defesaId)) throw Error('Conferir a prioridade de defesa.');
    return {metas:metas.map(({chave,meta})=>({chave,meta}))};
  },'Conferir as metas com o professor');
  rodar('explorarLacunas',()=>{
    const {pedidos,posicoes}=explorar(tecnicas,[{termo:'guarda fictícia de teste',vezes:3}]);
    const buscas=pedidos.filter(p=>p.tipo==='busca' && p.agente==='pesquisador-videos');
    if(buscas.length!==1 || !posicoes.length) throw Error('Confira o encaminhamento da busca sem resultado.');
    return {posicoes:posicoes.length,pedidos:pedidos.length,buscas:buscas.length};
  },'Revisar a cobertura antes de solicitar pesquisa');
  rodar('orientarAluno',()=>{
    const estado={treinos:[{data,placar:{sofri:[{resultado:'finalizacao',tecnicaId:jogo.ataqueId}]}}]};
    // O app resolve as fontes pelo índice da base. Isole o ensaio no processo da central.
    const anterior=base.porId;
    try {
      base.porId=porId;
      const resposta=responderProfessor('O que treinar hoje?',estado,{},data);
      const detalhes=responderProfessor('E o passo a passo?',estado,resposta.contexto,data);
      const defesaId=resposta.fontes?.[0]?.id;
      if(defesaId!==plano.defesaId || detalhes.contexto?.id!==defesaId || !detalhes.passos?.length)
        throw Error('Confira a defesa e a continuidade da orientação.');
      return {defesaId,passos:detalhes.passos.length};
    } finally {
      base.porId=anterior;
    }
  },'Validar a prática com o professor');
  return tarefas;
}
