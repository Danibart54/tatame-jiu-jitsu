// Sombra, Acerte o contato, Três segundos antes e Onde está o peso?: ler a posição, o movimento e os apoios.
// O boneco gira com o dedo; toda resposta tem botão.
import { carregarAtlas, nomeContato } from '@tatame/jogos/atlas.js';
import { interpolar } from '@tatame/jogos/boneco.js';
import * as L from '@tatame/jogos/leitura.js';
import { miniatura } from '@tatame/jogos/vista3d.js';
import { base, tecnica } from '@tatame/nucleo/dados.js';
import * as E from '@tatame/nucleo/estado.js';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Tela } from '../casca/Tela';
import { Icone } from '../pecas/Icone';
import { parado, Retorno, TopoJogo, TreinoLivre, useEtapa, Vista } from '../pecas/Jogo';
import { Atalho, Botao, cx, Oculto, Peca } from '../pecas/pecas';

type Tipo = 'sombra' | 'contato' | 'antes' | 'peso';
const NOMES: Record<Tipo, string> = { sombra: 'Sombra', antes: 'Três segundos antes', peso: 'Onde está o peso?', contato: 'Acerte o contato' };
const TEMPO_SOMBRA = 2000, TEMPO_QUADRO = 900, CAMERA = [-26, 22];
type Fim = { acertou: boolean; titulo: string; texto: ReactNode };
type Lance = { x: any; banco: any; fim: Fim | null; fechar: (f: Fim) => void };

let consertos: Promise<any> | null = null;
/** Poses e exercícios dos jogos de leitura e do Congela e conserta. */
export const carregarBanco = () => (consertos ??= fetch('data/bonecos.json').then((r) => { if (!r.ok) throw Error(String(r.status)); return r.json(); }).catch((e) => { consertos = null; throw e; }));

/** Botão de resposta: depois de responder, mostra a certa e a escolhida. */
function Resposta({ certo, escolhida, feito, children, ...p }: { certo: boolean; escolhida: boolean; feito: boolean; children: ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const marca = feito && (certo || escolhida);
  return <button type="button" className={cx('botao discreto', marca && (certo ? 'certo' : 'errado'))} disabled={feito} aria-pressed={escolhida} {...p}>{children}{marca && <span className="marca-resposta"><Icone nome={certo ? 'check' : 'x'} /><Oculto>{certo ? 'certa' : 'sua resposta'}</Oculto></span>}</button>;
}

/** Anda do quadro `de` ao `ate` na vista e devolve como parar. */
function tocar(vista: any, quadros: any[], de: number, ate: number) {
  if (parado() || de === ate) { vista.mostrar(quadros[ate]); return () => {}; }
  let id = 0;
  const comeco = performance.now();
  const passo = (agora: number) => {
    const v = Math.min(ate, de + Math.max(0, agora - comeco) / TEMPO_QUADRO), i = Math.floor(v), u = v - i;
    vista.mostrar(interpolar(quadros[i], quadros[Math.min(ate, i + 1)], u * u * (3 - 2 * u)), { movendo: v < ate });
    if (v < ate) id = requestAnimationFrame(passo);
  };
  passo(comeco);
  return () => cancelAnimationFrame(id);
}

function Sombra({ x, fim, fechar, primeira }: Lance & { primeira: boolean }) {
  const [fase, setFase] = useState<'espera' | 'vendo' | 'sumiu'>(primeira ? 'espera' : 'vendo'), [pos, setPos] = useState(''), [vant, setVant] = useState(''), [viu, setViu] = useState(false), cena = useRef<HTMLDivElement>(null), perguntas = useRef<HTMLDivElement>(null);
  const opcoes = useMemo(() => ({ pose: x.pose, camera: x.camera, rotulo: x.resumo }), [x]);
  useEffect(() => {
    if (fase !== 'vendo' || fim) return;
    miniatura(cena.current!, x.pose, { camera: x.camera, silhueta: true, sombra: false, proporcao: 0.5625, rotulo: 'Silhueta de dois corpos' });
    const t = setTimeout(() => { cena.current?.replaceChildren(); setFase('sumiu'); setViu(true); }, TEMPO_SOMBRA);
    return () => clearTimeout(t);
  }, [fase, !!fim]);
  useEffect(() => { if (viu && document.activeElement === document.body) perguntas.current?.querySelector('button')?.focus({ preventScroll: true }); }, [viu]);
  const responder = (p: string, v: string) => {
    setPos(p); setVant(v);
    if (!p || !v) return;
    const a = p === x.certa, b = v === x.vantagem;
    const igual = ['guarda', 'passagem'].includes(x.posicao.faixa_mapa) ? 'Na guarda os dois têm jogo: quem está por baixo raspa e finaliza, quem está por cima passa.' : 'Ninguém controla ainda: a primeira pegada decide.';
    const motivo = ({ voce: 'Você controla: sua vez de estabilizar e atacar.', parceiro: 'Ele controla: primeiro proteja, depois saia.', igual } as any)[x.vantagem];
    fechar({ acertou: a && b, titulo: a && b ? 'Leitura certa' : a ? 'A posição está certa, a vantagem não' : b ? 'A vantagem está certa, a posição não' : 'Ainda não', texto: <><strong>{x.posicao.nome}.</strong> {x.resumo} {motivo} <a href={`#/posicao/${x.posicao.id}`}>Ver a posição</a></> });
  };
  return <>
    <p className="apoio">A sombra aparece por 2 segundos. Diga que posição é e quem está em vantagem. Você é o azul.</p>
    {fim ? <Vista opcoes={opcoes} /> : <div className="cena"><div className="sombra-cena" ref={cena} data-cena />{fase !== 'vendo' && <Botao alto={fase === 'espera'} tom={fase === 'espera' ? 'acao' : 'leve'} data-ver onClick={() => setFase('vendo')}>{fase === 'espera' ? 'Mostrar a sombra' : 'Ver de novo'}</Botao>}</div>}
    {(viu || fim) && <div ref={perguntas}>
      <h3 id="q-posicao">Que posição é?</h3><div className="respostas" role="group" aria-labelledby="q-posicao">{x.opcoes.map((o: string) => <Resposta key={o} feito={!!fim} certo={o === x.certa} escolhida={o === pos} onClick={() => responder(o, vant)}>{o}</Resposta>)}</div>
      <h3 id="q-vantagem" className="mt-4">Quem está em vantagem?</h3><div className="respostas" role="group" aria-labelledby="q-vantagem">{Object.entries(L.VANTAGENS).map(([k, nome]) => <Resposta key={k} feito={!!fim} certo={k === x.vantagem} escolhida={k === vant} onClick={() => responder(pos, k)}>{nome as string}</Resposta>)}</div></div>}
  </>;
}

function Antes({ x, banco, fim, fechar }: Lance) {
  const t = tecnica(x.tecnica_id), seq = banco.sequencias.find((s: any) => s.tecnica_id === x.tecnica_id), quadros = useMemo(() => seq.quadros.map((q: any) => banco.poses[q.pose]), [x]), inicio = Math.max(0, x.para - 1), camera = seq.camera ?? CAMERA;
  const vista = useRef<any>(null), minis = useRef<HTMLDivElement>(null), [escolha, setEscolha] = useState(-1);
  const opcoes = useMemo(() => ({ pose: quadros[inicio], poses: quadros.slice(inicio, x.ate + 1), camera, rotulo: 'Você de azul e o parceiro de amarelo' }), [x]);
  useEffect(() => { [...minis.current!.querySelectorAll<HTMLElement>('[data-mini]')].forEach((m, i) => miniatura(m, banco.poses[x.opcoes[i].pose], { camera })); }, [x]);
  useEffect(() => (fim ? tocar(vista.current, quadros, x.para, x.ate) : tocar(vista.current, quadros, inicio, x.para)), [!!fim]);
  return <>
    <p className="m-0"><strong>{t.nome}</strong> · passo {x.passo + 1} de {t.passos.length}</p><p className="apoio">O movimento congela. Escolha o que vem agora. Você é o azul.</p>
    <Vista opcoes={opcoes} vista={vista} /><p className="m-0">{t.passos[x.passo]}.</p><h3 id="q-antes" className="mt-3">O que vem agora?</h3>
    <div ref={minis} className="opcoes-pose" role="group" aria-labelledby="q-antes">{x.opcoes.map((o: any, i: number) => { const certo = o.tipo === 'certo', marca = fim && (certo || i === escolha); return (
      <button key={i} type="button" data-opcao={i} disabled={!!fim} className={cx(marca && (certo ? 'certo' : 'errado'))} onClick={() => { setEscolha(i); fechar({ acertou: certo, titulo: certo ? 'Você viu antes' : 'Não é o próximo passo', texto: <>{o.tipo === 'erro' ? `Você escolheu o erro comum. ${t.erro_comum.replace(/\.$/, '')}. ` : o.tipo === 'outra' ? 'Essa pose é de outro momento da luta. ' : ''}<strong>Passo {x.proximo + 1}:</strong> {t.passos[x.proximo]}. <a href={`#/tecnica/${t.id}`}>Ver a técnica</a></> }); }}>
        <span data-mini /><span>Opção {'ABC'[i]}<Oculto>: {banco.poses[o.pose].posicao}</Oculto></span>{marca && <span className="marca-resposta"><Icone nome={certo ? 'check' : 'x'} /><Oculto>{certo ? 'certa' : 'sua resposta'}</Oculto></span>}</button>); })}</div>
  </>;
}

function Peso({ x, banco, fim, fechar }: Lance) {
  const t = tecnica(x.tecnica_id), quadros = useMemo(() => [x.pose, ...(x.depois ?? [])].map((id: string) => banco.poses[id]), [x]), vista = useRef<any>(null), [ponto, setPonto] = useState(''), [some, setSome] = useState(false);
  const opcoes = useMemo(() => ({ pose: quadros[0], poses: quadros, camera: [-10, 17], rotulo: 'Você de azul e o parceiro de amarelo' }), [x]), pontos = useMemo(() => x.pontos.map((p: string) => ({ ponto: p })), [x]), nenhum = useMemo(() => [], []);
  const responder = (p: string) => { if (fim) return; setPonto(p); const ok = p === x.certo; fechar({ acertou: ok, titulo: ok ? 'É aí mesmo' : `O ponto é: ${L.nomePonto(x.certo).toLowerCase()}`, texto: <>{x.porque} <a href={`#/tecnica/${t.id}`}>Ver a técnica</a></> }); };
  useEffect(() => {
    if (!fim || quadros.length === 1) return;
    let pare = () => {};
    const id = setTimeout(() => { setSome(true); pare = tocar(vista.current, quadros, 0, quadros.length - 1); }, 1100);
    return () => { clearTimeout(id); pare(); };
  }, [!!fim]);
  return <><p className="m-0"><strong>{t.nome}</strong></p><p className="apoio">Toque no ponto do corpo. Você é o azul.</p><h3 id="q-peso">{x.pergunta}</h3>
    <Vista opcoes={opcoes} vista={vista} contatos={some ? nenhum : pontos} marcado={fim ? x.pontos.indexOf(x.certo) : -1} aoTocar={(i) => responder(x.pontos[i])} />
    <div className="respostas" role="group" aria-labelledby="q-peso">{x.pontos.map((p: string, i: number) => <Resposta key={p} data-valor={p} feito={!!fim} certo={p === x.certo} escolhida={p === ponto} onClick={() => responder(p)}>{i + 1} · {L.nomePonto(p)}</Resposta>)}</div></>;
}

function Contato({ x, fim, fechar }: Lance) {
  const [n, setN] = useState(-1), opcoes = useMemo(() => ({ pose: x.pose, camera: x.camera, rotulo: x.posicao.nome }), [x]);
  const responder = (i: number) => { if (fim) return; setN(i); const ok = i === x.certo; fechar({ acertou: ok, titulo: ok ? 'É esse mesmo' : `É o ponto ${x.certo + 1}: ${nomeContato(x.contatos[x.certo].ponto).toLowerCase()}`, texto: <>Os outros também trabalham:<ul className="outros-contatos">{x.contatos.map((c: any, k: number) => k !== x.certo && <li key={k}><b>{k + 1}</b> {c.texto}</li>)}</ul><a href={`#/posicao/${x.posicao.id}`}>Ver a posição</a></> }); };
  return <><p className="m-0"><strong>{x.posicao.nome}</strong></p><p className="apoio">Gire o boneco e toque no ponto certo. Você é o azul.</p><h3 id="q-contato">Qual ponto faz isto?</h3><p className="frase-contato">“{x.texto}”</p>
    <Vista opcoes={opcoes} contatos={x.contatos} marcado={fim ? x.certo : -1} aoTocar={responder} />
    <div className="respostas numeros" role="group" aria-labelledby="q-contato">{x.contatos.map((c: any, i: number) => <Resposta key={i} data-valor={i} feito={!!fim} certo={i === x.certo} escolhida={i === n} onClick={() => responder(i)}>{i + 1}<Oculto> · {nomeContato(c.ponto)}</Oculto></Resposta>)}</div></>;
}

const LANCES = { sombra: Sombra, antes: Antes, peso: Peso, contato: Contato } as any;

function Leitura({ tipo }: { tipo: Tipo }) {
  const doAtlas = tipo === 'sombra' || tipo === 'contato', [banco, setBanco] = useState<any>(null), [vez, setVez] = useState(0), [rodada, setRodada] = useState(0), [i, setI] = useState(0), [fins, setFins] = useState<Fim[]>([]), casa = useRef<HTMLDivElement>(null);
  useEffect(() => { let vivo = true; setBanco(null); (doAtlas ? carregarAtlas() : carregarBanco()).then((b: any) => vivo && setBanco(b)).catch(() => vivo && setBanco('erro')); return () => { vivo = false; }; }, [tipo, vez]);
  const lista: any[] = useMemo(() => {
    if (!banco || banco === 'erro') return [];
    const feitos = E.obter().jogos.leitura, agora = Date.now();
    return tipo === 'sombra' ? L.rodadaSombra(banco, base.posicoes, feitos, agora) : tipo === 'contato' ? L.rodadaContato(banco, base.posicoes, feitos, agora) : tipo === 'antes' ? L.rodadaAntes(banco, feitos, agora) : L.rodadaPeso(banco, feitos, agora);
  }, [banco, rodada]);
  const fim = fins[i] ?? null;
  useEtapa(`${rodada} ${i} ${!!fim}`, casa, { seguir: !!fim });
  if (!banco || banco === 'erro') return <Tela estreita><TopoJogo /><h2 className="titulo-tela">{NOMES[tipo]}</h2><p role="status">{banco ? 'Não deu para carregar os bonecos. Confira a internet.' : 'Carregando os bonecos…'}</p>{banco && <Botao tom="contorno" onClick={() => setVez(vez + 1)}>Tentar de novo</Botao>}</Tela>;
  if (!lista.length) return <Tela estreita><TopoJogo /><h2 className="titulo-tela">{NOMES[tipo]}</h2><p className="vazio">Ainda não há poses para este jogo. Atualize o app.</p></Tela>;
  if (i >= lista.length) {
    const certas = fins.filter((f) => f.acertou).length, rever = [...new Map(lista.filter((_, k) => !fins[k].acertou).map((x): [string, string] => (x.tecnica_id ? [`#/tecnica/${x.tecnica_id}`, tecnica(x.tecnica_id).nome] : [`#/posicao/${x.posicao.id}`, x.posicao.nome])))];
    return <Tela estreita><div ref={casa}><TopoJogo onde="Fim da rodada" /><Peca fundo="sol"><h2 className="letreiro mb-2 text-[2.25rem]" tabIndex={-1} data-foco>{certas} de {lista.length} {certas === 1 ? 'certa' : 'certas'}</h2><p className="m-0">O que você errou volta antes nas próximas rodadas.</p></Peca>
      {!!rever.length && <section className="mt-5"><h3>{doAtlas ? 'Rever a posição' : 'Rever o movimento'}</h3><ul className="lista rounded-peca bg-peca px-4">{rever.map(([link, nome]) => <li key={link}><a className="item" href={link}><span className="corpo"><span className="nome">{nome}</span></span><Icone nome="seta" className="size-5 text-apoio" /></a></li>)}</ul></section>}
      <div className="mt-4 flex flex-wrap gap-2"><Botao data-outra onClick={() => { setFins([]); setI(0); setRodada(rodada + 1); }}>Outra rodada</Botao><Atalho tom="leve" href="#/jogar">Voltar a Jogar</Atalho></div><TreinoLivre /></div></Tela>;
  }
  const Lance = LANCES[tipo], x = lista[i];
  return (
    <Tela estreita><div ref={casa} className="jogar leitura"><TopoJogo onde={`${i + 1} de ${lista.length}`} /><h2 className="titulo-tela" tabIndex={-1} data-foco>{NOMES[tipo]}</h2>
      <Lance key={`${rodada}-${i}`} x={x} banco={banco} fim={fim} primeira={!i} fechar={(f: Fim) => { E.registrarLeitura(x.id, f.acertou); setFins([...fins, f]); }} />
      {fim && <><Retorno certo={fim.acertou} titulo={fim.titulo}>{fim.texto}</Retorno><Botao largo alto className="mt-3" data-seguir onClick={() => setI(i + 1)}>{i === lista.length - 1 ? 'Ver resultado' : 'Próximo'}</Botao></>}
    </div></Tela>
  );
}
export const TelaSombra = () => <Leitura key="sombra" tipo="sombra" />;
export const TelaContato = () => <Leitura key="contato" tipo="contato" />;
export const TelaAntes = () => <Leitura key="antes" tipo="antes" />;
export const TelaPeso = () => <Leitura key="peso" tipo="peso" />;
