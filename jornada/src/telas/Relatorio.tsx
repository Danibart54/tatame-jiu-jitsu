import { useEffect, useState } from 'react';
import { dataCurta, hoje, inicioSemana, somarDias } from '../../../public/js/nucleo/datas.js';
import { n0,n1 } from '../../../prato/src/nucleo/util.ts';
import { obter, medidas } from '../../../prato/src/nucleo/estado.ts';
import { listar, POSES, type FotoCorpo, type Pose } from '../../../prato/src/nucleo/fotos.ts';
import { diasDeTreino } from '../../../prato/src/regras/cardapio.ts';
import { semanasAteMeta } from '../../../prato/src/regras/plano.ts';
import { serieGordura,serieMagra } from '../../../prato/src/regras/corpo.ts';
import { dias, pesagens, planoPronto } from '../dados.ts';
import * as T from '../tatame.ts';
import { analisarEvolucao, analisarRecuperacao, desempenhoIntegrado, planejarSemana } from '../regras/agentes.ts';
import { mediaDe } from '../regras/dias.ts';

const valor=(v:number|null,u='',f=n0)=>v==null?'—':f(v)+u;
const taxa=(n:number,total:number)=>total?valor(100*n/total,'%'):'—';

export function Comparacao(){
  const pesos=pesagens(), gordura=serieGordura(medidas(),obter().perfil)[0]?.pontos??[], magra=serieMagra(gordura,pesos);
  function periodo(fim:string){
    const inicio=somarDias(fim,-27);
    const dentro=(x:{data:string})=>x.data>=inicio && x.data<=fim;
    const e=analisarEvolucao(dias(inicio,fim)), t=T.desempenho(inicio,fim);
    return {inicio,fim,valores:[
      valor(e.minutos/60,' h',n1),String(e.treinos),String(T.novosDominios(inicio,fim)),taxa(t.acertos,t.total),
      valor(e.kcal,' kcal'),taxa(e.metaProteina,e.comMeta),valor(mediaDe(pesos.filter(dentro),x=>x.peso),' kg',n1),
      valor(mediaDe(gordura.filter(dentro),x=>x.valor),'%',n1),valor(mediaDe(magra.filter(dentro),x=>x.valor),' kg',n1)
    ]};
  }
  const atual=periodo(hoje()), anterior=periodo(somarDias(atual.inicio,-1));
  return <details className="cartao"><summary>Últimos 28 dias e os 28 anteriores</summary>
    <table className="comparar"><thead><tr><th>Indicador</th>{[anterior,atual].map(p=><th key={p.fim}>{dataCurta(p.inicio)} a {dataCurta(p.fim)}</th>)}</tr></thead>
    <tbody>{['Treino','Sessões','Novos domínios','Acerto no quiz','Consumo diário','Dias na meta de proteína','Peso médio','Gordura média','Massa magra média'].map((nome,i)=><tr key={nome}><th scope="row">{nome}</th><td>{anterior.valores[i]}</td><td><b>{atual.valores[i]}</b></td></tr>)}</tbody></table>
    <p className="apoio">Contagens incluem só registros disponíveis. O traço indica média ou taxa sem dados suficientes. Quiz e revisões detalhados usam o histórico ativo.</p>
  </details>;
}

export function Resumo({seg}:{seg:string}){
  const fim=somarDias(seg,6)>hoje()?hoje():somarDias(seg,6);
  const e=analisarEvolucao(dias(seg,fim)), t=T.desempenho(seg,fim);
  return <div className="dupla">
    <section className="cartao"><h3>No tatame</h3>
      <p>{e.minutos} min de treino · {t.total?taxa(t.acertos,t.total)+' de acerto em '+t.total+' questões':'Sem respostas de quiz'}</p>
      {t.placares?<>{[t.fez,t.sofreu].map((x,i)=><p key={i}><b>{i?'Sofri':'Apliquei'} · {x.total}</b>{x.principal && ' · '+x.principal.nome+' ('+x.principal.n+')'}</p>)}
      {t.sofreu.posicao && <p>Rever a defesa em {t.sofreu.posicao[0]} ({t.sofreu.posicao[1]} ocorrências).</p>}</>:<p className="apoio">Registre o placar dos rolas para comparar finalizações.</p>}
      <p>{t.revisadas?'Retenção nas revisões · '+t.retidas+' de '+t.revisadas+' respostas certas':'Sem revisões registradas nesta semana.'}</p>
      {!!t.grupos.length && <details><summary>Acerto por família</summary>{t.grupos.map(g=><p key={g.nome}>{g.nome} · {g.acertos}/{g.total} ({taxa(g.acertos,g.total)})</p>)}</details>}
    </section>
    <section className="cartao"><h3>No prato</h3>
      <p>{e.validos} de {e.registrados} dias com refeições entraram na média.</p>
      {e.comMeta>0?<p>Meta de proteína em {e.metaProteina}/{e.comMeta} dias. Consumo a até 10% da meta calórica em {e.naFaixa}/{e.comMeta} dias.</p>:<p>Sem dias válidos com metas salvas.</p>}
      <p>Água · {valor(e.agua,' ml/dia')} ({e.diasAgua} dias registrados)</p>
      <p className="apoio">Cada média alimentar exige dois dias com ao menos duas refeições distintas e mais de metade da meta calórica ou, sem meta, do gasto em repouso estimado. Isso reduz o efeito de diários incompletos.</p>
    </section>
  </div>;
}

export function Plano({inicio}:{inicio:string}){
  const h=hoje(), historico=dias(inicio,h), e=analisarEvolucao(historico), p=desempenhoIntegrado(historico);
  const r=analisarRecuperacao(historico), exame=T.prontidao(), perfil=obter().perfil, plano=planoPronto();
  const prazo=semanasAteMeta(plano,pesagens().at(-1)?.peso,perfil.metaPeso);
  const agenda=planejarSemana(somarDias(inicioSemana(h),7),diasDeTreino(perfil.treinosSemana),r.estado,T.foco(h)?.nome??'a técnica do dia',!!plano);
  const aviso={dor:'Priorize a recuperação. Evite movimentos dolorosos e procure avaliação profissional se a dor persistir.',leve:'Reduza a intensidade e reavalie como se sente antes do treino.',insuficiente:'Registre sono, energia e dor em pelo menos três dias para avaliar a recuperação.',acompanhar:'Mantenha o acompanhamento de sono, energia e dor.'};
  return <>
    <section className="cartao"><h3>Recuperação · últimos 7 dias</h3>
      <p>{aviso[r.estado]}</p>
      <p className="apoio">{r.fortes} treinos fortes · {r.dor} dias com dor forte ou dor no treino · {r.respostas} registros completos ({r.sono} de sono ruim e {r.baixa} de energia baixa).</p>
      <p className="apoio">Registros abaixo da meta de água em {r.agua} dias e abaixo de 85% das calorias em {r.comida} dias. Confira se faltou anotar algo.</p>
      <details><summary>Sugestão para a próxima semana</summary>
        <p>Distribuição sugerida pela frequência do Prato. Ajuste à sua agenda e a como estiver no dia.</p>
        {agenda.map(d=><p key={d.data}><b>{dataCurta(d.data)} · {d.atividade}</b><br/>{d.estudo} · {d.refeicao}</p>)}
      </details>
    </section>
    <details className="cartao"><summary>Alimentação e energia no período</summary>
      <p>Consumo médio com treino · {valor(e.kcalTreino,' kcal')} ({e.diasTreino} dias). Sem treino registrado · {valor(e.kcalSem,' kcal')} ({e.diasSem} dias).</p>
      <p>Energia nos dias de treino após atingir a meta de carboidratos da véspera ({p.nCom} dias) e após ficar abaixo ({p.nSem} dias).</p>
      <p>{p.diferenca==null?'Para comparar, faltam '+Math.max(0,6-p.nCom)+' dias no primeiro grupo e '+Math.max(0,6-p.nSem)+' no segundo.':'Médias de '+n1(p.com!)+' e '+n1(p.sem!)+', respectivamente, na escala de 0 a 2. Sono e intensidade também podem influenciar.'}</p>
    </details>
    <details className="cartao"><summary>Exame e meta de peso</summary>
      <p>{exame.pronto?'Critérios de estudo atingidos':'Preparação em andamento'} · {exame.estudadas}/{exame.total} técnicas estudadas. Faltam {exame.faltam.length} obrigatórias.</p>
      <p>{prazo && r.estado!=='dor'?'Cerca de '+prazo+' semanas até '+n1(perfil.metaPeso)+' kg se o ritmo planejado se mantiver. O ritmo real pode variar.':'Sem projeção de prazo para o peso agora.'}</p>
    </details>
    <Fotos/>
  </>;
}

function Par({fotos}:{fotos:FotoCorpo[]}){
  const [a,setA]=useState(fotos[0].id),[b,setB]=useState(fotos.at(-1)!.id);
  return <div className="par">{[a,b].map((id,i)=>{
    const foto=fotos.find(f=>f.id===id)!;
    return <label key={i}>{i?'Depois':'Antes'}
      <select value={id} onChange={ev=>(i?setB:setA)(ev.target.value)}>{fotos.map(f=><option key={f.id} value={f.id} disabled={i?f.id<=a:f.id>=b}>{f.data}</option>)}</select>
      <Imagem key={id} foto={foto}/>
    </label>;
  })}</div>;
}
function Imagem({foto}:{foto:FotoCorpo}){
  const [url,setUrl]=useState('');
  useEffect(()=>{const u=URL.createObjectURL(foto.blob);setUrl(u);return ()=>URL.revokeObjectURL(u);},[foto]);
  return url?<img src={url} alt={POSES[foto.pose]+' em '+foto.data}/>:null;
}
function Fotos(){
  const [aberto,abrir]=useState(false);
  return <details className="cartao" data-album onToggle={ev=>abrir(ev.currentTarget.open)}><summary>Comparar fotos deste aparelho</summary>
    {aberto && <Album/>}
  </details>;
}
function Album(){
  const [lista,setLista]=useState<FotoCorpo[]>([]),[pose,setPose]=useState<Pose>('frente'),[status,setStatus]=useState('Abrindo fotos…');
  useEffect(()=>{let ativo=true;listar().then(l=>{if(ativo){setLista(l);setStatus('');}}).catch(()=>{if(ativo)setStatus('Não foi possível abrir o álbum local.');});return ()=>{ativo=false;};},[]);
  const fotos=lista.filter(f=>f.pose===pose);
  return status?<p>{status}</p>:<>
    <label>Pose <select value={pose} onChange={ev=>setPose(ev.target.value as Pose)}>{Object.entries(POSES).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
    {fotos.length>=2?<Par key={pose} fotos={fotos}/>:<p>Guarde duas fotos dessa pose em datas diferentes no Prato.</p>}
  </>;
}
