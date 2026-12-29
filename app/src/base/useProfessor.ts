import { carregarApi } from '@tatame/nucleo/video.js';
import { useEffect, useRef, useState } from 'react';

/** Player do YouTube controlado pela tela, sem os controles da aula. `erro` traz o recado pronto. */
export function useProfessor(prof: any) {
  const casa = useRef<HTMLDivElement>(null), player = useRef<any>(null), [pronto, setPronto] = useState(false), [erro, setErro] = useState('');
  useEffect(() => {
    if (!prof) return;
    if (navigator.onLine === false) { setErro('Sem internet: o vídeo do professor não abre agora.'); return; }
    let vivo = true;
    const lugar = document.createElement('div');
    casa.current!.replaceChildren(lugar);
    carregarApi().then((YT: any) => {
      if (!vivo) return;
      player.current = new YT.Player(lugar, {
        host: 'https://www.youtube-nocookie.com', videoId: prof.youtube_id, playerVars: { playsinline: 1, rel: 0, modestbranding: 1, start: Math.floor(prof.ini) },
        events: { onReady: () => { if (vivo) setPronto(true); }, onError: () => { if (vivo) { setPronto(false); setErro('Este vídeo não tocou aqui. Troque o vídeo na ficha da técnica.'); } } },
      });
    }).catch(() => { if (vivo) setErro('O vídeo não abriu. Confira a internet e abra a tela de novo.'); });
    return () => { vivo = false; try { player.current?.destroy?.(); } catch { /* o player ainda não tinha aberto */ } player.current = null; };
  }, []);
  return { casa, player, pronto, erro };
}
