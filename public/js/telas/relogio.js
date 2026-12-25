// Relógio de fases: respiração, circuito de força e rounds do rola usam o mesmo.
// Conta pelo horário real: se o celular segurar a tela, ele volta no ponto certo.
import { noInstante } from '../regras/alem.js';
import { esc } from '../nucleo/ui.js';

let atual = null;
const mmss = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

/** Para o relógio aberto (troca de tela). */
export function pararRelogio() { atual?.parar(); atual = null; }

/**
 * fases: [{ nome, seg, tipo, dica?, volta? }]. respirar: o círculo cresce e encolhe com a fase.
 * aoFim() roda uma vez; aoSair() no botão Encerrar.
 */
export function montarRelogio(el, fases, { respirar = false, aoFim, aoSair, som = !respirar } = {}) {
  pararRelogio();
  const total = fases.reduce((s, f) => s + f.seg, 0) * 1000;
  el.innerHTML = `<section class="crono${respirar ? ' respirar' : ''}" aria-label="Relógio">
    <p class="crono-volta" data-volta></p>
    <div class="crono-circulo" data-circulo><svg viewBox="0 0 200 200" aria-hidden="true"><circle class="trilho" cx="100" cy="100" r="92"/><circle class="anda" cx="100" cy="100" r="92" pathLength="100"/></svg><div class="bolha" aria-hidden="true"></div>
      <div class="crono-meio"><strong data-nome></strong><span class="num" data-tempo role="timer"></span></div></div>
    <p class="crono-dica" data-dica></p>
    <p class="visual-oculto" role="status" data-fala></p>
    <div class="linha crono-botoes"><button type="button" class="botao fita alto" data-pausa>Pausar</button>${respirar ? '' : '<button type="button" class="botao discreto alto" data-pular>Pular</button>'}<button type="button" class="botao discreto alto" data-som aria-pressed="${som}">Som</button><button type="button" class="botao texto" data-sair>Encerrar</button></div></section>`;
  const q = (s) => el.querySelector(s), anda = q('.anda'), circulo = q('[data-circulo]');
  let zero = Date.now(), pausado = null, i = -1, avisou = false, relogio = 0, tela = null, audio = null, fim = false;
  const agora = () => (pausado ?? Date.now()) - zero;
  const comSom = () => q('[data-som]')?.getAttribute('aria-pressed') === 'true';
  function apitar(vezes, tom = 880) {
    if (!comSom()) return;
    try {
      audio ??= new (window.AudioContext ?? window.webkitAudioContext)();
      for (let n = 0; n < vezes; n++) { const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + n * 0.28; o.frequency.value = tom; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.4, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.24); }
    } catch { /* sem som: o relógio segue */ }
    navigator.vibrate?.(vezes > 1 ? [120, 80, 120] : 80);
  }
  const acender = async () => { try { tela = await navigator.wakeLock?.request('screen'); } catch { /* a tela pode apagar */ } };
  const aoVoltar = () => { if (!document.hidden && !pausado) acender(); };
  function parar() { clearInterval(relogio); tela?.release?.().catch(() => {}); document.removeEventListener('visibilitychange', aoVoltar); audio?.close?.().catch(() => {}); }
  function mostrar() {
    if (!el.isConnected || !q('[data-nome]')) { parar(); return; }
    const p = noInstante(fases, agora()), f = fases[p.i];
    if (!f) { if (!fim) { fim = true; apitar(3); setTimeout(parar, 1200); aoFim?.(); } return; }
    if (p.i !== i) {
      if (i >= 0 || f.tipo !== 'preparo') apitar(f.tipo === 'faz' ? 2 : 1, f.tipo === 'descanso' ? 520 : 880);
      i = p.i; avisou = false;
      q('[data-nome]').textContent = f.nome; q('[data-dica]').textContent = f.dica ?? ''; q('[data-volta]').textContent = f.volta ?? '';
      if (!respirar || f.seg >= 4) q('[data-fala]').textContent = f.nome;
      circulo.dataset.tipo = f.tipo; circulo.style.setProperty('--fase', f.seg + 's');
    }
    if (!respirar && !avisou && f.seg > 30 && p.resta <= 10000) { avisou = true; apitar(1, 660); }
    q('[data-tempo]').textContent = respirar ? Math.ceil(p.resta / 1000) : mmss(p.resta);
    anda.style.strokeDashoffset = respirar ? 100 - 100 * agora() / total : 100 * p.passou / (f.seg * 1000);
  }
  q('[data-pausa]').onclick = () => {
    if (pausado) { zero += Date.now() - pausado; pausado = null; acender(); } else { pausado = Date.now(); tela?.release?.().catch(() => {}); }
    q('[data-pausa]').textContent = pausado ? 'Continuar' : 'Pausar';
    circulo.classList.toggle('pausado', !!pausado);
    mostrar();
  };
  const pular = q('[data-pular]');
  if (pular) pular.onclick = () => { zero -= noInstante(fases, agora()).resta; mostrar(); };
  q('[data-som]').onclick = (e) => { const b = e.currentTarget; b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); };
  q('[data-sair]').onclick = () => { parar(); atual = null; aoSair?.(); };
  document.addEventListener('visibilitychange', aoVoltar);
  acender();
  mostrar();
  relogio = setInterval(mostrar, 100);
  atual = { parar };
  q('[data-pausa]').focus({ preventScroll: true });
}
export const duracao = (fases) => { const s = fases.reduce((n, f) => n + f.seg, 0); return `${Math.max(1, Math.round(s / 60))} min`; };
export const seloDuracao = (fases) => `<span class="selo">${esc(duracao(fases))}</span>`;
