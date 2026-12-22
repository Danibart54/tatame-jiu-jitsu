import { baixarArquivo, esc } from '../nucleo/ui.js';
import { agruparPedidos, arquivoPedidos, lerPedidos, termoValido } from '../regras/buscas.js';
import { explorar } from '../regras/explorador.js';

const chave = 'tatame.pedidos.v1';

export function montarBuscas(el) {
  let buscas = [];
  try {
    const salvo = sessionStorage.getItem(chave);
    if (salvo) buscas = lerPedidos(salvo);
  } catch { /* Navegação restrita. Mantém a lista em memória. */ }

  function desenhar(termo, aviso = '') {
    el.innerHTML = `
      ${termo && termoValido(termo) ? `<p class="apoio">Guarde só o nome da técnica, sem dados pessoais. A lista fica nesta aba até fechá-la.</p>
        <button type="button" class="chip" data-guardar>Registrar busca sem resultado</button>` : ''}
      <p class="apoio" role="status">${esc(aviso)}</p>
      ${buscas.length ? `<details class="pedidos-busca" ${aviso ? 'open' : ''}>
        <summary>Pedidos de pesquisa (${buscas.length})</summary>
        <p class="apoio">Revise os termos antes de entregar o arquivo à curadoria. Ele contém apenas as buscas abaixo e suas contagens.</p>
        <ul class="lista">${explorar([], buscas).pedidos.map((p, i) => `<li>
          <span>${esc(p.termo)} · ${p.vezes}× · prioridade ${p.prioridade === 'media' ? 'média' : p.prioridade}</span>
          <button type="button" class="chip" data-remover="${i}" aria-label="Remover ${esc(p.termo)}">Remover</button>
        </li>`).join('')}</ul>
        <button type="button" class="botao discreto" data-exportar>Baixar pedidos para o pesquisador</button>
      </details>` : ''}`;
    function atualizar(lista, mensagem) {
      try { buscas = agruparPedidos(lista); }
      catch (erro) { return desenhar(termo, erro.message); }
      try { sessionStorage.setItem(chave, arquivoPedidos(buscas)); }
      catch { mensagem = 'Armazenamento bloqueado. A lista só ficará disponível nesta tela.'; }
      desenhar(termo, mensagem);
    }
    el.querySelector('[data-guardar]')?.addEventListener('click', () =>
      atualizar([...buscas, {termo, vezes: 1}], 'Busca registrada.'));
    for (const b of el.querySelectorAll('[data-remover]')) b.onclick = () =>
      atualizar(buscas.filter((_, i) => i !== Number(b.dataset.remover)), 'Pedido removido.');
    el.querySelector('[data-exportar]')?.addEventListener('click', () =>
      baixarArquivo('tatame-pedidos.json', arquivoPedidos(buscas)));
  }
  return desenhar;
}
