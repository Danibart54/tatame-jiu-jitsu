import { carregarPerguntas } from '../nucleo/dados.js';
import { montarRelato } from '../nucleo/relatar.js';
import { outrosVideos, intervaloRecente, selecionarPratica, priorizarEtapa } from '../regras/comparar.js';
import { trechosDoVideo, videoFalhando } from '../nucleo/estado.js';
import { esc, embaralhar } from '../nucleo/ui.js';

export function montarComparacao(el, { t, videos, atual, trecho, lerSegundo, pausar, urlEmbed, formatarTempo }) {
  const video = videos[atual];
  const disponivel = () => navigator.onLine !== false && !videoFalhando(video.youtube_id);
  const outros = disponivel() ? outrosVideos(videos, atual, videoFalhando) : [];
  const rotulo = v => v.custom ? 'Meu vídeo' : `Vídeo ${videos.indexOf(v) + 1} · ${(v.idioma ?? '').toUpperCase()}`;
  const tempo = tr => formatarTempo(tr.inicio_seg) + (tr.fim_seg == null ? ' em diante' : ' a ' + formatarTempo(tr.fim_seg));
  el.innerHTML = `<div class="linha">
    ${outros.length ? '<button type="button" class="botao secundario" data-dupla aria-expanded="false">Comparar vídeos</button>' : ''}
    <button type="button" class="botao secundario" data-pratica aria-expanded="false">Quiz do trecho</button>
  </div><div class="comparar-painel" hidden></div>`;
  const painel = el.querySelector('.comparar-painel');
  for (const botao of el.querySelectorAll('button')) {
    botao.onclick = () => {
      const fechar = botao.getAttribute('aria-expanded') === 'true';
      el.querySelector('[aria-expanded="true"]')?.setAttribute('aria-expanded', 'false');
      painel.replaceChildren();
      painel.hidden = fechar;
      if (fechar) return;
      botao.setAttribute('aria-expanded', 'true');
      let segundo;
      try { segundo = lerSegundo?.(); pausar?.(); } catch { /* player simples */ }
      if (botao.hasAttribute('data-dupla')) comparar();
      else praticar(disponivel() ? intervaloRecente(segundo, trecho) : null);
    };
  }

  function comparar() {
    painel.innerHTML = `<p class="apoio">Compare a entrada, o controle e o desfecho. Pause uma demonstração antes de iniciar a outra.</p>
      <div class="comparar-grade"><div></div><div></div></div>`;
    const [a, b] = painel.querySelector('.comparar-grade').children;
    a.innerHTML = `<strong>${esc(rotulo(video))}</strong><div></div>`;
    mostrar(a.lastElementChild, video, trecho);
    b.innerHTML = `<select aria-label="Outra demonstração">${outros.map(v => `<option>${esc(rotulo(v))}</option>`).join('')}</select><div></div>`;
    const escolha = b.firstElementChild;
    escolha.onchange = () => {
      const outra = outros[escolha.selectedIndex];
      const mesmaEtapa = trecho?.etapa && trechosDoVideo(outra.youtube_id, t.id).find(m => m.etapa === trecho.etapa);
      mostrar(b.lastElementChild, outra, mesmaEtapa);
    };
    escolha.onchange();
  }

  function mostrar(alvo, v, inicial) {
    const marcas = [null, ...trechosDoVideo(v.youtube_id, t.id)];
    alvo.innerHTML = `<select aria-label="Trecho de ${esc(rotulo(v))}">${marcas.map(m =>
      `<option>${m ? esc([m.etapa, tempo(m)].filter(Boolean).join(' · ')) : 'Vídeo inteiro'}</option>`).join('')}</select><div></div>`;
    const seletor = alvo.firstElementChild;
    if (inicial) seletor.selectedIndex = Math.max(0, marcas.findIndex(m => m && m.id === inicial.id));
    seletor.onchange = () => {
      const m = marcas[seletor.selectedIndex];
      const src = urlEmbed({ youtube_id: v.youtube_id, inicio_seg: m?.inicio_seg, fim_seg: m?.fim_seg });
      alvo.lastElementChild.innerHTML = `<iframe src="${esc(src)}" title="${esc(rotulo(v))} · ${esc(t.nome)}"
        allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen
        referrerpolicy="strict-origin-when-cross-origin"></iframe>${m?.nota ? `<p class="apoio">${esc(m.nota)}</p>` : ''}`;
    };
    seletor.onchange();
  }

  async function praticar(intervalo) {
    painel.textContent = 'Carregando perguntas…';
    const ativo = () => painel.isConnected && el.querySelector('[data-pratica]')?.getAttribute('aria-expanded') === 'true';
    try { await carregarPerguntas([t]); }
    catch {
      if (ativo()) painel.textContent = 'Não foi possível abrir a prática. Feche e tente novamente.';
      return;
    }
    if (!ativo()) return;
    const { especifica, perguntas } = selecionarPratica(t, video, intervalo);
    if (!perguntas.length) {
      painel.textContent = 'Ainda não há perguntas disponíveis para esta prática.';
      return;
    }
    const sorteio = embaralhar(perguntas);
    const fila = (especifica ? sorteio : priorizarEtapa(sorteio, trecho?.etapa)).slice(0, 3);
    let acertos = 0;
    painel.innerHTML = `<strong>${especifica
      ? `Trecho de ${formatarTempo(intervalo.inicio)} a ${formatarTempo(intervalo.fim)}`
      : 'Perguntas gerais da técnica'}</strong>
      <p class="apoio">${especifica ? '' : intervalo ? 'Sem perguntas validadas para este trecho. ' : 'Sem trecho identificado. '}
      Treino livre · não altera sua nota.</p><div></div>`;
    const corpo = painel.lastElementChild;
    function perguntar(i) {
      const p = fila[i];
      const ordem = embaralhar(p.alternativas.map((_, indice) => indice));
      const correta = ordem.indexOf(p.correta);
      corpo.innerHTML = `<p class="pergunta" tabindex="-1">${i + 1}/${fila.length} · ${esc(p.enunciado)}</p>
        <div class="alternativas">${ordem.map((original, j) =>
          `<button type="button" class="alternativa"><span class="letra">${'ABCD'[j]}</span>${esc(p.alternativas[original])}</button>`).join('')}</div>
        <button type="button" class="botao texto" data-relatar-pergunta>Reportar problema na pergunta</button>
        <div role="status"></div>`;
      corpo.firstElementChild.focus();
      montarRelato(corpo.querySelector('[data-relatar-pergunta]'), t, { pergunta: p });
      const botoes = corpo.querySelectorAll('.alternativa');
      botoes.forEach((botao, j) => {
        botao.onclick = () => {
          botoes.forEach(b => { b.disabled = true; });
          const certo = j === correta;
          if (certo) acertos++;
          else botao.dataset.estado = 'errada';
          botoes[correta].dataset.estado = 'certa';
          const resposta = corpo.lastElementChild;
          resposta.innerHTML = `<p><strong>${certo ? 'Você acertou!' : 'Resposta correta · ' + 'ABCD'[correta]}</strong>
            ${esc(p.explicacoes?.[ordem[j]] ?? p.explicacao)}</p>`;
          if (i + 1 < fila.length) {
            const proxima = document.createElement('button');
            proxima.type = 'button';
            proxima.className = 'botao';
            proxima.textContent = 'Próxima pergunta';
            proxima.onclick = () => perguntar(i + 1);
            resposta.append(proxima);
          } else resposta.insertAdjacentHTML('beforeend', `<strong>Treino concluído · ${acertos} de ${fila.length}</strong>`);
        };
      });
    }
    perguntar(0);
  }
}
