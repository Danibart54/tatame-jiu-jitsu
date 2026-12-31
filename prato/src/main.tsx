// Prato: diário de alimentação, plano e evolução do corpo. React na tela; as contas ficam em regras/, sem React.
import { type ComponentType, type ReactNode, Component, useEffect, useLayoutEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import './estilo.css';
import * as E from './nucleo/estado.ts';
import * as N from './nucleo/nuvem.ts';
import { registrarMeta, esquecerTreinos } from './nucleo/contexto.ts';
import { definirBase } from './regras/alimentos.ts';
import { acompanharVirada } from '../../public/js/nucleo/datas.js';
import { lerLocal, registrarErro } from '../../public/js/nucleo/armazenamento.js';
import { aplicarTema } from '../../public/js/nucleo/tema.js';
import { fecharFolha, folha, loja, refazer, toast, usar, useRegistros } from './pecas/loja.ts';
import { Avisos, Folha, Icone, MarcaPrato } from './pecas/base.tsx';
import { refazerIndice } from './telas/Comida.tsx';
import Hoje from './telas/Hoje.tsx';
import Conversa from './telas/Conversa.tsx';
import Plano, { Fontes } from './telas/Plano.tsx';
import Checkin from './telas/Checkin.tsx';
import Corpo from './telas/Corpo.tsx';
import Evolucao from './telas/Evolucao.tsx';
import Perfil from './telas/Perfil.tsx';

type Rota = 'hoje' | 'plano' | 'conversa' | 'corpo' | 'evolucao' | 'perfil' | 'fontes' | 'checkin';
const TELAS: Record<Rota, [ComponentType<{ param?: string }>, string]> = { hoje: [Hoje, 'Hoje'], plano: [Plano, 'Plano'], conversa: [Conversa, 'Anotar'], corpo: [Corpo, 'Corpo'], evolucao: [Evolucao, 'Evolução'], perfil: [Perfil, 'Perfil'], fontes: [Fontes, 'Fontes'], checkin: [Checkin, 'Check-in'] };
const ABAS = ['hoje', 'plano', 'conversa', 'corpo', 'evolucao'] as const;
const lerRota = (): { r: Rota; param?: string } => { const [r, param] = location.hash.replace(/^#\/?/, '').split('/'); return { r: Object.hasOwn(TELAS, r) ? r as Rota : 'hoje', param }; };
const rota = loja(lerRota());

/** Uma tela com defeito não derruba as outras. */
class Seguro extends Component<{ nome: string; children: ReactNode }, { erro: unknown }> {
  state = { erro: null as unknown };
  static getDerivedStateFromError(erro: unknown) { return { erro }; }
  componentDidCatch(e: unknown) { registrarErro(e, `prato: ${this.props.nome}`); }
  render() { return this.state.erro ? <div className="cartao"><h2 className="titulo-tela" tabIndex={-1}>Esta tela falhou</h2><p>Seus registros estão guardados. Volte para Hoje ou recarregue.</p><a className="botao" href="#/hoje">Ir para Hoje</a></div> : this.props.children; }
}

function App() {
  useRegistros();
  const { r, param } = usar(rota), [Tela, nome] = TELAS[r], main = useRef<HTMLElement>(null), u = N.usuarioAtual(), s = N.obterSituacao(), primeira = useRef(true);
  useLayoutEffect(() => { document.title = `${nome === 'Anotar' ? 'Conversa' : nome} · Prato`; scrollTo(0, 0); if (!primeira.current) main.current?.querySelector('h2')?.focus({ preventScroll: true }); primeira.current = false; }, [r, nome]);
  useEffect(() => { document.querySelector('.chip[aria-current="true"]')?.scrollIntoView({ inline: 'center', block: 'nearest' }); }, [r, param]);
  const aba = r === 'fontes' ? 'plano' : r;
  return <>
    <a className="pular" href="#conteudo" onClick={(e) => { e.preventDefault(); main.current?.focus(); }}>Pular para o conteúdo</a>
    <header className="topo"><h1 className="topo-titulo"><a href="#/hoje" aria-label="Prato, ir para Hoje">prat<MarcaPrato /></a></h1><span className="topo-info" role="status">{s.estado === 'erro' && N.textoSituacao(s)}</span><a className="botao-conta" href="#/perfil" aria-label={u ? 'Perfil e conta' : 'Perfil e entrar'}>{u ? (u.nome ?? u.email ?? '?').trim()[0]?.toUpperCase() : <Icone n="pessoa" />}</a></header>
    <nav className="abas" aria-label="Seções">{ABAS.map((id) => <a key={id} href={`#/${id}`} data-aba={id} className={id === 'conversa' ? 'central' : undefined} aria-current={id === aba ? 'page' : undefined}><span className="ic"><Icone n={id} /></span><span>{TELAS[id][1]}</span></a>)}</nav>
    <main id="conteudo" ref={main} tabIndex={-1}><Seguro key={r} nome={r}><Tela param={param} /></Seguro></main>
    <Avisos /><Folha />
  </>;
}

/** Com o teclado aberto, a barra de abas sai da frente do que você escreve. */
function vigiarTeclado() {
  const v = window.visualViewport;
  v?.addEventListener('resize', () => document.body.classList.toggle('teclado', innerHeight - v.height > 140 && !!document.activeElement?.matches('input:not([type=radio], [type=checkbox])')));
}
const raiz = createRoot(document.getElementById('raiz')!);
async function iniciar() {
  aplicarTema(lerLocal('tatame.progresso.v1')?.config?.tema);
  E.iniciar();
  E.aoMudar(registrarMeta);
  registrarMeta();
  try {
    const r = await fetch(`${import.meta.env.BASE_URL}data/alimentos.json`);
    if (!r.ok) throw Error(`alimentos: ${r.status}`);
    definirBase((await r.json()).alimentos);
  } catch (e) {
    registrarErro(e, 'prato: abrir');
    raiz.render(<main><div className="cartao mt-4"><h2>Não consegui abrir a tabela de alimentos</h2><p>Confira a internet e tente de novo. Seus registros estão guardados.</p><button type="button" className="botao" onClick={() => location.reload()}>Tentar de novo</button></div></main>);
    return;
  }
  refazerIndice();
  addEventListener('hashchange', () => { if (folha.ler()) fecharFolha(); rota.mudar(lerRota()); });
  E.aoMudar((de) => { if (de === 'fora') { refazerIndice(); toast('Registros atualizados com os de outro aparelho.'); } });
  acompanharVirada(() => { esquecerTreinos(); registrarMeta(); refazer(); });
  // Voltou da Jornada, que também anota comida: abre de novo, para não gravar por cima com o que era antes.
  addEventListener('pageshow', (e) => { if (e.persisted && lerLocal(E.CHAVE)?.atualizadoEm !== E.obter().atualizadoEm) location.reload(); });
  vigiarTeclado();
  raiz.render(<App />);
  N.iniciar();
  if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('/prato/sw.js').then((r) => document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => { /* sem internet */ }); })).catch((e) => registrarErro(e, 'prato: service worker'));
}
iniciar();

// Falhas inesperadas ficam no diagnóstico local. Nunca copiamos os valores dos formulários.
window.addEventListener('error', () => registrarErro('Falha de execução', 'prato: janela'));
window.addEventListener('unhandledrejection', () => registrarErro('Operação assíncrona interrompida', 'prato: promessa'));
