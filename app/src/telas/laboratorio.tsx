import { base, buscar, carregarPerguntas, guiasDefesa, posicao, posicaoDoTexto, tecnica } from '@tatame/nucleo/dados.js';
import * as E from '@tatame/nucleo/estado.js';
import { embaralhar } from '@tatame/nucleo/ui.js';
import { ramosArvore } from '@tatame/regras/arvore.js';
import { cenariosLaboratorio, MODOS_LAB, retornoLaboratorio } from '@tatame/regras/laboratorio.js';
import { useDeferredValue, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Tela } from '../casca/Tela';
import { CenaDaPergunta } from '../pecas/CenaDaPergunta';
import { Alternativas } from '../pecas/Alternativas';
import { Desenho } from '../pecas/Desenho';
import { Retorno, useEtapa } from '../pecas/Jogo';
import { Atalho, Botao, Cabeca, cx, Modalidade, Peca } from '../pecas/pecas';
import { PlanoB } from './arvore';
import type { Props } from './indice';

const origem = (t: any): any => posicaoDoTexto(t.posicao_partida);

/** Seguir na mesma perspectiva ou praticar a resposta do parceiro: só caminhos já verificados na árvore. */
function Proximos({ t, q, errou }: { t: any; q: any; errou: boolean }) {
  const ramos: any[] = ramosArvore(t, E.obter().config?.foco), seguir = ramos.find((r) => r.tipo === 'continuacao' && r.alvo.id === t.continuacao), troca = ramos.filter((r) => r.tipo === 'defesa' || r.tipo === 'ataque'), guias: any[] = guiasDefesa(t.id);
  return <>{errou && <PlanoB t={t} ramos={ramos} />}<nav aria-label="Desdobramentos da posição" className="mt-3 grid">
    {seguir && q.tipo === 'continuacao' && !errou && <a className="inline-flex min-h-11 items-center" href={`#/laboratorio/${seguir.alvo.id}`}>Continuar em {seguir.alvo.nome}</a>}
    {guias.map((g) => <a key={g.id} className="inline-flex min-h-11 items-center" href={`#/guia/${g.id}`}>Guia de defesa: {g.nome}</a>)}{troca.map((r) => <a key={r.alvo.id} className="inline-flex min-h-11 items-center" href={`#/laboratorio/${r.alvo.id}`}>Trocar de papel: {r.alvo.nome}</a>)}</nav></>;
}

function Praticar({ t, lista, trocar }: { t: any; lista: any[]; trocar: () => void }) {
  const [i, setI] = useState(0), [vez, setVez] = useState(0), [escolha, setEscolha] = useState<number | null>(null), casa = useRef<HTMLDivElement>(null), retorno = useRef<HTMLDivElement>(null), q = lista[i], ordem = useMemo(() => embaralhar([0, 1, 2, 3]), [i, vez]);
  const r: any = escolha == null ? null : retornoLaboratorio(q, escolha), ir = (n: number) => { setI(n); setEscolha(null); setVez(vez + 1); };
  useEtapa(vez, casa);
  useEffect(() => { if (r) { retorno.current!.focus({ preventScroll: true }); retorno.current!.scrollIntoView({ block: 'nearest' }); } }, [escolha]);
  return (
    <Tela><div ref={casa}><div className="mb-4 flex flex-wrap items-center justify-between gap-2"><Cabeca titulo={<span tabIndex={-1} data-foco>{t.nome}</span>} voltar={['#/estudar', 'Estudar']}><p>{origem(t)?.nome ?? t.posicao_partida}. Prática livre, sem nota.</p></Cabeca><Botao tom="leve" data-trocar onClick={trocar}>Trocar técnica</Botao></div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,.7fr)_minmax(0,1.3fr)] lg:items-start">
        <aside><Desenho pos={origem(t)?.id} className="!mx-0 !mt-0 !w-full max-w-[340px]" /><nav aria-label="Cenários desta técnica" className="mt-3 flex flex-wrap gap-1 lg:grid">{lista.map((x, j) => <button key={j} type="button" data-cenario={j} aria-current={i === j ? 'step' : undefined} onClick={() => ir(j)} className={cx('flex min-h-11 cursor-pointer items-center gap-2 rounded-controle px-3 text-left font-semibold', i === j ? 'bg-sol text-sobre-sol' : 'bg-peca')}><span className="digito pt-0.5 text-xl">{j + 1}</span>{(MODOS_LAB as any)[x.tipo]}</button>)}</nav></aside>
        <div><h3 className="mb-3 text-[1.375rem]">{q.enunciado}</h3><div className="mb-4"><CenaDaPergunta p={q} t={t} respondida={escolha != null} cena={false} /></div>
          <Alternativas titulo={q.enunciado} certa={String(q.correta)} escolha={escolha == null ? null : String(escolha)} opcoes={ordem.map((j: number) => ({ id: String(j), texto: q.alternativas[j] }))} aoEscolher={(id) => setEscolha(Number(id))} />
          {r && <div ref={retorno} tabIndex={-1} className="outline-none"><Retorno certo={r.acertou} titulo={r.acertou ? 'Você acertou' : 'Revise sua escolha'}><p>{r.motivo}</p>{!r.acertou && <><strong>Resposta da ficha</strong>{!r.ajuste.includes(r.resposta) && <p className="mb-1">{r.resposta}</p>}<p className="m-0">{r.ajuste}</p></>}</Retorno>
            <div className="mt-3 flex flex-wrap gap-2">{lista.length > 1 && <Botao data-prosseguir onClick={() => ir((i + 1) % lista.length)}>{i + 1 < lista.length ? 'Próximo cenário' : 'Voltar ao primeiro cenário'}</Botao>}<Botao tom="contorno" data-repetir onClick={() => ir(i)}>Tentar de novo</Botao></div><Proximos t={t} q={q} errou={!r.acertou} /></div>}
          {t.seguranca && <p className="apoio mt-3">{t.seguranca}</p>}
          <div className="mt-3 flex flex-wrap gap-4"><Atalho tom="texto" href={`#/tecnica/${t.id}`}>Rever a técnica</Atalho><Atalho tom="texto" href={`#/arvore/${t.id}`}>Explorar decisões</Atalho></div></div></div></div></Tela>
  );
}

export default function Laboratorio({ param }: Props) {
  const inicial = param && tecnica(param), [filtro, setFiltro] = useState<string>((posicao(param as any) as any)?.id ?? ''), [texto, setTexto] = useState(''), termo = useDeferredValue(texto), [ficha, setFicha] = useState(inicial?.id ?? ''), [aviso, setAviso] = useState(param && !inicial && !posicao(param) ? 'Técnica não encontrada. Escolha outra para praticar.' : ''), [pratica, setPratica] = useState<{ t: any; lista: any[] } | null>(null), [abrindo, setAbrindo] = useState(!!inicial), vivo = useRef(true);
  const iniciar = async (t: any) => {
    setAbrindo(true); setFicha(t.id);
    try { await carregarPerguntas([t]); } catch { if (vivo.current) { setAbrindo(false); setAviso('Não foi possível carregar as situações. Confira a conexão e tente novamente.'); } return; }
    if (!vivo.current) return;
    const lista = cenariosLaboratorio(t);
    setAbrindo(false);
    if (lista.length) setPratica({ t, lista }); else setAviso('Sem situações disponíveis para essa técnica. Escolha outra.');
  };
  useEffect(() => { vivo.current = true; if (inicial) iniciar(inicial); return () => { vivo.current = false; }; }, []);
  const posicoes = useMemo(() => { const ids = new Set(base.tecnicas.map((t: any) => origem(t)?.id)); return base.posicoes.filter((p: any) => ids.has(p.id)).sort((a: any, b: any) => a.nome.localeCompare(b.nome, 'pt-BR')); }, []);
  if (pratica) return <Praticar {...pratica} trocar={() => setPratica(null)} />;
  if (abrindo) return <Tela><Cabeca titulo="Laboratório de posições" voltar={['#/estudar', 'Estudar']} /><p role="status">Preparando situações…</p></Tela>;
  const lista: any[] = buscar(termo, base.tecnicas.length).filter((t: any) => !filtro || origem(t)?.id === filtro), t = lista.find((x) => x.id === ficha) ?? lista[0];
  return (
    <Tela><Cabeca titulo="Laboratório de posições" voltar={['#/estudar', 'Estudar']}><p>Escolha de onde partir. Teste uma decisão, veja a consequência e tente outra saída. Treino livre, sem nota.</p></Cabeca>
      <form className="grid gap-4 lg:grid-cols-2" onSubmit={(e: FormEvent) => { e.preventDefault(); if (t) iniciar(t); }}>
        <Peca className="grid content-start gap-4"><label className="font-semibold">Posição inicial<select name="origem" value={filtro} onChange={(e) => { setFiltro(e.target.value); setAviso(''); }}><option value="">Todas as posições</option>{posicoes.map((p: any) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></label>
          <label className="font-semibold">Buscar técnica<input type="search" name="termo" autoComplete="off" value={texto} onChange={(e) => { setTexto(e.target.value); setAviso(''); }} placeholder="Nome ou código da técnica" /></label>
          <label className="font-semibold">Técnica<select name="ficha" value={t?.id ?? ''} disabled={!lista.length} onChange={(e) => setFicha(e.target.value)}>{lista.map((x) => <option key={x.id} value={x.id}>{x.id} · {x.nome}</option>)}</select></label>
          <p className="apoio m-0" role="status">{aviso || (lista.length === 1 ? '1 técnica disponível' : `${lista.length} técnicas disponíveis`)}</p><Botao type="submit" alto disabled={!t}>Testar uma decisão</Botao></Peca>
        <Peca fundo="placa">{t ? <><Modalidade t={t} /><h3 className="letreiro mt-3 mb-2 text-[1.625rem]">{t.nome}</h3><p>{origem(t)?.nome ?? t.posicao_partida}</p><Desenho pos={origem(t)?.id} className="!mx-0 !w-full max-w-[380px]" /><a href={`#/arvore/${t.id}`}>Explorar decisões</a></> : <p className="m-0">Experimente outro termo ou selecione todas as posições.</p>}</Peca></form></Tela>
  );
}
