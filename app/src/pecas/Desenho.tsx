import { carregarAtlas, posicaoNoAtlas } from '@tatame/jogos/atlas.js';
import { miniatura } from '@tatame/jogos/vista3d.js';
import { useEffect, useRef, useState } from 'react';
import { cx } from './pecas';

const SEM_DESENHO = ['finalizacao', 'exercicio-individual'];
/** Miniatura 3D de uma posição do atlas. Sem internet ou sem desenho, some sem erro. */
export function Desenho({ pos, mudo, className }: { pos?: string; mudo?: boolean; className?: string }) {
  const ref = useRef<HTMLDivElement>(null), [ha, setHa] = useState(!!pos && !SEM_DESENHO.includes(pos));
  useEffect(() => {
    let vivo = true;
    if (!pos || SEM_DESENHO.includes(pos)) { setHa(false); return; }
    setHa(true);
    carregarAtlas().then((atlas: any) => {
      const p: any = posicaoNoAtlas(atlas, pos);
      if (!vivo) return;
      if (p) miniatura(ref.current!, p.pose, { camera: p.camera, rotulo: mudo ? '' : `Você de azul: ${p.resumo}` }); else setHa(false);
    }).catch(() => vivo && setHa(false));
    return () => { vivo = false; };
  }, [pos]);
  return ha ? <div ref={ref} className={cx('desenho-posicao', className)} data-desenho={pos} /> : null;
}
