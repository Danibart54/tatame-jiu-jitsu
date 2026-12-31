import { carregarBonecos } from '@tatame/jogos/acervo.js';
import { transicao } from '@tatame/jogos/apoios.js';
import { montarVista } from '@tatame/jogos/vista3d.js';
import { useEffect, useRef, useState } from 'react';
import { Icone } from './Icone';
import { cx } from './pecas';

const PASSO = 1150, PARADA = 420;

/** A técnica acontecendo: os dois bonecos fazem o movimento uma vez e param no fim. Arrastar gira; o botão repete. */
export function PalcoVivo({ t, className, proporcao = 0.66, inicial=false, fallback, aoTerminar }: { aoTerminar?:()=>void; inicial?:boolean; fallback?: React.ReactNode; t: any; className?: string; proporcao?: number }) {
  const fim=useRef(aoTerminar);fim.current=aoTerminar;
  const ref = useRef<HTMLDivElement>(null), repetir = useRef<() => void>(() => {});
  const [pronto, setPronto] = useState(false), [andando, setAndando] = useState(false);
  useEffect(() => {
    let encerrar: (()=>void)|undefined;
    let vivo = true, quadro = 0, espera: ReturnType<typeof setTimeout>;
    const casa = document.createElement('div');
    ref.current!.replaceChildren(casa);
    setPronto(false); setAndando(false);
    carregarBonecos(t.bloco).then((banco: any) => {
      const seq = banco.sequencias.find((s: any) => s.tecnica_id === t.id);
      if (!vivo || !seq) return;
      const poses = seq.quadros.map((q: any) => banco.poses[q.pose]);
      const vista = montarVista(casa, { pose: poses[0], poses, camera: seq.camera ?? [-26, 20], angulos: false, proporcao, acelerarPausa: true, rotulo: `${t.nome}: ${poses[0].sozinho ? 'você de azul' : 'você de azul e o parceiro de amarelo'}` });
      encerrar=vista.encerrar;
      vista.mostrar(poses[0]);
      setPronto(true);
      const memoria = {};
      repetir.current = () => {
        cancelAnimationFrame(quadro);
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) { vista.mostrar(poses.at(-1)); return; }
        const inicio = performance.now(), total = (poses.length - 1) * (PASSO + PARADA);
        setAndando(true);
        const passo = (agora: number) => {
          if (!vivo) return;
          if (casa.checkVisibility?.()===false || casa.getBoundingClientRect().bottom<0 || casa.getBoundingClientRect().top>innerHeight){setAndando(false);return;}
          // O horário do primeiro quadro pode preceder a chamada a performance.now().
          const tempo = Math.max(0, agora - inicio);
          if (tempo >= total) { vista.mostrar(poses.at(-1)); setAndando(false); fim.current?.(); return; }
          const i = Math.floor(tempo / (PASSO + PARADA)), u = Math.min(1, (tempo % (PASSO + PARADA)) / PASSO);
          if (u < 1 || tempo % (PASSO + PARADA) < PASSO + 40) vista.mostrar(transicao(poses[i], poses[i + 1], u * u * u * (10 + u * (6 * u - 15)), memoria), { movendo: true });
          quadro = requestAnimationFrame(passo);
        };
        quadro = requestAnimationFrame(passo);
      };
      // Começa sozinho só quando a tela já respondeu, e uma vez.
      if (!inicial && !matchMedia('(prefers-reduced-motion: reduce)').matches) espera = setTimeout(() => { if (casa.checkVisibility?.()!==false && !document.querySelector('dialog[open]')) repetir.current(); }, 1400);
    }).catch(() => { /* sem o arquivo do bloco, o palco fica só com o chão */ });
    return () => { vivo = false; encerrar?.(); clearTimeout(espera); cancelAnimationFrame(quadro); repetir.current = () => {}; casa.remove(); };
  }, [t.id,inicial,proporcao]);
  return (
    <div className={cx('palco-vivo', className)}>
      <div className="palco-chao" aria-hidden="true" />
      <div ref={ref} className="relative" style={{ aspectRatio: `1 / ${proporcao}` }} />
      {!pronto && fallback && <div className="absolute inset-0">{fallback}</div>}
      {pronto && !inicial && !andando && <button type="button" onClick={() => repetir.current()} className="absolute right-0 -bottom-5 flex min-h-11 cursor-pointer items-center gap-2 rounded-controle bg-[#0B1E46] px-3 text-sm font-semibold text-white"><Icone nome="tocar" className="size-4" />Ver o movimento</button>}
    </div>
  );
}
