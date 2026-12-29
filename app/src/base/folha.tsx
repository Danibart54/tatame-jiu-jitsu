import { base, buscar, nomeBloco } from '@tatame/nucleo/dados.js';
import * as E from '@tatame/nucleo/estado.js';
import { abrirFolha as abrirNoDom, fecharFolha } from '@tatame/nucleo/ui.js';
import { useDeferredValue, useEffect, useRef, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { Icone } from '../pecas/Icone';

export { fecharFolha };

/** Abre a folha do app (uma por vez, a mesma do núcleo) com conteúdo em React. */
export function abrirFolha(titulo: string, conteudo: ReactNode, aoFechar?: () => void) {
  const corpo = abrirNoDom(titulo, '', () => { setTimeout(() => raiz.unmount()); aoFechar?.(); })!;
  const raiz = createRoot(corpo);
  raiz.render(conteudo);
  return corpo;
}

function Seletor({ titulo, aoFim }: { titulo: string; aoFim: (id: string | null) => void }) {
  const ref = useRef<HTMLDialogElement>(null), [texto, setTexto] = useState(''), termo = useDeferredValue(texto);
  const escolha = useRef<string | null>(null);
  useEffect(() => { ref.current!.showModal(); }, []);
  const lista: any[] = buscar(termo, 40, E.obter().videosCustom);
  return (
    <dialog ref={ref} className="folha" aria-labelledby="t-seletor" onClose={() => aoFim(escolha.current)} onClick={(e) => { if (e.target === ref.current) ref.current!.close(); }}>
      <div className="folha-topo"><h2 id="t-seletor">{titulo}</h2><button type="button" className="icone-botao" data-fechar aria-label="Fechar" onClick={() => ref.current!.close()}><Icone nome="x" /></button></div>
      <div className="folha-conteudo min-h-[60vh]">
        <label className="campo mt-0" htmlFor="busca-tecnica">Buscar por nome, ID, posição ou vídeo</label>
        <input id="busca-tecnica" type="search" autoFocus autoComplete="off" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={`Ex.: armlock (${base.tecnicas.length} técnicas)`} />
        <p className="visual-oculto" role="status">{lista.length ? `${lista.length} técnica${lista.length > 1 ? 's' : ''}` : 'Nenhuma técnica encontrada'}</p>
        <ul className="lista mt-2">{lista.map((t) => <li key={t.id}><button type="button" className="item" data-id={t.id} onClick={() => { escolha.current = t.id; ref.current!.close(); }}><span className="corpo"><span className="nome">{t.nome}</span><br /><span className="meta">{nomeBloco(t.bloco)} · {t.posicao_partida}</span></span></button></li>)}
          {!lista.length && <li className="vazio">Nenhuma técnica encontrada.</li>}</ul>
      </div>
    </dialog>
  );
}

/** Pede uma técnica em uma janela por cima da atual: o que estava aberto continua como estava. */
export const pedirTecnica = (titulo: string) => new Promise<string | null>((ok) => {
  const casa = document.createElement('div'), raiz = createRoot(casa), antes = document.activeElement as HTMLElement | null;
  document.body.append(casa);
  raiz.render(<Seletor titulo={titulo} aoFim={(id) => { ok(id); setTimeout(() => { raiz.unmount(); casa.remove(); if (antes?.isConnected) antes.focus({ preventScroll: true }); }); }} />);
});
