// Câmera com a foto anterior por cima, para repetir a posição. A imagem fica só no aparelho; nada é enviado.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Icone } from './base.tsx';

export const temCamera = () => !!navigator.mediaDevices?.getUserMedia;
export function Camera({ fantasma, nome, aoTirar, aoSair }: { fantasma: Blob | null; nome: string; aoTirar: (b: Blob) => void; aoSair: (erro?: string) => void }) {
  const video = useRef<HTMLVideoElement>(null), [lado, setLado] = useState<'user' | 'environment'>('environment'), [pronta, setPronta] = useState(false), [conta, setConta] = useState(0), [ver, setVer] = useState(true);
  const url = useMemo(() => (fantasma ? URL.createObjectURL(fantasma) : ''), [fantasma]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  useEffect(() => {
    let vivo = true, fluxo: MediaStream | null = null;
    setPronta(false);
    navigator.mediaDevices.getUserMedia({ video: { facingMode: lado, width: { ideal: 1280 }, height: { ideal: 1280 } }, audio: false }).then((f) => {
      fluxo = f;
      if (!vivo || !video.current) { f.getTracks().forEach((t) => t.stop()); return; }
      video.current.srcObject = f; void video.current.play().catch(() => {});
    }, (e: Error) => { if (vivo) aoSair(e.name === 'NotAllowedError' ? 'A câmera está bloqueada. Libere nas configurações ou escolha uma foto do aparelho.' : 'Não consegui abrir a câmera. Escolha uma foto do aparelho.'); });
    return () => { vivo = false; fluxo?.getTracks().forEach((t) => t.stop()); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lado]);
  const tirar = () => {
    const v = video.current; if (!v?.videoWidth) return;
    const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext('2d')!.drawImage(v, 0, 0);
    c.toBlob((b) => { if (b) aoTirar(b); }, 'image/jpeg', 0.9);
  };
  useEffect(() => { if (!conta) return; const t = setTimeout(() => { if (conta === 1) { setConta(0); tirar(); } else setConta(conta - 1); }, 1000); return () => clearTimeout(t); }, [conta]);
  return <div className="camera" role="group" aria-label={`Câmera, foto de ${nome.toLowerCase()}`}><video ref={video} playsInline muted onLoadedData={() => setPronta(true)} style={lado === 'user' ? { transform: 'scaleX(-1)' } : undefined} />
    {url && ver && <img className="fantasma" src={url} alt="" />}{conta > 0 && <p className="contagem" role="status">{conta}</p>}
    <div className="camera-pe"><button type="button" className="icone-botao" aria-label="Fechar câmera" onClick={() => aoSair()}><Icone n="x" /></button>
      <button type="button" className="botao" data-disparar disabled={!pronta || conta > 0} onClick={() => setConta(10)}>{conta ? 'Fique na posição' : 'Tirar em 10 s'}</button>
      <button type="button" className="icone-botao" data-ja aria-label="Tirar agora" disabled={!pronta || conta > 0} onClick={tirar}><Icone n="camera" /></button>
      <button type="button" className="icone-botao" aria-label="Trocar de câmera" onClick={() => setLado(lado === 'user' ? 'environment' : 'user')}><Icone n="repetir" /></button>
      {url && <button type="button" className="icone-botao" aria-label={ver ? 'Esconder a foto anterior' : 'Mostrar a foto anterior'} aria-pressed={ver} onClick={() => setVer(!ver)}><Icone n="corpo" /></button>}</div></div>;
}
