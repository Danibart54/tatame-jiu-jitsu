import { useEstado } from '../base/estado';
import { adicionarMarcos, removerMarco } from '@tatame/nucleo/estado.js';
import { useState } from 'react';
import { gravarLocal, lerLocal } from '@tatame/nucleo/armazenamento.js';
import { usuarioAtual } from '@tatame/nucleo/sincronizacao.js';
import { hoje } from '@tatame/nucleo/datas.js';
import { Botao, Peca } from './pecas';
import { acoes, apitar, type Lance } from './placar';
const cores = ['Azul', 'Branco'];
export function Arbitro() {
  const [lista, mudar] = useState<Lance[]>([]),
    [fim, encerrar] = useState(false);
  const { atletas, vencedor, lider } = apitar(lista),
    feito = fim || vencedor != null;
  return (
    <Peca>
      <details>
        <summary>Treino de arbitragem · placar interativo</summary>
        <p>
          Simulação simplificada para adultos pelas{' '}
          <a href="https://ibjjf.com/books-videos" target="_blank" rel="noreferrer">
            regras da IBJJF
          </a>
          . Marque pontos após 3 segundos de controle válido. Registre vantagens manualmente. Faltas graves
          acumulam advertência, vantagem rival, 2 pontos rivais e desclassificação. Exclui faltas gravíssimas e
          casos especiais.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          {atletas.map((a, i) => (
            <section key={i}>
              <h3>
                {cores[i]} · {a.pontos} pontos
              </h3>
              <p>
                {a.vantagens} vantagens · {a.faltas} faltas
              </p>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(acoes) as Lance['acao'][]).map((acao) => (
                  <Botao
                    key={acao}
                    tom="leve"
                    disabled={feito}
                    onClick={() => mudar([...lista, { lado: i as 0 | 1, acao }])}
                  >
                    {acao}
                  </Botao>
                ))}
              </div>
            </section>
          ))}
        </div>
        <p role="status">
          {feito
            ? lider == null
              ? 'Decisão do árbitro necessária'
              : 'Vitória · ' + cores[lider]
            : lista.length
              ? 'Último lance · ' + cores[lista.at(-1)!.lado] + ' · ' + lista.at(-1)!.acao
              : 'Marque o primeiro lance.'}
        </p>
        <div className="flex flex-wrap gap-2">
          <Botao
            disabled={!lista.length && !fim}
            onClick={() => {
              if (fim) encerrar(false);
              else mudar(lista.slice(0, -1));
            }}
          >
            Desfazer
          </Botao>
          <Botao disabled={feito} onClick={() => encerrar(true)}>
            Fim do tempo
          </Botao>
          <Botao
            onClick={() => {
              mudar([]);
              encerrar(false);
            }}
          >
            Reiniciar
          </Botao>
        </div>
      </details>
    </Peca>
  );
}
type Marco = { data: string; tipo: string; nome: string };
export function Passaporte() {
  const uid = usuarioAtual()?.uid;
  return <Marcos key={uid ?? 'local'} chave={'tatame.passaporte.' + (uid ?? 'local')} />;
}
function Marcos({ chave }: { chave: string }) {
  const itens: (Marco & { id: string })[] = useEstado().passaporte;
  const [antigos, setAntigos] = useState<Marco[]>(() => {
    const v = lerLocal(chave);
    return Array.isArray(v) ? v : [];
  });
  const valida = () => chave === 'tatame.passaporte.' + (usuarioAtual()?.uid ?? 'local');
  return (
    <Peca>
      <details>
        <summary>Passaporte técnico · {itens.length} marcos</summary>
        <p>Sincronizado com o progresso ao entrar na conta. Os certificados são autodeclarados.</p>
        {!!antigos.length && (
          <Botao
            onClick={() => {
              if (valida() && adicionarMarcos(antigos)) {
                if (gravarLocal(chave, null)) setAntigos([]);
              } else alert('Confira a conta e os dados anteriores.');
            }}
          >
            Incluir {antigos.length} marcos locais no progresso
          </Botao>
        )}
        <form
          className="grid gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const x = {
              data: String(f.get('data')),
              tipo: String(f.get('tipo')),
              nome: String(f.get('nome')).trim(),
            };
            if (x.nome && valida() && adicionarMarcos([x])) {
              e.currentTarget.reset();
            }
          }}
        >
          <label>
            Tipo
            <select name="tipo">
              {['Graduação', 'Campeonato', 'Medalha', 'Certificado'].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Data
            <input name="data" type="date" defaultValue={hoje()} max={hoje()} required />
          </label>
          <label>
            Conquista
            <input
              type="text"
              className="min-h-11 w-full"
              name="nome"
              maxLength={100}
              required
              placeholder="Ex. Faixa azul"
            />
          </label>
          <Botao type="submit">Adicionar marco</Botao>
        </form>
        {itens.map((x) => (
          <p key={x.id} className="break-words">
            {x.data.split('-').reverse().join('/')} · {x.tipo} · {x.nome}{' '}
            <Botao tom="texto" onClick={() => valida() && removerMarco(x.id)}>
              Remover
            </Botao>
          </p>
        ))}
      </details>
    </Peca>
  );
}
