// Jornada: Tatame e Prato na mesma linha do tempo. Não guarda nada seu: lê e grava pelos dois apps, com as regras de cada um.
import { type ReactNode, Component, useLayoutEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import './estilo.css';
import * as E from '../../prato/src/nucleo/estado.ts';
import * as N from '../../prato/src/nucleo/nuvem.ts';
import { registrarMeta, esquecerTreinos } from '../../prato/src/nucleo/contexto.ts';
import { definirBase, montar } from '../../prato/src/regras/alimentos.ts';
import { Avisos, Folha, Icone, MarcaPrato } from '../../prato/src/pecas/base.tsx';
import { abrirFolha, fecharFolha, folha, loja, refazer, toast, usar, useRegistros } from '../../prato/src/pecas/loja.ts';
import { acompanharVirada } from '../../public/js/nucleo/datas.js';
import { lerLocal, registrarErro } from '../../public/js/nucleo/armazenamento.js';
import { aplicarTema } from '../../public/js/nucleo/tema.js';
import { AmostraFio, MarcaJornada } from './pecas/Tranca.tsx';
import Busca from './telas/Busca.tsx';
import Evolucao from './telas/Evolucao.tsx';
import Hoje from './telas/Hoje.tsx';
import SeuAno from './telas/Ano.tsx';
import CopiaDeSeguranca from './telas/Copia.tsx';
import ESe from './telas/ESe.tsx';
import Exame from './telas/Exame.tsx';
import RelatorioDoMes from './telas/Mes.tsx';
import Semana from './telas/Semana.tsx';
import * as T from './tatame.ts';

const TELAS = { hoje: [Hoje, 'Hoje'], evolucao: [Evolucao, 'Evolução'], semana: [Semana, 'Semana fechada'], relatorio: [RelatorioDoMes, 'Relatório do mês'], exame: [Exame, 'Semana do exame'], ese: [ESe, 'E se?'], ano: [SeuAno, 'Seu ano'], copia: [CopiaDeSeguranca, 'Cópia de segurança'], busca: [Busca, 'Buscar'] } as const;
type Rota = keyof typeof TELAS;
const lerRota = (): Rota => { const r = location.hash.replace(/^#\/?/, '').split('/')[0]; return Object.hasOwn(TELAS, r) ? r as Rota : 'hoje'; };
const rota = loja(lerRota());

class Seguro extends Component<{ nome: string; children: ReactNode }, { erro: unknown }> {
  state = { erro: null as unknown };
  static getDerivedStateFromError(erro: unknown) { return { erro }; }
  componentDidCatch(e: unknown) { registrarErro(e, `jornada: ${this.props.nome}`); }
  render() { return this.state.erro ? <div className="cartao mt-4"><h2 className="titulo-tela" tabIndex={-1}>Esta tela falhou</h2><p>Seus registros estão guardados. Recarregue a página.</p><button type="button" className="botao" onClick={() => location.reload()}>Recarregar</button></div> : this.props.children; }
}

function Conta() {
  useRegistros();
  const u = T.conta(), entrar = () => T.entrar().catch((e) => toast((e as Error).message));
  return <>{u && <p>{u.nome ?? u.email}</p>}
    <ul className="situacoes"><li><AmostraFio fio="tatame" /><span><strong>Tatame</strong><span className="apoio">{T.situacao()}</span></span></li><li><AmostraFio fio="prato" /><span><strong>Prato</strong><span className="apoio">{N.textoSituacao(N.obterSituacao())}</span></span></li></ul>
    {u ? <button type="button" className="botao discreto" onClick={() => T.sair()}>Sair</button> : <button type="button" className="botao" onClick={entrar}>Entrar com Google</button>}
    <p className="apoio mt-4">A conta é a mesma nos três. A Jornada não guarda nada: o treino fica no Tatame, e a comida e as medidas ficam no Prato.</p><a className="botao secundario" href="#/copia" data-copia-abrir onClick={() => fecharFolha()}>Cópia de segurança dos três</a></>;
}
function App() {
  useRegistros();
  const r = usar(rota), [Tela, nome] = TELAS[r], main = useRef<HTMLElement>(null), primeira = useRef(true), u = T.conta();
  useLayoutEffect(() => { document.title = `${nome} · Jornada`; scrollTo(0, 0); if (!primeira.current) (main.current?.querySelector<HTMLElement>('.campo-busca input') ?? main.current?.querySelector('h2'))?.focus({ preventScroll: true }); primeira.current = false; }, [r, nome]);
  return <>
    <a className="pular" href="#conteudo" onClick={(e) => { e.preventDefault(); main.current?.focus(); }}>Pular para o conteúdo</a>
    <header className="topo"><div className="topo-dentro"><h1><a href="#/hoje" aria-label="Jornada, ir para Hoje"><MarcaJornada />Jornada</a></h1><div className="topo-botoes"><a className="botao-conta" href="#/busca" data-busca aria-label="Buscar" aria-current={r === 'busca' ? 'page' : undefined}><Icone n="busca" /></a><button type="button" className="botao-conta" data-conta aria-label={u ? 'Conta' : 'Conta e entrar'} onClick={() => abrirFolha('Conta', <Conta />)}>{u ? (u.nome ?? u.email ?? '?').trim()[0]?.toUpperCase() : <Icone n="pessoa" />}</button></div></div></header>
    <nav className="abas" aria-label="Seções"><a href="#/hoje" aria-current={r === 'hoje' ? 'page' : undefined}><Icone n="hoje" /><span>Hoje</span></a><a href="#/evolucao" aria-current={r === 'evolucao' ? 'page' : undefined}><Icone n="evolucao" /><span>Evolução</span></a><a className="para-fora" href="/#/hoje"><svg className="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 9h20v5H2zM10 8h4v7h-4zM10.500 15L8 21M13.500 15l2.500 6" /></svg><span>Tatame</span></a><a className="para-fora" href="/prato/#/hoje"><MarcaPrato /><span>Prato</span></a></nav>
    <main id="conteudo" ref={main} tabIndex={-1}><Seguro key={r} nome={r}><Tela /></Seguro></main>
    <Avisos /><Folha />
  </>;
}

const raiz = createRoot(document.getElementById('raiz')!);
async function iniciar() {
  aplicarTema(lerLocal('tatame.progresso.v1')?.config?.tema);
  // Outro app mexeu nos registros enquanto esta página dormia: abre de novo, para não gravar por cima com o que era antes.
  let velha = false;
  const renovar = () => { if (velha && !folha.ler() && !document.activeElement?.matches('input')) location.reload(); };
  addEventListener('storage', (e) => { if (e.key === E.CHAVE || e.key === 'tatame.progresso.v1') { velha = true; renovar(); } });
  folha.ouvir(renovar);
  E.iniciar();
  E.aoMudar(registrarMeta);
  registrarMeta();
  try {
    const r = await fetch('/prato/data/alimentos.json');
    if (!r.ok) throw Error(`alimentos: ${r.status}`);
    definirBase((await r.json()).alimentos);
    montar(E.lista('alimentos'));
    await T.abrir(() => { esquecerTreinos(); registrarMeta(); refazer(); });
  } catch (e) {
    registrarErro(e, 'jornada: abrir');
    raiz.render(<main><div className="cartao mt-4"><h2>Não consegui abrir</h2><p>Confira a internet e tente de novo. Seus registros estão guardados.</p><button type="button" className="botao" onClick={() => location.reload()}>Tentar de novo</button></div></main>);
    return;
  }
  E.aoMudar(() => montar(E.lista('alimentos')));
  addEventListener('keydown', (e) => { if (((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !(e.target as HTMLElement).closest?.('input, textarea, select'))) && !folha.ler()) { e.preventDefault(); location.hash = '#/busca'; } });
  addEventListener('hashchange', () => { if (folha.ler()) fecharFolha(); rota.mudar(lerRota()); });
  acompanharVirada(() => { esquecerTreinos(); registrarMeta(); refazer(); });
  window.visualViewport?.addEventListener('resize', () => document.body.classList.toggle('teclado', innerHeight - visualViewport!.height > 140));
  addEventListener('pageshow', (e) => { if (e.persisted && (T.mudouFora() || lerLocal(E.CHAVE)?.atualizadoEm !== E.obter().atualizadoEm)) location.reload(); });
  raiz.render(<App />);
  T.sincronizar();
  N.iniciar();
  if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('/jornada/sw.js').then((r) => document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => { /* sem internet */ }); })).catch((e) => registrarErro(e, 'jornada: service worker'));
}
iniciar();

// Falhas inesperadas ficam no diagnóstico local. Nunca copiamos os valores dos formulários.
window.addEventListener('error', () => registrarErro('Falha de execução', 'jornada: janela'));
window.addEventListener('unhandledrejection', () => registrarErro('Operação assíncrona interrompida', 'jornada: promessa'));
