// Modo de aula: a técnica legível a 1,5 m, um passo por vez, com a tela acesa.
// Toque à direita avança, à esquerda volta; setas do teclado também. No fim, "Registrar treino" já marca a técnica.
import { hoje } from '@tatame/nucleo/datas.js';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { Icone } from '../pecas/Icone';
import { Botao, cx } from '../pecas/pecas';
import { abrirTreino } from './treino';

const PARADO_MS = 15 * 60 * 1000; // sem toque por 15 min: solta a tela, para poupar bateria

function NaAula({ t, fechar }: { t: any; fechar: () => void }) {
  const cartoes: { tipo: string; texto: string; fim?: boolean }[] = [
    ...(t.ancora_memoria ? [{ tipo: 'Para lembrar', texto: t.ancora_memoria }] : []),
    ...(t.passos ?? []).map((texto: string, i: number) => ({ tipo: `Passo ${i + 1} de ${t.passos.length}`, texto })),
    ...(t.pontos_atencao ?? []).map((texto: string) => ({ tipo: 'Ponto de atenção', texto })),
    ...(t.erro_comum ? [{ tipo: 'Erro comum', texto: t.erro_comum }] : []), { tipo: 'Fim da técnica', texto: '', fim: true },
  ];
  const ref = useRef<HTMLDialogElement>(null), prox = useRef<HTMLButtonElement>(null), registrar = useRef<HTMLButtonElement>(null), [i, setI] = useState(0), [apagou, setApagou] = useState(false), mexeu = useRef(() => {}), c = cartoes[i];
  useEffect(() => {
    let trava: any = null, parado: ReturnType<typeof setTimeout>, vivo = true;
    const acender = async () => { if (trava || document.hidden) return; try { const x = await (navigator as any).wakeLock?.request('screen'); if (!vivo) x?.release(); else { trava = x; x?.addEventListener?.('release', () => { trava = null; }); } } catch { trava = null; } };
    const soltar = () => { trava?.release?.().catch(() => {}); trava = null; };
    mexeu.current = () => { clearTimeout(parado); setApagou(false); acender(); parado = setTimeout(() => { soltar(); setApagou(true); }, PARADO_MS); };
    const voltar = () => { if (!document.hidden) acender(); };
    document.addEventListener('visibilitychange', voltar);
    ref.current!.showModal(); prox.current!.focus(); mexeu.current();
    return () => { vivo = false; clearTimeout(parado); soltar(); document.removeEventListener('visibilitychange', voltar); };
  }, []);
  useEffect(() => { if (c.fim) registrar.current!.focus(); else if (!ref.current!.contains(document.activeElement) || (document.activeElement as HTMLButtonElement).disabled) prox.current!.focus(); }, [i]);
  const ir = (n: number) => { mexeu.current(); setI(Math.max(0, Math.min(cartoes.length - 1, n))); };
  const tecla = (e: KeyboardEvent) => { const n = ({ ArrowRight: i + 1, PageDown: i + 1, ArrowLeft: i - 1, PageUp: i - 1, Home: 0, End: cartoes.length - 1 } as any)[e.key]; if (n != null) { e.preventDefault(); ir(n); } };
  return (
    <dialog ref={ref} aria-labelledby="mt-nome" onClose={fechar} onKeyDown={tecla} className="modo-tatame !m-0 h-dvh max-h-none w-full max-w-none flex-col bg-[#0B1E46] !p-0 text-white [--foco:#FFC72E] open:flex">
      <div className="flex items-center gap-3 px-4 pt-[calc(12px+env(safe-area-inset-top))]"><h2 id="mt-nome" className="m-0 min-w-0 flex-1 text-lg">{t.nome}</h2><button type="button" data-sair onClick={() => ref.current!.close()} className="flex min-h-12 cursor-pointer items-center gap-2 rounded-controle bg-white/15 px-4 font-semibold"><Icone nome="x" />Sair</button></div>
      <div className="flex gap-1 px-4 py-3" role="img" aria-label={`Cartão ${i + 1} de ${cartoes.length}`}>{cartoes.map((_, k) => <span key={k} className={cx('h-2.5 flex-1 rounded-[2px]', k <= i ? 'bg-sol' : 'bg-white/20')} />)}</div>
      <div className="grid flex-1 cursor-pointer place-content-center overflow-y-auto px-6 py-4" data-palco onClick={(e) => { if ((e.target as HTMLElement).closest('button')) return; const r = e.currentTarget.getBoundingClientRect(); ir(i + (e.clientX >= r.left + r.width / 2 ? 1 : -1)); }}>
        <div key={i} className="mt-cartao" aria-live="polite" aria-atomic="true"><p className="mb-4 text-xl font-bold text-sol">{c.tipo}</p>
          {c.fim ? <><p className="letreiro text-[clamp(1.75rem,8vw,3.5rem)]">Treinou {t.nome}?</p><div className="mt-6 grid gap-2"><button ref={registrar} type="button" className="botao sol largo alto" data-registrar onClick={() => { ref.current!.close(); abrirTreino(hoje(), null, undefined, { tecnicaId: t.id }); }}>Registrar treino</button><Botao className="!bg-white/15 !text-white" largo data-recomecar onClick={() => ir(0)}>Ver de novo do início</Botao></div></>
            : <p className={cx('letreiro max-w-[20ch] text-balance !leading-[1.08]', c.texto.length > 90 ? 'text-[clamp(1.5rem,6.4vw,2.75rem)]' : c.texto.length > 45 ? 'text-[clamp(1.75rem,7.8vw,3.5rem)]' : 'text-[clamp(2.125rem,9.8vw,4.75rem)]')}>{c.texto}</p>}</div></div>
      <div className="grid grid-cols-2 gap-2 px-4 pt-2 pb-[calc(16px+env(safe-area-inset-bottom))]"><Botao alto className="!bg-white/15 !text-white" disabled={!i} data-ant onClick={() => ir(i - 1)}><Icone nome="voltar" />Voltar</Botao><button ref={prox} type="button" className="botao sol alto" disabled={c.fim} data-prox onClick={() => ir(i + 1)}>Avançar<Icone nome="seta" /></button>
        <p className="col-span-2 m-0 text-center text-sm">{apagou ? 'Parado há 15 minutos: a tela pode apagar. Toque para manter acesa.' : 'Toque à direita para avançar e à esquerda para voltar.'}</p></div>
    </dialog>
  );
}
export function abrirNaAula(t: any) {
  const casa = document.createElement('div'), raiz = createRoot(casa), antes = document.activeElement as HTMLElement | null;
  document.body.append(casa);
  raiz.render(<NaAula t={t} fechar={() => setTimeout(() => { raiz.unmount(); casa.remove(); if (antes?.isConnected && !document.querySelector('dialog[open]')) antes.focus(); })} />);
}
