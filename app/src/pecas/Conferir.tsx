import { Peca } from './pecas';
/** Os passos para comparar com o que se fez. */
export const Conferir = ({ t }: { t: any }) => (
  <Peca titulo={<span id="t-conferir" tabIndex={-1} data-foco>Confira</span>}>
    <ol className="mt-0">{t.passos.map((p: string) => <li key={p} className="py-0.5">{p}</li>)}</ol>
    <h4>Pontos de atenção</h4><ul>{t.pontos_atencao.map((p: string) => <li key={p}>{p}</li>)}</ul>
    <p className="m-0"><strong>Erro comum:</strong> {t.erro_comum}</p>
  </Peca>
);
