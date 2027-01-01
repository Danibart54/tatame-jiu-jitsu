import { useEffect, useState } from 'react';
import { dataCurta, hoje, inicioSemana, somarDias } from '../../../public/js/nucleo/datas.js';
import { n0,n1 } from '../../../prato/src/nucleo/util.ts';
import { obter, medidas } from '../../../prato/src/nucleo/estado.ts';
import { listar, POSES, type FotoCorpo, type Pose } from '../../../prato/src/nucleo/fotos.ts';
import { diasDaSemana } from '../../../prato/src/regras/agenda.ts';
import { semanasAteMeta } from '../../../prato/src/regras/plano.ts';
import { serieGordura,serieMagra } from '../../../prato/src/regras/corpo.ts';
import { dias, pesagens, planoPronto } from '../dados.ts';
import * as T from '../tatame.ts';
import { recorteTreinos, focoSemanal, analisarEvolucao, analisarRecuperacao, desempenhoIntegrado, planejarSemana } from '../regras/agentes.ts';
import { mediaDe } from '../regras/dias.ts';

const valor=(v:number|null,u='',f=n0)=>v==null?'—':f(v)+u;
const dias_=(n:number)=>`${n0(n)} ${n===1?'dia':'dias'}`;
const taxa=(n:number,total:number)=>total?valor(100*n/total,'%'):'—';

export function Comparacao(){
  const pesos=pesagens(), gordura=serieGordura(medidas(),obter().perfil)[0]?.pontos??[], magra=serieMagra(gordura,pesos);
  const [calendario,mudar]=useState(false);
  function periodo(fim:string){
    const inicio=calendario ? fim.slice(0,8)+'01' : somarDias(fim,-27);
    const dentro=(x:{data:string})=>x.data>=inicio && x.data<=fim;
    const e=analisarEvolucao(dias(inicio,fim)), t=T.desempenho(inicio,fim);
    return {inicio,fim,valores:[
      valor(e.minutos/60,' h',n1),String(e.treinos),String(T.novosDominios(inicio,fim)),taxa(t.acertos,t.total),
      valor(e.kcal,' kcal'),taxa(e.metaProteina,e.comMeta),valor(mediaDe(pesos.filter(dentro),x=>x.peso),' kg',n1),
      valor(mediaDe(gordura.filter(dentro),x=>x.valor),'%',n1),valor(mediaDe(magra.filter(dentro),x=>x.valor),' kg',n1)
    ]};
  }
  const atual=periodo(hoje()), ultimo=somarDias(atual.inicio,-1);
  const anterior=periodo(calendario ? ultimo.slice(0,8)+[ultimo.slice(8),atual.fim.slice(8)].sort()[0] : ultimo);
  const conjunto=recorteTreinos(dias(somarDias(hoje(),-89),hoje()),pesos);
  const placar=T.placarDasDatas(conjunto.datas);
  return <details className="cartao"><summary>Este mês e o anterior</summary>
    <label className="mes-civil"><input type="checkbox" checked={calendario} onChange={e=>mudar(e.target.checked)}/> Comparar do dia 1 até hoje com os mesmos dias do mês anterior</label>
    <table className="comparar"><thead><tr><th>Indicador</th>{[anterior,atual].map(p=><th key={p.fim}>{dataCurta(p.inicio)} a {dataCurta(p.fim)}</th>)}</tr></thead>
    <tbody>{['Treino','Sessões','Técnicas dominadas','Acerto no quiz','Calorias por dia','Dias na meta de proteína','Peso médio','Gordura média','Massa magra média'].map((nome,i)=><tr key={nome}><th scope="row">{nome}</th><td>{anterior.valores[i]}</td><td><b>{atual.valores[i]}</b></td></tr>)}</tbody></table>
    <p className="apoio">{!calendario && 'São os últimos 28 dias e os 28 antes deles.'} O traço quer dizer que faltou registro.</p>
    <h3>Treino, alimentação e recuperação</h3>
    <p>Em 90 dias, {conjunto.n} dias de treino com refeições suficientes para análise, pesagem, sono e energia registrados juntos.</p>
    {conjunto.n>=3 && placar.n>0 && <p>Em {placar.n} sessões com placar nesses dias, você aplicou {placar.fez} finalizações e sofreu {placar.sofreu}.</p>}
    {conjunto.n>=3 ? <p>Médias nesses dias · {valor(conjunto.minutos,' min')} de treino · {valor(conjunto.kcal,' kcal')} · {valor(conjunto.peso,' kg',n1)} · sono {valor(conjunto.sono,' / 2',n1)} · energia {valor(conjunto.energia,' / 2',n1)}. Os registros não demonstram causa e efeito.</p> : <p>As médias aparecem a partir de três dias completos.</p>}
  </details>;
}

export function Resumo({seg}:{seg:string}){
  const fim=somarDias(seg,6)>hoje()?hoje():somarDias(seg,6);
  const lista=dias(seg,fim), e=analisarEvolucao(lista), t=T.desempenho(seg,fim);
  const antes=analisarEvolucao(dias(somarDias(seg,-7),somarDias(fim,-7)));
  return <div className="dupla">
    <section className="cartao"><h3>Foco da semana</h3><p>{focoSemanal(lista)}</p>
      <p>Nos mesmos dias da semana anterior, você registrou {antes.minutos} min de treino. Nesta semana, {e.minutos} min.</p>
      {antes.kcal!=null && e.kcal!=null && <p>Média dos dias com alimentação registrada para análise · {n0(antes.kcal)} para {n0(e.kcal)} kcal.</p>}
    </section>
    <section className="cartao"><h3>No tatame</h3>
      <p>{e.minutos} min de treino · {t.total?taxa(t.acertos,t.total)+' de acerto em '+t.total+' questões':'Sem respostas de quiz'}</p>
      {t.placares?<>{[t.fez,t.sofreu].map((x,i)=><p key={i}><b>{i?'Sofri':'Apliquei'} · {x.total}</b>{x.principal && ' · '+x.principal.nome+' ('+x.principal.n+')'}</p>)}
      {t.sofreu.posicao && <p>Rever a defesa em {t.sofreu.posicao[0]} ({t.sofreu.posicao[1]} ocorrências).</p>}</>:<p className="apoio">Registre o placar dos rolas para comparar finalizações.</p>}
      <p>{t.revisadas?'Nas revisões, '+t.retidas+' de '+t.revisadas+' respostas certas':'Sem revisões registradas nesta semana.'}</p>
      {!!t.grupos.length && <details><summary>Acerto por família</summary>{t.grupos.map(g=><p key={g.nome}>{g.nome} · {g.acertos}/{g.total} ({taxa(g.acertos,g.total)})</p>)}</details>}
    </section>
    <section className="cartao"><h3>No prato</h3>
      <p>{e.registrados?`Você anotou comida em ${dias_(e.registrados)}${e.validos<e.registrados?`; ${dias_(e.validos)} com registro completo`:''}.`:'Nenhuma comida anotada nesta semana.'}</p>
      {e.comMeta>0?<p>Bateu a proteína em {e.metaProteina} de {dias_(e.comMeta)} e ficou perto da meta de calorias em {e.naFaixa}.</p>:null}
      {e.diasAgua>0 && <p>Água: {valor(e.agua,' ml')} por dia, em {dias_(e.diasAgua)}.</p>}
      <p className="apoio">Um dia conta como completo com duas refeições e mais da metade da meta de calorias.</p>
    </section>
  </div>;
}

export function Plano({inicio}:{inicio:string}){
  const h=hoje(), historico=dias(inicio,h), e=analisarEvolucao(historico), p=desempenhoIntegrado(historico);
  const r=analisarRecuperacao(historico), exame=T.prontidao(), perfil=obter().perfil, plano=planoPronto();
  const prazo=semanasAteMeta(plano,pesagens().at(-1)?.peso,perfil.metaPeso);
  const agenda=planejarSemana(somarDias(inicioSemana(h),7),diasDaSemana(perfil),r.estado,T.foco(h)?.nome??'a técnica do dia',!!plano);
  const aviso={dor:'Priorize a recuperação. Evite movimentos dolorosos e procure avaliação profissional se a dor persistir.',leve:'Reduza a intensidade e reavalie como se sente antes do treino.',insuficiente:'Registre sono, energia e dor em pelo menos três dias para avaliar a recuperação.',acompanhar:'Mantenha o acompanhamento de sono, energia e dor.'};
  return <>
    <section className="cartao"><h3>Recuperação · últimos 7 dias</h3>
      <p>{aviso[r.estado]}</p>
      <p className="apoio">Treinos fortes: {r.fortes}. Dor: {dias_(r.dor)}. Sono ruim: {dias_(r.sono)}. Energia baixa: {dias_(r.baixa)}. Você respondeu como estava em {dias_(r.respostas)}.</p>
      {r.agua+r.comida>0 && <p className="apoio">Pouca água em {dias_(r.agua)} e pouca comida em {dias_(r.comida)}. Confira se faltou anotar algo.</p>}
      <details><summary>Sugestão para a próxima semana</summary>
        <p>{perfil.diasTreino.length?'Segue os dias de treino que você marcou.':'Os dias de treino são uma suposição. Marque os seus em Hoje.'} Ajuste a como estiver no dia.</p>
        {agenda.map(d=><p key={d.data}><b>{dataCurta(d.data)} · {d.atividade}</b><br/>{d.estudo} · {d.refeicao}</p>)}
      </details>
    </section>
    <details className="cartao"><summary>Comida e energia</summary>
      <p>Em dia de treino você comeu {valor(e.kcalTreino,' kcal')} em média ({dias_(e.diasTreino)}). Nos outros, {valor(e.kcalSem,' kcal')} ({dias_(e.diasSem)}).</p>
      <p>Será que comer bem na véspera dá mais energia no treino?</p>
      <p>{p.diferenca==null?`Ainda não dá para dizer. Preciso de 6 treinos depois de bater o carboidrato e 6 depois de ficar abaixo; você tem ${p.nCom} e ${p.nSem}.`:`De 0 a 2, sua energia ficou em ${n1(p.com!)} quando bateu o carboidrato da véspera (${dias_(p.nCom)}) e em ${n1(p.sem!)} quando ficou abaixo (${dias_(p.nSem)}). O sono e a força do treino também pesam.`}</p>
    </details>
    <details className="cartao"><summary>Exame e meta de peso</summary>
      <p>{exame.pronto?'Você já estudou o que o exame pede':'Preparação em andamento'}: {exame.estudadas} de {exame.total} técnicas estudadas. {exame.faltam.length===1?'Falta 1 obrigatória':`Faltam ${exame.faltam.length} obrigatórias`}.</p>
      <p>{prazo && r.estado!=='dor'?'Cerca de '+prazo+' semanas até '+n1(perfil.metaPeso)+' kg, se o ritmo do plano se mantiver.':'Sem previsão para o peso agora.'}</p>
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
