import { conta } from '../tatame.ts';
import { Rotina } from '../pecas/Rotina.tsx';
import {Integrar} from '../../../prato/src/pecas/Integrar.tsx'
import {Relogio} from '../pecas/Relogio.tsx'
import {Experimento} from '../pecas/Experimento.tsx'
import {Temporada} from '../pecas/Temporada.tsx'
import {Historico} from '../pecas/Historico.tsx';
import { Comparacao, Plano, Resumo } from './Relatorio.tsx';
// Tudo na mesma linha do tempo: um gráfico por medida, cada um com a sua escala, e uma semana marcada em todos.
import { useState } from 'react';
import { n0, n1 } from '../../../prato/src/nucleo/util.ts';
import { Icone, Redondo, Segmento } from '../../../prato/src/pecas/base.tsx';
import { dataCurta } from '../../../public/js/nucleo/datas.js';
import { semanas } from '../dados.ts';
import type { SemanaJunta } from '../regras/dias.ts';

type Semana = SemanaJunta & { cardio: number };
type Campo = Exclude<keyof Semana,'seg'>;
interface Faixa { k: Campo; nome: string; dono: 'tatame' | 'prato' | 'corpo'; tipo: 'barra' | 'linha'; /** Do chão ao teto, quando a medida tem limite conhecido. */ escala?: [number, number]; f: (v: number) => string; vazio: string }
const FAIXAS: Faixa[] = [
  { k: 'horas', nome: 'Horas de treino', dono: 'tatame', tipo: 'barra', f: (v) => `${n1(v)} h`, vazio: 'Registre treinos para ver esta linha.' },
  { k: 'dominadas', nome: 'Técnicas dominadas', dono: 'tatame', tipo: 'linha', f: n0, vazio: '' },
  { k: 'proteina', nome: 'Proteína por dia', dono: 'prato', tipo: 'barra', f: (v) => `${n0(v)} g`, vazio: 'Anote a comida em pelo menos dois dias da semana.' },
  { k: 'cardio', nome: 'Cardio na semana', dono: 'tatame', tipo: 'barra', f: (v) => `${n0(v)} min`, vazio: 'Registre um cardio para ver esta linha.' },
  { k: 'peso', nome: 'Peso, em média', dono: 'corpo', tipo: 'linha', f: (v) => `${n1(v)} kg`, vazio: 'Anote o peso para ver esta linha.' },
  { k: 'gordura', nome: 'Gordura do corpo', dono: 'corpo', tipo: 'linha', f: (v) => `${n1(v)}%`, vazio: 'Meça a cintura e o pescoço no Prato.' },
  { k: 'magra', nome: 'Massa magra', dono: 'corpo', tipo: 'linha', f: (v) => `${n1(v)} kg`, vazio: 'Aparece junto com a gordura.' },
  { k: 'treinos', nome: 'Sessões', dono: 'tatame', tipo: 'linha', f: v=>n0(v)+'', vazio: 'Ainda não há registros para esta linha.' },
  { k: 'acerto', nome: 'Acerto no quiz', dono: 'tatame', tipo: 'linha', escala: [0, 100], f: v=>n0(v)+'%', vazio: 'Ainda não há registros para esta linha.' },
  { k: 'kcal', nome: 'Calorias por dia', dono: 'prato', tipo: 'linha', f: v=>n0(v)+' kcal', vazio: 'Ainda não há registros para esta linha.' },
  { k: 'alvo', nome: 'Meta de calorias', dono: 'prato', tipo: 'linha', f: v=>n0(v)+' kcal', vazio: 'Ainda não há registros para esta linha.' },
  { k: 'gasto', nome: 'Gasto estimado', dono: 'prato', tipo: 'linha', f: v=>n0(v)+' kcal', vazio: 'Ainda não há registros para esta linha.' },
  { k: 'carbo', nome: 'Carboidrato por dia', dono: 'prato', tipo: 'linha', f: v=>n0(v)+' g', vazio: 'Ainda não há registros para esta linha.' },
  { k: 'gorduraDieta', nome: 'Gordura por dia', dono: 'prato', tipo: 'linha', f: v=>n0(v)+' g', vazio: 'Ainda não há registros para esta linha.' },
  { k: 'agua', nome: 'Água por dia', dono: 'prato', tipo: 'linha', f: v=>n0(v)+' ml', vazio: 'Ainda não há registros para esta linha.' },
  { k: 'adesao', nome: 'Dias na meta de proteína', dono: 'prato', tipo: 'linha', escala: [0, 100], f: v=>n0(v)+'%', vazio: 'Ainda não há registros para esta linha.' },
  { k: 'tendencia', nome: 'Tendência do peso', dono: 'corpo', tipo: 'linha', f: v=>n1(v)+' kg', vazio: 'Ainda não há registros para esta linha.' },
  { k: 'cintura', nome: 'Cintura', dono: 'corpo', tipo: 'linha', f: v=>n1(v)+' cm', vazio: 'Ainda não há registros para esta linha.' },
  { k: 'quadril', nome: 'Quadril', dono: 'corpo', tipo: 'linha', f: v=>n1(v)+' cm', vazio: 'Ainda não há registros para esta linha.' },
  { k: 'pescoco', nome: 'Pescoço', dono: 'corpo', tipo: 'linha', f: v=>n1(v)+' cm', vazio: 'Ainda não há registros para esta linha.' },
];
const L = 360, A = 74, B = 6;

function Linha({ faixa: { k, nome, dono, tipo, f, vazio, escala }, dados, i, marcar }: { faixa: Faixa; dados: Semana[]; i: number; marcar: (i: number) => void }) {
  const v = dados.map((d) => d[k]), tem = v.filter((x): x is number => x != null), nada = !tem.length || (tipo === 'barra' && Math.max(...tem) === 0);
  // Valor que não muda fica no meio, e não no chão: ali embaixo ele pareceria zero.
  const menor = Math.min(...tem), max = Math.max(...tem), parado = tipo === 'linha' && !escala && max - menor < 1, min = escala ? escala[0] : tipo === 'barra' ? 0 : parado ? (menor + max) / 2 - 0.5 : menor, vao = escala ? escala[1] - escala[0] : Math.max(max - min, tipo === 'barra' ? 0.1 : 1), larg = L / v.length, x = (j: number) => (j + 0.5) * larg, y = (n: number) => A - B - (n - min) / vao * (A - B - 12), w = Math.min(24, larg - 4);
  return <figure className={`faixa dono-${dono}`} data-faixa={k}><figcaption><span>{nome}</span><strong>{nada ? '' : v[i] == null ? 'sem registro' : f(v[i]!)}</strong></figcaption>
    {nada ? <p className="apoio">{vazio || 'Ainda sem dados.'}</p> : <svg viewBox={`0 0 ${L} ${A}`} role="img" aria-label={`${nome}, de ${f(Math.min(...tem))} a ${f(max)}`}>
      <rect className="marca-semana" x={i * larg + 1} y="0" width={larg - 2} height={A} rx="4" /><line className="chao" x1="0" x2={L} y1={A - B} y2={A - B} />
      {tipo === 'barra' ? v.map((n, j) => { if (!n) return null; const t = y(n), r = Math.min(4, A - B - t, w / 2), a = x(j) - w / 2; return <path key={dados[j].seg} className="barra" d={`M${a} ${A - B}V${t + r}Q${a} ${t} ${a + r} ${t}H${a + w - r}Q${a + w} ${t} ${a + w} ${t + r}V${A - B}Z`} />; })
        : v.map((n,j)=>n==null?null:<g key={j}>
          {v[j-1]!=null && <line className="traco" x1={x(j-1)} x2={x(j)} y1={y(v[j-1]!)} y2={y(n)}/>}
          <circle className="bola" cx={x(j)} cy={y(n)} r={i===j?5:3}/>
        </g>)}
      {v.map((_, j) => <rect key={dados[j].seg} className="alvo" x={j * larg} y="0" width={larg} height={A} onPointerDown={() => marcar(j)} onPointerEnter={(e) => { if (e.pointerType === 'mouse') marcar(j); }} />)}
    </svg>}</figure>;
}

export default function Evolucao() {
  const [n,setN]=useState(12), d=semanas(n);
  const horas=d.reduce((s,x)=>s+x.horas,0), dias=d.reduce((s,x)=>s+x.anotados,0);
  const sessoes=d.reduce((s,x)=>s+x.treinos,0);
  return <>
    <section className="palco" aria-labelledby="titulo"><div className="palco-dentro"><h2 className="titulo-tela" id="titulo" tabIndex={-1}>Evolução</h2>
      <dl className="placas">
        <div><dt>sessões</dt><dd>{sessoes}</dd></div>
        <div><dt>no tatame</dt><dd>{n1(horas)} h</dd></div>
        <div><dt>dias de comida</dt><dd>{dias}</dd></div>
      </dl>
      <Segmento rotulo="Período" opcoes={[[12, '12 semanas'], [26, '6 meses']]} valor={n} aoEscolher={setN} /></div></section>
    <a className="atalho fechar-semana" href="#/semana"><span><strong>Última semana fechada</strong><span className="apoio">Treino, comida e corpo em uma tela.</span></span><Icone n="seta" /></a>
    <a className="atalho fechar-semana" href="#/ese"><span><strong>E se?</strong><span className="apoio">Mude treino, ritmo ou cardio e veja a data da meta.</span></span><Icone n="seta" /></a>
    <a className="atalho fechar-semana" href="#/ano"><span><strong>Seu ano</strong><span className="apoio">Horas de tatame, técnicas e o corpo em uma página.</span></span><Icone n="seta" /></a>
    <a className="atalho fechar-semana" href="#/relatorio"><span><strong>Relatório do mês</strong><span className="apoio">Uma folha para o nutricionista ou o professor.</span></span><Icone n="seta" /></a>
    <Rotina key={conta()?.uid ?? "visitante"} semanas={n}/>
    <Comparacao/>
    <Integrar/><div className="ferramentas-ano"><Temporada/><Experimento/><Relogio/></div><Historico/>
    <Graficos d={d}/>
    <Plano inicio={d[0].seg}/>
    <p className="apoio">Quando duas linhas mudam juntas, pode ser coincidência. Use como pista, não como prova.</p>
  </>;
}

// Mover o cursor não recalcula os períodos, o plano ou a leitura de todo o diário.
function Graficos({d}:{d:Semana[]}){
  const [seg,setSeg]=useState(''), achada=d.findIndex(s=>s.seg===seg);
  const i=achada<0?d.length-1:achada, marcar=(j:number)=>setSeg(d[j].seg), s=d[i];
  const [grupo,setGrupo]=useState('tatame'), visiveis=FAIXAS.filter(f=>f.dono===grupo);
  return <>
    <Segmento rotulo="Gráficos" opcoes={[[ 'tatame','Treino'],['prato','Alimentação'],['corpo','Corpo']]} valor={grupo} aoEscolher={setGrupo}/>
    <div className="passo-semana"><Redondo icone="voltar" nome="Semana anterior" disabled={i === 0} onClick={() => marcar(i - 1)} /><p role="status"><strong>{i === d.length - 1 ? 'Esta semana' : `Semana de ${dataCurta(s.seg)}`}</strong><span className="apoio">{s.treinos === 1 ? '1 treino' : `${s.treinos} treinos`}, {s.anotados === 1 ? 'comida anotada em 1 dia' : `comida anotada em ${s.anotados} dias`}</span></p><Redondo icone="seta" nome="Próxima semana" disabled={i === d.length - 1} onClick={() => marcar(i + 1)} /></div>
    <div className="faixas">{visiveis.map((f) => <Linha key={f.k} faixa={f} dados={d} i={i} marcar={marcar} />)}</div>
    <p className="pontas" aria-hidden="true"><span>{dataCurta(d[0].seg)}</span><span>hoje</span></p>
    <Resumo seg={s.seg}/>
    <details className="cartao"><summary>Ver os números</summary><div className="tabela-rolavel" tabIndex={0} role="region" aria-label="Números por semana"><table><thead><tr><th scope="col">Semana</th>{visiveis.map((f) => <th scope="col" key={f.k}>{f.nome}</th>)}</tr></thead><tbody>{[...d].reverse().map((x) => <tr key={x.seg}><th scope="row">{dataCurta(x.seg)}</th>{visiveis.map((f) => <td key={f.k}>{x[f.k] == null ? '–' : f.f(x[f.k]!)}</td>)}</tr>)}</tbody></table></div></details>
  </>;
}
