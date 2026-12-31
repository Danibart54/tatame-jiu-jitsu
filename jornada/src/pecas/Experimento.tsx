import { hoje, somarDias, diferencaDias } from '../../../public/js/nucleo/datas.js';
import { useRegistro } from '../../../prato/src/pecas/registro.ts';
import { dias } from '../dados.ts';
type Teste = { inicio: string; n: number; meta: string };
export function Experimento() {
  const [teste, salvar] = useRegistro<Teste | null>('experimento', null);
  const h = hoje();
  if (!teste)
    return (
      <details className="cartao caderno">
        <summary>Experimentar um hábito</summary>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget),
              meta = String(f.get('meta')).trim();
            if (meta) salvar({ inicio: h, meta, n: Number(f.get('n')) });
          }}
        >
          <label>
            Hábito <input name="meta" placeholder="Ex. Estudar depois do almoço" required maxLength={90} />
          </label>
          <label>
            Duração{' '}
            <select name="n">
              <option value="14">14 dias</option>
              <option value="30">30 dias</option>
            </select>
          </label>
          <button className="botao">Começar hoje</button>
        </form>
      </details>
    );
  const { inicio, n, meta } = teste,
    feitos = Math.max(0, Math.min(n, diferencaDias(inicio, h)));
  return (
    <section className="cartao caderno">
      <h3>
        {meta} · {feitos}/{n} dias completos
      </h3>
      <progress max={n} value={feitos} />
      {feitos > 0 ? (
        [inicio, somarDias(inicio, -feitos)].map((d, i) => {
          const l = dias(d, somarDias(d, feitos - 1)),
            energia = l.flatMap((x) => (x.energia == null ? [] : [x.energia]));
          return (
            <p key={d}>
              {i ? 'Antes' : 'Durante'} · {l.filter((x) => x.treinos).length} dias com treino ·{' '}
              {l.filter((x) => x.analises).length} com estudo · energia média{' '}
              {energia.length ? (energia.reduce((a, b) => a + b, 0) / energia.length).toFixed(1) : '—'} (
              {energia.length} registros)
            </p>
          );
        })
      ) : (
        <p>A primeira comparação aparece amanhã.</p>
      )}
      <p>Somente registros deste aparelho. A comparação não prova causa.</p>
      <button
        className="botao secundario"
        onClick={() => {
          if (confirm('Encerrar e apagar o experimento? Seus registros diários continuam.')) salvar(null);
        }}
      >
        Encerrar experimento
      </button>
    </section>
  );
}
