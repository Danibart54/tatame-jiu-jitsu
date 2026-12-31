import { useState } from 'react';
import { useRegistro } from './registro.ts';
import { custoSemanal, type ItemCusto, type Precos } from '../regras/orcamento.ts';

const real = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export function Orcamento({ itens, casa }: { itens: ItemCusto[]; casa: ItemCusto[] }) {
  const [precos, salvar] = useRegistro<Precos>('precos', {}),
    [falhou, falha] = useState(false);
  const atualizar = (p: Precos) => falha(!salvar(p));
  const c = custoSemanal(itens, precos, new Set(casa.map((x) => x.nome)));
  return (
    <details className="orcamento">
      <summary>Quanto custa o cardápio?</summary>
      <p className="apoio">
        Informe preços em reais por kg ou por dúzia de ovos. Calculamos o consumo, sem arredondar para embalagens.
      </p>
      <div role="status">
        <strong>
          {c.contados}/{itens.length} preços · {c.contados === itens.length ? 'Total' : 'Parcial'}
        </strong>
        {c.contados > 0 && (
          <>
            <p>
              {real(c.dia)} por dia · {real(c.semana)} por semana · {real(c.mes)} em 30 dias
            </p>
            <p>
              Para comprar nesta semana, descontando a despensa · <b>{real(c.comprar)}</b>
            </p>
          </>
        )}
      </div>
      {falhou && <p role="alert">Não consegui guardar os preços neste aparelho.</p>}
      {itens.map(({ nome }) => {
        const k = 'item:' + nome,
          v = precos[k] ?? '';
        return (
          <label key={k}>
            {nome} ({nome === 'Ovos' ? 'dúzia' : 'kg'})
            <input
              type="text"
              inputMode="decimal"
              maxLength={9}
              placeholder="R$"
              value={v}
              onChange={(ev) => atualizar({ ...precos, [k]: ev.target.value })}
            />
          </label>
        );
      })}
    </details>
  );
}
