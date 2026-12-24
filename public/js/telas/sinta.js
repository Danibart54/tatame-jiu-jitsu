// Assista e sinta: treino mental com o trecho do professor. Só para técnica com trecho marcado.
import { base, tecnica } from '../nucleo/dados.js';
import { hoje } from '../nucleo/datas.js';
import * as E from '../nucleo/estado.js';
import { esc, ICONES, toast } from '../nucleo/ui.js';
import { carregarApi } from '../nucleo/video.js';
import * as R from '../regras/sinta.js';
import { fonte } from './filmar.js';

let encerrar = null;
export const daParaSentir = (t) => !!fonte(t)?.marcado;

export function renderSinta(el, id, irPara) {
  encerrar?.();
  encerrar = null;
  const t = tecnica(id);
  if (t && daParaSentir(t)) praticar(el, t);
  else escolher(el, irPara, t);
}

function escolher(el, irPara, semTrecho) {
  const lista = base.tecnicas.filter(daParaSentir), op = (l) => l.map((t) => `<option value="${esc(t.id)}">${esc(t.nome)}</option>`).join('');
  const exame = lista.filter((t) => t.obrigatoria), outras = lista.filter((t) => !t.obrigatoria);
  el.innerHTML = `<div class="sinta">
    <a class="voltar" href="#/jogar">${ICONES.voltar}Jogar</a>
    <h2 class="titulo-tela">Assista e sinta</h2>
    ${semTrecho ? `<p class="apoio" role="status">${esc(semTrecho.nome)} ainda não tem trecho marcado. Marque um na ficha ou escolha outra.</p>` : ''}
    <p>Veja o trecho, imagine que é você e repita o movimento só na cabeça. Leva de 2 a 3 minutos.</p>
    <label class="campo" for="qual-sinta">Qual técnica?</label>
    <select id="qual-sinta"><option value="">Escolha</option>
      ${exame.length ? `<optgroup label="Obrigatórias do exame">${op(exame)}</optgroup>` : ''}${outras.length ? `<optgroup label="Outras">${op(outras)}</optgroup>` : ''}</select>
    <p class="apoio">Aparecem só as técnicas com trecho de vídeo marcado.</p>
    <p class="apoio">Treino livre: não conta para a meta do dia nem para as revisões.</p></div>`;
  el.querySelector('select').addEventListener('change', (e) => { if (e.target.value) irPara('#/sinta/' + e.target.value); });
}

function praticar(el, t) {
  const prof = fonte(t);
  let passo = 0, fase = null, player = null, pronto = false, erro = '', relogio = null, voltas = 0, buscando = 0, trava = null, vistos = new Set();
  el.innerHTML = `<div class="sinta">
    <a class="voltar" href="#/tecnica/${esc(t.id)}">${ICONES.voltar}Ver a ficha</a>
    <h2 class="titulo-tela">${esc(t.nome)}</h2>
    <div class="video-caixa"><div id="sinta-player"></div></div>
    <div data-painel></div></div>`;
  const raiz = el.firstElementChild, painel = el.querySelector('[data-painel]'), vivo = () => raiz.isConnected;
  const parar = () => { clearInterval(relogio); relogio = null; try { if (pronto) player.pauseVideo(); } catch { /* player saiu */ } };
  const limpar = () => {
    parar();
    observador.disconnect();
    trava?.release().catch(() => {});
    trava = null;
    try { player?.destroy(); } catch { /* o player ainda não tinha aberto */ }
    player = null;
    pronto = false;
  };
  const observador = new MutationObserver(() => { if (!vivo()) limpar(); });
  observador.observe(el, { childList: true });
  encerrar = limpar;

  const falhou = (texto) => { if (!vivo()) return; parar(); pronto = false; erro = texto; fase = null; desenhar(); };
  if (navigator.onLine === false) erro = 'Sem internet: o vídeo não abre agora.';
  else carregarApi().then((YT) => {
    if (!vivo()) return;
    player = new YT.Player('sinta-player', {
      host: 'https://www.youtube-nocookie.com', videoId: prof.youtube_id,
      playerVars: { playsinline: 1, rel: 0, modestbranding: 1, start: Math.floor(prof.ini) },
      events: { onReady: () => { if (vivo()) { pronto = true; desenhar(); } }, onError: () => falhou('Este vídeo não tocou aqui. Troque o vídeo na ficha da técnica.') },
    });
  }).catch(() => falhou('O vídeo não abriu. Confira a internet e abra a tela de novo.'));

  function tocar() {
    const total = R.repeticoes(prof, fase);
    voltas = 0;
    clearInterval(relogio);
    player.mute();
    player.setPlaybackRate(R.RITMO);
    const inicio = () => { buscando = Date.now(); player.seekTo(prof.ini, true); player.playVideo(); };
    inicio();
    relogio = setInterval(() => {
      if (!vivo()) { limpar(); return; }
      const s = player.getCurrentTime(), estado = player.getPlayerState();
      // Depois de voltar ao começo, o player ainda informa o tempo antigo por um instante.
      if (buscando && (estado !== 1 || s >= prof.fim) && Date.now() - buscando < 4000) return;
      buscando = 0;
      if (estado !== 0 && s < prof.fim) return;
      voltas++;
      if (voltas < total) { inicio(); contar(total); return; }
      parar();
      if (fase === 'conferir') { fase = 'lista'; desenhar(true); return; }
      const b = painel.querySelector('[data-seguir]');
      painel.querySelector('[data-conta]').textContent = 'Quando quiser, continue.';
      b.classList.replace('secundario', 'fita');
    }, 100);
    contar(total);
  }
  const contar = (total) => { const c = painel.querySelector('[data-conta]'); if (c) c.textContent = total > 1 ? `Vez ${voltas + 1} de ${total}` : 'Uma vez só'; };

  const TEXTOS = {
    ver: ['1 de 4 · Assista', () => `Preste atenção neste passo: <strong>${esc(t.passos[passo])}</strong>`, 'Agora, sentir'],
    sentir: ['2 de 4 · Sinta', () => 'Imagine que o corpo do vídeo é o seu. Sinta a pegada, o apoio e o peso.', 'Repetir na cabeça'],
    escuro: ['3 de 4 · Só na cabeça', () => 'Feche os olhos e faça o movimento inteiro, do começo ao fim, na velocidade real.', 'Já fiz, conferir'],
    conferir: ['4 de 4 · Confira', () => 'Veja o que você tinha esquecido.', 'Pular'],
  };
  function ir(nova) {
    parar();
    fase = nova;
    desenhar(true);
    if (R.repeticoes(prof, fase)) tocar();
  }
  function desenhar(focar) {
    raiz.classList.toggle('escuro', fase === 'escuro');
    if (!fase) {
      painel.innerHTML = erro ? `<p role="status">${esc(erro)}</p>` : `<p>São quatro etapas curtas, com o vídeo em câmera lenta e sem som. Fique parado e confortável.</p>
        <button type="button" class="botao fita largo alto" data-seguir ${pronto ? '' : 'disabled'}>${pronto ? 'Começar' : 'Abrindo o vídeo…'}</button>
        <p class="apoio">Treino livre: não conta para a meta do dia nem para as revisões.</p>`;
      painel.querySelector('[data-seguir]')?.addEventListener('click', () => {
        // A tela não pode apagar enquanto os olhos estão fechados.
        navigator.wakeLock?.request('screen').then((x) => { if (vivo()) trava = x; else x.release(); }).catch(() => {});
        ir('ver');
      });
    } else if (fase === 'lista') {
      painel.innerHTML = `<h3 tabindex="-1" data-foco>O que apareceu na sua cabeça?</h3>
        ${t.passos.map((p, i) => `<label class="carta-linha"><input type="checkbox" data-passo="${i}"><span class="corpo">${esc(p)}</span></label>`).join('')}
        <div class="linha mt-3"><button type="button" class="botao fita" data-outra>Mais uma rodada</button>
          <button type="button" class="botao secundario" data-anotar>Guardar no caderno</button>
          <a class="botao discreto" href="#/filmar/${esc(t.id)}">Filmar e comparar</a></div>
        <p class="apoio">Na próxima rodada, o primeiro passo que faltou vira o foco.</p>`;
      vistos = new Set();
      painel.querySelectorAll('[data-passo]').forEach((c) => c.addEventListener('change', () => { vistos[c.checked ? 'add' : 'delete'](Number(c.dataset.passo)); painel.querySelector('[data-anotar]').disabled = false; }));
      painel.querySelector('[data-outra]').addEventListener('click', () => { passo = R.proximoPasso(t.passos.length, vistos, passo); ir('ver'); });
      painel.querySelector('[data-anotar]').addEventListener('click', (e) => {
        E.salvarNota({ data: hoje(), texto: R.textoDaNota(t.passos, vistos), tecnicaIds: [t.id] });
        e.currentTarget.disabled = true;
        toast('Guardado no caderno.');
      });
    } else {
      const [titulo, texto, botao] = TEXTOS[fase];
      painel.innerHTML = `<p class="apoio sem-margem" data-conta role="status"></p><h3 tabindex="-1" data-foco>${titulo}</h3><p class="sinta-texto">${texto()}</p>
        <button type="button" class="botao ${fase === 'escuro' ? 'fita' : 'secundario'} largo alto" data-seguir>${botao}</button>`;
      painel.querySelector('[data-seguir]').addEventListener('click', () => {
        if (fase === 'conferir') { parar(); fase = 'lista'; desenhar(true); } else ir(R.FASES[R.FASES.indexOf(fase) + 1]);
      });
    }
    if (focar) painel.querySelector('[data-foco]')?.focus({ preventScroll: true });
  }
  desenhar();
}
