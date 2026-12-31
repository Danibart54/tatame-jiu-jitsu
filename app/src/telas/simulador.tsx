import { avaliar, decisao, estilos, niveis, nivelSugerido, partidas, roteiro } from '@tatame/jogos/simulador.js';
import { base, carregarPerguntas, posicaoDoTexto } from '@tatame/nucleo/dados.js';
import { hoje } from '@tatame/nucleo/datas.js';
import * as E from '@tatame/nucleo/estado.js';
import { embaralhar } from '@tatame/nucleo/ui.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Tela } from '../casca/Tela';
import { CenaDaPergunta } from '../pecas/CenaDaPergunta';
import { Alternativas } from '../pecas/Alternativas';
import { Desenho } from '../pecas/Desenho';
import { Dobra } from '../pecas/Dobra';
import { TopoJogo, useEtapa } from '../pecas/Jogo';
import { Botao, Cabeca, cx, Peca } from '../pecas/pecas';

type Jogada = { acertou: boolean; escolha: number | null; t: any; pergunta: any; consequencia: string; ajuste?: string };
const ESTILOS = estilos as any, NIVEIS = niveis as any;

function Relogio({ segundos, esgotar }: { segundos: number; esgotar: () => void }) {
  const [falta, setFalta] = useState(segundos), fim = useRef(esgotar);
  fim.current = esgotar;
  useEffect(() => { const ate = performance.now() + segundos * 1000, id = setInterval(() => { const f = Math.ceil((ate - performance.now()) / 1000); if (f <= 0) { clearInterval(id); fim.current(); } else setFalta(f); }, 200); return () => clearInterval(id); }, []);
  return <strong role="timer" className="digito block pt-1 text-6xl text-elo">{falta}</strong>;
}

import {PalcoVivo} from '../pecas/PalcoVivo';
export default function Simulador({param=''}:{param?:string}) {
  const rival=Object.hasOwn(estilos,param)?param:'pressao';
  const [vista,ver]=useState(true),[auto,seguir]=useState(false);
  const historico: any[] = E.obter().simulacoes ?? [], [estilo, setEstilo] = useState(rival), [nivel, setNivel] = useState<number>(() => Number(nivelSugerido(historico, rival))), [partida, setPartida] = useState(''), [tempo, setTempo] = useState(false);
  const [aviso, setAviso] = useState(''), [abrindo, setAbrindo] = useState(false), [passos, setPassos] = useState<any[] | null>(null), [jogadas, setJogadas] = useState<Jogada[]>([]), [vendo, setVendo] = useState(false), casa = useRef<HTMLDivElement>(null), vivo = useRef(true);
  useEffect(() => { vivo.current = true; return () => { vivo.current = false; }; }, []);
  const opcoes: any[] = useMemo(() => partidas(base.porId, E.obter(), estilo, nivel, hoje()), [estilo, nivel]), opcao = opcoes.find((o) => o.t.id === partida) ?? opcoes[0];
  const atual: any = passos && jogadas.length < passos.length ? decisao(passos, jogadas) : null, q = atual?.pergunta;
  const ordem: number[] = useMemo(() => (q ? embaralhar([q.correta, ...embaralhar([0, 1, 2, 3].filter((i) => i !== q.correta)).slice(0, nivel === 1 ? 2 : 3)]) : []), [passos, jogadas.length]);
  useEtapa(passos ? `${jogadas.length} ${vendo}` : 'config', casa);
  const acertos = jogadas.filter((j) => j.acertou).length;
  const comecar = async () => {
    setAbrindo(true); setAviso('Preparando combate…');
    let achou: any[] = [];
    try {
      for (const { t, fichas } of partida ? opcoes.filter((o) => o.t.id === partida) : opcoes) { await carregarPerguntas(fichas); if (!vivo.current) return; achou = roteiro(base.porId, t.id, nivel); if (achou.length) break; }
    } catch { if (vivo.current) { setAviso('Não foi possível carregar as perguntas. Tente novamente.'); setAbrindo(false); } return; }
    setAbrindo(false);
    if (!achou.length) { setAviso('Sem sequência disponível. Escolha outro estilo ou nível.'); return; }
    setAviso(''); setJogadas([]); setVendo(false); setPassos(achou);
  };
  const responder = (i: number | null) => {
    if (vendo) return;
    const novas = [...jogadas, avaliar(atual, i) as Jogada];
    if (novas.length === passos!.length) E.registrarSimulacao({ estilo, nivel, acertos: novas.filter((j) => j.acertou).length, total: passos!.length, tecnicaId: passos![0].t.id, errosIds: novas.filter((x) => !x.acertou).map((x) => x.t.id) } as any);
    setJogadas(novas); setVendo(true);
  };

  if (!passos) {
    const recentes=historico.slice(-20)
    const rivalFoco=Object.keys(ESTILOS).map(id=>{
      const jogos=recentes.filter(s=>s.estilo===id&&s.total>0)
      return {id,n:jogos.length,taxa:jogos.reduce((s,j)=>s+j.acertos,0)/jogos.reduce((s,j)=>s+j.total,0)}
    }).filter(r=>r.n).sort((a,b)=>a.taxa-b.taxa)[0]
    const lista = historico.filter((s) => s.estilo === estilo), ultimo = lista.at(-1);
    return (
      <Tela><div ref={casa} className="sim41"><Cabeca titulo={<span tabIndex={-1} data-foco>Simulador de combate</span>} voltar={['#/jogar', 'Jogar']}><p>Leia a reação do parceiro e decida como seguir. Cada erro abre um desafio de recuperação na mesma técnica.</p></Cabeca>
        <form className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(300px,1fr)] lg:items-start" onSubmit={(e) => { e.preventDefault(); comecar(); }}>
          <fieldset className="!m-0"><legend className="text-xl font-bold">Escolha seu adversário</legend><div className="grid gap-1 sm:grid-cols-3">{Object.entries(ESTILOS).map(([id, e]: any) => (
            <label key={id} className={cx('flex cursor-pointer flex-col gap-1 rounded-peca p-4 focus-within:outline-3 focus-within:outline-[var(--foco)]', id === estilo ? 'bg-sol text-sobre-sol' : 'bg-peca')}><input type="radio" name="estilo" value={id} checked={id === estilo} onChange={() => { setEstilo(id); setNivel(Number(nivelSugerido(historico, id))); setPartida(''); }} className="visual-oculto" /><strong className="text-lg leading-tight font-bold">{e.nome}</strong><span className="text-[.9375rem] leading-snug">{e.plano}</span></label>))}</div></fieldset>
          <Peca className="grid gap-4">
            {rivalFoco&&<Botao type="button" tom="texto" onClick={()=>{setEstilo(rivalFoco.id);setNivel(Number(nivelSugerido(historico,rivalFoco.id)));setPartida('')}}>Treinar dificuldade · {ESTILOS[rivalFoco.id].nome} ({Math.round(rivalFoco.taxa*100)}% em {rivalFoco.n} partidas)</Botao>}
            {vista&&<label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={auto} onChange={e=>seguir(e.target.checked)}/>Avançar após a demonstração 3D</label>}
            <label className="font-semibold">Ritmo da sequência<select value={nivel} onChange={(e) => { setNivel(Number(e.target.value)); setPartida(''); }}>{Object.entries(NIVEIS).map(([i, n]: any) => <option key={i} value={i}>{n.nome} · {n.total} decisões</option>)}</select></label>
            <label className="font-semibold">Posição de partida<select value={partida} disabled={!opcoes.length} onChange={(e) => setPartida(e.target.value)}>{!!opcoes.length && <option value="">Adaptativa · {opcoes[0].t.nome}</option>}{opcoes.map((o) => <option key={o.t.id} value={o.t.id}>{o.t.nome}</option>)}</select></label>
            <p className="apoio m-0">{opcao ? (partida ? opcao.t.posicao_partida : opcao.motivo) : 'Escolha outro estilo ou ritmo para seu foco.'}</p>
            <label className="flex min-h-11 cursor-pointer items-center gap-3"><input type="checkbox" checked={tempo} onChange={(e) => setTempo(e.target.checked)} className="size-6 accent-[var(--fita)]" />Cronômetro de {NIVEIS[nivel].segundos} s por decisão</label>
            <label className="flex min-h-11 cursor-pointer items-center gap-3"><input type="checkbox" checked={vista} onChange={e=>ver(e.target.checked)} className="size-6"/>Posições em 3D</label>
            <p className="apoio m-0">{ultimo ? `${lista.length} ${lista.length === 1 ? 'sequência' : 'sequências'} contra esse estilo. Último placar: ${ultimo.acertos}/${ultimo.total}.` : 'Primeiro combate contra esse estilo.'}</p>
            <Botao type="submit" largo alto disabled={abrindo || !opcoes.length}>Começar combate</Botao><p className="apoio m-0" role="status">{aviso}</p>
          </Peca></form>
        <p className="apoio mt-4">Ao acertar pelo menos 75%, você recebe a sugestão de subir de nível. A simulação tem placar próprio e não altera seu domínio técnico.</p></div></Tela>
    );
  }
  const placar = <div className="mb-4 flex flex-wrap items-center gap-3"><strong className="flex-[1_1_180px] text-lg">{ESTILOS[estilo].nome}, {NIVEIS[nivel].nome.toLowerCase()}</strong><div className="flex gap-1">{passos.map((_, i) => { const j = jogadas[i]; return <span key={i} className={cx('digito grid size-9 place-items-center rounded-[3px] pt-1 text-xl', !j ? 'bg-peca' : j.acertou ? 'bg-sol text-sobre-sol' : 'bg-fita text-white')}>{!j ? i + 1 : j.acertou ? '✓' : '×'}</span>; })}</div></div>;
  const sair = () => { setPassos(null); setJogadas([]); };
  if (vendo) {
    const j = jogadas.at(-1)!, alt = j.pergunta.alternativas, acabou = jogadas.length === passos.length;
    return <Tela estreita><div ref={casa}><TopoJogo sair={[sair, 'Sair']} />{placar}<Peca><h2 tabIndex={-1} data-foco>{j.acertou ? 'Boa leitura!' : j.escolha === null ? 'Tempo esgotado' : 'Reveja a decisão'}</h2>
      {j.escolha !== null && <p>Você escolheu <strong>{alt[j.escolha]}</strong></p>}<p>{j.consequencia}</p>{!j.acertou && <><h3>{alt[j.pergunta.correta]}</h3><p>{j.ajuste}</p></>}
      {vista && <div className="mb-8"><PalcoVivo className="palco-contido" t={j.t} aoTerminar={()=>{if(auto)setVendo(false)}} key={j.t.id}/></div>}
      <a className="block py-3" href={`#/arvore/${j.t.id}`}>Explorar alternativas na árvore</a>
      <Botao largo alto data-avancar onClick={() => setVendo(false)}>{acabou ? 'Ver resultado' : (decisao(passos, jogadas) as any).recuperacao ? 'Recuperar posição' : 'Seguir a sequência'}</Botao></Peca></div></Tela>;
  }
  if (!atual) {
    const erros = [...new Set(jogadas.filter((j) => !j.acertou).map((j) => j.t))];
    return <Tela estreita><div ref={casa}><TopoJogo />{placar}<Peca fundo="sol"><h2 className="letreiro mb-2 text-[2rem]" tabIndex={-1} data-foco>{acertos} de {jogadas.length} decisões certas</h2><p className="m-0">{acertos / jogadas.length >= 0.75 && nivel < 3 ? 'Experimente o próximo nível.' : 'Explore outra sequência ou reveja as decisões.'}</p></Peca>
      <Botao className="mt-4" data-nova onClick={() => { setNivel(Number(nivelSugerido(E.obter().simulacoes ?? [], estilo))); sair(); }}>Novo combate</Botao>
      {!!erros.length && <Peca className="mt-4" titulo="Decisões para praticar"><ul className="lista">{erros.map((t) => <li key={t.id}><a className="item" href={`#/laboratorio/${t.id}`}><span className="corpo nome">{t.nome}</span></a></li>)}</ul></Peca>}
      <Peca className="mt-4" titulo="Seu caminho">{jogadas.map((j, i) => <Dobra key={i} className="border-t border-costura" titulo={`${i + 1}. ${j.t.nome}`} resumo={j.acertou ? 'Acerto' : 'Rever'}><p>{j.pergunta.enunciado}</p><strong>{j.pergunta.alternativas[j.pergunta.correta]}</strong><p>{j.ajuste || j.consequencia}</p><a href={`#/tecnica/${j.t.id}`}>Estudar técnica</a></Dobra>)}</Peca></div></Tela>;
  }
  const t = atual.t;
  const desenho=<Desenho pos={(posicaoDoTexto(t.posicao_partida) as any)?.id} className="!m-0 w-36 lg:w-72" />;
  return (
    <Tela><div ref={casa}><TopoJogo sair={[sair, 'Abandonar']} />{placar}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,.8fr)_minmax(0,1.3fr)]"><div className="flex items-center gap-4 lg:flex-col lg:items-start">{vista?<div className="w-36 shrink-0 lg:w-full"><PalcoVivo className="palco-contido" key={t.id} t={t} inicial fallback={desenho}/><small>Arraste para girar</small></div>:desenho}<div><p className="apoio m-0">{atual.recuperacao ? 'Recuperação' : 'Decisão'} {jogadas.length + 1} de {passos.length}</p><h2 tabIndex={-1} data-foco className="mb-1">{t.posicao_partida}</h2><p className="m-0">{t.nome}</p>{tempo && <Relogio key={jogadas.length} segundos={NIVEIS[nivel].segundos} esgotar={() => responder(null)} />}</div></div>
        <div><h3 className="text-[1.375rem]">{q.enunciado}</h3><div className="mb-4"><CenaDaPergunta p={q} t={t} cena={false} /></div><Alternativas titulo={q.enunciado} certa="" escolha={null} opcoes={ordem.map((i) => ({ id: String(i), texto: q.alternativas[i] }))} aoEscolher={(id) => responder(Number(id))} /></div></div></div></Tela>
  );
}
