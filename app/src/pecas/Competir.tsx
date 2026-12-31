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
  const [itens, set] = useState<Marco[]>(() => lerLocal(chave) ?? []);
  function mudar(n: Marco[]) {
    if (
      chave !== 'tatame.passaporte.' + (usuarioAtual()?.uid ?? 'local') ||
      !gravarLocal(chave, n.length ? n : null)
    ) {
      alert('Não foi possível salvar. Confira a conta e o espaço.');
      return;
    }
    set(n);
  }
  return (
    <Peca>
      <details>
        <summary>Passaporte técnico · {itens.length} marcos</summary>
        <p>Histórico pessoal neste aparelho. Os certificados são autodeclarados.</p>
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
            if (x.nome) {
              mudar([x, ...itens].sort((a, b) => b.data.localeCompare(a.data)));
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
            <input type="text" className="min-h-11 w-full" name="nome" maxLength={100} required placeholder="Ex. Faixa azul" />
          </label>
          <Botao type="submit">Adicionar marco</Botao>
        </form>
        {itens.map((x, i) => (
          <p key={i} className="break-words">
            {x.data.split('-').reverse().join('/')} · {x.tipo} · {x.nome}{' '}
            <Botao tom="texto" onClick={() => mudar(itens.filter((_, j) => i !== j))}>
              Remover
            </Botao>
          </p>
        ))}
      </details>
    </Peca>
  );
}
