import { obter } from '../nucleo/estado.js';
import { ramosArvore, planoBHtml } from './arvore.js';
import { base, guiasDefesa, buscar, carregarPerguntas, posicao, posicaoDoTexto, tecnica } from '../nucleo/dados.js';
import { desenhoPosicaoHtml, embaralhar, esc, modalidadeHtml, montarDesenhos, ICONES } from '../nucleo/ui.js';

const modos = { situacao: 'Leia a situação', erro: 'Identifique o erro', continuacao: 'Escolha a continuação' };

// A prática é independente do quiz avaliado. Uma pergunta sobre um vídeo exigiria o trecho aberto.
export function cenariosLaboratorio(t) {
  const aptas = (t.perguntas ?? []).filter(q =>
    !q.revisao_professor && q.youtube_id == null && q.timestamp_seg == null &&
    q.enunciado?.trim() && Number.isInteger(q.correta) && q.correta >= 0 && q.correta < 4 &&
    [q.alternativas, q.explicacoes].every(a => Array.isArray(a) && a.length === 4 && a.every(x => x?.trim())));
  // Intercalar as categorias antes de repetir outra situação da mesma ficha.
  const grupos = Object.keys(modos).map(tipo => aptas.filter(q => q.tipo === tipo &&
    (tipo !== 'continuacao' || (t.continuacao && t.sugestoesJogo?.includes(t.continuacao)))));
  const lista = [];
  while (grupos.some(g => g.length)) for (const g of grupos) if (g.length) lista.push(g.shift());
  return lista;
}

export function retornoLaboratorio(q, escolha) {
  if (!Number.isInteger(escolha) || escolha < 0 || escolha > 3) throw Error('Escolha inválida');
  return {
    acertou: escolha === q.correta,
    motivo: q.explicacoes[escolha],
    resposta: q.alternativas[q.correta],
    ajuste: escolha === q.correta ? '' : q.explicacoes[q.correta],
  };
}

export function renderLaboratorio(el, irPara, id) {
  el.innerHTML = '<section class="lab55" aria-label="Laboratório de posições"></section>';
  const tela = el.querySelector('.lab55');
  const ver = seletor => tela.querySelector(seletor);
  const inicial = id && tecnica(id);
  const origem = t => posicaoDoTexto(t.posicao_partida);
  let filtro = posicao(id)?.id ?? '', termo = '', selecionada = inicial?.id ?? '';
  let rodada = 0;

  function abrir(html) {
    rodada++;
    tela.innerHTML = `<a class="voltar" href="#/estudar">${ICONES.voltar}Estudar</a>${html}`;
    const titulo = ver('h2');
    titulo.tabIndex = -1;
    titulo.focus({ preventScroll:true });
    if (rodada > 1) tela.scrollIntoView({block:'start'});
    montarDesenhos(tela);
  }

  function configurar(aviso = '') {
    const origens = new Set(base.tecnicas.map(t => origem(t)?.id));
    const posicoes = base.posicoes.filter(p => origens.has(p.id)).sort((a,b) => a.nome.localeCompare(b.nome,'pt-BR'));
    abrir(`<h2 class="titulo-tela">Laboratório de posições</h2>
      <p class="apoio">Escolha de onde partir. Teste uma decisão, veja a consequência e tente outra saída. Treino livre, sem nota.</p>
      <form class="cartao lab-grade">
        <div class="lab-controles">
          <label>Posição inicial<select name="origem"><option value="">Todas as posições</option>
            ${posicoes.map(p => `<option value="${esc(p.id)}">${esc(p.nome)}</option>`).join('')}</select></label>
          <label>Buscar técnica<input type="search" name="termo" autocomplete="off" placeholder="Nome ou código da técnica"></label>
          <label>Técnica<select name="ficha"></select></label>
          <span class="apoio" role="status"></span>
          <button class="botao" type="submit">Testar uma decisão</button>
        </div>
        <div class="lab-capa"></div>
      </form>`);
    const form = ver('form');
    const { origem: campo, termo: busca, ficha } = form.elements;
    campo.value = filtro;
    busca.value = termo;
    const capa = ver('.lab-capa');
    function previa() {
      selecionada = ficha.value;
      const t = tecnica(selecionada);
      capa.innerHTML = t ? `<div>${modalidadeHtml(t)}
          <h3>${esc(t.nome)}</h3>
          <p>${esc(origem(t)?.nome ?? t.posicao_partida)}</p></div>
          ${desenhoPosicaoHtml(origem(t)?.id)}
          <a href="#/arvore/${esc(t.id)}">Explorar decisões →</a>`
        : '<p>Experimente outro termo ou selecione todas as posições.</p>';
      montarDesenhos(capa);
    }
    function filtrar() {
      filtro = campo.value;
      termo = busca.value;
      const lista = buscar(termo, base.tecnicas.length).filter(t => !filtro || origem(t)?.id === filtro);
      ficha.innerHTML = lista.map(t => `<option value="${esc(t.id)}">${esc(t.id)} · ${esc(t.nome)}</option>`).join('');
      if (lista.some(t => t.id === selecionada)) ficha.value = selecionada;
      ficha.disabled = ver('button').disabled = !lista.length;
      ver('[role=status]').textContent = lista.length === 1 ? '1 técnica disponível' : lista.length + ' técnicas disponíveis';
      previa();
    }
    campo.onchange = busca.oninput = filtrar;
    ficha.onchange = previa;
    filtrar();
    if (aviso) ver('[role=status]').textContent = aviso;
    form.onsubmit = e => {
      e.preventDefault();
      const t = tecnica(ficha.value);
      if (t) iniciar(t);
    };
  }

  async function iniciar(t) {
    selecionada = t.id;
    abrir('<h2 class="titulo-tela">Laboratório de posições</h2><p role="status">Preparando situações…</p>');
    const corrente = rodada;
    try { await carregarPerguntas([t]); }
    catch {
      if (tela.isConnected && rodada === corrente) configurar('Não foi possível carregar as situações. Confira a conexão e tente novamente.');
      return;
    }
    if (!tela.isConnected || rodada !== corrente) return;
    const lista = cenariosLaboratorio(t);
    if (!lista.length) return configurar('Sem situações disponíveis para essa técnica. Escolha outra.');
    mostrar(t, lista, 0);
  }

  // O aluno pode continuar na mesma perspectiva ou praticar a resposta
  // do parceiro. Só ofereça caminhos já verificados na árvore.
  function proximos(t, q, errou) {
    const ramos = ramosArvore(t, obter().config?.foco);
    const seguir = ramos.find(r => r.tipo === 'continuacao' && r.alvo.id === t.continuacao);
    const troca = ramos.filter(r => r.tipo === 'defesa' || r.tipo === 'ataque');
    const plano = errou ? planoBHtml(t, ramos) : '';
    const guias = guiasDefesa(t.id);
    const avanca = seguir && q.tipo === 'continuacao' && !plano;
    if (!troca.length && !avanca && !guias.length) return plano;
    return `${plano}<nav class="lab-caminhos" aria-label="Desdobramentos da posição">
      ${avanca ? `<a href="#/laboratorio/${esc(seguir.alvo.id)}">Continuar em ${esc(seguir.alvo.nome)} →</a>` : ''}
      ${guias.map(g => `<a href="#/guia/${esc(g.id)}">Guia de defesa · ${esc(g.nome)} →</a>`).join('')}
      ${troca.map(r => `<a href="#/laboratorio/${esc(r.alvo.id)}">Trocar de papel · ${esc(r.alvo.nome)} →</a>`).join('')}
    </nav>`;
  }

  function mostrar(t, lista, i) {
    const q = lista[i];
    const p = origem(t);
    const ordem = embaralhar([0,1,2,3]);
    abrir(`<div class="lab-barra"><h2>Laboratório de posições</h2><button type="button" class="botao texto" data-trocar>Trocar técnica</button></div>
      <div class="cartao lab-grade">
        <aside class="lab-contexto">
          <p class="lab-etiqueta">${esc(p?.nome ?? t.posicao_partida)}</p>
          <h3>${esc(t.nome)}</h3>
          ${desenhoPosicaoHtml(p?.id)}
          <nav aria-label="Cenários desta técnica">${lista.map((item,j) =>
            `<button type="button" data-cenario="${j}" ${i === j ? 'aria-current="step"' : ''}><b>${j+1}</b> ${modos[item.tipo]}</button>`).join('')}</nav>
          <p class="apoio">Prática livre · Sem nota</p>
        </aside>
        <div class="lab-decidir">
          <h3>${esc(q.enunciado)}</h3>
          <div class="lab-opcoes">${ordem.map((j,k) => `<button type="button" data-resposta="${j}"><b>${'ABCD'[k]}</b><span>${esc(q.alternativas[j])}</span></button>`).join('')}</div>
          <div class="lab-retorno" tabindex="-1" hidden></div>
          ${t.seguranca ? `<p class="apoio">${esc(t.seguranca)}</p>` : ''}
        </div>
      </div>
      <div class="lab-barra"><a href="#/tecnica/${esc(t.id)}">Rever a técnica →</a><a href="#/arvore/${esc(t.id)}">Explorar decisões →</a></div>`);
    ver('[data-trocar]').onclick = () => configurar();
    for (const b of tela.querySelectorAll('[data-cenario]')) {
      b.onclick = () => mostrar(t,lista,Number(b.dataset.cenario));
    }
    const botoes = tela.querySelectorAll('[data-resposta]');
    const retorno = ver('.lab-retorno');
    for (const b of botoes) b.onclick = () => {
      if (!retorno.hidden) return;
      const r = retornoLaboratorio(q, Number(b.dataset.resposta));
      for (const opcao of botoes) {
        opcao.disabled = true;
        if (Number(opcao.dataset.resposta) === q.correta) opcao.classList.add('lab-certa');
        else if (opcao === b) opcao.classList.add('lab-erro');
      }
      const detalhaResposta = r.ajuste.includes(r.resposta);
      retorno.hidden = false;
      retorno.innerHTML = `<strong>${r.acertou ? 'Você acertou' : 'Revise sua escolha'}</strong>
        <p>${esc(r.motivo)}</p>
        ${r.acertou ? '' : `<strong>Resposta da ficha</strong>${detalhaResposta ? '' : `<p>${esc(r.resposta)}</p>`}<p>${esc(r.ajuste)}</p>`}
        <div class="lab-barra">
          ${lista.length > 1 ? `<button type="button" class="botao" data-prosseguir>${i+1 < lista.length ? 'Próximo cenário' : 'Voltar ao primeiro cenário'}</button>` : ''}
          <button type="button" class="botao secundario" data-repetir>Tentar de novo</button>
        </div>
        ${proximos(t, q, !r.acertou)}`;
      ver('[data-repetir]').onclick = () => mostrar(t,lista,i);
      if (lista.length > 1) ver('[data-prosseguir]').onclick = () => mostrar(t,lista,(i+1)%lista.length);
      retorno.focus({preventScroll:true});
      retorno.scrollIntoView({block:'nearest'});
    };
  }

  if (inicial) iniciar(inicial);
  else configurar(id && !filtro ? 'Técnica não encontrada. Escolha outra para praticar.' : '');
}
