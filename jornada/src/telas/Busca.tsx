// Um campo só para os três apps. A técnica abre no Tatame; a comida dá para registrar aqui mesmo.
import { useDeferredValue, useMemo, useState } from 'react';
import { buscar as buscarTecnicas, buscarGuias } from '../../../public/js/nucleo/dados.js';
import { dataCurta, hoje } from '../../../public/js/nucleo/datas.js';
import * as E from '../../../prato/src/nucleo/estado.ts';
import { lerNumero, n0, n1 } from '../../../prato/src/nucleo/util.ts';
import { Icone } from '../../../prato/src/pecas/base.tsx';
import { abrirFolha, fecharFolha, toast, useRegistros } from '../../../prato/src/pecas/loja.ts';
import { buscar as buscarComidas, calcular, emMedida, item } from '../../../prato/src/regras/alimentos.ts';
import { refeicaoDaHora } from '../../../prato/src/regras/conversa.ts';
import type { Alimento, RefeicaoId } from '../../../prato/src/tipos.ts';
import { AmostraFio } from '../pecas/Tranca.tsx';
import { ATALHOS, procurar, type Comida, type Link } from '../regras/busca.ts';
import * as T from '../tatame.ts';

function Registrar({ a }: { a: Alimento }) {
  const [qt, setQt] = useState(String(a.d ?? 100)), [refeicao, setRefeicao] = useState<RefeicaoId>(refeicaoDaHora(new Date().getHours() + new Date().getMinutes() / 60)), g = lerNumero(qt), x = calcular(a, g > 0 ? g : 0), medida = emMedida(a, g);
  return <form data-registrar-comida onSubmit={(e) => {
    e.preventDefault();
    if (!(g > 0) || g > 5000) { toast('Escreva uma quantidade entre 1 e 5.000 gramas.'); return; }
    fecharFolha();
    const [id] = E.guardarVarios('comidas', [{ ...item(a, g), data: hoje(), refeicao, origem: 'busca', estimada: false }]);
    if (id) toast(`${a.n}: ${n0(x.kcal)} kcal em ${E.nomeRefeicao(refeicao).toLowerCase()}.`, { texto: 'Desfazer', fazer: () => E.excluir('comidas', id) });
  }}>
    <label className="campo" htmlFor="gramas">Gramas{medida && ` (${medida})`}</label><input id="gramas" inputMode="decimal" value={qt} autoFocus onFocus={(e) => e.target.select()} onChange={(e) => setQt(e.target.value)} />
    <fieldset className="mt-4"><legend>Refeição de hoje</legend><div className="chips">{E.REFEICOES.map(([id, nome]) => <button key={id} type="button" className="chip" aria-pressed={id === refeicao} onClick={() => setRefeicao(id)}>{nome}</button>)}</div></fieldset>
    <p role="status"><strong>{n0(x.kcal)} kcal</strong>, {n1(x.p)} g de proteína, {n1(x.c)} g de carboidrato e {n1(x.g)} g de gordura.</p>
    <button className="botao largo">Comi isto</button></form>;
}
const LinkDe = ({ x }: { x: Link }) => <li><a className="item" href={x.href}>{x.app === 'jornada' ? <Icone n="evolucao" /> : <AmostraFio fio={x.app} />}<span className="corpo"><strong>{x.nome}</strong><span className="apoio">{x.meta}</span></span><Icone n="seta" /></a></li>;
const ComidaDe = ({ c: { alimento: a, ultima, vezes } }: { c: Comida }) => { const g = a.d ?? 100, x = calcular(a, g); return <li><button type="button" className="item" data-comida={a.id} onClick={() => abrirFolha(a.n, <Registrar a={a} />)}><AmostraFio fio="prato" /><span className="corpo"><strong>{a.n}</strong><span className="apoio">{n0(g)} g: {n0(x.kcal)} kcal, {n1(x.p)} g de proteína{ultima && ` · ${vezes === 1 ? 'comeu 1 vez' : `comeu ${vezes} vezes`}, a última ${ultima === hoje() ? 'hoje' : `em ${dataCurta(ultima)}`}`}</span></span><Icone n="mais" /></button></li>; };

let lembrado = ''; // volta com o que estava escrito quando a pessoa abre um resultado e retorna
export default function Busca() {
  useRegistros();
  const [texto, setTexto] = useState(lembrado), q = useDeferredValue(texto), diario = E.lista('comidas');
  lembrado = texto;
  const r = useMemo(() => procurar(q, { tecnicas: buscarTecnicas, guias: buscarGuias, comidas: buscarComidas, diario, feita: T.feita }), [q, diario.length]), total = r.telas.length + r.tecnicas.length + r.comidas.length;
  const grupo = (id: string, nome: string, l: React.ReactNode[]) => l.length > 0 && <section className="cartao" aria-labelledby={`t-${id}`} data-grupo={id}><h3 id={`t-${id}`}>{nome}</h3><ul className="lista">{l}</ul></section>;
  return <>
    <section className="palco" aria-labelledby="titulo"><div className="palco-dentro"><h2 className="titulo-tela" id="titulo" tabIndex={-1}>Buscar</h2>
      <div className="campo-busca"><Icone n="busca" /><input type="search" aria-label="Buscar técnica, comida ou tela" placeholder="Armlock, arroz, backup…" value={texto} maxLength={200} autoComplete="off" onChange={(e) => setTexto(e.target.value)} /></div>
      <p className="palco-frase" role="status">{texto.trim().length < 2 ? 'Técnicas, comidas e telas dos três apps.' : r.nada ? 'Nada com esse nome.' : total === 1 ? '1 resultado' : `${total} resultados`}</p></div></section>
    {texto.trim().length < 2 && grupo('atalhos', 'Atalhos', ATALHOS.map((x) => <LinkDe key={x.href} x={x} />))}
    {grupo('telas', 'Telas', r.telas.map((x) => <LinkDe key={x.app + x.href} x={x} />))}
    {grupo('tecnicas', 'Jiu-jitsu', r.tecnicas.map((x) => <LinkDe key={x.href} x={x} />))}
    {grupo('comidas', 'Comidas', r.comidas.map((c) => <ComidaDe key={c.alimento.id} c={c} />))}
    {r.nada && <section className="cartao"><h3>Tente de outro jeito</h3><p>Use o nome da técnica ou do alimento. Para uma frase inteira, pergunte ao professor ou anote a comida no Prato.</p><div className="linha"><a className="botao secundario" href="/#/professor">Professor do Tatame</a><a className="botao secundario" href="/prato/#/conversa">Anotar no Prato</a></div></section>}
  </>;
}
