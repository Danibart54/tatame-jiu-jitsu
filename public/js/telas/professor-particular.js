import { obter } from '../estado.js';
import { esc, modalidadeHtml } from '../ui.js';
import { responderProfessor } from '../professor-particular.js';

const exemplos = ['O que treinar hoje?', 'Estou tomando muito single leg', 'Sempre tomo americana nos 100 kg', 'Como passar a guarda?'];
const atalhos = perguntas => perguntas.map(p => `<button class="chip" type="button">${esc(p)}</button>`).join('');

function respostaHtml(pergunta, r) {
  return `<div class="prof-pergunta">${esc(pergunta)}</div>
    <article class="cartao prof-resposta">
      <strong>Professor particular</strong>
      <p>${esc(r.texto)}</p>
      ${r.amostra ? `<p class="prof-amostra">${esc(r.amostra)}</p>` : ''}
      ${r.passos?.length ? `<ol>${r.passos.map(p => `<li>${esc(p)}</li>`).join('')}</ol>` : ''}
      ${r.seguranca ? `<p class="apoio">${esc(r.seguranca)}</p>` : ''}
      ${r.registro ? '<a href="#/hoje">Registrar treino do dia →</a>' : ''}
      ${(r.fontes ?? []).map(t => `<a class="prof-ficha" href="#/tecnica/${esc(t.id)}">
        <span>${esc(t.nome)} →</span>${modalidadeHtml(t)}</a>`).join('')}
    </article>`;
}

export function renderProfessor(el, irPara, perguntaInicial = '') {
  el.innerHTML = `<section class="prof-particular">
    <a class="voltar" href="#/estudar">← Estudar</a>
    <h2 class="titulo-tela">Professor particular</h2>
    <p class="apoio">Respostas locais com as fichas do Tatame e seus registros. A conversa é apagada ao sair desta tela.</p>
    <div class="prof-consulta">
    <div class="prof-log" tabindex="0" role="log" aria-label="Conversa com o professor"></div>
    <form>
      <label for="prof-duvida">O que aconteceu no treino?</label>
      <div class="prof-envio">
        <input id="prof-duvida" type="text" required maxlength="240" autocomplete="off" placeholder="Ex. Como defender o double leg?">
        <button class="botao" type="submit">Enviar</button>
      </div>
    </form>
    </div>
    <aside class="prof-atalhos">
      <h3>Perguntas rápidas</h3>
      <div class="chips">${atalhos(exemplos)}</div>
    <button hidden class="botao discreto prof-reset" type="button">Limpar conversa</button>
    </aside>
  </section>`;
  const tela = el.querySelector('.prof-particular');
  const log = tela.querySelector('.prof-log');
  const campo = tela.querySelector('input');
  const chips = tela.querySelector('.chips');
  const limpar = tela.querySelector('.prof-reset');
  let contexto;
  function perguntar(valor) {
    const pergunta = valor.trim().slice(0, 240);
    if (!pergunta) return campo.focus();
    const resposta = responderProfessor(pergunta, obter(), contexto);
    contexto = resposta.contexto;
    log.insertAdjacentHTML('beforeend', respostaHtml(pergunta, resposta));
    const proximas = ['Passo a passo', 'Erro comum', 'E depois?'];
    if (contexto?.opcoes.length) proximas.push('Outra opção');
    if (contexto?.id === contexto?.ataque) proximas.push('Como defender?');
    tela.querySelector('.prof-atalhos h3').textContent = contexto ? 'Continue o estudo' : 'Perguntas rápidas';
    chips.innerHTML = atalhos(contexto ? proximas : exemplos);
    limpar.hidden = false;
    campo.value = '';
    log.scrollTop = log.lastElementChild.previousElementSibling.offsetTop;
  }
  tela.querySelector('form').onsubmit = e => {
    e.preventDefault();
    perguntar(campo.value);
  };
  chips.onclick = e => {
    if (e.target.matches('button')) perguntar(e.target.textContent);
  };
  limpar.onclick = () => {
    contexto = undefined;
    log.replaceChildren();
    tela.querySelector('.prof-atalhos h3').textContent = 'Perguntas rápidas';
    chips.innerHTML = atalhos(exemplos);
    limpar.hidden = true;
    campo.value = '';
    campo.focus();
  };
  if (perguntaInicial) perguntar(perguntaInicial);
}
