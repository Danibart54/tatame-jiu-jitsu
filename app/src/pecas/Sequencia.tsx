import { useState } from 'react';
import { Botao } from './pecas';
import { PalcoVivo } from './PalcoVivo';
export function Sequencia({ lista }: { lista: any[] }) {
  const [i, mudar] = useState(0),
    [auto, seguir] = useState(false);
  const t = lista[i];
  if (!t) return null;
  return (
    <section>
      <h3 aria-live="polite">
        {i + 1}/{lista.length} · {t.nome}
      </h3>
      <PalcoVivo
        key={i}
        t={t}
        className="mb-8 palco-contido"
        fallback={<p>Sem animação disponível. Avance pelo botão.</p>}
        aoTerminar={() => {
          if (auto && i + 1 < lista.length) mudar(i + 1);
        }}
      />
      <div className="flex flex-wrap gap-2">
        <Botao disabled={!i} onClick={() => mudar(i - 1)}>
          Anterior
        </Botao>
        <Botao disabled={i === lista.length - 1} onClick={() => mudar(i + 1)}>
          Próxima técnica
        </Botao>
      </div>
      <label className="flex min-h-11 items-center gap-2">
        <input type="checkbox" checked={auto} onChange={(ev) => seguir(ev.target.checked)} />
        Avançar ao fim do movimento
      </label>
    </section>
  );
}
