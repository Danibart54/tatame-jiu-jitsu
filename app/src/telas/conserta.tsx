import {Comparar} from '../pecas/Comparar'
// Congela e conserta: achar a parte errada e arrastar até o lugar. Dedo, botões ou teclado.
import { interpolar } from '@tatame/jogos/boneco.js';
import * as C from '@tatame/jogos/conserta.js';
import { pintarCena } from '@tatame/jogos/vista3d.js';
import { tecnica } from '@tatame/nucleo/dados.js';
import * as E from '@tatame/nucleo/estado.js';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { Tela } from '../casca/Tela';
import { Icone } from '../pecas/Icone';
import { parado, ParaRever, Retorno, TopoJogo, TreinoLivre, useEtapa } from '../pecas/Jogo';
import { Atalho, Botao, Chip, cx, Peca } from '../pecas/pecas';
import type { Props } from './indice';
import { carregarBanco } from './leitura';

const PASSO = 10;
const SETAS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const PARTE: Record<string, string> = { mao: 'braco', cotovelo: 'braco', joelho: 'perna', pe: 'perna' };

function Exercicio({ x, banco, onde, ultimo, fechar, seguir }: { x: any; banco: any; onde: string; ultimo: boolean; fechar: (r: string) => void; seguir: () => void }) {
  const t = tecnica(x.tecnica_id), projetar = useMemo(() => C.projecao(x.vista), [x]), errada = () => C.poseErrada(x, banco.poses);
  const [pose, setPose] = useState<any>(errada), [ativo, setAtivo] = useState<string | null>(null), [mexeu, setMexeu] = useState(false), [tentativas, setTentativas] = useState(0), [resultado, setResultado] = useState<string | null>(null), [recado, setRecado] = useState<ReactNode>(null);
  const corpos = useRef<HTMLCanvasElement>(null), cena = useRef<SVGSVGElement>(null), casa = useRef<HTMLDivElement>(null), puxando = useRef<any>(null), animando = useRef(0), movendo = useRef(true);
  useEffect(() => {
    const [nome, lado] = x.errado.ponto.split('_');
    pintarCena(corpos.current!, pose, { vista: x.vista, destaque: resultado ? [`voce.${lado ? `${PARTE[nome]}_${lado}` : 'tronco'}`] : [], movendo: movendo.current } as any);
  }, [pose, resultado]);
  useEffect(() => () => cancelAnimationFrame(animando.current), []);
  useLayoutEffect(() => { if (resultado) { const b = casa.current!.querySelector<HTMLElement>('[data-seguir]'); b?.focus({ preventScroll: true }); b?.scrollIntoView({ block: 'nearest' }); } }, [resultado]);

  /** Só uma parte está errada: escolher outra devolve a anterior ao lugar em que estava. */
  const escolher = (ponto: string) => { if (resultado) return pose; let p = pose; if (ativo !== ponto) { p = errada(); movendo.current = false; setAtivo(ponto); setMexeu(false); setPose(p); } setRecado(null); return p; };
  const levar = ([px, py]: number[], ponto = ativo, de = pose) => {
    if (!ponto || resultado) return;
    movendo.current = true;
    setPose(C.mover(de, ponto, x.vista, C.desprojetar([Math.max(24, Math.min(616, px)), Math.max(24, Math.min(380, py))], x.vista, C.lugar(de, ponto))));
    setMexeu(true);
  };
  const mexer = ([dx, dy]: [number, number]) => { if (!ativo) return; const p = projetar(C.lugar(pose, ativo)); levar([p[0] + dx * PASSO, p[1] + dy * PASSO]); };
  const naCena = (e: PointerEvent) => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(cena.current!.getScreenCTM()!.inverse()); return [p.x, p.y]; };
  const pegar = (e: PointerEvent) => {
    if (resultado || puxando.current) return;
    e.preventDefault();
    const m = naCena(e), longe = (p: string) => { const l = projetar(C.lugar(pose, p)); return Math.hypot(l[0] - m[0], l[1] - m[1]); };
    // Os alvos de toque se cruzam: vale o ponto mais perto do dedo.
    const ponto = [...x.pontos].sort((a: string, b: string) => longe(a) - longe(b))[0], de = escolher(ponto), p = projetar(C.lugar(de, ponto));
    puxando.current = { id: e.pointerId, folga: [p[0] - m[0], p[1] - m[1]], ponto };
    cena.current!.setPointerCapture(e.pointerId);
  };
  const arrastar = (e: PointerEvent) => { const q = puxando.current; if (q?.id !== e.pointerId || resultado) return; const m = naCena(e); levar([m[0] + q.folga[0], m[1] + q.folga[1]], q.ponto); };
  const soltar = (e: PointerEvent) => { if (puxando.current?.id === e.pointerId) puxando.current = null; };
  const tecla = (e: KeyboardEvent) => {
    const n = Number(e.key);
    if (!resultado && n >= 1 && n <= x.pontos.length) { escolher(x.pontos[n - 1]); return; }
    if (!SETAS[e.key] || !ativo || resultado) return;
    e.preventDefault(); mexer(SETAS[e.key]);
  };
  const encerrar = (r: string) => {
    const certa = banco.poses[x.pose], de = pose, acertou = r !== 'viu', inicio = performance.now(), tempo = acertou ? 350 : 1100;
    setResultado(r); fechar(r);
    setRecado(<Retorno certo={acertou} titulo={acertou ? 'Consertou' : 'O certo é assim'}>{x.porque} <a href={`#/tecnica/${x.tecnica_id}`}>Ver a técnica</a></Retorno>);
    if (parado()) { movendo.current = false; setPose(certa); return; }
    const quadro = (agora: number) => { const u = Math.min(1, Math.max(0, (agora - inicio) / tempo)); movendo.current = u < 1; setPose(interpolar(de, certa, u * u * (3 - 2 * u))); if (u < 1) animando.current = requestAnimationFrame(quadro); };
    quadro(inicio);
  };
  const conferir = () => {
    const r: any = C.conferir(pose, x, banco.poses, mexeu ? ativo : null);
    if (r.tipo === 'nada') return;
    if (r.tipo === 'certo') { encerrar(tentativas ? 'tentou' : 'direto'); return; }
    const feitas = tentativas + 1, faltam = C.TENTATIVAS - feitas, outra = r.tipo === 'outra';
    setTentativas(feitas);
    if (!faltam) { encerrar('viu'); return; }
    if (outra) { movendo.current = false; setPose(errada()); setAtivo(null); setMexeu(false); }
    setRecado(<Retorno certo={false} titulo={outra ? 'Essa parte já estava certa' : 'É essa parte, mas ainda não chegou'}>{outra ? `Ela voltou para o lugar. Neste passo: ${t.passos[x.passo]}.` : `Leve mais ${r.rumo || 'um pouco'}.`} {faltam === 1 ? 'Falta 1 tentativa.' : `Faltam ${faltam} tentativas.`}</Retorno>);
  };
  return (
    <div ref={casa} className="jogar conserta"><TopoJogo onde={onde} />
      <h2 className="titulo-tela" tabIndex={-1} data-foco>Congela e conserta</h2>
      <p className="m-0"><strong>{t.nome}</strong> · passo {x.passo + 1} de {t.passos.length}{x.vista === 'cima' && ' · vista de cima'}</p>
      <p className="apoio" id="ajuda-conserta">Uma parte do seu corpo (azul) está no lugar errado. Ache qual é e arraste até o certo.</p>
      <div className="cena-conserta"><canvas ref={corpos} aria-hidden="true" data-corpos />
        <svg ref={cena} viewBox="0 0 640 404" tabIndex={0} role="application" aria-label="Bonecos: use as setas para mover a parte escolhida" aria-describedby="ajuda-conserta" data-cena onKeyDown={tecla} onPointerMove={arrastar} onPointerUp={soltar} onPointerCancel={soltar} onLostPointerCapture={soltar}>
          {!resultado && <g data-pontos onPointerDown={pegar}>{x.pontos.map((p: string, i: number) => <g key={p} className={cx('ponto', p === ativo && 'ativo')} data-ponto={p} transform={`translate(${projetar(C.lugar(pose, p)).map((v: number) => v.toFixed(1)).join(' ')})`}><circle className="toque" r="42" /><circle className="marca" r="17" /><text textAnchor="middle" dy="7">{i + 1}</text></g>)}</g>}
        </svg></div>
      <div className="chips" role="group" aria-label="Parte do corpo">{x.pontos.map((p: string, i: number) => <Chip key={p} data-escolher={p} marcado={p === ativo} disabled={!!resultado} onClick={() => escolher(p)}>{i + 1} · {(C.PONTOS as any)[p]}</Chip>)}</div>
      <div className="ajuste" role="group" aria-label="Mover a parte escolhida">{[['ArrowLeft', '180deg', 'esquerda'], ['ArrowUp', '-90deg', 'cima'], ['ArrowDown', '90deg', 'baixo'], ['ArrowRight', '0deg', 'direita']].map(([k, giro, nome]) => <Botao key={k} tom="leve" data-seta={k} aria-label={`Mover para ${nome}`} disabled={!!resultado || !ativo} onClick={() => mexer(SETAS[k])}><span style={{ transform: `rotate(${giro})` }}><Icone nome="seta" grosso={3} /></span></Botao>)}</div>
      <div data-retorno role="status">{recado}</div>
      <div className="mt-3 flex flex-wrap gap-2" data-acoes>{resultado ? <Botao largo alto data-seguir onClick={seguir}>{ultimo ? 'Ver resultado' : 'Próximo'}</Botao>
        : <><Botao alto data-conferir disabled={!mexeu} onClick={conferir}>Conferir</Botao>{!!tentativas && <Botao tom="texto" data-mostrar onClick={() => encerrar('viu')}>Mostrar o certo</Botao>}</>}</div>
    </div>
  );
}

export default function Conserta({ param = '' }: Props) {
  const [banco, setBanco] = useState<any>(null), [vez, setVez] = useState(0), [rodada, setRodada] = useState(0), [i, setI] = useState(0), [resultados, setResultados] = useState<string[]>([]), casa = useRef<HTMLDivElement>(null);
  useEffect(() => { let vivo = true; setBanco(null); carregarBanco().then((b) => vivo && setBanco(b)).catch(() => vivo && setBanco('erro')); return () => { vivo = false; }; }, [vez]);
  const pronto = banco && banco !== 'erro', lista: any[] = useMemo(() => (pronto ? C.montarRodada(banco.consertos ?? [], E.obter().jogos.consertos, Date.now(), param) : []), [banco, rodada, param]);
  useEtapa(`${rodada} ${i}`, casa);
  if (!pronto) return <Tela estreita><TopoJogo /><h2 className="titulo-tela">Congela e conserta</h2><p role="status">{banco ? 'Não deu para carregar os bonecos. Confira a internet.' : 'Carregando os bonecos…'}</p>{banco && <Botao tom="contorno" onClick={() => setVez(vez + 1)}>Tentar de novo</Botao>}</Tela>;
  if (!lista.length) return <Tela estreita><TopoJogo /><h2 className="titulo-tela">Congela e conserta</h2><p className="vazio">Esta técnica ainda não tem exercício.</p><Comparar/></Tela>;
  if (i >= lista.length) {
    const n = (r: string) => resultados.filter((x) => x === r).length, feitos: any = E.obter().jogos.consertos, certos = banco.consertos.filter((x: any) => ['direto', 'tentou'].includes(feitos[x.id]?.resultado)).length;
    return <Tela estreita><div ref={casa}><TopoJogo onde="Fim da rodada" /><Peca fundo="sol"><h2 className="letreiro mb-2 text-[2.25rem]" tabIndex={-1} data-foco>{n('direto') + n('tentou')} de {lista.length} consertados</h2><p className="m-0">{n('direto')} de primeira. No total, você já consertou {certos} de {banco.consertos.length}.</p></Peca>
      <ParaRever titulo="Rever o movimento" ids={[...new Set<string>(lista.filter((_, k) => resultados[k] === 'viu').map((x) => x.tecnica_id))]} />
      <div className="mt-4 flex flex-wrap gap-2"><Botao data-outra onClick={() => { setI(0); setResultados([]); setRodada(rodada + 1); }}>Outra rodada</Botao><Atalho tom="leve" href="#/jogar">Voltar a Jogar</Atalho></div><TreinoLivre /></div></Tela>;
  }
  return <Tela estreita><div ref={casa}><Exercicio key={`${rodada}-${i}`} x={lista[i]} banco={banco} onde={`${i + 1} de ${lista.length}`} ultimo={i === lista.length - 1} fechar={(r) => { E.registrarConserto(lista[i].id, r); setResultados([...resultados, r]); }} seguir={() => setI(i + 1)} /><Comparar/><Biblioteca banco={banco}/></div></Tela>;
}
function Biblioteca({banco}:{banco:any}){
const [id,escolher]=useState(''),[aberta,abrir]=useState(false)
const antes=useRef<HTMLCanvasElement>(null),depois=useRef<HTMLCanvasElement>(null)
const x=banco.consertos.find((c:any)=>c.id===id)??banco.consertos[0]
useEffect(()=>{if(!aberta||!x)return
pintarCena(antes.current!,C.poseErrada(x,banco.poses),{vista:x.vista})
pintarCena(depois.current!,banco.poses[x.pose],{vista:x.vista})
},[aberta,x,banco])
if(!x)return null
return <details className="mt-6" onToggle={e=>abrir(e.currentTarget.open)}><summary>Biblioteca de erros · comparar posições</summary>
<select className="w-full" aria-label="Escolher correção" value={x.id} onChange={ev=>escolher(ev.target.value)}>{banco.consertos.map((c:any)=><option key={c.id} value={c.id}>{tecnica(c.tecnica_id)?.nome} · passo {c.passo+1} · {C.PONTOS[c.errado.ponto as keyof typeof C.PONTOS]}</option>)}</select>
<div className="grid gap-2 sm:grid-cols-2">{[antes,depois].map((ref,i)=><figure key={i} className="m-0"><figcaption>{i?'Correção':'Erro'}</figcaption><canvas ref={ref} className="w-full aspect-[8/5]" /></figure>)}</div><p>{x.porque}</p></details>}
