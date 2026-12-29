import { base, buscar, buscarGuias, nomeBloco } from '@tatame/nucleo/dados.js';
import * as E from '@tatame/nucleo/estado.js';
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Icone } from '../pecas/Icone';
import { cx, PontaTecnica } from '../pecas/pecas';
import { TELAS_NA_BUSCA } from './mapa';

const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
let abrir: () => void = () => {};
export const abrirBusca = () => abrir();

type Achado = { href: string; nome: string; meta: string; icone?: string; tecnica?: string };

/** Busca de qualquer lugar: técnicas, guias e telas em um campo só (Ctrl+K ou a tecla /). */
export function Busca() {
  const ref = useRef<HTMLDialogElement>(null);
  const [aberta, setAberta] = useState(false), [texto, setTexto] = useState(''), [marcado, setMarcado] = useState(0);
  const termo = useDeferredValue(texto.trim());
  abrir = () => { setTexto(''); setMarcado(0); setAberta(true); };
  useEffect(() => {
    const d = ref.current!;
    if (aberta && !d.open) d.showModal();
    if (!aberta && d.open) d.close();
  }, [aberta]);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const digitando = (e.target as HTMLElement).closest?.('input, textarea, select, dialog[open]');
      if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !digitando)) { e.preventDefault(); if (!document.querySelector('dialog[open]')) abrir(); }
    };
    addEventListener('keydown', tecla);
    return () => removeEventListener('keydown', tecla);
  }, []);

  const achados = useMemo<Achado[]>(() => {
    if (!aberta) return [];
    const q = semAcento(termo);
    const telas = TELAS_NA_BUSCA.filter((x) => !q || semAcento(`${x.nome} ${x.meta}`).includes(q)).slice(0, q ? 5 : 30);
    if (!q) return telas;
    const tecnicas = buscar(termo, 12, E.obter().videosCustom).map((t: any) => ({ href: `#/tecnica/${t.id}`, nome: t.nome, meta: `${t.id} · ${nomeBloco(t.bloco)}`, tecnica: t.id }));
    const guias = buscarGuias(termo).slice(0, 4).map((g: any) => ({ href: `#/guia/${g.id}`, nome: g.nome, meta: 'Guia de estudo', icone: 'caderno' }));
    return [...telas, ...tecnicas, ...guias];
  }, [termo, aberta]);
  const n = Math.min(marcado, achados.length - 1);
  const tecla = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const novo = (n + (e.key === 'ArrowDown' ? 1 : -1) + achados.length) % (achados.length || 1);
      setMarcado(novo);
      document.getElementById(`achado-${novo}`)?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && achados[n]) { location.hash = achados[n].href; setAberta(false); }
  };
  return (
    <dialog ref={ref} aria-label="Buscar" onClose={() => setAberta(false)} onClick={(e) => { if (e.target === ref.current) setAberta(false); }}
      className="m-0 mx-auto h-dvh max-h-none w-full max-w-none flex-col overflow-hidden bg-fundo text-tinta backdrop:bg-[rgb(7_18_41/.7)] open:flex lg:mt-[9vh] lg:h-auto lg:max-h-[76vh] lg:max-w-[640px] lg:rounded-[14px]">
      <div className="flex items-center gap-2 bg-placa p-3 text-white">
        <Icone nome="busca" className="ml-1 size-6" />
        <input autoFocus type="search" value={texto} onChange={(e) => { setTexto(e.target.value); setMarcado(0); }} onKeyDown={tecla} maxLength={400} autoComplete="off"
          role="combobox" aria-expanded="true" aria-controls="achados" aria-activedescendant={achados.length ? `achado-${n}` : undefined}
          aria-label="Buscar técnica, posição, jogo ou tela" placeholder={`Buscar em ${base.tecnicas.length} técnicas, jogos e telas`} className="min-w-0 flex-1 !border-0 !bg-transparent !text-white placeholder:text-white/75" />
        <button type="button" onClick={() => setAberta(false)} aria-label="Fechar busca" className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-controle hover:bg-white/15"><Icone nome="x" /></button>
      </div>
      <ul id="achados" role="listbox" aria-label="Resultados" className="m-0 min-h-0 flex-1 list-none overflow-y-auto p-2">
        {achados.map((a, i) => (
          <li key={a.href} id={`achado-${i}`} role="option" aria-selected={i === n}>
            <a href={a.href} tabIndex={-1} onClick={() => setAberta(false)} onPointerMove={() => i !== n && setMarcado(i)}
              className={cx('flex min-h-14 items-center gap-3 rounded-controle px-3 py-2 text-tinta no-underline', i === n && 'bg-peca')}>
              <span className="grid w-9 shrink-0 place-items-center text-elo">{a.tecnica ? <PontaTecnica p={E.progresso(a.tecnica)} /> : <Icone nome={a.icone!} />}</span>
              <span className="min-w-0 flex-1"><strong className="block leading-tight font-semibold">{a.nome}</strong><span className="text-sm text-apoio">{a.meta}</span></span>
            </a>
          </li>
        ))}
        {!achados.length && <li className="px-3 py-8 text-center text-apoio">Nada com esse nome. Tente a posição ou o código da técnica.</li>}
      </ul>
      <p role="status" className="visual-oculto">{termo ? `${achados.length} resultados` : ''}</p>
    </dialog>
  );
}
