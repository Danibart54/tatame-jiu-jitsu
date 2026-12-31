// Seu ano em uma página, para guardar ou mandar.
import { useRegistro } from '../../../prato/src/pecas/registro.ts';
import type { Leitura } from '../regras/relogio.ts';
import { useState } from 'react';
import * as E from '../../../prato/src/nucleo/estado.ts';
import { n0 } from '../../../prato/src/nucleo/util.ts';
import { Segmento } from '../../../prato/src/pecas/base.tsx';
import { toast } from '../../../prato/src/pecas/loja.ts';
import { serieGordura } from '../../../prato/src/regras/corpo.ts';
import { hoje } from '../../../public/js/nucleo/datas.js';
import { pesagens } from '../dados.ts';
import { MESES, resumirAno, textoDoAno } from '../regras/ano.ts';
import * as T from '../tatame.ts';

export default function SeuAno() {
  const h = hoje(),
    este = h.slice(0, 4),
    passado = String(+este - 1),
    tem = T.treinos().some((t) => t.data.startsWith(passado)),
    [ano, setAno] = useState(tem && h.slice(5, 7) === '01' ? passado : este),
    ms = E.medidas();
  const a = resumirAno({
      ano,
      treinos: T.treinos(),
      dominadas: T.dominadasEm(),
      quiz: T.quizDoAno(ano),
      golpes: T.golpesDoAno(ano),
      diasDeComida: E.lista('comidas').map((c) => c.data),
      cardioMin: E.lista('cardios')
        .filter((c) => c.data.startsWith(ano))
        .reduce((s, c) => s + c.minutos, 0),
      pesos: pesagens(),
      cintura: ms.flatMap((m) => (m.cintura ? [{ data: m.data, valor: m.cintura }] : [])),
      gordura: serieGordura(ms, E.obter().perfil).find((s) => s.metodo !== 'estimativa')?.pontos ?? [],
    }),
    max = Math.max(1, ...a.meses);
  const mandar = async () => {
    const text = textoDoAno(a);
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        toast('Resumo copiado.');
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') toast('Não consegui mandar.');
    }
  };
  return (
    <>
      <section className="palco" aria-labelledby="titulo">
        <div className="palco-dentro">
          <h2 className="titulo-tela" id="titulo" tabIndex={-1}>
            Seu {ano}
          </h2>
          {tem && (
            <Segmento
              rotulo="Ano"
              opcoes={[
                [passado, passado],
                [este, este],
              ]}
              valor={ano}
              aoEscolher={setAno}
            />
          )}
          {!a.vazio && (
            <dl className="placas">
              <div>
                <dt>horas de tatame</dt>
                <dd>{n0(a.horas)}</dd>
              </div>
              <div>
                <dt>{a.treinos === 1 ? 'treino' : 'treinos'}</dt>
                <dd>{a.treinos}</dd>
              </div>
              <div>
                <dt>{a.dominadas === 1 ? 'técnica dominada' : 'técnicas dominadas'}</dt>
                <dd>{a.dominadas}</dd>
              </div>
            </dl>
          )}
        </div>
      </section>
      {a.vazio ? (
        <section className="cartao">
          <h3>Ano novinho</h3>
          <p>Os registros deste ano aparecem aqui.</p>
        </section>
      ) : (
        <div data-ano={ano}>
          <Mes key={ano} ano={ano} meses={a.meses} />
          {a.treinos > 0 && (
            <section className="cartao">
              <h3>Mês a mês</h3>
              <ol className="meses">
                {a.meses.map((n, i) => (
                  <li key={i} aria-label={`${MESES[i]}, ${n} ${n === 1 ? 'treino' : 'treinos'}`}>
                    <span aria-hidden="true" className="valor">
                      {n || ''}
                    </span>
                    <i aria-hidden="true" style={{ height: `${Math.max(2, (100 * n) / max)}%` }} />
                    <span aria-hidden="true">{MESES[i][0].toUpperCase()}</span>
                  </li>
                ))}
              </ol>
              <p>
                {a.melhorMes &&
                  `Seu mês mais forte foi ${a.melhorMes.nome}, com ${a.melhorMes.n} ${a.melhorMes.n === 1 ? 'treino' : 'treinos'}.`}
                {a.maiorSequencia > 1 && ` A maior sequência teve ${a.maiorSequencia} semanas seguidas.`}
              </p>
            </section>
          )}
          <section className="cartao folha-mes">
            <h3>Em números</h3>
            <dl>
              {(
                [
                  a.perguntas && [
                    'Perguntas respondidas',
                    `${n0(a.perguntas)}, ${n0(100 * (a.acerto ?? 0))}% certas`,
                  ],
                  a.golpes.length && ['Mais encaixei', a.golpes.map(([n, v]) => `${n} (${v}×)`).join(', ')],
                  a.diasDeComida && ['Dias de comida anotada', n0(a.diasDeComida)],
                  a.cardioMin && ['Cardio', `${n0(a.cardioMin)} min`],
                  ...a.corpo,
                ] as ([string, string] | 0)[]
              )
                .filter((x): x is [string, string] => !!x)
                .map(([n, v]) => (
                  <div key={n}>
                    <dt>{n}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
            </dl>
          </section>
        </div>
      )}
      <div className="linha nao-imprime">
        <button type="button" className="botao" data-mandar disabled={a.vazio} onClick={mandar}>
          Mandar
        </button>
        <button type="button" className="botao secundario" onClick={() => print()}>
          Imprimir ou PDF
        </button>
        <a className="botao texto" href="#/evolucao">
          Voltar
        </a>
      </div>
      <p className="apoio">
        O texto de mandar leva só treino, estudo e dias anotados. Peso e medidas ficam na tela.
      </p>
    </>
  );
}

function Mes({ ano, meses }: { ano: string; meses: number[] }) {
  const [relogio] = useRegistro<Record<string, Leitura>>('relogio', {});
  const melhor = meses.indexOf(Math.max(...meses));
  const [i, escolher] = useState(melhor);
  const prefixo = ano + '-' + String(i + 1).padStart(2, '0');
  const leituras = Object.values(relogio).filter((x) => x.data.startsWith(prefixo));
  const sono = leituras.flatMap((x) => (x.sono == null ? [] : [x.sono]));
  const passos = leituras.flatMap((x) => (x.passos == null ? [] : [x.passos]));
  const fim = prefixo + '-' + new Date(+ano, i + 1, 0).getDate();
  const t = T.treinos().filter((x) => x.data.startsWith(prefixo)),
    q = T.desempenho(prefixo + '-01', fim);
  const pratos = new Set(
    E.lista('comidas')
      .filter((x) => x.data.startsWith(prefixo))
      .map((x) => x.data),
  );
  const recorde = Math.max(
    0,
    ...T.treinos()
      .filter((t) => t.data.startsWith(ano))
      .map((t) => t.duracaoMin ?? 0),
  );
  return (
    <section className="cartao nao-imprime">
      <h3>Explore o ano</h3>
      {meses[melhor] > 0 && (
        <p>
          Mais treinos · {MESES[melhor]} ({meses[melhor]}){' '}
          {recorde > 0 && '· maior sessão do ano ' + recorde + ' min'}
        </p>
      )}
      <label>
        Mês{' '}
        <select value={i} onChange={(e) => escolher(+e.target.value)}>
          {MESES.map((m, j) => (
            <option key={m} value={j}>
              {m}
            </option>
          ))}
        </select>
      </label>
      <p role="status">
        {t.length} treinos · {t.reduce((s, x) => s + (x.duracaoMin ?? 0), 0)} min registrados ·{' '}
        {q.total ? q.acertos + '/' + q.total + ' acertos' : 'sem questões'} · {pratos.size} dias com refeições
      </p>
      {leituras.length > 0 && (
        <p>
          Relógio · {leituras.length} dias importados
          {sono.length > 0 &&
            ' · sono médio ' +
              Math.round(sono.reduce((s, x) => s + x, 0) / sono.length) +
              ' min em ' +
              sono.length +
              ' dias'}
          {passos.length > 0 &&
            ' · ' + n0(passos.reduce((s, x) => s + x, 0)) + ' passos em ' + passos.length + ' dias'}
        </p>
      )}
    </section>
  );
}
