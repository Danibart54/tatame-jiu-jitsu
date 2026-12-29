import { carregarBonecos } from '@tatame/jogos/acervo.js';
import { prova } from '@tatame/jogos/simulado-3d.js';
import { tecnica } from '@tatame/nucleo/dados.js';
import { embaralhar } from '@tatame/nucleo/ui.js';
import { useEffect, useRef, useState } from 'react';
import { Vista } from '../pecas/Jogo';
import { Botao, cx } from '../pecas/pecas';

/** Cinco situações do exame para ler no boneco. Mora dentro de Jogar. */
export default function Simulado3D() {
  const [fila, setFila] = useState<any[]>(prova), [i, setI] = useState(0), [rever, setRever] = useState<any[]>([]), [cena, setCena] = useState<any>(null), [escolha, setEscolha] = useState<string | null>(null), [vez, setVez] = useState(0);
  const titulo = useRef<HTMLHeadingElement>(null), seguir = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (i >= fila.length) return;
    let vivo = true;
    const [id, indice, , pergunta, certa, b, c] = fila[i], t = tecnica(id);
    setCena(null); setEscolha(null);
    carregarBonecos(t.bloco).then((banco: any) => {
      if (!vivo) return;
      const seq = banco.sequencias.find((s: any) => s.tecnica_id === id);
      setCena({ opcoes: { pose: banco.poses[seq.quadros[indice].pose], camera: seq.camera, rotulo: pergunta }, respostas: embaralhar([certa, b, c]) });
    }).catch(() => vivo && setCena('erro'));
    return () => { vivo = false; };
  }, [i, fila, vez]);
  useEffect(() => { titulo.current?.focus({ preventScroll: true }); }, [cena, i]);
  useEffect(() => { seguir.current?.focus({ preventScroll: true }); }, [escolha]);
  if (i >= fila.length) return <><h3 ref={titulo} tabIndex={-1}>Você acertou {i - rever.length} de {i}</h3>{rever.map((t) => <p key={t.id}><a href={`#/tecnica/${t.id}`}>Rever {t.nome}</a></p>)}<Botao onClick={() => { setRever([]); setI(0); setFila(prova()); }}>Tentar outra rodada</Botao></>;
  if (!cena) return <p role="status" className="m-0">Preparando cena…</p>;
  if (cena === 'erro') return <><p>Cena indisponível.</p><Botao onClick={() => setVez(vez + 1)}>Tentar de novo</Botao></>;
  const [, , tipo, pergunta, certa, , , motivo] = fila[i];
  return (
    <><h3 ref={titulo} tabIndex={-1}>{i + 1}/5 · {tipo} · Você de azul</h3>
      <div className="grid gap-4 md:grid-cols-2"><Vista opcoes={cena.opcoes} />
        <div><p className="text-lg font-semibold">{pergunta}</p>
          {cena.respostas.map((x: string) => <Botao key={x} tom="contorno" largo className={cx('mt-2', escolha && x === certa && '!bg-certo-suave !text-certo')} disabled={!!escolha} onClick={() => { setEscolha(x); if (x !== certa) setRever([...rever, tecnica(fila[i][0])]); }}>{x}</Botao>)}
          <div data-resposta role="status">{escolha && <><p className="mt-3"><strong>{escolha === certa ? 'Acertou!' : 'Reveja a posição.'} {certa}.</strong> {motivo}</p><button ref={seguir} type="button" className="botao" onClick={() => setI(i + 1)}>{i === 4 ? 'Ver resultado' : 'Próxima cena'}</button></>}</div></div></div></>
  );
}
