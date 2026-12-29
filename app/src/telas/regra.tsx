import { CUMPRIU, comDor, filaRegras, regra } from '@tatame/jogos/regra-do-dia.js';
import { base, tecnica } from '@tatame/nucleo/dados.js';
import { hoje } from '@tatame/nucleo/datas.js';
import * as E from '@tatame/nucleo/estado.js';
import { focoDoDia } from '@tatame/regras/foco.js';
import { Botao, Peca, Selo } from '../pecas/pecas';

/** "Só uma regra hoje": o convite em Hoje e em Jogar. O resultado é marcado no registro do treino. */
export function RegraDoDia({ className }: { className?: string }) {
  const data = hoje(), estado: any = E.obter(), guardada = (E.plano(data) as any)?.regra;
  const feito = (E.treinosDoDia(data) as any[]).find((t) => regra(t.regra?.id))?.regra;
  const dor = comDor(estado.treinos, data), foco: any = focoDoDia(estado, base.tecnicas, data);
  const fila = filaRegras(data, tecnica(foco?.id)?.objetivo_tipo, dor);
  const r = regra(feito?.id) ?? regra(guardada?.id) ?? fila[0];
  const salvar = (mudanca: object) => E.definirPlano(data, { regra: mudanca });
  return (
    <Peca titulo="Só uma regra hoje" className={className}>
      <p className="mb-2 text-xl leading-snug font-bold tracking-[-.015em] text-balance">{r.texto}</p>
      <p className="apoio">{r.porque}{dor ? ' Regra leve, porque você marcou dor nos últimos 14 dias.' : ''}</p>
      {feito ? <Selo tom="sol">{(CUMPRIU as any)[feito.cumpriu] ?? 'Registrada'}</Selo>
        : guardada?.aceita ? <><p className="m-0"><strong>Valendo hoje.</strong> No registro do treino, marque se cumpriu e o que descobriu.</p><Botao tom="texto" data-tirar onClick={() => salvar({ id: r.id, trocou: !!guardada.trocou, aceita: false })}>Tirar a regra</Botao></>
          : <div className="flex flex-wrap gap-2"><Botao tom="contorno" data-aceitar onClick={() => salvar({ id: r.id, trocou: !!guardada?.trocou, aceita: true })}>Vou com essa</Botao>
            {!guardada?.trocou && <Botao tom="texto" data-trocar onClick={() => salvar({ id: fila.find((x: any) => x.id !== r.id)!.id, trocou: true, aceita: false })}>Trocar (1 vez)</Botao>}</div>}
    </Peca>
  );
}
