import type { ReactNode } from 'react';
import { Icone } from './Icone';
import { cx, Oculto } from './pecas';

export type Opcao = { id: string; texto: ReactNode; sub?: ReactNode };
/** As respostas de qualquer pergunta do app. `escolha` nula = ainda sem resposta. */
export function Alternativas({ opcoes, certa, escolha, titulo, tituloId, aoEscolher }: { opcoes: Opcao[]; certa: string; escolha: string | null | undefined; titulo?: string; tituloId?: string; aoEscolher: (id: string) => void }) {
  const feito = escolha != null;
  return (
    <div role="group" aria-label={titulo} aria-labelledby={tituloId} className={cx('alternativas', feito && 'respondida')}>
      {opcoes.map(({ id, texto, sub }, i) => {
        const estado = !feito ? '' : id === certa ? 'certa' : id === escolha ? 'errada' : '';
        return (
          <button key={id} type="button" className="alternativa" data-op={id} data-alt={i} data-estado={estado} disabled={feito} onClick={() => aoEscolher(id)}>
            <span className="letra">{estado ? <Icone nome={estado === 'certa' ? 'check' : 'x'} grosso={3.2} /> : 'ABCD'[i]}</span>
            <span>{texto}{sub && <><br /><span className="apoio">{sub}</span></>}{estado === 'certa' && <Oculto> (resposta certa)</Oculto>}{estado === 'errada' && <Oculto> (sua resposta, errada)</Oculto>}</span>
          </button>
        );
      })}
    </div>
  );
}
