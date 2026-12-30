import { useState } from 'react';
import type { Alimento, AlimentoMeu, Porcao } from '../tipos.ts';
import { buscar, alimento, montar } from '../regras/alimentos.ts';
import { receita, ingrediente } from '../regras/nutricao.ts';
import { abrirFolha, fecharFolha, toast } from '../pecas/loja.ts';
import { Campo, Item } from '../pecas/base.tsx';
import { lerNumero, n0, n1 } from '../nucleo/util.ts';
import * as E from '../nucleo/estado.ts';

type Props = { existente?: AlimentoMeu & {id:string}; pronto?:(a:Alimento)=>void };
export const folhaReceita = (props:Props={}) => abrirFolha(props.existente?'Editar receita':'Nova receita',<Receita {...props}/>);
function Receita({existente,pronto}:Props) {
  const anterior=existente?.preparo;
  const [nome,setNome]=useState(existente?.nome ?? ''), [q,setQ]=useState(''), [g,setG]=useState('100');
  const [ingredientes,setItens]=useState<Porcao[]>(anterior?.ingredientes ?? []);
  const [peso,setPeso]=useState(String(anterior?.rendimento ?? '').replace('.',',')), [n,setN]=useState(String(anterior?.porcoes ?? 1));
  const total=E.somar(ingredientes), cru=ingredientes.reduce((s,i)=>s+i.gramas,0);
  const r=receita(nome,ingredientes,lerNumero(peso),Number(n));
  function salvar(){
    if (!r) return;
    const id=E.guardar('alimentos',r,existente?.id);
    montar(E.lista('alimentos'));
    fecharFolha();
    if (pronto) pronto(alimento(id)!);
    else toast('Receita salva. Registros anteriores foram preservados.');
  }
  return <>
    <Campo id="receita-nome" nome="Nome da receita" maxLength={60} value={nome} onChange={e=>setNome(e.target.value)}/>
    <p className="apoio">Escolha cada ingrediente no estado em que foi pesado. Inclua óleo e molhos que ficaram no prato.</p>
    <div className="grade-2">
      <Campo id="ingrediente" nome="Ingrediente" type="search" value={q} onChange={e=>setQ(e.target.value)}/>
      <Campo id="ingrediente-g" nome="Peso (g)" inputMode="decimal" value={g} onChange={e=>setG(e.target.value)}/>
    </div>
    {q.trim() && !buscar(q,7).some(x=>x.alimento.id!==existente?.id) && <p role="status">Nenhum ingrediente encontrado. Troque o nome ou limpe a busca para salvar.</p>}
    {q.trim() && <ul className="lista">{buscar(q,7).filter(x=>x.alimento.id!==existente?.id).map(({alimento:a})=>
      <li key={a.id}><Item nome={a.n} meta="Adicionar ingrediente" onClick={()=>{
        const peso=lerNumero(g);
        if (!(peso>=0.1 && peso<=5000) || ingredientes.length>=30) return toast('Use entre 0,1 e 5.000 g e até 30 ingredientes.');
        setItens([...ingredientes,ingrediente(a,peso)]); setQ(''); setG('100');
      }}/></li>)}</ul>}
    <ul className="lista">{ingredientes.map((i,k)=><li key={k}><Item nome={i.nome} meta={n1(i.gramas)+' g · '+n0(i.kcal)+' kcal'} fim="Remover" onClick={()=>setItens(ingredientes.filter((_,j)=>k!==j))}/></li>)}</ul>
    <p>Antes do preparo · {n1(cru)} g · {n0(total.kcal)} kcal</p>
    <div className="grade-2">
      <Campo id="rendimento" nome="Peso pronto (g)" inputMode="decimal" value={peso} onChange={e=>setPeso(e.target.value)}/>
      <Campo id="porcoes" nome="Porções iguais" inputMode="numeric" value={n} onChange={e=>setN(e.target.value)}/>
    </div>
    <p className="apoio">Pese sem a panela. A conta considera variações de água e presume que todos os nutrientes foram mantidos.</p>
    <p role="status">{r ? <>Por porção de {n1(r.porcao)} g · <strong>{n0(total.kcal/Number(n))} kcal</strong> · {n1(total.p/Number(n))} g de proteína · {n1(total.c/Number(n))} g de carboidrato · {n1(total.g/Number(n))} g de gordura</> : 'Confira o nome, os ingredientes, o rendimento e o número inteiro de porções.'}</p>
    <button type="button" className="botao largo" disabled={!r || !!q.trim()} onClick={salvar}>Salvar receita</button>
  </>;
}
