import { montarRelato } from './relatar.js';
// Player embutido do YouTube (youtube-nocookie), tocando dentro da página.
// Se o vídeo não puder ser exibido, passa sozinho para o próximo da técnica e guarda a falha
// (E.videosFalhos); se nenhum tocar, mostra um aviso e deixa colar outro link.
// Com trecho marcado pelo dono (E.trechos), o vídeo abre no ponto certo; "Marcar trecho" lê o segundo do player.
import { obter, trocarVideo, videosDaTecnica, videoFalhando, registrarFalhaVideo, registrarVideoTocou, ERROS_EMBED, trechosDoVideo, trechoPrincipal, ETAPAS_VIDEO, marcarTrecho, excluirTrecho } from './estado.js';
import { extrairId } from './dados.js';
import { segundoAtual, velocidades, iniciarLoop } from './player.js';
import { montarComparacao } from '../telas/comparar.js';
export { extrairId };
import { esc, toast } from './ui.js';

let apiPromessa = null;
export function carregarApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!apiPromessa) {
    apiPromessa = new Promise((ok, falha) => {
      const anterior = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { anterior?.(); ok(window.YT); };
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.onerror = falha;
      document.head.append(s);
      setTimeout(() => falha(new Error('tempo esgotado')), 6000);
    }).catch((e) => { apiPromessa = null; throw e; });
  }
  return apiPromessa;
}

const IDIOMAS = { pt: 'português', es: 'espanhol', en: 'inglês' };

/** 75 → "1:15"; 3725 → "1:02:05". */
export function formatarTempo(seg) {
  if (seg == null || !Number.isFinite(Number(seg))) return '';
  const s = Math.max(0, Math.floor(Number(seg)));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`;
}

/** "1:15", "1:02:05" ou "75" → segundos; vazio → null; inválido → NaN. */
export function lerTempo(texto) {
  const s = String(texto ?? '').trim();
  if (!s) return null;
  if (!/^\d+(:\d{1,2}){0,2}$/.test(s)) return NaN;
  return s.split(':').reduce((acc, p) => acc * 60 + Number(p), 0);
}

/** Texto de um trecho: "0:42 a 1:10" ou "a partir de 0:42". */
export const textoTrecho = (x) => (x.fim_seg != null ? `${formatarTempo(x.inicio_seg)} a ${formatarTempo(x.fim_seg)}` : `a partir de ${formatarTempo(x.inicio_seg)}`);

export function urlEmbed({ youtube_id, inicio_seg, fim_seg }) {
  const p = new URLSearchParams({ playsinline: '1', rel: '0', modestbranding: '1' });
  if (inicio_seg != null) p.set('start', String(inicio_seg));
  if (fim_seg != null) p.set('end', String(fim_seg));
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(youtube_id)}?${p}`;
}

/**
 * Player leve para um trecho (luta, "ver o trecho" no quiz): iframe simples, só criado quando chamado.
 * Abre no início do trecho e para no fim (quando houver).
 */
export function montarTrechoIframe(el, { youtube_id, inicio_seg = null, fim_seg = null, titulo = 'Vídeo' }) {
  el.innerHTML = navigator.onLine === false
    ? '<p class="video-troca" role="status">Sem internet: o vídeo não pode carregar agora.</p>'
    : `<div class="video-caixa"><iframe src="${urlEmbed({ youtube_id, inicio_seg, fim_seg })}&amp;autoplay=1" title="${esc(titulo)}" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`;
}

// Mesma prioridade do player na ficha, inclusive para trechos personalizados.
export function montarCapa(el, t) {
  if (!el || !navigator.onLine) return;
  const opcoes = videosDaTecnica(t).filter(v => !videoFalhando(v.youtube_id));
  const video = opcoes.find(v => trechoPrincipal(v.youtube_id, t.id)) ?? opcoes[0];
  if (!/^[a-zA-Z0-9_-]{11}$/.test(video?.youtube_id ?? '')) return;
  const img = new Image();
  img.alt = '';
  img.referrerPolicy = 'no-referrer';
  img.onload = () => {
    if (img.naturalWidth < 240) return;
    el.append(img);
    el.hidden = false;
  };
  img.src = 'https://i.ytimg.com/vi/' + video.youtube_id + '/mqdefault.jpg';
}

/** Monta a área de vídeo da técnica dentro do elemento. */
export function montarVideo(el, t, { youtubeId, aoSelecionar } = {}) {
  let desmontar;
  function trocar(id) {
    desmontar();
    trocarVideo(t.id, id);
    desmontar = criarPlayer(el, t, id, aoSelecionar, trocar);
  }
  desmontar = criarPlayer(el, t, youtubeId, aoSelecionar, trocar);
  return () => desmontar();
}

function criarPlayer(el, t, preferido, aoSelecionar, trocar) {
  const custom = obter().videosCustom[t.id];
  const videos = videosDaTecnica(t);
  let atual = 0;
  let player = null;
  // Uma resposta tardia da API não pode trocar o vídeo depois de um clique ou do início do quiz.
  let versao = 0;
  let pararLoop = null;
  let velocidade = 1;
  const selecionados = new Map();
  let novo = false;
  function limpar() {
    pararLoop?.();
    pararLoop = null;
    comandos.replaceChildren();
    versao++;
    player?.destroy?.();
    player = null;
  }
  let inteiro = false; // "ver vídeo inteiro": ignora o trecho marcado
  let marcando = false;
  const falharamAgora = new Set(); // índices que falharam nesta tela (não tenta de novo em círculo)
  function trechoDe(v) {
    if (!v) return null;
    const id = selecionados.get(v.youtube_id);
    const recorte = v.recortes?.find(x=>x.id === id);
    if (recorte) return recorte;
    return (id && trechosDoVideo(v.youtube_id, t.id).find(x => x.id === id)) ?? trechoPrincipal(v.youtube_id, t.id) ?? v.recortes?.[0];
  }

  el.innerHTML = `
    <div class="video-caixa"><div id="player-${t.id}"></div></div>
    <div class="video-barra">
      ${videos.length > 1 ? videos.map((_, i) => `<button type="button" class="chip" data-video="${i}" aria-pressed="${i === 0}">Vídeo ${i + 1}</button>`).join('') : ''}
      <span class="sutil pequeno" data-legenda></span>
    </div>
    <div class="video-comandos" data-comandos></div>
    <div class="video-etapas" data-etapas></div>
    <div class="video-trecho" data-trecho hidden></div>
    <div data-marcar-area></div>
    <details class="video-mais"><summary>Comparar, trocar ou reportar</summary>
      <div data-comparar></div>
      <div class="linha"><button type="button" class="botao discreto" data-trocar>Trocar vídeo</button>
      <button type="button" class="botao texto" data-relatar-video hidden>Reportar problema no vídeo</button></div>
    </details>
    <div data-aviso></div>`;

  const legenda = el.querySelector('[data-legenda]');
  const aviso = el.querySelector('[data-aviso]');
  const faixaTrecho = el.querySelector('[data-trecho]');
  const areaMarcar = el.querySelector('[data-marcar-area]');

  const comandos = el.querySelector('[data-comandos]');
  const etapas = el.querySelector('[data-etapas]');
  function desenharEtapas(v) {
    const tr = inteiro ? null : trechoDe(v);
    etapas.replaceChildren();
    for (const x of [...(v.recortes ?? []), ...trechosDoVideo(v.youtube_id, t.id)].sort((a,b) => a.inicio_seg - b.inicio_seg)) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.textContent = [x.favorito ? '★' : '', formatarTempo(x.inicio_seg), x.etapa, x.nota].filter(Boolean).join(' ');
      b.setAttribute('aria-pressed', String(x.id === tr?.id));
      b.onclick = () => {
        selecionados.set(v.youtube_id, x.id);
        inteiro = false;
        marcando = false;
        tocar(atual);
      };
      etapas.append(b);
    }
  }

  function desenharComandos(v) {
    const tr = inteiro ? null : trechoDe(v);
    comandos.innerHTML = `
      <select data-velocidade aria-label="Velocidade de reprodução" hidden></select>
      <button type="button" class="chip" data-favoritar>☆ Favoritar segundo</button>
      ${tr?.fim_seg != null ? '<button type="button" class="chip" aria-pressed="false" data-loop>Repetir trecho A–B</button>' : ''}`;
    if (velocidade !== 1 && velocidades(player).includes(velocidade)) player.setPlaybackRate(velocidade);
    atualizarVelocidade();
    comandos.querySelector('[data-favoritar]').onclick = () => {
      const seg = segundoAtual(player);
      if (seg == null) return toast('Toque o vídeo antes de favoritar.');
      const youtubeId = v.youtube_id;
      if (trechosDoVideo(youtubeId, t.id).some(x => x.favorito && x.inicio_seg === seg)) return toast('Este segundo já está nos favoritos.');
      try {
        marcarTrecho({ youtubeId, tecnicaId: t.id, inicio_seg: seg, favorito: true, novo: true });
        desenharEtapas(v);
        toast('Favorito salvo em ' + formatarTempo(seg) + '.');
      } catch (err) { toast(err.message); }
    };
    const loop = comandos.querySelector('[data-loop]');
    if (loop) loop.onclick = () => {
      if (pararLoop) {
        pararLoop();
        pararLoop = null;
      } else {
        const vigente = versao;
        pararLoop = iniciarLoop(player, tr, () => vigente === versao && el.isConnected, () => {
          pararLoop = null;
          loop.setAttribute('aria-pressed', 'false');
          toast('Não foi possível repetir o trecho.');
        });
      }
      loop.setAttribute('aria-pressed', String(!!pararLoop));
    };
  }

  function atualizarVelocidade() {
    const campo = comandos.querySelector('[data-velocidade]');
    if (!campo) return;
    const taxas = velocidades(player);
    campo.hidden = taxas.length < 2;
    if (campo.hidden) return;
    campo.replaceChildren(...taxas.map(taxa => new Option(taxa + '×', String(taxa))));
    campo.value = String(player.getPlaybackRate?.() ?? 1);
    campo.onchange = () => {
      velocidade = Number(campo.value);
      player.setPlaybackRate(velocidade);
    };
  }

  /** Linha do trecho: "Trecho marcado: 0:42 a 1:10" + "Ver vídeo inteiro" / "Ver só o trecho" + "Marcar trecho". */
  function desenharTrecho() {
    const v = videos[atual];
    const x = trechoDe(v);
    faixaTrecho.hidden = !v;
    if (!v) return;
    faixaTrecho.innerHTML = `
      ${x ? `<p class="apoio sem-margem">${inteiro ? 'Vídeo inteiro. ' : 'Abrindo no '}${x.curado ? 'trecho da aula' : 'trecho marcado'} · <strong>${esc(textoTrecho(x))}</strong>${x.nota ? ` · ${esc(x.nota)}` : ''}</p>` : ''}
      <div class="linha">
        ${x ? `<button type="button" class="botao discreto" data-inteiro>${inteiro ? 'Ver só o trecho' : 'Ver vídeo inteiro'}</button>` : ''}
        ${x && !x.curado && !marcando ? '<button type="button" class="botao discreto" data-novo-trecho>Novo trecho</button>' : ''}
        <button type="button" class="botao texto" data-marcar aria-expanded="${marcando}">${marcando ? 'Fechar marcação' : x && !x.curado ? 'Corrigir trecho' : 'Marcar trecho'}</button>
      </div>`;
    faixaTrecho.querySelector('[data-inteiro]')?.addEventListener('click', () => { inteiro = !inteiro; tocar(atual); });
    faixaTrecho.querySelectorAll('[data-marcar], [data-novo-trecho]').forEach(b => b.onclick = () => {
      novo = b.hasAttribute('data-novo-trecho');
      marcando = !marcando;
      desenharTrecho();
      desenharMarcacao();
      areaMarcar.querySelector('[data-aqui="ini"]')?.focus();
    });
  }

  function fecharMarcacao() { marcando = false; desenharTrecho(); desenharMarcacao(); }

  /** Modo "Marcar trecho": "Começa aqui" e "Termina aqui" leem o segundo do player; dá para corrigir digitando. */
  function desenharMarcacao() {
    if (!marcando) { areaMarcar.innerHTML = ''; return; }
    const v = videos[atual];
    const x = novo || trechoDe(v)?.curado ? null : trechoDe(v);
    const pid = `${t.id}-${atual}`;
    areaMarcar.innerHTML = `
      <form class="marcar-trecho" data-form-trecho aria-label="Marcar trecho do vídeo">
        <p class="apoio sem-margem">Toque o vídeo e marque onde a técnica começa e termina. Para repetir em ciclo, salve início e fim. O vídeo abre no trecho mais recente que não seja favorito.</p>
        <div class="marcar-grade">
          <div>
            <label class="campo" for="ini-${pid}">Começa em</label>
            <input id="ini-${pid}" type="text" inputmode="numeric" placeholder="0:00" autocomplete="off" value="${x ? formatarTempo(x.inicio_seg) : ''}" data-ini>
            <button type="button" class="botao secundario largo mt-2" data-aqui="ini">Começa aqui</button>
          </div>
          <div>
            <label class="campo" for="fim-${pid}">Termina em</label>
            <input id="fim-${pid}" type="text" inputmode="numeric" placeholder="0:00" autocomplete="off" value="${x?.fim_seg != null ? formatarTempo(x.fim_seg) : ''}" data-fim>
            <button type="button" class="botao secundario largo mt-2" data-aqui="fim">Termina aqui</button>
          </div>
        </div>
        <label class="campo" for="etapa-${pid}">Etapa (opcional)</label>
        <select id="etapa-${pid}" data-etapa>
          <option value="">Sem etapa</option>
          ${ETAPAS_VIDEO.map(n => `<option${x?.etapa === n ? ' selected' : ''}>${esc(n)}</option>`).join('')}
        </select>
        <label class="favorito-trecho"><input type="checkbox" data-favorito ${x?.favorito ? 'checked' : ''}> Favorito</label>
        <label class="campo" for="nota-${pid}">Nota (opcional)</label>
        <input id="nota-${pid}" type="text" maxlength="200" placeholder="Ex.: olhe o joelho dele" value="${esc(x?.nota ?? '')}" data-nota>
        <p class="apoio erro-trecho" data-erro-trecho role="status"></p>
        <div class="grade-2">
          <button type="submit" class="botao">Salvar trecho</button>
          ${x ? '<button type="button" class="botao perigo" data-apagar-trecho>Apagar trecho</button>' : '<button type="button" class="botao discreto" data-cancelar>Cancelar</button>'}
        </div>
      </form>`;
    const form = areaMarcar.querySelector('[data-form-trecho]');
    const erro = form.querySelector('[data-erro-trecho]');
    form.querySelectorAll('[data-aqui]').forEach((b) => b.addEventListener('click', () => {
      let seg = NaN;
      try { seg = player?.getCurrentTime?.(); } catch { /* player ainda carregando */ }
      if (!Number.isFinite(seg)) { erro.textContent = 'O player ainda não respondeu. Toque o vídeo ou digite o tempo (ex.: 1:15).'; return; }
      erro.textContent = '';
      form.querySelector(b.dataset.aqui === 'ini' ? '[data-ini]' : '[data-fim]').value = formatarTempo(seg);
    }));
    form.querySelector('[data-cancelar]')?.addEventListener('click', fecharMarcacao);
    form.querySelector('[data-apagar-trecho]')?.addEventListener('click', () => {
      excluirTrecho(v.youtube_id, x.id);
      selecionados.delete(v.youtube_id);
      inteiro = marcando = false;
      toast('Trecho apagado.');
      tocar(atual);
    });
    form.onsubmit = (e) => {
      e.preventDefault();
      const ini = lerTempo(form.querySelector('[data-ini]').value);
      const fim = lerTempo(form.querySelector('[data-fim]').value);
      if (ini == null || Number.isNaN(ini) || Number.isNaN(fim)) { erro.textContent = 'Use minutos e segundos, como 1:15, ou só os segundos.'; return; }
      try {
        const salvo = marcarTrecho({
          youtubeId: v.youtube_id, tecnicaId: t.id, inicio_seg: ini, fim_seg: fim,
          id: x?.id, novo: !x, nota: form.querySelector('[data-nota]').value,
          favorito: form.querySelector('[data-favorito]').checked, etapa: form.querySelector('[data-etapa]').value,
        });
        selecionados.set(v.youtube_id, salvo.id);
      } catch (err) { erro.textContent = err.message; return; }
      toast('Trecho salvo.');
      inteiro = marcando = false;
      tocar(atual);
    };
  }

  function mostrarAviso(motivo) {
    aviso.innerHTML = `
      <div class="video-aviso" role="alert">
        <p><strong>${esc(motivo)}</strong></p>
        <p class="pequeno">Cole o link ou o ID de outro vídeo do YouTube para usar no lugar deste. Ele fica salvo no seu perfil.</p>
        <form class="linha" data-form>
          <label class="visual-oculto" for="novo-video-${t.id}">Link ou ID do vídeo</label>
          <input id="novo-video-${t.id}" type="text" inputmode="url" autocapitalize="off" spellcheck="false" placeholder="https://www.youtube.com/watch?v=…" style="flex:1;min-width:200px">
          <button class="botao" type="submit">Usar este vídeo</button>
          ${custom ? '<button class="botao discreto" type="button" data-restaurar>Voltar ao original</button>' : ''}
        </form>
        <p class="pequeno" data-erro></p>
      </div>`;
    aviso.querySelector('[data-form]').onsubmit = (e) => {
      e.preventDefault();
      const id = extrairId(aviso.querySelector('input').value);
      if (!id) { aviso.querySelector('[data-erro]').textContent = 'Não reconheci um link do YouTube. Confira e tente de novo.'; return; }
      trocar(id);
    };
    aviso.querySelector('[data-restaurar]')?.addEventListener('click', () => trocar(null));
  }

  function iframeSimples(v) {
    const alvo = el.querySelector('.video-caixa');
    alvo.innerHTML = `<iframe src="${urlEmbed(v)}" title="Vídeo: ${esc(t.nome)}" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
  }

  function falhou(i, codigo) {
    falharamAgora.add(i);
    const deEmbed = ERROS_EMBED.includes(codigo);
    if (deEmbed) registrarFalhaVideo(videos[i].youtube_id, t.id, codigo);
    const prox = [...videos.keys()].map((k) => (i + k) % videos.length).find((k) => !falharamAgora.has(k));
    if (prox == null) {
      limpar();
      aoSelecionar?.(null);
      mostrarAviso(videos.length > 1 ? 'Nenhum vídeo desta técnica tocou aqui.' : 'Este vídeo não tocou aqui.');
      return;
    }
    tocar(prox);
    avisoTroca(`Vídeo ${i + 1} indisponível; mostrando o vídeo ${prox + 1}.`);
    const relatar = document.createElement('button');
    relatar.type = 'button';
    relatar.className = 'botao texto';
    relatar.textContent = 'Reportar falha do vídeo ' + (i + 1);
    montarRelato(relatar, t, { video: videos[i] });
    aviso.append(relatar);
  }

  function avisoTroca(texto) {
    aviso.innerHTML = `<p class="video-troca" role="status">${esc(texto)}</p>`;
  }

  function tocar(i) {
    limpar();
    const vigente = versao;
    if (atual !== i) { inteiro = false; marcando = false; }
    atual = i;
    aviso.innerHTML = '';
    const tr = trechoDe(videos[i]);
    // Com trecho marcado, o vídeo abre no ponto certo (e para no fim), a não ser em "ver vídeo inteiro".
    const v = tr && !inteiro ? { ...videos[i], inicio_seg: tr.inicio_seg, fim_seg: tr.fim_seg ?? undefined } : videos[i];
    desenharTrecho();
    desenharMarcacao();
    desenharEtapas(v);
    montarRelato(el.querySelector('[data-relatar-video]'), t, { video: v });
    montarComparacao(el.querySelector('[data-comparar]'), {
      t, videos, atual: i, trecho: inteiro ? null : tr,
      lerSegundo: () => segundoAtual(player), pausar: () => player?.pauseVideo?.(), urlEmbed, formatarTempo,
    });
    el.querySelectorAll('[data-video]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.video) === i)));
    const partes = [];
    if (v.custom) partes.push('vídeo escolhido por você');
    if (v.revisao) partes.push('vídeo de revisão: mostra várias técnicas do bloco');
    if (v.idioma && v.idioma !== 'pt') partes.push(`em ${IDIOMAS[v.idioma] ?? v.idioma}`);
    legenda.textContent = partes.join(' · ');

    aoSelecionar?.(navigator.onLine && !videoFalhando(v.youtube_id) ? v.youtube_id : null);
    if (!navigator.onLine) { mostrarAviso('Sem internet: o vídeo não pode carregar agora.'); return; }
    el.querySelector('.video-caixa').innerHTML = `<div id="player-${t.id}"></div>`;
    carregarApi()
      .then((YT) => {
        if (vigente !== versao || !el.isConnected) return;
        player = new YT.Player(`player-${t.id}`, {
          host: 'https://www.youtube-nocookie.com',
          videoId: v.youtube_id,
          playerVars: { playsinline: 1, rel: 0, modestbranding: 1, ...(v.inicio_seg != null && { start: v.inicio_seg }), ...(v.fim_seg != null && { end: v.fim_seg }) },
          events: {
            onReady: () => { if (vigente === versao && el.isConnected) desenharComandos(v); },
            onPlaybackRateChange: (e) => {
              if (vigente !== versao || !el.isConnected) return;
              velocidade = e.data;
              atualizarVelocidade();
            },
            onError: (e) => { if (vigente === versao && el.isConnected) falhou(i, e.data); },
            onStateChange: (e) => {
              if (vigente !== versao || !el.isConnected || e.data !== 1) return;
              atualizarVelocidade();
              falharamAgora.delete(i);
              registrarVideoTocou(v.youtube_id);
              aoSelecionar?.(v.youtube_id);
            },
          },
        });
      })
      .catch(() => { if (vigente === versao && el.isConnected) iframeSimples(v); });
  }

  el.querySelectorAll('[data-video]').forEach((b) => b.addEventListener('click', () => tocar(Number(b.dataset.video))));
  el.querySelector('[data-trocar]').addEventListener('click', () => mostrarAviso('Trocar o vídeo desta técnica'));
  // Ao rever, mantenha a seleção do quiz mesmo se outro vídeo tiver um trecho marcado.
  const escolhido = videos.findIndex(v => v.youtube_id === preferido);
  const comTrecho = videos.findIndex((v) => trechoDe(v) && !videoFalhando(v.youtube_id));
  const inicial = comTrecho >= 0 ? comTrecho : videos.findIndex((v) => !videoFalhando(v.youtube_id));
  if (videos.length) tocar(escolhido >= 0 ? escolhido : Math.max(inicial, 0));
  else {
    aoSelecionar?.(null);
    mostrarAviso('Esta técnica ainda não tem vídeo.');
  }
  return limpar;
}
