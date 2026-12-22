import { buscarGuias, base, guiasDefesa, tecnica } from '../dados.js';
import { esc, ICONES } from '../ui.js';

const linha = g => `<li><a class="item" href="#/guia/${g.id}">
  <span class="corpo"><span class="nome">${esc(g.nome)}</span><br>
  <span class="meta">${g.id} · ${esc(g.grupo)} · Guia em texto</span></span>${ICONES.seta}</a></li>`;

export function listaGuias(guias, limite = guias.length) {
  if (!guias.length) return '';
  const lista = itens => `<ul class="lista lista-guias">${itens.map(linha).join('')}</ul>`;
  return lista(guias.slice(0, limite)) + (guias.length > limite
    ? `<details><summary>Mais ${guias.length - limite} guias</summary>${lista(guias.slice(limite))}</details>` : '');
}

/** Links dos guias que ensinam a defender um ataque (vazio quando não há). */
export const linksGuiasDefesa = (id) => guiasDefesa(id).map(g => `<a href="#/guia/${g.id}">${esc(g.nome)}</a>`).join(', ');

export function renderGuias(el, id) {
  const grupos = [...new Set(base.guias.map(g => g.grupo))];
  let escolhido = base.guias.find(g => g.id === id)?.grupo;
  el.innerHTML = `
    <a href="#/estudar" class="voltar">${ICONES.voltar}Estudar</a>
    <h2 class="titulo-tela">Guias de estudo</h2>
    <p class="sutil">Estude os movimentos em três passos. Estes guias ainda não têm vídeos ou quizzes validados e não alteram sua nota.</p>
    <label for="filtro-guia">Buscar por técnica, posição ou código</label>
    <input type="search" id="filtro-guia" maxlength="120" placeholder="Ex. borboleta">
    <div class="chips mt-3" role="group" aria-label="Grupo">
      ${['Todos', ...grupos].map((g,i) => `<button type="button" class="chip" data-grupo="${i}">${esc(g)}</button>`).join('')}
    </div>
    <p class="apoio mt-3" role="status"></p>
    <div class="cartao" data-itens></div>`;
  const filtro = el.querySelector('#filtro-guia');
  const botoes = el.querySelectorAll('[data-grupo]');
  function exibir() {
    const itens = buscarGuias(filtro.value).filter(g => !escolhido || g.grupo === escolhido);
    for (const b of botoes) b.setAttribute('aria-pressed', String(grupos[b.dataset.grupo-1] === escolhido));
    el.querySelector('[role=status]').textContent = itens.length ? itens.length + (itens.length === 1 ? ' guia' : ' guias') : 'Nenhum guia encontrado. Tente outro nome ou grupo.';
    const painel = el.querySelector('[data-itens]');
    painel.innerHTML = listaGuias(itens);
    painel.hidden = !itens.length;
  }
  for (const b of botoes) b.onclick = () => { escolhido = grupos[b.dataset.grupo-1]; exibir(); };
  filtro.oninput = exibir;
  exibir();
}

export function renderGuia(el, id, irPara) {
  const g = base.guias.find(item => item.id === id);
  if (!g) return irPara('#/guias');
  const ligada = g.tecnica_id && tecnica(g.tecnica_id);
  const ataques = (g.defende ?? []).filter(x => x !== ligada?.id).map(tecnica).filter(Boolean);
  const proximos = base.guias.filter(x => x.id !== id && x.posicao_partida.toLowerCase() === g.posicao_chegada.toLowerCase());
  el.innerHTML = `
    <a href="#/guias/${id}" class="voltar">${ICONES.voltar}${esc(g.grupo)}</a>
    <p class="etiqueta">Guia de estudo · ${id}</p>
    <h2 class="titulo-tela mt-3">${esc(g.nome)}</h2>
    <p class="subtitulo">${esc(g.posicao_partida)} → ${esc(g.posicao_chegada)}</p>
    <div class="guia-corpo">
      <section class="cartao"><h3>Sequência</h3>
        <ol class="mapa-passos">${g.passos.map(p => `<li>${esc(p)}</li>`).join('')}</ol>
      </section>
      <section class="cartao"><h3>Ponto de atenção</h3><p>${esc(g.cuidado)}</p>
        <p class="apoio">Pratique devagar com supervisão. Pare ao sinal do parceiro, diante de dor ou se a posição já estiver encaixada.</p>
        <a class="botao secundario largo" href="#/progresso#meu-jogo">Abrir meu jogo ${ICONES.seta}</a>
      </section>
    </div>
    ${ligada ? `<h3>Técnica relacionada</h3>
      <ul class="lista"><li><a class="item" href="#/tecnica/${esc(ligada.id)}"><span class="corpo"><span class="nome">${esc(ligada.nome)}</span><br>
      <span class="meta">${esc(ligada.id)} · Com vídeo e quiz</span></span>${ICONES.seta}</a></li></ul>` : ''}
    ${ataques.length ? `<h3>Também defende</h3>
      <ul class="lista">${ataques.map(t => `<li><a class="item" href="#/tecnica/${esc(t.id)}"><span class="corpo"><span class="nome">${esc(t.nome)}</span></span>${ICONES.seta}</a></li>`).join('')}</ul>` : ''}
    ${proximos.length ? `<h3>Outros guias que partem dessa posição</h3>${listaGuias(proximos,4)}` : ''}
    <p class="apoio mt-3">Guia em texto · Sem vídeo validado ou nota de quiz.</p>`;
}
