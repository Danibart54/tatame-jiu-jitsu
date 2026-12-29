import { carregarBonecos } from '@tatame/jogos/acervo.js';
import { lotes } from '@tatame/jogos/capas-exame.js';
import { miniatura, montarVista } from '@tatame/jogos/vista3d.js';
import { tecnica } from '@tatame/nucleo/dados.js';
import { useEffect, useRef, useState } from 'react';
import { abrirFolha, fecharFolha } from '../base/folha';
import { Dobra } from '../pecas/Dobra';
import { Atalho, Chip } from '../pecas/pecas';

const capas: Record<string, [number, number, number]> = Object.assign({}, ...lotes.map(([, itens]: any) => itens));
export const temCapa = (id: string) => Object.hasOwn(capas, id);
const TIPOS: Record<string, string> = { continuacao: 'Continuar', defesa: 'Defesa', ataque: 'Ataque', variacao: 'Variação', vizinho: 'Comparar' };

async function obter(id: string) {
  const t = tecnica(id), [n, giro, altura] = capas[id], banco: any = await carregarBonecos(t.bloco);
  const seq = banco.sequencias.find((s: any) => s.tecnica_id === id);
  return { pose: banco.poses[seq.quadros[n].pose], camera: [giro, altura], legenda: seq.detalhes[n][0] as string };
}

function Ampliada({ id }: { id: string }) {
  const ref = useRef<HTMLDivElement>(null), [legenda, setLegenda] = useState('Carregando posição…'), t = tecnica(id);
  useEffect(() => {
    let vivo = true;
    obter(id).then(({ pose, camera, legenda: l }) => { if (vivo) { montarVista(ref.current!, { pose, camera, rotulo: t.nome, acelerarPausa: true }); setLegenda(`${l} · Você de azul. Arraste para girar.`); } })
      .catch(() => vivo && setLegenda('Prévia indisponível. Abra a ficha para tentar novamente.'));
    return () => { vivo = false; };
  }, [id]);
  return <><div ref={ref} /><p className="apoio mt-2">{legenda}</p>
    <Atalho largo href={`#/tecnica/${id}#movimento`} onClick={() => fecharFolha()}>Ver movimento completo</Atalho>
    <div className="mt-3 flex flex-wrap gap-2">{t.ligacoes.filter((l: any) => TIPOS[l.tipo] && temCapa(l.id)).map((l: any) => <Chip key={l.id} data-relacionada={l.id} onClick={() => ampliar(l.id)}>{TIPOS[l.tipo]} · {tecnica(l.id).nome}</Chip>)}</div></>;
}
const ampliar = (id: string) => { abrirFolha(tecnica(id).nome, <Ampliada id={id} />); };

/** Miniatura 3D que amplia e gira. Só desenha quando aparece na tela. */
export function Capa3D({ id }: { id: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let vivo = true;
    const olho = new IntersectionObserver((e) => {
      if (!e.some((x) => x.isIntersecting)) return;
      olho.disconnect();
      obter(id).then(({ pose, camera }) => { if (vivo) miniatura(ref.current!, pose, { camera, proporcao: 2 / 3, nitidez: 2 }); }).catch(() => { /* o botão ainda abre a ficha */ });
    });
    olho.observe(ref.current!);
    return () => { vivo = false; olho.disconnect(); };
  }, [id]);
  return <button className="capa-exame" type="button" data-ampliar={id} aria-label={`Ampliar ${tecnica(id).nome} em 3D`} onClick={() => ampliar(id)}><span ref={ref}>3D</span></button>;
}

export function Galeria() {
  const [aberta, setAberta] = useState(false), [lote, setLote] = useState(0);
  return (
    <Dobra className="galeria-exame rounded-peca bg-peca px-4 sm:px-5" aoMudar={setAberta} titulo={<span className="text-xl">Posições do exame em 3D</span>}>
      <label>Grupo <select value={lote} onChange={(e) => setLote(Number(e.target.value))}>{lotes.map(([nome]: any, i: number) => <option key={nome} value={i}>{nome}</option>)}</select></label>
      <p className="apoio mt-2">Toque na miniatura para ampliar e girar.</p>
      {aberta && <div className="grade-exame">{Object.keys(lotes[lote][1]).map((id) => <div key={id}><Capa3D id={id} /><a href={`#/tecnica/${id}`}>{tecnica(id).nome}</a></div>)}</div>}
    </Dobra>
  );
}
