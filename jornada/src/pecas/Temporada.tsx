import { useState } from 'react';
import { hoje, somarDias, dataCurta, inicioSemana } from '../../../public/js/nucleo/datas.js';
import { useRegistro } from '../../../prato/src/pecas/registro.ts';
import * as T from '../tatame.ts';
import { pesagens } from '../dados.ts';
import { carga, estabilidade } from '../regras/temporada.ts';
export function Missao() {
  const h = hoje(),
    f = T.foco(h),
    s = T.semana(inicioSemana(h)),
    m = T.meta(),
    d = T.desempenho(somarDias(h, -29), h).sofreu.principal;
  return (
    <p>
      <strong>Missão de hoje · </strong>
      {s.pausa ? (
        'Respeite sua pausa.'
      ) : m.feitas < m.total && f ? (
        <a href={'/#/tecnica/' + f.id}>
          Estudar {f.nome} · faltam {m.total - m.feitas} análises
        </a>
      ) : d ? (
        'Rever a defesa de ' + d.nome + ' (' + d.n + ' sofridas em 30 dias).'
      ) : (
        'Recorde um detalhe do último treino.'
      )}
    </p>
  );
}
export function Temporada() {
  const [aberto, set] = useState(false);
  return (
    <details className="cartao caderno" onToggle={(e) => set(e.currentTarget.open)}>
      <summary>Minha temporada · metas e carga</summary>
      {aberto && <Painel />}
    </details>
  );
}
function Painel() {
  const [n, trocar] = useState(30),
    [r, salvar] = useRegistro<Record<string, number>>('esforco', {});
  const h = hoje(),
    todos = T.treinos()
      .filter((x) => x.data <= h)
      .sort((a, b) => b.data.localeCompare(a.data)),
    p = pesagens();
  const [meta, definir] = useRegistro('marco', { inicio: h, dias: 30, alvo: 10 });
  function periodo(d: number, fim = h) {
    const i = somarDias(fim, 1 - d),
      t = todos.filter((x) => x.data >= i && x.data <= fim);
    return {
      ...T.desempenho(i, fim),
      pesos: p.filter((x) => x.data >= i && x.data <= fim).map((x) => x.peso),
      c: carga(t, r),
    };
  }
  const e = estabilidade(periodo(14), periodo(14, somarDias(h, -14))),
    fim = somarDias(meta.inicio, meta.dias - 1),
    feitos = todos.filter((x) => x.data >= meta.inicio && x.data <= fim).length;
  const s = T.semana(inicioSemana(h));
  return (
    <>
      <h3>
        Até {dataCurta(fim)} · {feitos}/{meta.alvo} treinos
      </h3>
      <progress value={feitos} max={meta.alvo} />
      <p>
        Semana · {s.treinos}/{s.metaTreinos} treinos · {s.estudos}/{s.metaEstudos} estudos · {s.mobilidade}/
        {s.metaMobilidade} mobilidades
      </p>
      <form
        onSubmit={(ev) => {
          ev.preventDefault();
          const f = new FormData(ev.currentTarget);
          definir({ inicio: h, dias: +String(f.get('dias')), alvo: +String(f.get('alvo')) });
        }}
      >
        <label>
          Treinos <input type="number" name="alvo" required min={1} max={365} defaultValue={meta.alvo} />
        </label>
        <label>
          {' '}
          em{' '}
          <select name="dias" defaultValue={meta.dias}>
            {[30, 90, 180, 365].map((d) => (
              <option key={d} value={d}>
                {d} dias
              </option>
            ))}
          </select>
        </label>
        <button className="botao">Iniciar meta hoje</button>
      </form>
      <h3>Ritmo e precisão</h3>
      <label>
        Comparar períodos de{' '}
        <select value={n} onChange={(ev) => trocar(+ev.target.value)}>
          {[7, 30, 90, 180, 365].map((d) => (
            <option key={d} value={d}>
              {d} dias
            </option>
          ))}
        </select>
      </label>
      {[h, somarDias(h, -n)].map((data, i) => {
        const { c, total, acertos } = periodo(n, data);
        return (
          <p key={data}>
            <strong>{i ? 'Anterior' : 'Atual'}</strong> · {c.total} treinos ·{' '}
            {total ? Math.round((100 * acertos) / total) + '% em ' + total + ' questões' : 'sem questões'} · carga{' '}
            {c.valor ?? '—'} ({c.n}/{c.total} registros)
          </p>
        );
      })}
      {(e.tecnica || e.peso) && (
        <p>
          Últimos 14 dias contra os 14 anteriores ·{' '}
          {e.tecnica
            ? 'Precisão estável (variação menor que 3 pontos percentuais). Revise ' +
              (periodo(28).grupos[0]?.nome ?? 'os erros') +
              '. '
            : ''}
          {e.peso ? 'Peso médio estável (variação menor que 0,5%).' : ''}
        </p>
      )}
      <details>
        <summary>Registrar esforço · minutos × percepção</summary>
        <p>
          1 muito leve a 10 máximo. Dados só neste aparelho. Treinos sem duração ou esforço ficam fora da soma.
        </p>
        {todos.slice(0, 30).map((t) => (
          <p key={t.id}>
            <label>
              {dataCurta(t.data)} · {t.duracaoMin ?? '—'} min{' '}
              <select
                disabled={!t.duracaoMin}
                value={r[t.id] || ''}
                onChange={(ev) => salvar({ ...r, [t.id]: +ev.target.value })}
              >
                <option value="">Sem nota</option>
                {Array.from({ length: 10 }, (_, i) => (
                  <option key={i}>{i + 1}</option>
                ))}
              </select>
            </label>
          </p>
        ))}
      </details>
    </>
  );
}
