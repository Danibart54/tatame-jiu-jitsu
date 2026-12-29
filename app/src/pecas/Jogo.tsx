import { montarVista } from '@tatame/jogos/vista3d.js';
import { tecnica } from '@tatame/nucleo/dados.js';
import { useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';
import { Icone } from './Icone';
import { cx, ItemTecnica } from './pecas';

/** Cabeçalho de quem está no meio de um jogo: sair à esquerda, onde está no meio, o que conta à direita. */
export function TopoJogo({ voltar = ['#/jogar', 'Jogar'], sair, onde, children }: { voltar?: [string, string]; sair?: [() => void, string]; onde?: ReactNode; children?: ReactNode }) {
  return (
    <header className="cab-analise mb-4 flex min-h-11 items-center gap-3">
      {sair ? <button type="button" className="voltar !m-0" data-sair onClick={sair[0]}><Icone nome="voltar" />{sair[1]}</button> : <a className="voltar !m-0" href={voltar[0]}><Icone nome="voltar" />{voltar[1]}</a>}
      <span className="onde ml-auto font-semibold text-apoio">{onde}</span>{children}
    </header>
  );
}

/** O que aconteceu depois da resposta. */
export const Retorno = ({ certo, titulo, children, className }: { certo: boolean; titulo: ReactNode; children?: ReactNode; className?: string }) => (
  <div className={cx('explicacao', !certo && 'errou', className)} role="status"><div className="tit"><Icone nome={certo ? 'check' : 'x'} grosso={3.4} />{titulo}</div>{children}</div>
);

/** A cada mudança de etapa, sobe a página e leva o foco ao que importa: [data-foco] ou, se houver, o botão de seguir. */
export function useEtapa(etapa: unknown, ref: RefObject<HTMLElement | null>, { seguir = false } = {}) {
  const primeira = useRef(true);
  useLayoutEffect(() => {
    if (primeira.current) { primeira.current = false; return; }
    const alvo = ref.current?.querySelector<HTMLElement>(seguir ? '[data-seguir]' : '[data-foco]');
    alvo?.focus({ preventScroll: true });
    if (seguir) alvo?.scrollIntoView({ block: 'nearest' }); else scrollTo(0, 0);
  }, [etapa, seguir]);
}

export const parado = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Boneco que gira. `marcado`: -1 mostra todos os contatos; `vista` devolve os comandos para quem anima. */
export function Vista({ opcoes, marcado, contatos, vista, aoTocar, className }: { opcoes: any; contatos?: any[]; marcado?: number; vista?: RefObject<any>; aoTocar?: (i: number) => void; className?: string }) {
  const ref = useRef<HTMLDivElement>(null), minha = useRef<any>(null), toque = useRef(aoTocar);
  toque.current = aoTocar;
  useEffect(() => {
    const casa = document.createElement('div');
    ref.current!.replaceChildren(casa);
    minha.current = montarVista(casa, { ...opcoes, contatos: contatos ?? [], aoTocar: aoTocar ? (i: number) => toque.current?.(i) : null });
    if (vista) vista.current = minha.current;
  }, [opcoes]);
  useEffect(() => { if (contatos && marcado != null) minha.current.marcar(contatos, marcado); }, [marcado, contatos]);
  return <div ref={ref} className={className} data-cena />;
}

export const ParaRever = ({ titulo, ids, meta }: { titulo: string; ids: string[]; meta?: (t: any) => ReactNode }) => (ids.length ? (
  <section className="mt-6"><h3>{titulo}</h3><ul className="lista rounded-peca bg-peca px-4">{ids.map((id) => <li key={id}><ItemTecnica t={tecnica(id)} meta={meta?.(tecnica(id))} /></li>)}</ul></section>
) : null);
export const TreinoLivre = ({ children }: { children?: ReactNode }) => <p className="apoio mt-4 mb-0">{children ?? 'Treino livre: não conta para a meta do dia nem para as revisões.'}</p>;
