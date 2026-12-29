// Cena a cena: o boneco faz a técnica, o parceiro reage e você escolhe o próximo golpe.
// A escolha certa continua do lugar em que os corpos estão. Treino livre: não conta para meta nem sequências.
import { carregarBonecos } from '@tatame/jogos/acervo.js';
import { DECISOES, inicioDaCena, opcoes, podeSerCena, resumo, rota, roteiro, somar } from '@tatame/jogos/cena.js';
import { interpolar } from '@tatame/jogos/emenda.js';
import { miniatura, montarVista } from '@tatame/jogos/vista3d.js';
import { base, posicaoDoTexto, serveNoFoco, tecnica } from '@tatame/nucleo/dados.js';
import { hoje } from '@tatame/nucleo/datas.js';
import * as E from '@tatame/nucleo/estado.js';
import { estudar } from '@tatame/nucleo/sessao.js';
import { semear } from '@tatame/nucleo/sorteio.js';
import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, type ReactNode } from 'react';
import { irPara } from '../base/rota';
import { Tela } from '../casca/Tela';
import { Desenho } from '../pecas/Desenho';
import { Icone } from '../pecas/Icone';
import { parado } from '../pecas/Jogo';
import { Botao, Cabeca, cx, Peca, Ponta } from '../pecas/pecas';

const PASSO = 1250, EMENDA = 1100, ESPERA = 6000;
const FIRME = 400; // o painel troca sozinho: o toque que já vinha descendo não pode virar resposta
const minuscula = (s: string) => { const x = String(s ?? '').replace(/\.$/, ''); return x.charAt(0).toLowerCase() + x.slice(1); };
const frase = (s: string) => `${String(s ?? '').replace(/\.$/, '')}.`;
const nome = (id: string) => tecnica(id)?.nome ?? '';
const serve: any = (t: any) => serveNoFoco(t, E.obter().config.foco);

type Fase = 'carregando' | 'tecnica' | 'escolha' | 'certa' | 'fim';
/** `n`: técnica em cena. `tempo`: ponto da luta em que os corpos estão. `texto`: sem boneco, a cena segue escrita. */
type Jogo = { rota: string[]; n: number; fase: Fase; elos: any[]; opcoes: any[] | null; fora: string[]; vistas: string[]; erro: any; quase: boolean; filme: any[]; lista: any[]; texto: boolean; partida: any; recordeAntes: number; semente: number; tempo: number };
let guardado: Jogo | null = null; // voltar à tela no meio da luta retoma a mesma cena

const inicioDo = (g: Jogo, n: number) => g.lista.findIndex((x) => x.trecho === n);
const fimDo = (g: Jogo, n: number) => g.lista.findLastIndex((x) => x.trecho === n);
const posesDo = (g: Jogo, n: number) => g.lista.filter((x) => x.trecho === n).map((x) => x.pose);
const ultima = (g: Jogo) => g.n === g.rota.length - 1;
const dados = (id: string) => carregarBonecos(tecnica(id).bloco).then((b: any) => { const seq = b.sequencias.find((s: any) => s.tecnica_id === id); if (!seq) throw Error('Sem boneco'); return { id, seq, poses: b.poses }; });
const noPrazo = (p: Promise<any>) => Promise.race([p, new Promise((_, erro) => { setTimeout(() => erro(Error('Demorou')), ESPERA); })]);

/** O palco: leva os corpos de um ponto a outro da luta. */
function criarPalco(g: Jogo, casa: HTMLElement) {
  const perto0 = g.lista[Math.min(g.lista.length - 1, Math.round(g.tempo))];
  const vista: any = montarVista(casa, { pose: perto0.pose, poses: posesDo(g, perto0.trecho), camera: perto0.camera, proporcao: 0.56, angulos: false, rotulo: 'A luta: você de azul, o parceiro de amarelo' });
  let trecho = perto0.trecho, animacao = 0;
  const trajetoria = {};
  const parar = () => { cancelAnimationFrame(animacao); animacao = 0; };
  /** Desenha o ponto v. Ao cruzar para outra técnica, a câmera vai junto; no corte, a imagem troca no meio. */
  const mostrar = (v: number, movendo = false) => {
    const l = g.lista;
    g.tempo = Math.max(0, Math.min(l.length - 1, v));
    const i = Math.floor(g.tempo), j = Math.min(l.length - 1, i + 1), u = g.tempo - i, corte = l[j].entrada === 'corte', perto = l[Math.round(g.tempo)], em = u && !corte ? l[j] : perto;
    if (em.trecho !== trecho) { trecho = em.trecho; vista.cena(posesDo(g, em.trecho), em.camera, { suave: movendo && !corte && !parado(), ms: EMENDA }); }
    casa.style.opacity = u && corte && movendo ? String(Math.abs(u - 0.5) * 2) : '';
    vista.mostrar(!u ? l[i].pose : corte ? perto.pose : interpolar(l[i].pose, l[j].pose, u * u * u * (10 + u * (6 * u - 15)), trajetoria), { destaque: l[i].trecho === l[j].trecho ? perto.destaque : [], movendo });
    return perto;
  };
  /** Anda do ponto atual até `ate`. aCada recebe o quadro mais perto; aoFim só roda se chegar lá. */
  const tocar = (ate: number, aCada: (x: any) => void = () => {}, aoFim = () => {}) => {
    parar();
    if (parado()) { aCada(mostrar(ate)); aoFim(); return; }
    let antes = performance.now();
    const quadro = (agora: number) => {
      if (!casa.isConnected) return;
      const j = Math.min(g.lista.length - 1, Math.floor(g.tempo) + 1), v = Math.min(ate, g.tempo + Math.min(80, Math.max(0, agora - antes)) / (g.lista[j].entrada === 'passo' ? PASSO : EMENDA));
      antes = agora;
      if (v >= ate) { animacao = 0; aCada(mostrar(ate)); aoFim(); return; }
      aCada(mostrar(v, true));
      animacao = requestAnimationFrame(quadro);
    };
    animacao = requestAnimationFrame(quadro);
  };
  return { mostrar, tocar, parar, andando: () => !!animacao };
}
type Palco = ReturnType<typeof criarPalco>;

const Fala = ({ rotulo, par, children }: { rotulo: string; par?: boolean; children: ReactNode }) => <h3 className={cx('fala', par && 'par')} tabIndex={-1} data-fala><small>{rotulo}</small>{children}</h3>;

/** A técnica em cena anda até o parceiro reagir; a última vai até o fim. */
function CenaTecnica({ g, palco, seguir, tentar }: { g: Jogo; palco: Palco | null; seguir: () => void; tentar: () => void }) {
  const t = tecnica(g.rota[g.n]), quieto = parado(), fim = ultima(g), texto = useRef<HTMLParagraphElement>(null), andar = useRef<HTMLButtonElement>(null), botao = useRef<HTMLButtonElement>(null);
  const passo = (x: any) => { const s = frase(t.passos[x.passo]); if (texto.current && texto.current.textContent !== s) texto.current.textContent = s; };
  const rodar = () => { andar.current!.textContent = 'Pausar'; palco!.tocar(fimDo(g, g.n), passo, fim ? () => { andar.current!.disabled = true; botao.current!.classList.remove('secundario'); } : seguir); };
  useEffect(() => {
    if (g.texto || !palco) return;
    passo(palco.mostrar(Math.max(g.tempo, inicioDo(g, g.n))));
    if (!quieto) rodar();
    return palco.parar;
  }, [palco, g.n]);
  const tocarOuPausar = () => {
    if (quieto) { if (g.tempo >= fimDo(g, g.n)) seguir(); else passo(palco!.mostrar(g.tempo + 1)); return; }
    if (palco!.andando()) { palco!.parar(); passo(palco!.mostrar(g.tempo)); andar.current!.textContent = 'Continuar'; } else rodar();
  };
  return <>
    <Fala rotulo="Você faz">{t.nome}</Fala>
    {g.texto ? <ol className="passos-cena">{t.passos.map((x: string) => <li key={x}>{frase(x)}</li>)}</ol> : <p ref={texto} className="mov-texto" role="status" />}
    <div className="mov-acoes">{!g.texto && <button ref={andar} type="button" className="botao secundario" data-andar onClick={tocarOuPausar}>{quieto ? 'Próximo passo' : 'Pausar'}</button>}
      <button ref={botao} type="button" className={cx('botao', !(g.texto || quieto) && 'secundario')} data-seguir onClick={seguir}>{fim ? 'Ver o resultado' : 'Ir para a reação'}</button></div>
    {g.texto && <><p className="apoio">O boneco não carregou. A luta segue por escrito.</p><Botao tom="leve" data-tentar onClick={tentar}>Tentar o boneco de novo</Botao></>}
  </>;
}

function Erro({ o, certa }: { o: any; certa: any }) {
  const x = tecnica(o.id);
  if (o.tipo === 'outra') return <div className="explicacao quase"><h4 className="tit" tabIndex={-1}><Icone nome="elos" />Também sai daqui</h4>{x.nome} começa nesta posição, e a ficha a usa quando ele {frase(minuscula(o.reacao))} Não conta como erro, mas também não é a resposta para o que ele fez agora.</div>;
  return <div className="explicacao errou"><h4 className="tit" tabIndex={-1}><Icone nome="x" grosso={3.4} />Não encaixa aqui</h4><div className="por-que"><Desenho pos={(posicaoDoTexto(x.posicao_partida) as any)?.id} /><span>{x.nome} {o.doParceiro ? 'é golpe de quem está do outro lado' : 'começa em outra posição'}: {x.posicao_partida}. Agora a posição é: {certa.posicao_partida}.</span></div></div>;
}

function Escolha({ g, escolher }: { g: Jogo; escolher: (o: any) => void }) {
  const t = tecnica(g.rota[g.n]), pronto = useMemo(() => performance.now() + FIRME, [g.n, g.fora.length]);
  return <>
    <Fala rotulo={`Decisão ${g.n + 1} de ${g.rota.length - 1} · O parceiro reage`} par>{frase(t.reacao_parceiro)}</Fala>
    {g.erro && <Erro o={g.erro} certa={tecnica(g.rota[g.n + 1])} />}
    <p className="apoio" id="o-que-fazer">{g.erro ? 'Escolha de novo.' : 'E agora, o que você faz?'}</p>
    <div className="alternativas" role="group" aria-labelledby="o-que-fazer">{g.opcoes!.filter((o) => !g.fora.includes(o.id)).map((o) => <button key={o.id} type="button" className="alternativa" data-op={o.id} onClick={(e) => { if (!e.detail || performance.now() > pronto) escolher(o); }}><span>{nome(o.id)}</span></button>)}</div>
  </>;
}

function Fim({ g, palco, outra, sair }: { g: Jogo; palco: Palco | null; outra: () => void; sair: () => void }) {
  const r: any = resumo(g.elos), v = r.virada, d = r.comDica.length, novo = g.partida.acertos > g.recordeAntes, treino = v ?? g.elos[0], a = tecnica(treino.de), b = tecnica(treino.certa);
  const cuidado = [...new Set([a.seguranca, b.seguranca].filter(Boolean))].map(frase as any).join(' '), tira = useRef<HTMLOListElement>(null), rever = useRef<HTMLButtonElement>(null), ultimo = g.lista.length - 1;
  const marcar = (x: any) => [...tira.current!.querySelectorAll('button')].forEach((k, i) => { if (i === x.trecho) k.setAttribute('aria-current', 'step'); else k.removeAttribute('aria-current'); });
  useEffect(() => { if (!g.texto) [...tira.current!.querySelectorAll<HTMLElement>('button > span')].forEach((k, i) => { const poses = posesDo(g, i); miniatura(k, poses[0], { camera: g.filme[i].camera, proporcao: 0.72, poses }); }); return palco?.parar; }, []);
  const tocar = () => {
    const p = palco!, dizer = (s: string) => { rever.current!.textContent = s; };
    if (parado()) { marcar(p.mostrar(g.tempo >= ultimo ? 0 : g.tempo + 1)); dizer(g.tempo >= ultimo ? 'Rever a luta' : 'Próximo quadro'); return; }
    if (p.andando()) { p.parar(); p.mostrar(g.tempo); dizer('Continuar'); return; }
    if (g.tempo >= ultimo) p.mostrar(0);
    dizer('Pausar');
    p.tocar(ultimo, marcar, () => dizer('Rever a luta'));
  };
  const revisar = (id: string) => { sair(); estudar('avulsa', { tecnicaId: id }, irPara); };
  return <>
    <section className="resultado" tabIndex={-1} data-fala aria-label="Resultado da luta"><div className="placar digito text-[6rem]">{r.deCara}<span className="text-[.5em] opacity-70">/{g.elos.length}</span></div>
      <div className="frase"><p><strong>De primeira{novo && ' · novo recorde'}</strong></p><p className="apoio">{v ? 'Em outro dia, a luta volta para onde você travou.' : 'A luta seguiu do começo ao fim.'}{!!d && ` Em ${d === 1 ? 'uma cena' : `${d} cenas`}, você leu a posição, mas só respondeu à reação dele depois da dica.`}</p></div></section>
    <div className="grid grid-cols-2 gap-2">{g.texto ? <Botao tom="contorno" data-revisar={treino.de} onClick={() => revisar(treino.de)}>Abrir {nome(treino.de)}</Botao> : <button ref={rever} type="button" className="botao" data-rever onClick={tocar}>Rever a luta</button>}<Botao tom={g.texto ? 'acao' : 'contorno'} data-outra onClick={outra}>Outra luta</Botao></div>
    {v && <div className="explicacao errou"><h4 className="tit">Onde o rumo mudou</h4>{r.erros.length === 1 ? 'Uma escolha mudou o rumo: ' : `${r.erros.length} escolhas mudaram o rumo. Comece pela primeira: `}em {nome(v.de)}, quando ele {minuscula(tecnica(v.de).reacao_parceiro)}. Ali, uma boa resposta é <strong>{nome(v.certa)}</strong>.</div>}
    <div className="explicacao"><h4 className="tit">Para o próximo treino</h4>Combine com o parceiro: você faz {a.nome}, ele {minuscula(a.reacao_parceiro)} e você responde com {b.nome}. Comecem nesta posição: {a.posicao_partida}. Repitam três vezes, devagar.{cuidado && <><br /><strong>Cuidado:</strong> {cuidado}</>}</div>
    {!g.texto && <ol ref={tira} className="mov-tira" aria-label="As técnicas da luta">{g.filme.map((x, i) => <li key={i}><button type="button" data-ir={i} aria-label={`${i + 1}: ${nome(x.id)}`} onClick={() => { palco!.parar(); rever.current!.textContent = 'Rever a luta'; marcar(palco!.mostrar(inicioDo(g, i))); }}><span /><b aria-hidden="true">{i + 1}</b></button></li>)}</ol>}
    <ol className="lista cadeia-elos">{g.elos.map((l, i) => <li key={i} className="item"><span className={cx('marca-txt', l.acertou ? 'ok' : 'nao')}><Icone nome={l.acertou ? 'check' : 'x'} /></span><span className="corpo"><span className="nome">{nome(l.de)} → {nome(l.certa)}</span>{l.acertou ? l.quase && <><br /><span className="meta">Depois da dica</span></> : <><br /><span className="meta">Você escolheu {nome(l.escolhida)}</span></>}</span></li>)}</ol>
    {v && !g.texto && <Botao tom="leve" data-revisar={v.de} onClick={() => revisar(v.de)}>Estudar {nome(v.de)}</Botao>}
    <p className="apoio mov-origem">Os bonecos são esquemas tirados dos passos das fichas. No detalhe, vale o vídeo da aula.</p>
  </>;
}

function Inicio({ comecar }: { comecar: (id: string) => void }) {
  const comeco: any = useMemo(() => inicioDaCena(E.obter(), base.tecnicas, hoje(), { serve, fracos: E.elosFracos(), partidas: E.obter().cadeia.partidas } as any), []), fracos: any[] = E.elosFracos().filter((l: any) => podeSerCena(tecnica(l.de))).slice(0, 5), recorde = E.recordeCadeia();
  return (
    <Tela estreita><Cabeca titulo="Cena a cena" voltar={['#/jogar', 'Jogar']}><p>Você é o boneco azul e faz uma técnica no parceiro amarelo. A cena para, o texto diz como ele reagiu e você escolhe o que fazer. Se encaixar, a luta continua dali. Se não, você vê o motivo e escolhe de novo.</p></Cabeca>
      <div className="grid gap-4">
        <Peca fundo="placa">{comeco ? <><h3 className="letreiro mb-2 text-[1.75rem]">{nome(comeco.id)}</h3><p>{comeco.motivo}</p><Botao tom="sol" largo alto data-comecar={comeco.id} onClick={() => comecar(comeco.id)}>Começar a luta</Botao></> : <p className="m-0">Nenhuma técnica do seu foco de treino tem cena ainda. Mude o foco em Estudar.</p>}
          <p className="mt-3 mb-0 text-sm">No resultado, só vale a primeira escolha de cada cena.</p></Peca>
        {!!recorde && <div className="flex items-center gap-4 rounded-peca bg-peca p-4"><Ponta graus={recorde} total={DECISOES} rotulo={`Recorde: ${recorde} de ${DECISOES} seguidas`} /><span className="digito pt-1 text-4xl" aria-hidden="true">{recorde}<span className="text-[.55em]">/{DECISOES}</span></span><span className="apoio">seu recorde seguido</span></div>}
        {!!fracos.length && <Peca titulo="Onde você travou"><p className="apoio">Toque para começar uma luta por essa cena.</p><ul className="lista">{fracos.map((l) => <li key={l.de}><button type="button" className="item" data-comecar={l.de} onClick={() => comecar(l.de)}><span className="corpo"><span className="nome">{nome(l.de)}</span><br /><span className="meta">Quando ele {minuscula(tecnica(l.de).reacao_parceiro)}</span></span><Icone nome="seta" className="size-5" /></button></li>)}</ul></Peca>}
        <p className="apoio m-0">Os bonecos são esquemas tirados dos passos das fichas. No detalhe, vale o vídeo da aula. Treino livre: não conta para a meta do dia nem para a sequência.</p>
      </div></Tela>
  );
}

export default function Cadeia() {
  const [, refazer] = useReducer((n: number) => n + 1, 0), casa = useRef<HTMLDivElement>(null), painel = useRef<HTMLDivElement>(null), cena = useRef<HTMLElement>(null), palco = useRef<Palco | null>(null), g = guardado;
  const montar = () => { if (!g || g.texto || !casa.current || palco.current) return; const dentro = document.createElement('div'); casa.current.replaceChildren(dentro); palco.current = criarPalco(g, dentro); };
  const guardar = () => { if (g && !g.partida && g.elos.length) g.partida = E.registrarCadeia({ inicio: g.rota[0], elos: g.elos } as any); };
  /** Traz os bonecos da técnica em cena e da seguinte: é ela que diz em que quadro o parceiro reage. */
  useEffect(() => {
    if (!g || g.fase !== 'carregando') return;
    let vivo = true;
    const pronto = () => { if (vivo && guardado === g) { g.fase = 'tecnica'; refazer(); } };
    if (g.texto) { pronto(); return; }
    noPrazo(Promise.all(g.rota.slice(g.filme.length, g.n + 2).map(dados))).then((novos: any[]) => {
      if (!vivo || guardado !== g) return;
      for (const d of novos) g.filme = somar(g.filme, d);
      g.lista = roteiro(g.filme); g.tempo = inicioDo(g, g.n);
      montar();
      // O resto vem enquanto você joga.
      g.rota.slice(g.n + 2).reduce((antes: Promise<any>, id) => antes.then(() => carregarBonecos(tecnica(id).bloco)), Promise.resolve()).catch(() => {});
      pronto();
    }).catch(() => { g.texto = true; palco.current?.parar(); palco.current = null; pronto(); });
    return () => { vivo = false; };
  }, [g, g?.fase, g?.n]);
  // Quem volta à tela encontra o palco como estava.
  useLayoutEffect(() => { if (g && g.fase !== 'carregando') { montar(); refazer(); } return () => { palco.current?.parar(); palco.current = null; }; }, []);
  useEffect(() => { if (g?.fase === 'fim') guardar(); }, [g?.fase]);
  useEffect(() => {
    if (!g || g.fase === 'carregando') return;
    const q = (s: string) => painel.current?.querySelector<HTMLElement>(s);
    if (g.fase === 'escolha') cena.current!.scrollIntoView({ block: 'start', behavior: parado() ? 'auto' : 'smooth' });
    (g.fase === 'certa' ? q('[data-continuar]') : g.fase === 'escolha' && g.erro ? q('.tit') : q('[data-fala]'))?.focus({ preventScroll: true });
  }, [g?.fase, g?.n, g?.fora.length]);
  useEffect(() => { if (g?.fase === 'certa' && !g.texto) palco.current?.tocar(inicioDo(g, g.n)); }, [g?.fase]);

  if (!g) return <Inicio comecar={(id) => {
    const tudo = rota(id, serve), caminho: string[] = tudo.length > 1 ? tudo : rota(id);
    guardado = { rota: caminho, n: 0, fase: 'carregando', elos: [], opcoes: null, fora: [], vistas: [], erro: null, quase: false, filme: [], lista: [], texto: false, partida: null, recordeAntes: E.recordeCadeia(), semente: Date.now(), tempo: 0 };
    refazer(); scrollTo(0, 0);
  }} />;
  const zerar = () => { guardar(); palco.current?.parar(); palco.current = null; guardado = null; };
  const seguir = () => {
    palco.current?.parar();
    if (!g.texto) palco.current!.mostrar(fimDo(g, g.n));
    if (ultima(g)) { guardar(); g.fase = 'fim'; } else {
      g.fase = 'escolha';
      if (!g.opcoes) { g.opcoes = opcoes(g.rota[g.n], semear(g.rota[g.n] + g.semente), { fora: g.rota, vistas: g.vistas, serve } as any); g.vistas.push(...g.opcoes!.map((o) => o.id)); }
    }
    refazer();
  };
  const escolher = (o: any) => {
    const de = g.rota[g.n], certa = g.rota[g.n + 1], acertou = o.tipo === 'certa';
    // Só a primeira escolha de cada cena vale. A que também sai daqui não conta como erro: fica anotada em `quase`.
    if (o.tipo === 'outra') g.quase = true;
    else if (g.elos.length === g.n) g.elos.push({ de, certa, escolhida: o.id, acertou, ...(g.quase ? { quase: true } : {}) });
    if (!acertou) { g.fora = [...g.fora, o.id]; g.erro = o; } else Object.assign(g, { fase: 'certa', n: g.n + 1, opcoes: null, fora: [], erro: null, quase: false });
    refazer();
  };
  const estados = Array.from({ length: g.rota.length - 1 }, (_, i) => (g.elos[i] ? (!g.elos[i].acertou ? 'x' : g.elos[i].quase ? 'q' : 'c') : i === g.elos.length && g.fase !== 'fim' ? 'h' : '')), c = tecnica(g.rota[g.n]);
  const aviso = g.fase === 'tecnica' ? `Você faz ${c.nome}, de ${c.posicao_partida} para ${c.posicao_chegada}.` : g.fase === 'certa' ? `Encaixou: ${c.nome}.` : g.fase === 'fim' ? `Fim da luta: ${(resumo(g.elos) as any).deCara} de ${g.elos.length} de primeira.` : '';
  return (
    <Tela estreita>
      <header className="cab-analise"><button type="button" className="voltar !m-0" data-sair onClick={() => { zerar(); irPara('#/jogar'); }}><Icone nome="voltar" />Sair</button><h2 className="visual-oculto">Cena a cena</h2>
        <span className="onde mov-legenda"><span className="bola-eu">Você</span><span className="bola-par">Parceiro</span></span><Ponta estados={estados} tamanho="p" rotulo={`${(resumo(g.elos) as any).deCara} de ${estados.length} de primeira`} /></header>
      <p className="visual-oculto" role="status">{aviso}</p>
      <section ref={cena} className="posicao-3d em-cena" aria-live="off" aria-label="A luta">
        <div className="palco-cena" hidden={g.texto}><div ref={casa} /></div>
        <div ref={painel} className="painel-cena">
          {g.fase === 'carregando' && <p className="apoio" role="status">Montando a cena…</p>}
          {g.fase === 'tecnica' && (g.texto || palco.current) && <CenaTecnica key={g.n} g={g} palco={palco.current} seguir={seguir} tentar={() => { Object.assign(g, { texto: false, fase: 'carregando', filme: [], lista: [] }); refazer(); }} />}
          {g.fase === 'escolha' && <Escolha g={g} escolher={escolher} />}
          {g.fase === 'certa' && <><div className="explicacao"><h4 className="tit"><Icone nome="check" grosso={3.4} />Encaixou</h4><strong>{c.nome}</strong><br />{frase(c.objetivo)}</div>
            {!g.texto && g.filme[g.n]?.tipo === 'corte' && <p className="apoio">Entre uma técnica e outra, vocês mudaram de posição: {c.posicao_partida}.</p>}
            <Botao largo alto data-continuar onClick={() => { palco.current?.parar(); g.fase = 'carregando'; refazer(); }}>{ultima(g) ? 'Ver o fim da luta' : 'Continuar a luta'}</Botao></>}
          {g.fase === 'fim' && <Fim g={g} palco={palco.current} sair={zerar} outra={() => { zerar(); refazer(); scrollTo(0, 0); }} />}
        </div></section>
    </Tela>
  );
}
