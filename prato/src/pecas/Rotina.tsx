import { useState } from 'react';
import { hoje, somarDias } from '../../../public/js/nucleo/datas.js';
import { useRegistro } from './registro.ts';
import { alimento, buscar, item } from '../regras/alimentos.ts';
import * as E from '../nucleo/estado.ts';
import type { Porcao, RefeicaoId } from '../tipos.ts';
export function Quilo({ data }: { data: string }) {
  const [q, buscarPor] = useState(''),
    [itens, mudar] = useState<Porcao[]>([]),
    [kg, preco] = useState(''),
    [ids, salvos] = useState<string[]>([]),
    [ref, definir] = useState<RefeicaoId>('almoco');
  const peso = itens.reduce((s, x) => s + x.gramas, 0);
  return (
    <details className="cartao caderno">
      <summary>Restaurante por quilo</summary>
      <label>
        Preço por kg (R$){' '}
        <input type="number" step=".01" min="0" value={kg} onChange={(e) => preco(e.target.value)} />
      </label>
      <p>
        <label>
          Adicionar ao prato <input type="search" value={q} onChange={(e) => buscarPor(e.target.value)} />
        </label>
      </p>
      {q.trim() &&
        buscar(q, 5).map(({ alimento: a }) => (
          <button
            className="botao secundario"
            key={a.id}
            disabled={itens.some((x) => x.alimentoId === a.id)}
            onClick={() => {
              mudar([...itens, item(a, 100)]);
              buscarPor('');
            }}
          >
            {a.n}
          </button>
        ))}
      <form
        onSubmit={(ev) => {
          ev.preventDefault();
          const novos = E.guardarVarios(
            'comidas',
            itens.map((x) => ({ ...x, data, refeicao: ref, origem: 'quilo', estimada: true })),
          );
          if (novos.length) {
            salvos(novos);
            mudar([]);
          }
        }}
      >
        {itens.map((x, i) => (
          <p key={x.alimentoId}>
            <label>
              {x.nome} (g){' '}
              <input
                type="number"
                min={1}
                max={5000}
                required
                value={x.gramas || ''}
                onChange={(e) =>
                  mudar(itens.map((v, j) => (j === i ? item(alimento(v.alimentoId)!, +e.target.value) : v)))
                }
              />
            </label>
            <button
              type="button"
              className="botao secundario"
              onClick={() => mudar(itens.filter((_, j) => j !== i))}
            >
              Retirar
            </button>
          </p>
        ))}
        {!!itens.length && (
          <>
            <p role="status">
              {peso} g líquidos · {Math.round(E.somar(itens).kcal)} kcal estimadas{' '}
              {+kg > 0 ? '· R$ ' + ((peso * Number(kg)) / 1000).toFixed(2) : ''}
            </p>
            <label>
              Refeição{' '}
              <select value={ref} onChange={(e) => definir(e.target.value as RefeicaoId)}>
                {E.REFEICOES.map(([id, n]) => (
                  <option key={id} value={id}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <button className="botao">Registrar prato</button>
          </>
        )}
      </form>
      {!!ids.length && (
        <button
          className="botao secundario"
          onClick={() => {
            E.excluir('comidas', ids);
            salvos([]);
          }}
        >
          Desfazer último prato
        </button>
      )}
    </details>
  );
}
type Rotina = { nome: string; hora: string; inicio: string; dias: Record<string, string> };
export function Suplementos() {
  const [lista, gravar] = useRegistro<Rotina[]>('suplementos', []),
    h = hoje();
  return (
    <details className="cartao caderno">
      <summary>Rotina de suplementos</summary>
      <p>
        Registro diário local, sem ajuste de doses ou calorias. Registre produtos calóricos também como alimentos.
      </p>
      <form
        onSubmit={(ev) => {
          ev.preventDefault();
          const f = new FormData(ev.currentTarget),
            nome = String(f.get('nome')).trim(),
            hora = String(f.get('hora'));
          if (
            nome &&
            !lista.some((x) => x.nome === nome && x.hora === hora) &&
            gravar([...lista, { nome, hora, inicio: h, dias: {} }])
          )
            ev.currentTarget.reset();
        }}
      >
        <label>
          Produto <input required maxLength={60} name="nome" />
        </label>
        <label>
          Horário <input name="hora" type="time" required />
        </label>
        <button className="botao">Adicionar</button>
      </form>
      {lista.map((x, i) => {
        const semana = Array.from({ length: 7 }, (_, j) => somarDias(h, -j)).filter((d) => d >= x.inicio);
        return (
          <section key={i}>
            <h3>
              {x.nome} · {x.hora}
            </h3>
            <p>
              Últimos {semana.length} dias · {semana.filter((d) => x.dias[d]).length} registros
            </p>
            <button
              className="botao"
              onClick={() => {
                const dias = { ...x.dias };
                if (dias[h]) delete dias[h];
                else dias[h] = new Date().toTimeString().slice(0, 5);
                gravar(lista.map((r, j) => (i === j ? { ...x, dias } : r)));
              }}
            >
              {x.dias[h] ? 'Desfazer registro das ' + x.dias[h] : 'Marcar agora'}
            </button>
            <button
              className="botao secundario"
              onClick={() => {
                if (confirm('Apagar esta rotina e seu histórico?')) gravar(lista.filter((_, j) => i !== j));
              }}
            >
              Excluir rotina
            </button>
          </section>
        );
      })}
    </details>
  );
}
