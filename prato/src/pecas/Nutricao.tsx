import { useState } from 'react';
import { useRegistro } from './registro.ts';
import { campos, somarCampo, custoProteina, type Ficha } from '../regras/rotulos.ts';
import { alimento, buscar } from '../regras/alimentos.ts';
import { listaDeCompras } from '../regras/cardapio.ts';
import { custoSemanal, type Precos } from '../regras/orcamento.ts';
import { semanaDoCardapio } from '../nucleo/contexto.ts';
import * as E from '../nucleo/estado.ts';
import type { Comida } from '../tipos.ts';
const preco = campos[7];
export function Nutricao({ itens }: { itens: Comida[] }) {
  const [aberto, set] = useState(false);
  return (
    <details className="cartao caderno" onToggle={(e) => set(e.currentTarget.open)}>
      <summary>Nutrientes e custo das refeições</summary>
      {aberto && <Painel itens={itens} />}
    </details>
  );
}
function Painel({ itens }: { itens: Comida[] }) {
  const [fichas, gravar] = useRegistro<Record<string, Ficha>>('rotulos', {}),
    [q, busca] = useState(''),
    [id, abrir] = useState('');
  const a = alimento(id),
    ler = (i: string): Ficha => ({ Sódio: alimento(i)?.sodio, ...fichas[i] });
  const ranking = Object.keys(fichas)
    .flatMap((i) => {
      const x = alimento(i),
        v = custoProteina(fichas[i][preco] ?? 0, x?.g[1] ?? 0);
      return x && v ? [{ i, n: x.n, v }] : [];
    })
    .sort((a, b) => a.v - b.v);
  return (
    <>
      <p>
        Sódio da TACO e dados de rótulos por 100 g. Totais parciais em mg, salvo indicação. Cobertura por item.
      </p>
      {campos.slice(0, 7).map((c) => {
        const { valor, n } = somarCampo(itens, c, ler);
        return (
          <p key={c}>
            {c} · {n ? valor.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) : '—'} · {n}/{itens.length}
          </p>
        );
      })}
      <label>
        Rótulo ou preço <input placeholder="Buscar alimento" value={q} onChange={(e) => busca(e.target.value)} />
      </label>
      {q.trim() &&
        buscar(q, 5).map(({ alimento: x }) => (
          <button className="botao secundario" key={x.id} onClick={() => abrir(x.id)}>
            {x.n}
          </button>
        ))}
      {a && (
        <form
          key={id}
          onSubmit={(ev) => {
            ev.preventDefault();
            const data = new FormData(ev.currentTarget),
              nova: Ficha = {};
            for (const c of campos) if (data.get(c)) nova[c] = Number(data.get(c));
            if (gravar({ ...fichas, [id]: nova })) {
              abrir('');
              busca('');
            }
          }}
        >
          <h3>{a.n}</h3>
          <p>Deixe em branco o que não souber. Salvo neste aparelho.</p>
          {campos.map((c) => (
            <p key={c}>
              <label>
                {c} <input type="number" step="any" min="0" max="100000" name={c} defaultValue={fichas[id]?.[c]} />
              </label>
            </p>
          ))}
          <button className="botao">Salvar rótulo</button>
        </form>
      )}
      <h3>Preço de 25 g de proteína</h3>
      {ranking.length ? (
        ranking.map((x) => (
          <button key={x.i} className="botao secundario" onClick={() => abrir(x.i)}>
            {x.n} · R$ {x.v.toFixed(2)}
          </button>
        ))
      ) : (
        <p>Informe preços por kg para comparar alimentos com proteína.</p>
      )}
      <Receitas />
    </>
  );
}
function Receitas() {
  const [teto, definir] = useState(''),
    [precos] = useRegistro<Precos>('precos', {});
  const vistas = new Set<string>();
  const lista =
    Number(teto) > 0
      ? semanaDoCardapio()
          .flatMap((d) =>
            d.refeicoes.flatMap((r) => {
              const itens = listaDeCompras([{ ...d, refeicoes: [r] }], E.lista('alimentos')).flatMap(
                (x) => x.itens,
              );
              const c = custoSemanal(itens, precos, new Set());
              if (!itens.length || c.contados !== itens.length || c.semana > Number(teto) || vistas.has(r.nome))
                return [];
              vistas.add(r.nome);
              return [{ r, v: c.semana }];
            }),
          )
          .sort((a, b) => a.v - b.v)
      : [];
  return (
    <>
      <h3>Receitas do cardápio</h3>
      <label>
        Até R$ por refeição{' '}
        <input min="0" type="number" step=".01" value={teto} onChange={(ev) => definir(ev.target.value)} />
      </label>
      <p>Usa os preços da lista de compras do Plano. Só entram refeições com todos os ingredientes cotados.</p>
      {teto && !lista.length && <p>Nenhuma opção com preço completo dentro do limite.</p>}
      {lista.slice(0, 6).map(({ r, v }) => (
        <details key={r.nome}>
          <summary>
            {r.nome} · R$ {v.toFixed(2)}
          </summary>
          <p>{r.itens.map((x) => x.nome + ' ' + Math.round(x.gramas) + ' g').join(', ')}</p>
          {r.como}
        </details>
      ))}
    </>
  );
}
