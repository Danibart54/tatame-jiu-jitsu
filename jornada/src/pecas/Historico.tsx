import { useState } from 'react';
import { dataLonga, hoje, somarDias } from '../../../public/js/nucleo/datas.js';
import { lista, medidas, nomeRefeicao } from '../../../prato/src/nucleo/estado.ts';
import { n0, n1 } from '../../../prato/src/nucleo/util.ts';
import { Segmento } from '../../../prato/src/pecas/base.tsx';
import { pesagens } from '../dados.ts';
import * as T from '../tatame.ts';

function Eventos() {
  const [grupo, mudar] = useState('Tudo'),
    [quantidade, mais] = useState(7),
    fim = hoje(),
    inicio = somarDias(fim, -89);
  const porDia = new Map<string, string[]>();
  function anotar(data: string, tipo: string, texto: string) {
    if (data < inicio || data > fim || (grupo !== 'Tudo' && grupo !== tipo)) return;
    const l = porDia.get(data) ?? [];
    l.push(texto);
    porDia.set(data, l);
  }
  for (const t of T.treinos())
    anotar(t.data, 'Tatame', 'Treino' + (t.duracaoMin ? ' · ' + t.duracaoMin + ' min' : ''));
  for (const data of T.dominadasEm()) anotar(data, 'Tatame', 'Técnica dominada');
  for (const x of pesagens()) anotar(x.data, 'Corpo', n1(x.peso) + ' kg');
  for (const x of medidas()) if (x.cintura) anotar(x.data, 'Corpo', 'Cintura · ' + n1(x.cintura) + ' cm');
  for (const x of lista('cardios')) anotar(x.data, 'Corpo', 'Cardio · ' + x.minutos + ' min');
  for (const x of lista('comidas'))
    anotar(x.data, 'Prato', nomeRefeicao(x.refeicao) + ' · ' + x.nome + ' · ' + n0(x.kcal) + ' kcal');
  for (let i = 0; i < 90; i++) {
    const data = somarDias(fim, -i),
      n = T.analisesDoDia(data);
    if (n) anotar(data, 'Tatame', n + ' técnica(s) estudada(s)');
  }
  const datas = [...porDia.keys()].sort().reverse();
  return (
    <>
      <Segmento
        rotulo="Filtrar histórico"
        opcoes={['Tudo', 'Tatame', 'Prato', 'Corpo'].map((g) => [g, g])}
        valor={grupo}
        aoEscolher={(g) => {
          mudar(g);
          mais(7);
        }}
      />
      {!datas.length && <p>Sem registros nesse período.</p>}
      {datas.slice(0, quantidade).map((d) => (
        <section key={d}>
          <h4>{dataLonga(d)}</h4>
          <ul>
            {porDia.get(d)!.map((x, i) => (
              <li key={i}>{x}</li>
            ))}
          </ul>
        </section>
      ))}
      {datas.length > quantidade && (
        <button type="button" className="botao secundario" onClick={() => mais(quantidade + 7)}>
          Ver mais dias
        </button>
      )}
    </>
  );
}
export function Historico() {
  const [aberto, abrir] = useState(false);
  return (
    <details className="cartao historico" onToggle={(e) => abrir(e.currentTarget.open)}>
      <summary>Linha do tempo · 90 dias</summary>
      {aberto && <Eventos />}
    </details>
  );
}
