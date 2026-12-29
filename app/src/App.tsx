import { cuidarDoFoco, focarTela } from '@tatame/nucleo/leitor.js';
import { Suspense, useEffect, useLayoutEffect, useRef } from 'react';
import { useRota } from './base/rota';
import { Casca } from './casca/Casca';
import { Protecao } from './casca/Tela';
import { TELAS } from './telas/indice';

/** Depois de cada troca de tela: volta ao topo (ou à âncora) e, no teclado, leva o foco ao título novo. */
function Chegada({ chave, ancora }: { chave: string; ancora: string }) {
  const primeira = useRef(true);
  useLayoutEffect(() => {
    const alvo = ancora ? document.getElementById(ancora) : null;
    if (alvo) alvo.scrollIntoView(); else scrollTo(0, 0);
    const onde = document.activeElement, folha = document.getElementById('folha') as HTMLDialogElement;
    if (!primeira.current && (!onde || onde === document.body) && !folha.open) focarTela(document.getElementById('conteudo')!);
    primeira.current = false;
  }, [chave]);
  return null;
}

export function App() {
  const { chave, rota, param, ancora } = useRota(), Rota = TELAS[rota] ?? TELAS.hoje;
  useEffect(() => { cuidarDoFoco(); }, []);
  return (
    <Casca>
      <main id="conteudo" tabIndex={-1} data-tela={rota} style={{ viewTransitionName: 'tela' }}>
        <Protecao chave={chave}>
          <Suspense fallback={<p className="carregando" role="status">Abrindo…</p>}>
            <Rota key={rota + (param ?? '')} param={param} ancora={ancora} chave={chave} />
            <Chegada chave={chave} ancora={ancora} />
          </Suspense>
        </Protecao>
      </main>
    </Casca>
  );
}
