import { base, tecnica } from '@tatame/nucleo/dados.js';
import { dataCurta } from '@tatame/nucleo/datas.js';
import * as E from '@tatame/nucleo/estado.js';
import { historicoMissoes, proximasMissoes } from '@tatame/regras/missoes.js';
import { Dobra } from '../pecas/Dobra';
import { Peca } from '../pecas/pecas';

export const concluidas = (itens: any[]) => itens.filter((m) => m.feito === m.meta).length;

/** O que praticar no próximo treino, com quantas repetições. */
export function Missoes({ className }: { className?: string }) {
  const estado = E.obter(), metas: any[] = proximasMissoes(estado, base.tecnicas), anteriores: any[] = historicoMissoes(estado.treinos), ultima = anteriores[0];
  return (
    <Peca titulo="Missões do próximo treino" className={className}>
      <ul className="m-0 list-none divide-y divide-costura p-0">
        {metas.map((m) => (
          <li key={m.id ?? m.texto} className="flex items-center gap-4 py-3 first:pt-0">
            <strong className="digito w-12 shrink-0 text-center text-[2.5rem] text-elo">{m.meta}<span className="text-[.6em]">×</span></strong>
            <div className="min-w-0 leading-snug">{m.tecnicaId && tecnica(m.tecnicaId) ? <a className="font-semibold" href={`#/tecnica/${m.tecnicaId}`}>{m.texto}</a> : <span className="font-semibold">{m.texto}</span>}
              <span className="mt-0.5 block text-sm text-apoio">{m.motivo}{m.anterior ? ` · Última vez ${m.anterior}` : ''}</span></div>
          </li>
        ))}
      </ul>
      <p className="apoio mt-2 mb-0">Combine com o professor e respeite seus limites. No registro do treino, marque quantas vezes praticou cada uma.{ultima ? ` Em ${dataCurta(ultima.data)}, você concluiu ${concluidas(ultima.itens)} de ${ultima.itens.length}.` : ''}</p>
      {!!anteriores.length && (
        <Dobra titulo="Histórico de missões" className="mt-1">
          <p className="apoio">A meta de repetições usa o último resultado informado em 30 dias. Sobe quando você a alcança e diminui se faltar prática, entre uma e quatro repetições.</p>
          {anteriores.slice(0, 10).map((t, i) => (
            <div key={i}><h4>{dataCurta(t.data)} · {concluidas(t.itens)} de {t.itens.length} concluídas</h4>
              <ul className="mt-0 list-none p-0">{t.itens.map((m: any, k: number) => <li key={k} className="flex gap-3 py-1"><strong className="digito text-xl leading-6">{m.feito}/{m.meta}</strong>{m.texto}</li>)}</ul></div>
          ))}
          {anteriores.length > 10 && <p className="apoio">Últimos dez registros. Consulte os demais no calendário.</p>}
        </Dobra>
      )}
    </Peca>
  );
}
