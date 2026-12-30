// O que a pessoa precisa ver para responder: a posição de onde a técnica parte e o que significam as palavras difíceis.
import { carregarBonecos } from '@tatame/jogos/acervo.js';
import { carregarAtlas, posicaoNoAtlas } from '@tatame/jogos/atlas.js';
import { pintarDetalhe } from '@tatame/jogos/detalhe.js';
import { miniatura } from '@tatame/jogos/vista3d.js';
import { posicaoDoTexto, tecnica } from '@tatame/nucleo/dados.js';
import { termosDaPergunta } from '@tatame/regras/termos.js';
import { useEffect, useRef, useState } from 'react';
import { cx } from './pecas';
import { Desenho } from './Desenho';

/** Um quadro do boneco de uma técnica, inteiro ou de perto. Sem o arquivo, some sem erro. */
function Quadro({ id, quadro = 0, foco, rotulo, className }: { id: string; quadro?: number; foco?: any[]; rotulo: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null), [ha, setHa] = useState(true);
  useEffect(() => {
    let vivo = true;
    carregarBonecos(tecnica(id).bloco).then((banco: any) => {
      const s = banco.sequencias.find((x: any) => x.tecnica_id === id), q = s?.quadros[quadro], pose = q && banco.poses[q.pose];
      if (!vivo) return;
      if (!pose) { setHa(false); return; }
      if (!foco) { miniatura(ref.current!, pose, { camera: s.camera ?? [-26, 20], rotulo }); return; }
      const c = document.createElement('canvas'), n = Math.min(2, devicePixelRatio || 1);
      c.width = 210 * n; c.height = 140 * n; c.className = 'boneco3d-mini'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', rotulo);
      ref.current!.replaceChildren(c);
      requestAnimationFrame(() => { if (vivo) pintarDetalhe(c, pose, foco as any, undefined); });
    }).catch(() => vivo && setHa(false));
    return () => { vivo = false; };
  }, [id, quadro]);
  return ha ? <div ref={ref} className={className} /> : null;
}

/** Frase curta que descreve a posição no atlas. */
function Resumo({ pos }: { pos: string }) {
  const [texto, setTexto] = useState('');
  useEffect(() => { let vivo = true; carregarAtlas().then((a: any) => vivo && setTexto((posicaoNoAtlas(a, pos) as any)?.resumo ?? '')).catch(() => {}); return () => { vivo = false; }; }, [pos]);
  return <>{texto}</>;
}

const INDIVIDUAL = ['exercicio-individual', 'finalizacao'];
/** `cena` falsa quando a tela já mostra a posição. */
export function CenaDaPergunta({ p, t, respondida, cena = true }: { p: any; t: any; respondida?: boolean; cena?: boolean }) {
  const pos: any = posicaoDoTexto(t.posicao_partida), termos: any[] = termosDaPergunta(p, { t, pos: pos?.id, respondida } as any), so = !pos || INDIVIDUAL.includes(pos.id);
  if (!cena && !termos.length) return null;
  return (
    <div className="grid gap-2" data-cena-pergunta>
      {cena && <figure className="m-0 flex items-center gap-3 rounded-peca bg-peca p-2.5">
        <div className="w-[min(44%,200px)] shrink-0">{so ? <Quadro id={t.id} rotulo={`${t.nome}: você de azul`} /> : <Desenho pos={pos.id} mudo className="!m-0 !w-full !max-w-none" />}</div>
        <figcaption className="min-w-0 text-[.9375rem] leading-snug"><span className="block text-sm text-apoio">A técnica parte daqui</span><strong>{so ? t.nome : pos.nome}</strong><span className="mt-1 block text-sm text-apoio">Você é o azul{so ? '' : ', ele é o amarelo'}.</span></figcaption></figure>}
      {termos.map((x) => <aside key={x.id} data-termo={x.id} className="flex items-center gap-3 rounded-peca bg-sol-suave p-2.5">
        {(x.foto || x.pos) && <div className="w-[min(36%,150px)] shrink-0">{x.foto ? <Quadro id={x.foto.tecnica} quadro={x.foto.quadro} foco={x.foto.foco} rotulo={`${x.nome}, de perto`} /> : <Desenho pos={x.pos} mudo className="!m-0 !w-full !max-w-none" />}</div>}
        <p className={cx('m-0 min-w-0 text-[.9375rem] leading-snug', !x.foto && !x.pos && 'px-1.5 py-1')}><strong className="block">{x.nome}</strong>{x.pos ? <Resumo pos={x.pos} /> : x.texto}</p></aside>)}
    </div>
  );
}
