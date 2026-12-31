// Relógio de fases: respiração, circuito de força e rounds do rola usam o mesmo.
// Conta pelo horário real: se o celular segurar a tela, ele volta no ponto certo.
import { noInstante } from '@tatame/regras/alem.js';
import { useEffect, useRef, useState } from 'react';
import { Botao, cx } from './pecas';

export type Fase = { nome: string; seg: number; tipo: string; dica?: string; volta?: string };
const mmss = (ms: number) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const duracao = (fases: Fase[]) => `${Math.max(1, Math.round(fases.reduce((n, f) => n + f.seg, 0) / 60))} min`;

export function Relogio({ fases, respirar, aoFim, aoSair, aoFase }: { fases: Fase[]; respirar?: boolean; /** Avisa qual fase começou, para a tela mostrar junto. */ aoFase?: (i: number) => void; aoFim: () => void; aoSair: () => void }) {
  const [, tique] = useState(0), [som, setSom] = useState(!respirar), [pausado, setPausado] = useState(false), [fala, setFala] = useState('');
  const m = useRef({ zero: Date.now(), pausa: null as number | null, i: -1, avisou: false, fim: false, tela: null as any, audio: null as AudioContext | null }).current, comSom = useRef(som), mudou = useRef(aoFase), fim = useRef(aoFim), botao = useRef<HTMLDivElement>(null);
  comSom.current = som; fim.current = aoFim;
  const agora = () => (m.pausa ?? Date.now()) - m.zero, total = fases.reduce((s, f) => s + f.seg, 0) * 1000;
  const apitar = (vezes: number, tom = 880) => {
    if (!comSom.current) return;
    try {
      const a = (m.audio ??= new AudioContext());
      for (let n = 0; n < vezes; n++) { const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + n * 0.28; o.frequency.value = tom; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.4, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22); o.connect(g).connect(a.destination); o.start(t); o.stop(t + 0.24); }
    } catch { /* sem som: o relógio segue */ }
    navigator.vibrate?.(vezes > 1 ? [120, 80, 120] : 80);
  };
  const acender = async () => { try { m.tela = await (navigator as any).wakeLock?.request('screen'); } catch { /* a tela pode apagar */ } };
  useEffect(() => {
    const andar = () => {
      const p: any = noInstante(fases, agora()), f = fases[p.i];
      if (!f) { if (!m.fim) { m.fim = true; clearInterval(id); apitar(3); fim.current(); } return; }
      if (p.i !== m.i) {
        if (m.i >= 0 || f.tipo !== 'preparo') apitar(f.tipo === 'faz' ? 2 : 1, f.tipo === 'descanso' ? 520 : 880);
        m.i = p.i; m.avisou = false; mudou.current?.(p.i);
        if (!respirar || f.seg >= 4) setFala(f.nome);
      }
      if (!respirar && !m.avisou && f.seg > 30 && p.resta <= 10000) { m.avisou = true; apitar(1, 660); }
      tique((n) => n + 1);
    };
    const id = setInterval(andar, 100), voltar = () => { if (!document.hidden && !m.pausa) acender(); };
    acender(); andar();
    document.addEventListener('visibilitychange', voltar);
    botao.current!.querySelector('button')!.focus({ preventScroll: true });
    return () => { clearInterval(id); m.tela?.release?.().catch(() => {}); document.removeEventListener('visibilitychange', voltar); const a = m.audio; setTimeout(() => a?.close?.().catch(() => {}), 1200); };
  }, []);
  const pausar = () => { if (m.pausa) { m.zero += Date.now() - m.pausa; m.pausa = null; acender(); } else { m.pausa = Date.now(); m.tela?.release?.().catch(() => {}); } setPausado(!!m.pausa); };
  const p: any = noInstante(fases, agora()), f = fases[p.i] ?? fases.at(-1)!, resta = fases[p.i] ? p.resta : 0;
  return (
    <section className={cx('crono', respirar && 'respirar')} aria-label="Relógio"><p className="crono-volta">{f.volta ?? ''}</p>
      <div className={cx('crono-circulo', pausado && 'pausado')} data-tipo={f.tipo} style={{ ['--fase' as any]: `${f.seg}s` }}><svg viewBox="0 0 200 200" aria-hidden="true"><circle className="trilho" cx="100" cy="100" r="92" /><circle className="anda" cx="100" cy="100" r="92" pathLength={100} style={{ strokeDashoffset: respirar ? 100 - (100 * agora()) / total : (100 * (f.seg * 1000 - resta)) / (f.seg * 1000) }} /></svg><div className="bolha" aria-hidden="true" />
        <div className="crono-meio"><strong>{f.nome}</strong><span className="num" role="timer">{respirar ? Math.ceil(resta / 1000) : mmss(resta)}</span></div></div>
      <p className="crono-dica">{f.dica ?? ''}</p><p className="visual-oculto" role="status">{fala}</p>
      <div className="linha crono-botoes" ref={botao}><Botao alto onClick={pausar}>{pausado ? 'Continuar' : 'Pausar'}</Botao>{!respirar && <Botao tom="leve" alto onClick={() => { m.zero -= (noInstante(fases, agora()) as any).resta; }}>Pular</Botao>}<Botao tom="leve" alto aria-pressed={som} onClick={() => setSom(!som)}>{som ? 'Com som' : 'Sem som'}</Botao><Botao tom="texto" onClick={aoSair}>Encerrar</Botao></div></section>
  );
}
