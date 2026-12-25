import { montarTrechoIframe, formatarTempo } from '../nucleo/video.js';
import { buscarGuias, base, guiasDefesa, tecnica } from '../nucleo/dados.js';
import { esc, ICONES } from '../nucleo/ui.js';

const linha = g => `<li><a class="item" href="#/guia/${g.id}">
  <span class="corpo"><span class="nome">${esc(g.nome)}</span><br>
  <span class="meta">${g.id} · ${esc(g.grupo)} · ${g.aula?'Vídeo e quiz':'Guia em texto'}</span></span>${ICONES.seta}</a></li>`;

export function listaGuias(guias, limite = guias.length) {
  if (!guias.length) return '';
  const lista = itens => `<ul class="lista lista-guias">${itens.map(linha).join('')}</ul>`;
  return lista(guias.slice(0, limite)) + (guias.length > limite
    ? `<details><summary>Mais ${guias.length - limite} guias</summary>${lista(guias.slice(limite))}</details>` : '');
}

/** Links dos guias que ensinam a defender um ataque (vazio quando não há). */
export const linksGuiasDefesa = (id) => guiasDefesa(id).map(g => `<a href="#/guia/${g.id}">${esc(g.nome)}</a>`).join(', ');

const POR_VEZ = 24;
export function renderGuias(el, id) {
  const grupos = [...new Set(base.guias.map(g => g.grupo))];
  let visiveis = POR_VEZ, escolhido = base.guias.find(g => g.id === id)?.grupo;
  el.innerHTML = `
    <a href="#/estudar" class="voltar">${ICONES.voltar}Estudar</a>
    <h2 class="titulo-tela">Guias de estudo</h2>
    <p class="sutil">Estude os movimentos em três passos. Os guias com vídeo incluem um quiz de prática livre, sem alterar sua nota.</p>
    <label for="filtro-guia">Buscar por técnica, posição ou código</label>
    <input type="search" id="filtro-guia" maxlength="120" placeholder="Ex. borboleta">
    <div class="chips rolavel mt-3" role="group" aria-label="Grupo">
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
    const faltam = itens.length - visiveis;
    painel.innerHTML = listaGuias(itens.slice(0, visiveis)) + (faltam > 0 ? `<button type="button" class="botao discreto largo mt-3" data-mais>Mostrar mais ${Math.min(POR_VEZ, faltam)} de ${faltam}</button>` : '');
    painel.querySelector('[data-mais]')?.addEventListener('click', () => {
      const antes = visiveis;
      visiveis += POR_VEZ;
      exibir();
      painel.querySelectorAll('.item')[antes]?.focus();
    });
    painel.hidden = !itens.length;
  }
  for (const b of botoes) b.onclick = () => { escolhido = grupos[b.dataset.grupo-1]; visiveis = POR_VEZ; exibir(); };
  filtro.oninput = () => { visiveis = POR_VEZ; exibir(); };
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
    ${g.aula?'<section class="cartao" data-aula></section>':''}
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
    <p class="apoio mt-3">${g.aula?'Quiz de prática livre · Não altera sua nota.':'Guia em texto · Sem vídeo validado ou nota de quiz.'}</p>`;
  if(g.aula) montarAula(el.querySelector('[data-aula]'),g);
}

function montarAula(el,g) {
  const {videos,perguntas}=g.aula;
  el.innerHTML=`<h3>Demonstração</h3><div class="chips">${videos.map((v,i)=>
    `<button class="chip" data-fonte="${i}">Ver vídeo ${i+1} · ${formatarTempo(v.inicio_seg)}</button>`).join('')}</div>
    <div data-player></div><div data-pratica aria-live="polite"></div>`;
  const pratica=el.querySelector('[data-pratica]');
  function iniciar(v) {
    const itens=perguntas.filter(p=>!p.youtube_id || p.youtube_id===v.youtube_id);
    function mostrar(i) {
      const p=itens[i];
      if(!p){
        pratica.innerHTML='<p>Prática concluída.</p><button class="botao secundario">Praticar novamente</button>';
        pratica.querySelector('button').onclick=()=>mostrar(0);
        return;
      }
      pratica.innerHTML=`<h4>${i+1}/${itens.length} · ${esc(p.enunciado)}</h4>
        ${p.alternativas.map((a,j)=>`<button class="botao secundario largo mt-2" data-resposta="${j}">${esc(a)}</button>`).join('')}
        <p></p><button class="botao" data-proxima hidden>${i+1===itens.length?'Concluir':'Próxima'}</button>`;
      const opcoes=pratica.querySelectorAll('[data-resposta]');
      const proxima=pratica.querySelector('[data-proxima]');
      for(const b of opcoes) b.onclick=()=>{
        for(const item of opcoes) item.disabled=true;
        const n=Number(b.dataset.resposta);
        pratica.querySelector('p').textContent=(n===p.correta?'Acertou! ':'Revise o movimento. ')+p.explicacoes[n];
        proxima.hidden=false;
      };
      proxima.onclick=()=>mostrar(i+1);
    }
    mostrar(0);
  }
  let ativo;
  for(const b of el.querySelectorAll('[data-fonte]')) b.onclick=()=>{
    const v=videos[b.dataset.fonte];
    montarTrechoIframe(el.querySelector('[data-player]'),{...v,titulo:g.nome});
    if(ativo!==v) iniciar(v);
    ativo=v;
  };
}
