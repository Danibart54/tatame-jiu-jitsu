// O botão que oferece o quiz de uma técnica. Quem passou descansa 30 dias: no lugar dele, diz quando volta.
import { dataCurta } from '@tatame/nucleo/datas.js';
import * as E from '@tatame/nucleo/estado.js';
import { estudar } from '@tatame/nucleo/sessao.js';
import type { ComponentProps } from 'react';
import { irPara } from '../base/rota';
import { Icone } from './Icone';
import { Botao } from './pecas';

export function BotaoQuiz({ id, refazer, opcoes, ...resto }: ComponentProps<typeof Botao> & { id: string; refazer?: boolean; opcoes?: () => Record<string, unknown> }) {
  const volta = E.descansaAte(id), ir = () => estudar('avulsa', { tecnicaId: id, ...opcoes?.() }, irPara);
  if (!volta) return <Botao onClick={ir} {...resto} />;
  return (
    <div className="flex basis-full flex-wrap items-center gap-x-4" data-quiz-feito={id}>
      <p className="m-0 flex min-h-11 items-center gap-2 font-semibold"><Icone nome="check" className="size-5 shrink-0" grosso={3} />Quiz feito. Volta em {dataCurta(volta)}.</p>
      {refazer && <button type="button" data-analisar className="min-h-11 cursor-pointer font-semibold underline underline-offset-4" onClick={ir}>Refazer para treinar</button>}
    </div>
  );
}
