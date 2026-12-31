import { useState } from 'react';
import { chaveLocal, contaValida } from '../nucleo/privacidade.ts';
import { custoSemanal, type ItemCusto, type Precos } from '../regras/orcamento.ts';

const chave = chaveLocal('prato.precos.v1');
const real = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
function ler(): Precos {
  try {
    const p = JSON.parse(localStorage.getItem(chave) ?? '{}');
    return p && typeof p === 'object' && !Array.isArray(p) ? p : {};
  } catch {
    return {};
  }
}
export function Orcamento({ itens, casa }: { itens: ItemCusto[]; casa: ItemCusto[] }) {
  const [precos, salvar] = useState(ler),
    [falhou, falha] = useState(false);
  const atualizar = (p: Precos) => {
    salvar(p);
    try {
      if (!contaValida()) throw Error();
      localStorage.setItem(chave, JSON.stringify(p));
      falha(false);
    } catch {
      falha(true);
    }
  };
  const c = custoSemanal(itens, precos, new Set(casa.map((x) => x.nome)));
  return (
    <details className="orcamento">
      <summary>Quanto custa o cardápio?</summary>
      <p className="apoio">
        Informe preços em reais por kg ou por dúzia de ovos. Ficam neste aparelho. Calculamos o consumo, sem
        arredondar para embalagens.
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
