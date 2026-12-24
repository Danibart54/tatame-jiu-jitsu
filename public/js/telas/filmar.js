// Filme-se e compare: o vídeo do aluno ao lado do trecho do professor. O arquivo nunca sai do aparelho.
import { base, nomeBloco, tecnica } from '../nucleo/dados.js';
import * as E from '../nucleo/estado.js';
import { hoje } from '../nucleo/datas.js';
import { esc, ICONES, toast } from '../nucleo/ui.js';
import { carregarApi, formatarTempo } from '../nucleo/video.js';
import * as F from '../regras/filmar.js';

let encerrar = null;

const trechoDe = (t) => (v) => E.trechoPrincipal(v.youtube_id, t.id) ?? v.recortes?.[0] ?? null;
export const fonte = (t) => F.fonteDoProfessor(E.videosDaTecnica(t), trechoDe(t), E.videoFalhando);

export function renderFilmar(el, id, irPara) {
  encerrar?.();
  encerrar = null;
  const t = tecnica(id);
  if (t) comparar(el, t);
  else escolher(el, irPara);
}

function escolher(el, irPara) {
  const com = base.tecnicas.filter((t) => fonte(t)?.marcado), ids = new Set(com.map((t) => t.id));
  const opcoes = (l) => l.map((t) => `<option value="${esc(t.id)}">${esc(t.nome)}</option>`).join('');
  const blocos = Object.entries(Object.groupBy(base.tecnicas.filter((t) => !ids.has(t.id)), (t) => t.bloco));
  el.innerHTML = `<div class="filmar">
    <a class="voltar" href="#/jogar">${ICONES.voltar}Jogar</a>
    <h2 class="titulo-tela">Filme-se e compare</h2>
    <p>Filme uma técnica e veja o seu vídeo ao lado do vídeo do professor, na mesma velocidade.</p>
    <label class="campo" for="qual-tecnica">Qual técnica?</label>
    <select id="qual-tecnica"><option value="">Escolha</option>
      ${com.length ? `<optgroup label="Com trecho marcado">${opcoes(com)}</optgroup>` : ''}
      ${blocos.map(([b, l]) => `<optgroup label="${esc(nomeBloco(Number(b)))}">${opcoes(l)}</optgroup>`).join('')}</select>
    <p class="apoio">Com trecho marcado, o vídeo do professor já abre na parte certa.</p>
    <p class="apoio">Treino livre: não conta para a meta do dia nem para as revisões.</p></div>`;
  el.querySelector('select').addEventListener('change', (e) => { if (e.target.value) irPara('#/filmar/' + e.target.value); });
}

function comparar(el, t) {
  const prof = fonte(t), feitos = new Set();
  el.innerHTML = `<div class="filmar">
    <a class="voltar" href="#/tecnica/${esc(t.id)}">${ICONES.voltar}Ver a ficha</a>
    <h2 class="titulo-tela">${esc(t.nome)}</h2>
    ${t.seguranca ? `<p class="simulado-cuidado"><strong>Cuidado:</strong> ${esc(t.seguranca)}</p>` : ''}
    <div class="linha filmar-fontes">
      <label class="botao fita filmar-camera">Filmar agora<input type="file" accept="video/*" capture="environment" class="visual-oculto" data-arquivo="camera"></label>
      <label class="botao secundario">Escolher vídeo<input type="file" accept="video/*" class="visual-oculto" data-arquivo="galeria"></label>
      <button type="button" class="botao discreto" data-guardar hidden>Salvar no celular</button>
    </div>
    <p role="status" class="apoio" data-aviso>Ninguém recebe este vídeo: ele fica só neste aparelho. Filme outra pessoa só se ela deixar.</p>
    <div class="filmar-lados">
      <section aria-labelledby="t-meu"><h3 id="t-meu">Você</h3>
        <div class="filmar-tela" data-vazio><p>Apoie o celular de lado, a uns 3 metros, com o corpo inteiro na imagem.</p></div>
        <video data-meu playsinline muted preload="auto" hidden aria-label="Seu vídeo"></video></section>
      <section aria-labelledby="t-prof"><h3 id="t-prof">Professor</h3>
        <div class="video-caixa"><div id="filmar-player"></div></div>
        <p class="apoio" data-trecho-prof></p>
        <div class="linha" data-prof-marca hidden><button type="button" class="botao secundario" data-prof-ini>Começa aqui</button></div>
      </section>
    </div>
    <div class="filmar-controle" data-controle hidden>
      <button type="button" class="botao fita alto" data-tocar>Tocar os dois</button>
      <div class="chips" role="group" aria-label="Velocidade">${F.RITMOS.map((r) => `<button type="button" class="chip" data-ritmo="${r}" aria-pressed="${r === 0.5}">${String(r).replace('.', ',')}×</button>`).join('')}</div>
    </div>
    <div class="filmar-corte" data-corte hidden><h3>Ajustar o seu vídeo</h3>
      <input type="range" min="0" step="0.01" value="0" data-barra aria-label="Posição no seu vídeo">
      <div class="linha">
        <button type="button" class="botao secundario" data-quadro="-1" aria-label="Voltar um quadro">−1 quadro</button>
        <button type="button" class="botao secundario" data-quadro="1" aria-label="Avançar um quadro">+1 quadro</button>
        <button type="button" class="chip" data-espelho aria-pressed="false">Espelhar</button>
      </div>
      <div class="linha">
        <button type="button" class="botao secundario" data-marca="ini">Começa aqui</button>
        <button type="button" class="botao secundario" data-marca="fim">Termina aqui</button>
      </div>
      <p class="apoio" data-trecho-meu></p>
    </div>
    <section class="cartao" aria-labelledby="t-passos"><h3 id="t-passos">O que você fez?</h3>
      <p class="apoio">Marque só o que dá para ver no seu vídeo.</p>
      ${t.passos.map((p, i) => `<label class="carta-linha"><input type="checkbox" data-passo="${i}"><span class="corpo">${esc(p)}</span></label>`).join('')}
      <p><strong>Erro comum:</strong> ${esc(t.erro_comum)}</p>
      <button type="button" class="botao secundario largo" data-anotar>Guardar no caderno</button></section>
  </div>`;
  const q = (s) => el.querySelector(s), meu = q('[data-meu]'), raiz = el.firstElementChild, aviso = q('[data-aviso]');
  let url = null, arquivo = null, corte = { ini: 0, fim: null }, ritmo = 0.5, player = null, pronto = false, relogio = null, espera = 0;
  const vivo = () => raiz.isConnected;
  const limpar = () => {
    clearInterval(relogio);
    relogio = null;
    observador.disconnect();
    meu.pause();
    if (url) URL.revokeObjectURL(url);
    url = null;
    try { player?.destroy(); } catch { /* o player ainda não tinha aberto */ }
    player = null;
  };
  // Sair da tela por qualquer caminho solta o vídeo da memória.
  const observador = new MutationObserver(() => { if (!vivo()) limpar(); });
  observador.observe(el, { childList: true });
  encerrar = limpar;

  const textoProf = () => {
    q('[data-trecho-prof]').textContent = !prof ? 'Esta técnica está sem vídeo que toque.' : prof.marcado || prof.ini
      ? `Trecho: ${formatarTempo(prof.ini)} a ${formatarTempo(prof.fim)}` : 'Sem trecho marcado. Toque o vídeo e pare onde o movimento começa.';
  };
  textoProf();
  function abrirProfessor() {
    if (!prof) return;
    if (navigator.onLine === false) { q('.video-caixa').innerHTML = ''; q('[data-trecho-prof]').textContent = 'Sem internet: o vídeo do professor não abre, mas dá para ver o seu.'; return; }
    carregarApi().then((YT) => {
      if (!vivo()) return;
      player = new YT.Player('filmar-player', {
        host: 'https://www.youtube-nocookie.com', videoId: prof.youtube_id,
        playerVars: { playsinline: 1, rel: 0, modestbranding: 1, start: Math.floor(prof.ini) },
        events: {
          onReady: () => { if (!vivo()) return; pronto = true; player.setPlaybackRate(ritmo); q('[data-prof-marca]').hidden = prof.marcado; },
          onError: () => { pronto = false; if (vivo()) q('[data-trecho-prof]').textContent = 'O vídeo do professor não tocou aqui. Troque o vídeo na ficha da técnica.'; },
        },
      });
    }).catch(() => { if (vivo()) q('[data-trecho-prof]').textContent = 'O vídeo do professor não abriu. Confira a internet e abra a tela de novo.'; });
  }
  abrirProfessor();
  q('[data-prof-ini]').addEventListener('click', () => {
    if (!pronto) return;
    parar();
    prof.ini = player.getCurrentTime();
    prof.fim = prof.ini + F.SEM_FIM;
    textoProf();
  });

  function abrir(novo, camera) {
    if (!novo) return;
    parar();
    if (url) URL.revokeObjectURL(url);
    arquivo = novo;
    corte = { ini: 0, fim: null };
    aviso.textContent = 'Abrindo o vídeo…';
    q('[data-guardar]').hidden = !camera;
    meu.src = url = URL.createObjectURL(novo);
    meu.load();
  }
  el.querySelectorAll('[data-arquivo]').forEach((i) => i.addEventListener('change', () => {
    abrir(i.files[0], i.dataset.arquivo === 'camera');
    i.value = '';
  }));
  meu.addEventListener('loadedmetadata', () => {
    // Gravação sem duração no arquivo: ir ao fim faz o navegador calcular, e o durationchange continua daqui.
    if (!Number.isFinite(meu.duration)) { meu.currentTime = 1e7; return; }
    preparar();
  });
  meu.addEventListener('durationchange', () => { if (Number.isFinite(meu.duration) && q('[data-corte]').hidden && meu.readyState) { preparar(); meu.currentTime = 0; } });
  meu.addEventListener('error', () => {
    if (!url) return;
    meu.hidden = q('[data-corte]').hidden = q('[data-controle]').hidden = true;
    q('[data-vazio]').hidden = false;
    aviso.textContent = 'Este aparelho não abre esse formato. Tente um MP4.';
  });
  function preparar() {
    corte = F.ajustarCorte(corte, meu.duration);
    q('[data-vazio]').hidden = true;
    meu.hidden = q('[data-corte]').hidden = q('[data-controle]').hidden = false;
    q('[data-barra]').max = meu.duration;
    aviso.textContent = q('[data-guardar]').hidden ? 'O vídeo está só neste aparelho.' : 'O vídeo está só nesta tela. Para não perder ao sair, salve no celular.';
    textoMeu();
  }
  const textoMeu = () => { q('[data-trecho-meu]').textContent = `Seu trecho: ${corte.ini.toFixed(1).replace('.', ',')} s a ${corte.fim.toFixed(1).replace('.', ',')} s`; };
  meu.addEventListener('timeupdate', () => { q('[data-barra]').value = meu.currentTime; });
  const irAte = (s) => { parar(); meu.currentTime = Math.min(Math.max(0, s), meu.duration); };
  q('[data-barra]').addEventListener('input', (e) => irAte(Number(e.target.value)));
  el.querySelectorAll('[data-quadro]').forEach((b) => b.addEventListener('click', () => irAte(meu.currentTime + Number(b.dataset.quadro) / 30)));
  q('[data-espelho]').addEventListener('click', (e) => {
    const sim = meu.classList.toggle('espelhado');
    e.currentTarget.setAttribute('aria-pressed', String(sim));
  });
  el.querySelectorAll('[data-marca]').forEach((b) => b.addEventListener('click', () => {
    parar();
    const agora = meu.currentTime, novo = { ...corte, [b.dataset.marca]: agora };
    if (novo.fim - novo.ini < 0.5) {
      if (b.dataset.marca === 'fim') { toast('O fim precisa vir depois do começo.'); return; }
      novo.fim = null;
    }
    corte = F.ajustarCorte(novo, meu.duration);
    textoMeu();
  }));
  q('[data-guardar]').addEventListener('click', async () => {
    try {
      if (navigator.canShare?.({ files: [arquivo] })) { await navigator.share({ files: [arquivo] }); return; }
    } catch (e) { if (e.name === 'AbortError') return; }
    const a = document.createElement('a');
    a.href = url;
    a.download = arquivo.name || `tatame-${t.id}.mp4`;
    a.click();
  });

  // ---------- tocar juntos ----------
  const botao = q('[data-tocar]');
  function parar() {
    clearInterval(relogio);
    relogio = null;
    meu.pause();
    try { if (pronto) player.pauseVideo(); } catch { /* player saiu */ }
    botao.textContent = 'Tocar os dois';
  }
  function doInicio() {
    meu.pause();
    meu.currentTime = corte.ini;
    espera = Date.now();
    if (pronto) { player.seekTo(prof.ini, true); player.playVideo(); }
  }
  botao.addEventListener('click', () => {
    if (relogio) { parar(); return; }
    // Sem som, os dois podem tocar juntos também no iPhone. O toque libera o vídeo do aluno.
    if (pronto) { player.mute(); player.setPlaybackRate(ritmo); }
    meu.playbackRate = ritmo;
    meu.play().then(() => { if (espera) meu.pause(); }).catch(() => {});
    botao.textContent = 'Parar';
    q('.filmar-lados').scrollIntoView({ block: 'start' });
    doInicio();
    relogio = setInterval(passo, 80);
  });
  function passo() {
    if (!vivo()) { limpar(); return; }
    const estado = pronto ? player.getPlayerState() : null, t0 = pronto ? player.getCurrentTime() : 0;
    if (espera) {
      // O seu vídeo só anda quando o do professor começa de verdade (ou se ele demorar demais).
      const andando = pronto && estado === 1 && t0 >= prof.ini - 1 && t0 < prof.fim;
      if (pronto && !andando && Date.now() - espera < 5000) return;
      espera = 0;
      meu.playbackRate = ritmo;
      meu.play().catch(() => {});
      return;
    }
    const comProf = pronto && [0, 1, 2, 3].includes(estado);
    const r = F.proximoLance({ prof: comProf ? { t: estado === 0 ? prof.fim : t0, fim: prof.fim } : null, eu: { t: meu.ended ? corte.fim : meu.currentTime, fim: corte.fim } });
    if (r.recomecar) doInicio();
    else {
      if (r.pausarProf && estado === 1) player.pauseVideo();
      if (r.pausarEu && !meu.paused) meu.pause();
    }
  }
  el.querySelectorAll('[data-ritmo]').forEach((b) => b.addEventListener('click', () => {
    ritmo = Number(b.dataset.ritmo);
    meu.playbackRate = ritmo;
    if (pronto) player.setPlaybackRate(ritmo);
    el.querySelectorAll('[data-ritmo]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  }));

  el.querySelectorAll('[data-passo]').forEach((c) => c.addEventListener('change', () => { feitos[c.checked ? 'add' : 'delete'](Number(c.dataset.passo)); q('[data-anotar]').disabled = false; }));
  q('[data-anotar]').addEventListener('click', (e) => {
    E.salvarNota({ data: hoje(), texto: F.textoDaNota(t.passos, feitos), tecnicaIds: [t.id] });
    e.currentTarget.disabled = true;
    toast('Guardado no caderno.');
  });
}
