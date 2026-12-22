// Modo tatame: a técnica legível a 1,5 m, um passo por vez, com a tela acesa.
// Abre da ficha do plano (Hoje) e da página da técnica. Toque à direita avança, à esquerda volta;
// setas do teclado também. No fim, "Registrar treino" abre o formulário com a técnica marcada.
import { hoje } from '../nucleo/datas.js';
import { esc, pontaHtml, ICONES } from '../nucleo/ui.js';
import { abrirTreino } from './treino.js';

const PARADO_MS = 15 * 60 * 1000; // sem toque por 15 min: solta a tela (poupa bateria)

/** Cartões do modo tatame: âncora (se houver), passos, pontos de atenção, erro comum e o fim. */
export function cartoesTatame(t) {
  const passos = t.passos ?? [];
  return [
    ...(t.ancora_memoria ? [{ tipo: 'Para lembrar', texto: t.ancora_memoria }] : []),
    ...passos.map((p, i) => ({ tipo: `Passo ${i + 1} de ${passos.length}`, texto: p })),
    ...(t.pontos_atencao ?? []).map((p) => ({ tipo: 'Ponto de atenção', texto: p })),
    ...(t.erro_comum ? [{ tipo: 'Erro comum', texto: t.erro_comum }] : []),
    { tipo: 'Fim', texto: '', fim: true },
  ];
}

export function abrirModoTatame(t, { aoSalvarTreino } = {}) {
  const cartoes = cartoesTatame(t);
  let i = 0;
  let trava = null;
  let parado = null;
  const origem = document.activeElement;

  const dlg = document.createElement('dialog');
  dlg.className = 'modo-tatame';
  dlg.setAttribute('aria-labelledby', 'mt-nome');
  dlg.innerHTML = `
    <div class="mt-topo">
      <div class="mt-titulo"><span class="mt-rotulo">Na aula</span><h2 id="mt-nome">${esc(t.nome)}</h2></div>
      <button type="button" class="botao discreto mt-sair" data-sair>${ICONES.x}Sair</button>
    </div>
    <p class="mt-rota">${esc(t.posicao_partida)} <span aria-label="leva a">→</span> ${esc(t.posicao_chegada)}</p>
    <div class="mt-palco" data-palco>
      <div class="mt-cartao" data-cartao aria-live="polite" aria-atomic="true"></div>
      <span class="mt-zona voltar" aria-hidden="true">${ICONES.voltar}</span>
      <span class="mt-zona avancar" aria-hidden="true">${ICONES.seta}</span>
    </div>
    <div class="mt-nav">
      <button type="button" class="botao discreto alto" data-ant>${ICONES.voltar}Voltar</button>
      <div data-ponta class="mt-ponta"></div>
      <button type="button" class="botao alto" data-prox>Avançar${ICONES.seta}</button>
    </div>
    <p class="apoio mt-dica" data-dica>Toque à direita para avançar e à esquerda para voltar.</p>`;
  document.body.append(dlg);

  const cartaoEl = dlg.querySelector('[data-cartao]');
  const ant = dlg.querySelector('[data-ant]');
  const prox = dlg.querySelector('[data-prox]');
  const dica = dlg.querySelector('[data-dica]');

  // ---------- tela acesa (Screen Wake Lock, onde existir) ----------
  async function pedirTela() {
    if (!('wakeLock' in navigator) || trava || document.visibilityState !== 'visible') return;
    try {
      trava = await navigator.wakeLock.request('screen');
      trava.addEventListener?.('release', () => { trava = null; });
    } catch { trava = null; }
  }
  function soltarTela() {
    trava?.release?.().catch(() => {});
    trava = null;
  }
  function mexeu() {
    clearTimeout(parado);
    pedirTela();
    parado = setTimeout(() => { soltarTela(); dica.textContent = 'Parado há 15 minutos: a tela pode apagar. Toque para manter acesa.'; }, PARADO_MS);
  }
  const aoVisibilidade = () => { if (document.visibilityState === 'visible') pedirTela(); };
  document.addEventListener('visibilitychange', aoVisibilidade);

  function desenhar(direcao = 0) {
    const c = cartoes[i];
    const estados = cartoes.map((_, k) => (k < i ? 'c' : k === i ? 'h' : ''));
    dlg.querySelector('[data-ponta]').innerHTML = pontaHtml({ estados, tamanho: 'quiz', rotulo: `Cartão ${i + 1} de ${cartoes.length}` });
    cartaoEl.className = `mt-cartao${direcao > 0 ? ' entra-dir' : direcao < 0 ? ' entra-esq' : ''}${c.fim ? ' fim' : ''}`;
    cartaoEl.innerHTML = c.fim
      ? `<p class="mt-tipo">Fim da técnica</p>
         <p class="mt-texto">Treinou ${esc(t.nome)}? Registre agora, leva 30 segundos.</p>
         <div class="mt-fim-acoes">
           <button type="button" class="botao largo alto" data-registrar>${ICONES.mais}Registrar treino</button>
           <button type="button" class="botao discreto largo" data-recomecar>Ver de novo do início</button>
         </div>`
      : `<p class="mt-tipo">${esc(c.tipo)}</p><p class="mt-texto">${esc(c.texto)}</p>`;
    ant.disabled = i === 0;
    prox.disabled = i === cartoes.length - 1;
    dlg.querySelector('[data-registrar]')?.addEventListener('click', registrar);
    dlg.querySelector('[data-recomecar]')?.addEventListener('click', () => { i = 0; desenhar(-1); prox.focus(); });
  }
  function ir(passo) {
    mexeu();
    const novo = Math.max(0, Math.min(cartoes.length - 1, i + passo));
    if (novo === i) return;
    i = novo;
    desenhar(passo);
    if (cartoes[i].fim) dlg.querySelector('[data-registrar]')?.focus();
    else if (document.activeElement?.disabled || !dlg.contains(document.activeElement)) (passo > 0 ? prox : ant).focus();
  }
  function registrar() {
    fechar();
    abrirTreino(hoje(), null, aoSalvarTreino, { tecnicaId: t.id });
  }
  function fechar() {
    if (dlg.open) dlg.close();
  }

  dlg.addEventListener('close', () => {
    clearTimeout(parado);
    soltarTela();
    document.removeEventListener('visibilitychange', aoVisibilidade);
    dlg.remove();
    if (origem?.isConnected) origem.focus();
  });
  dlg.querySelector('[data-sair]').addEventListener('click', fechar);
  ant.addEventListener('click', () => ir(-1));
  prox.addEventListener('click', () => ir(1));
  // Toque na metade direita do palco avança; na esquerda, volta (alvos enormes, mão suada).
  dlg.querySelector('[data-palco]').addEventListener('click', (e) => {
    if (e.target.closest('button')) return;
    const r = e.currentTarget.getBoundingClientRect();
    ir(e.clientX >= r.left + r.width / 2 ? 1 : -1);
  });
  dlg.addEventListener('keydown', (e) => {
    if (e.target.closest?.('[data-registrar], [data-recomecar], [data-sair]') && (e.key === 'Enter' || e.key === ' ')) return;
    if (['ArrowRight', 'PageDown'].includes(e.key)) { e.preventDefault(); ir(1); }
    else if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); ir(-1); }
    else if (e.key === 'Home') { e.preventDefault(); ir(-i); }
    else if (e.key === 'End') { e.preventDefault(); ir(cartoes.length - 1 - i); }
  });

  desenhar();
  dlg.showModal();
  prox.focus();
  mexeu();
  return { fechar };
}
