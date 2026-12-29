import { montarTrechoIframe, montarVideo } from '@tatame/nucleo/video.js';
import { useEffect, useRef } from 'react';
import { Ilha } from '../base/Ilha';

/** Player da aula, com trechos, etapas e marcações. */
export function Video({ t, youtubeId, aoSelecionar, chave = '' }: { t: any; youtubeId?: string | null; aoSelecionar?: (id: string | null) => void; chave?: string }) {
  return <Ilha data-video chave={t.id + chave} montar={(el) => montarVideo(el, t, { youtubeId, aoSelecionar } as any)} />;
}

/** Um trecho já aberto, sem os controles da aula. */
export function Trecho({ video, titulo }: { video: any; titulo: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { const el = ref.current!; montarTrechoIframe(el, { ...video, titulo }); return () => el.replaceChildren(); }, [video]);
  return <div ref={ref} className="trecho-alvo" />;
}
