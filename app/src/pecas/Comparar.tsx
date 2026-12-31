import { useEffect, useState, useRef } from 'react';
import { carregarBonecos } from '@tatame/jogos/acervo.js';
import { paresDoPasso } from '@tatame/jogos/comparar.js';
import { montarVista } from '@tatame/jogos/vista3d.js';
import { tecnicasDaFase } from '@tatame/nucleo/dados.js';
import { Botao } from './pecas';
type Vista = ReturnType<typeof montarVista>;
type Ligacao = { vistas: Set<Vista>; camera?: number[] };

function Modelo({ q, banco, camera, titulo, par, grupo }: {
  q: any; banco: any; camera: number[]; titulo: string; par: any; grupo: Ligacao;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const vista = useRef<Vista | null>(null);
  useEffect(() => {
    const el = ref.current!;
    const poses = [banco.poses[par.erro.pose], banco.poses[par.certo.pose]];
    const aoGirar = (g: number, a: number, movendo: boolean) => {
      grupo.camera = [g, a];
      for (const outra of grupo.vistas) if (outra !== vista.current) outra.orientar(g, a, movendo);
    };
    const v = montarVista(el, {
      pose: banco.poses[q.pose], poses, camera: grupo.camera ?? camera, rotulo: titulo,
      angulos: false, proporcao: 0.8, aoGirar,
    } as any);
    grupo.vistas.add(v);
    vista.current = v;
    return () => {
      grupo.vistas.delete(v);
      vista.current = null;
      v.encerrar();
      el.replaceChildren();
    };
  }, [banco, camera, par.erro, par.certo, grupo]);
  useEffect(() => {
    vista.current?.mostrar(banco.poses[q.pose], { destaque: q.destaque ?? [] } as any);
    ref.current?.querySelector('.boneco3d-palco')?.setAttribute('aria-label', titulo + '. Arraste ou use as setas para girar');
  }, [q, banco, titulo, camera, par.erro, par.certo, grupo]);
  return (
    <figure className="m-0 min-w-0">
      <figcaption aria-live="polite" className="font-bold">{titulo}</figcaption>
      <div ref={ref} />
    </figure>
  );
}
const angulos = [
  [-26, 20],
  [0, 10],
  [90, 12],
  [0, 78],
];
function Par({ t }: { t: any }) {
  const [modo, mudarModo] = useState<'duplo' | 'erro' | 'certo'>('duplo');
  const [grupo, ligar] = useState<Ligacao>(() => ({ vistas: new Set() }));
  const [banco, set] = useState<any>(),
    [i, ir] = useState(-1),
    [angulo, girar] = useState(0),
    [vez, tentar] = useState(0);
  useEffect(() => {
    let vivo = true;
    carregarBonecos(t.bloco)
      .then((b:any) => {
        if (vivo) set(b);
      })
      .catch(() => {
        if (vivo) set(false);
      });
    return () => {
      vivo = false;
    };
  }, [t.bloco, vez]);
  if (banco === false)
    return (
      <Botao
        onClick={() => {
          set(undefined);
          tentar(vez + 1);
        }}
      >
        Tentar carregar novamente
      </Botao>
    );
  if (!banco) return <p role="status">Carregando posições…</p>;
  const s = banco.sequencias.find((x: any) => x.tecnica_id === t.id);
  const pares = s ? paresDoPasso(s, banco.poses) : [],
    j = i < 0 ? pares.length - 1 : i,
    p = pares[j];
  if (!p) return <p>Sem comparação disponível para esta técnica.</p>;
  const camera = angulo === 0 && s.camera ? s.camera : angulos[angulo];
  return (
    <>
      <p className="apoio">
        {s.origem === 'ficha' ? 'Ilustração baseada na ficha. ' : ''}Estudo livre, sem nota. Arraste para girar os dois modelos juntos ou use as setas do teclado.
      </p>
      <label>
        Ângulo dos dois modelos
        <select value={angulo} onChange={(e) => { ligar({ vistas: new Set() }); girar(+e.target.value); }}>
          {['Recomendado', 'De frente', 'De lado', 'De cima'].map((x, k) => (
            <option key={x} value={k}>
              {x}
            </option>
          ))}
        </select>
      </label>
      <div className="my-3 flex flex-wrap gap-2" role="group" aria-label="Como comparar">
        {(['duplo', 'erro', 'certo'] as const).map((m, k) => (
          <button type="button" key={m} data-vista={m} className="chip" aria-pressed={modo === m}
            onClick={() => mudarModo(m)}>{['Ambos', 'Erro', 'Correção'][k]}</button>
        ))}
        <Botao tom="leve" onClick={() => { girar(0); ligar({ vistas: new Set() }); }}>Repor câmera</Botao>
      </div>
      <div data-comparacao={t.id} className={modo === 'duplo' ? 'grid gap-3 sm:grid-cols-2' : 'mx-auto max-w-xl'}>
        <Modelo titulo={modo === 'certo' ? 'Correção' : 'Erro'} q={modo === 'certo' ? p.certo : p.erro}
          banco={banco} par={p} grupo={grupo} camera={camera} />
        {modo === 'duplo' && <Modelo titulo="Correção" q={p.certo} banco={banco} par={p} grupo={grupo} camera={camera} />}
      </div>
      <p>
        <strong>Consequência do erro · </strong>
        {s.erro.fim}
      </p>
      <p aria-live="polite">
        <strong>Passo {p.passo + 1} · </strong>
        {t.passos[p.passo]}
      </p>
      {pares.length > 1 && (
        <div className="flex flex-wrap items-center gap-2">
          <Botao disabled={!j} onClick={() => ir(j - 1)}>
            Anterior
          </Botao>
          {j + 1}/{pares.length}
          <Botao disabled={j === pares.length - 1} onClick={() => ir(j + 1)}>
            Próximo
          </Botao>
        </div>
      )}
    </>
  );
}
export function Comparar({ tecnica }: { tecnica?: any }) {
  const [aberto, abrir] = useState(false),
    [id, escolher] = useState('');
  const lista: any[] = tecnica ? [tecnica] : tecnicasDaFase('exame');
  const t = lista.find((x) => x.id === id) ?? lista[0];
  return (
    <details
      className="mt-4 rounded-peca border border-costura p-4"
      onToggle={(e) => abrir(e.currentTarget.open)}
    >
      <summary className="min-h-11 cursor-pointer font-bold">
        {tecnica ? 'Comparar erro e correção em 3D' : 'Comparar em 3D · ' + lista.length + ' técnicas do exame'}
      </summary>
      {aberto && t && (
        <>
          {!tecnica && (
            <label>
              Técnica do exame
              <select className="w-full" value={t.id} onChange={(e) => escolher(e.target.value)}>
                {lista.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.id} · {x.nome}
                  </option>
                ))}
              </select>
            </label>
          )}
          <Par key={t.id} t={t} />
          {!tecnica && (
            <a className="mt-3 inline-flex min-h-11 items-center" href={'#/tecnica/' + t.id}>
              Abrir ficha de {t.nome}
            </a>
          )}
        </>
      )}
    </details>
  );
}
