import { useEffect, useState } from 'react';
import { hoje, somarDias } from '@tatame/nucleo/datas.js';
import { lerLocal, gravarLocal } from '@tatame/nucleo/armazenamento.js';
import { estrategiaEvento, mapaDor, regioes } from '@tatame/regras/preparacao.js';
import { estilos } from '@tatame/jogos/simulador.js';

export function Campeonato({ chave }: { chave: string }) {
  const [dados, set] = useState(() => {
    const salvo = lerLocal(chave) as any;
    return salvo && estrategiaEvento(salvo.rival, salvo.minutos, salvo.regra, salvo.categoria)
      ? salvo
      : { categoria: '', rival: 'pressao', minutos: '5', regra: 'pontos' };
  });
  const [msg, aviso] = useState(''),
    [fim, iniciar] = useState(0),
    [agora, tick] = useState(0);
  const plano = estrategiaEvento(dados.rival, dados.minutos, dados.regra, dados.categoria);
  const restante = Math.max(0, Math.ceil((fim - agora) / 1000));
  useEffect(() => {
    if (!fim) return;
    const id = setInterval(() => {
      const t = Date.now();
      tick(t);
      if (t >= fim) clearInterval(id);
    }, 250);
    return () => clearInterval(id);
  }, [fim]);
  function campo(k: string) {
    return {
      value: dados[k],
      onChange: (e: any) => {
        set({ ...dados, [k]: e.target.value });
        iniciar(0);
        aviso('');
      },
    };
  }
  return (
    <details className="my-4" data-campeonato>
      <summary className="cursor-pointer py-3 font-bold">Estratégia e relógio da luta</summary>
      <div className="grid gap-3 sm:grid-cols-2">
        <label>
          Categoria
          <input className="campo" maxLength={60} placeholder="Ex. adulto leve" {...campo('categoria')} />
        </label>
        <label>
          Minutos oficiais
          <input className="campo" type="number" min="1" max="30" {...campo('minutos')} />
        </label>
        <label>
          Estilo do adversário
          <select className="campo" {...campo('rival')}>
            {Object.entries(estilos).map(([k, v]: any) => (
              <option key={k} value={k}>
                {v.nome}
              </option>
            ))}
          </select>
        </label>
        <label>
          Formato
          <select className="campo" {...campo('regra')}>
            <option value="pontos">Por pontos</option>
            <option value="finalizacao">Só finalização</option>
          </select>
        </label>
      </div>
      {plano ? (
        <>
          <p className="mt-3">
            <b>Abertura</b> · {plano.entrada}
          </p>
          <p>
            <b>Plano B</b> · {plano.alternativa}
          </p>
          <p>
            <b>Terço final</b> · {plano.fechamento}
          </p>
          <p className="apoio">
            Verifique peso, uniforme, tempo e técnicas permitidas na sua categoria. Interrompa no sinal de
            desistência.
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              className="botao secundario"
              onClick={() =>
                aviso(gravarLocal(chave, dados) ? 'Salvo neste aparelho.' : 'Não foi possível guardar.')
              }
            >
              Salvar estratégia
            </button>
            <button
              type="button"
              className="botao"
              onClick={() => {
                tick(Date.now());
                iniciar(restante ? 0 : Date.now() + plano.segundos * 1000);
              }}
            >
              {restante ? 'Parar' : 'Simular tempo'}
            </button>
            <a className="botao secundario" href={'#/simulador/' + dados.rival}>
              Simular adversário
            </a>
          </div>
          <p role="status">{msg}</p>
          {fim > 0 && (
            <strong role="timer">
              {restante
                ? Math.floor(restante / 60) +
                  ':' +
                  String(restante % 60).padStart(2, '0') +
                  ' · ' +
                  (plano.segundos - restante >= plano.virada ? 'Terço final' : 'Construção')
                : 'Fim do tempo'}
            </strong>
          )}
        </>
      ) : (
        <p>Informe a categoria e uma duração de 1 a 30 minutos.</p>
      )}
    </details>
  );
}

const pontos = [
  [60, 19],
  [32, 49],
  [60, 74],
  [22, 87],
  [14, 123],
  [60, 132],
  [41, 177],
  [41, 222],
];
export function MapaDor({ treinos }: { treinos: any[] }) {
  const [dias, trocar] = useState(28),
    h = hoje(),
    m = mapaDor(treinos, somarDias(h, 1 - dias), h);
  return (
    <details className="my-4" data-mapa-dor>
      <summary className="cursor-pointer py-3 font-bold">Mapa de dores nos treinos</summary>
      <label>
        Período{' '}
        <select value={dias} onChange={(e) => trocar(Number(e.target.value))}>
          <option value="28">28 dias</option>
          <option value="90">90 dias</option>
        </select>
      </label>
      <p>
        {m.comDor} de {m.total} treinos com dor relatada. Desses, {m.fortes} foram fortes.
      </p>
      <div className="flex items-center gap-3">
        <svg width="125" viewBox="0 0 120 245" className="shrink-0" aria-hidden="true">
          <g fill="currentColor" opacity=".18">
            <circle cx="60" cy="19" r="16" />
            <path d="M48 32H72L92 42L110 126L97 129L81 71L78 108L91 132L86 226L100 239H72L60 144L48 239H20L34 226L29 132L42 108L39 71L23 129L10 126L28 42Z" />
          </g>
          {pontos.map(([x, y], i) =>
            [...new Set([x, 120 - x])].map((cx) => (
              <circle
                key={cx}
                cx={cx}
                cy={y}
                r={m.contagens[i] ? 10 : 5}
                fill={m.contagens[i] ? '#d55223' : 'currentColor'}
                opacity={m.contagens[i] ? 0.4 + (0.6 * m.contagens[i]) / Math.max(...m.contagens) : 0.2}
              />
            )),
          )}
        </svg>
        <ul className="min-w-0 list-none p-0 text-sm">
          {regioes.map(([nome]: any, i: number) => (
            <li key={nome} className="py-1">
              {nome} · <b>{m.contagens[i]}</b>
            </li>
          ))}
        </ul>
      </div>
      <p className="apoio">
        Um treino pode afetar várias regiões. Os dois lados são agrupados. A cor indica frequência, sem medir
        gravidade. Sem local reconhecido em {m.semLocal} treinos.
      </p>
      {m.comDor > 0 && <p>Evite movimentos dolorosos e procure avaliação se a dor for forte ou persistente.</p>}
    </details>
  );
}
