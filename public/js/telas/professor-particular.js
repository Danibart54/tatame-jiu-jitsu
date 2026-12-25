import { sugestoesComFoco } from '../regras/foco.js';
import { base, tecnica } from '../nucleo/dados.js';
import { hoje } from '../nucleo/datas.js';
import { obter } from '../nucleo/estado.js';
import { esc, modalidadeHtml, ICONES } from '../nucleo/ui.js';
import { responderProfessor } from '../regras/professor-particular.js';

const exemplos = ['O que treinar hoje?', 'Quais são minhas lacunas?', 'O que estudar para o exame?', 'Estou tomando muito single leg', 'Sempre tomo americana nos 100 kg', 'Como passar a guarda?'];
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
      ${r.guia ? `<a class="prof-ficha" href="#/guia/${esc(r.guia.id)}"><span>${esc(r.guia.nome)} →</span></a>` : ''}
      ${(r.fontes ?? []).map(t => `<a class="prof-ficha" href="#/tecnica/${esc(t.id)}">
        <span>${esc(t.nome)} →</span>${modalidadeHtml(t)}</a>`).join('')}
    </article>`;
}

const etiquetas = {
  plano: 'Plano do dia',
  defesa: 'Defesa', orientacao: 'Converse no treino', guia: 'Defesa em guia', dificuldade: 'Dificuldade no treino',
  quiz: 'Reforço do quiz', lacuna: 'Defesa para estudar', revisao: 'Revisão', aplicacao: 'Levar ao tatame',
};

function sugestaoHtml(s) {
  const t = tecnica(s.id);
  if (!t) return '';
  return `<article class="prof-foco">
    <span class="selo sol">${esc(etiquetas[s.guiaId ? 'guia' : s.tipo] ?? 'Estudo')}</span>
    <h4>${esc(t.nome)}</h4>
    <p>${esc(s.motivo)}</p>
    <p class="prof-acao">${esc(s.acao)}</p>
    <div class="treinador-links">
      <a href="#/tecnica/${esc(t.id)}">${s.tipo === 'orientacao' ? 'Consultar ataque' : 'Estudar técnica'}</a>
      ${s.tipo !== 'orientacao' ? `<a href="#/laboratorio/${esc(t.id)}">Praticar</a>` : ''}
      ${s.guiaId ? `<a href="#/guia/${esc(s.guiaId)}">Ler a defesa</a>` : ''}
      <a href="#/arvore/${esc(s.ataqueId ?? t.id)}">Ver árvore</a>
    </div>
  </article>`;
}

function lacunasHtml(lacunas, aberto) {
  return `<details class="prof-lacunas" ${aberto ? 'open' : ''}>
    <summary>Lacunas técnicas <span>${lacunas.length}</span></summary>
    <p class="apoio">Comparo os ataques dominados no app ou aplicados em dois treinos nos últimos 30 dias com o estudo das defesas. O histórico indica o que revisar, sem medir sua habilidade no tatame.</p>
    ${lacunas.length ? `<ul>${lacunas.map(l => {
      const ataque = tecnica(l.ataqueId), defesa = tecnica(l.defesaId);
      return `<li><a href="#/arvore/${esc(ataque.id)}">${esc(ataque.nome)} →</a>
        <p>${esc(l.motivo)}</p>
        ${defesa ? `<a href="#/tecnica/${esc(defesa.id)}">Estudar · ${esc(defesa.nome)}</a>` :
          l.guiaId ? `<a href="#/guia/${esc(l.guiaId)}">Ler o guia da defesa</a>` :
          '<span class="apoio">Peça uma defesa ao professor no próximo treino.</span>'}
      </li>`;
    }).join('')}</ul>` : '<p>Nenhuma lacuna identificada com os registros atuais. Registre as técnicas que aplicou e estude as defesas para acompanhar os dois lados.</p>'}
  </details>`;
}

export function renderProfessor(el, irPara, perguntaInicial = '', abrirLacunas = false) {
  const { sugestoes, lacunas } = sugestoesComFoco(obter(), base.tecnicas, hoje());
  el.innerHTML = `<section class="prof-particular">
    <a class="voltar" href="#/estudar">${ICONES.voltar}Estudar</a>
    <h2 class="titulo-tela">Professor particular</h2>
    <p class="apoio">Respostas locais com as fichas do Tatame e seus registros. A conversa é apagada ao sair desta tela.</p>
    <section class="prof-painel" aria-label="Estudo personalizado">
      <div class="prof-prioridades">
        <div class="prof-cabeca">
          <h3>Seu próximo passo</h3>
          ${sugestoes.length > 1 ? `<div class="prof-troca">
            <button type="button" data-mover="-1" aria-label="Sugestão anterior">←</button>
            <span data-contador>1 de ${sugestoes.length}</span>
            <button type="button" data-mover="1" aria-label="Próxima sugestão">→</button>
          </div>` : ''}
        </div>
        <div data-sugestao aria-live="polite">${sugestoes.length ? sugestaoHtml(sugestoes[0]) : `
          <p>Faça um quiz ou registre as técnicas que tentou no treino. Vou usar seus acertos e dificuldades para sugerir o que praticar.</p>
          <div class="treinador-links"><a href="#/hoje">Ir para Hoje</a><a href="#/laboratorio">Explorar posições</a></div>`}</div>
      </div>
      ${lacunasHtml(lacunas, abrirLacunas)}
    </section>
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
  let indice = 0;
  for (const botao of tela.querySelectorAll('[data-mover]')) botao.onclick = () => {
    indice = (indice + Number(botao.dataset.mover) + sugestoes.length) % sugestoes.length;
    tela.querySelector('[data-contador]').textContent = (indice + 1) + ' de ' + sugestoes.length;
    tela.querySelector('[data-sugestao]').innerHTML = sugestaoHtml(sugestoes[indice]);
  };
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
    chips.innerHTML = atalhos(resposta.perguntas ?? (contexto ? proximas : exemplos));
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
