import { legados, migrar } from './registro.ts';
import { useRegistros } from './loja.ts';
export function Integrar() {
  useRegistros();
  if (!legados().length) return null;
  return (
    <section className="cartao">
      <h3>Registros anteriores neste aparelho</h3>
      <p>
        Inclua suas metas, notas de esforço, experimentos, preços, rótulos e suplementos no diário. Ao entrar na
        conta, esses dados poderão chegar aos outros dispositivos. Em conflitos, os itens já presentes no diário
        têm prioridade. Dados do relógio têm autorização separada.
      </p>
      <button
        className="botao"
        onClick={() => {
          if (!migrar())
            alert('Não foi possível transferir todos os registros. Confira a conta e o espaço disponível.');
        }}
      >
        Incluir registros locais no diário
      </button>
    </section>
  );
}
