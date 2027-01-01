// Os mesmos cálculos rodam no aparelho e na simulação do coordenador.
// Nenhum deles envia registros ou altera o plano do aluno.
import { somarDias } from '../../../public/js/nucleo/datas.js';
import { mediaDe, type DiaJunto } from './dias.ts';

export function analisarEvolucao(dias:DiaJunto[]) {
  const validos=dias.filter(d=>d.valido && d.comeu);
  const comMeta=validos.filter(d=>d.alvo && d.alvo.kcal>0 && d.alvo.p>0);
  const kcal=(l:DiaJunto[])=>mediaDe(l,d=>d.comeu?.kcal,2);
  const treino=validos.filter(d=>d.treinos), sem=validos.filter(d=>!d.treinos);
  return {
    treinos:dias.reduce((s,d)=>s+d.treinos,0),minutos:dias.reduce((s,d)=>s+d.minutos,0),
    registrados:dias.filter(d=>d.comeu).length, validos:validos.length, kcal:kcal(validos),
    proteina:mediaDe(validos,d=>d.comeu?.p,2), agua:mediaDe(dias,d=>d.agua||undefined),
    diasAgua:dias.filter(d=>d.agua>0).length, comMeta:comMeta.length,
    metaProteina:comMeta.filter(d=>d.comeu!.p>=d.alvo!.p).length,
    naFaixa:comMeta.filter(d=>Math.abs(d.comeu!.kcal/d.alvo!.kcal-1)<=0.100001).length,
    diasTreino:treino.length,diasSem:sem.length,kcalTreino:kcal(treino),kcalSem:kcal(sem)
  };
}

export function analisarRecuperacao(dias:DiaJunto[]) {
  const semana=dias.slice(-7), respostas=semana.filter(d=>d.sono!=null && d.energia!=null && d.dor!=null);
  const dor=semana.filter(d=>d.dor===2).length, fortes=semana.reduce((s,d)=>s+d.fortes,0);
  const sono=respostas.filter(d=>d.sono===0).length, baixa=respostas.filter(d=>d.energia===0).length;
  const agua=semana.filter(d=>d.agua && d.alvo?.agua && d.agua<d.alvo.agua).length;
  const comida=semana.filter(d=>d.valido && d.alvo && d.comeu && d.comeu.kcal<d.alvo.kcal*0.85).length;
  const alerta=semana.at(-1)?.dor===2 || dor>=2;
  const estado:'dor'|'leve'|'insuficiente'|'acompanhar'=alerta?'dor':respostas.length<3?'insuficiente':
    (sono>=2 || baixa>=2 || dor || fortes>=4 || respostas.at(-1)?.dor===1)?'leve':'acompanhar';
  return {estado,dor,fortes,sono,baixa,agua,comida,respostas:respostas.length};
}

export function desempenhoIntegrado(dias:DiaJunto[]) {
  const indice=new Map(dias.map(d=>[d.data,d]));
  const pares=dias.flatMap(d=>{
    const antes=indice.get(somarDias(d.data,-1));
    if(!d.treinos || d.energia==null || !antes?.valido || !antes.comeu || !antes.alvo?.c) return [];
    return [{energia:d.energia,atingiu:antes.comeu.c>=antes.alvo.c}];
  });
  const a=pares.filter(x=>x.atingiu),b=pares.filter(x=>!x.atingiu);
  const com=mediaDe(a,x=>x.energia,6),sem=mediaDe(b,x=>x.energia,6);
  return {com,sem,nCom:a.length,nSem:b.length,diferenca:com!=null && sem!=null?com-sem:null};
}

// Proposta para os próximos sete dias. Não presume a agenda real de treinos.
export function planejarSemana(inicio:string, treino:number[], estado:string, foco:string, temPlano:boolean) {
  return Array.from({length:7},(_,i)=>{
    const pausa=estado==='dor', pratica=!pausa && treino.includes(i);
    return {data:somarDias(inicio,i), atividade:pausa?'Recuperação':pratica?
      (estado==='leve'?'Técnica leve':'Treino previsto'):'Descanso',
      estudo:i===0?'Estudar '+foco:i===3?'Rever '+foco:i===6?'Testar a retenção no quiz':pratica?'Registrar o rola':'Revisão livre',
      refeicao:!temPlano?'Anotar refeições':pausa?'Conferir a rotina no Prato':pratica?'Organizar refeições antes e depois da aula':'Seguir o plano de descanso'};
  });
}

// Uma observação por data, com pesagem no mesmo dia e sem imputar dias ausentes.
export function recorteTreinos(dias:DiaJunto[], pesos:{data:string;peso:number}[]) {
  const medidas = new Map(pesos.map(p=>[p.data,p.peso]));
  const amostra = dias.filter(d=>d.treinos && d.valido && d.comeu && d.sono!=null && d.energia!=null && medidas.has(d.data));
  return { datas:amostra.map(d=>d.data), n:amostra.length, peso:mediaDe(amostra,d=>medidas.get(d.data),3),
    energia:mediaDe(amostra,d=>d.energia??undefined,3), sono:mediaDe(amostra,d=>d.sono??undefined,3),
    kcal:mediaDe(amostra,d=>d.comeu?.kcal,3), minutos:mediaDe(amostra,d=>d.minutos,3) };
}
export function focoSemanal(lista:DiaJunto[]) {
  const r=analisarRecuperacao(lista), e=analisarEvolucao(lista);
  if (r.estado==='dor') return 'Interrompa movimentos dolorosos e procure avaliação profissional.';
  if (r.estado==='leve') return 'Revise a recuperação com seu treinador antes de aumentar a intensidade.';
  if (r.estado==='insuficiente') return 'Registre sono, energia e dor em pelo menos três dias para avaliar sua recuperação.';
  if (e.validos<3) return 'Complete os registros das refeições para comparar a alimentação com os treinos.';
  if (e.comMeta>=3 && e.metaProteina*2<e.comMeta) return 'Confira no plano quais refeições ajudam a atingir sua meta de proteína.';
  return 'Registre o placar dos próximos treinos para identificar quais defesas praticar.';
}
