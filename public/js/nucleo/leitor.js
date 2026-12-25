// Teclado e leitor de tela: o foco nunca se perde quando a tela se redesenha, e o que muda é dito uma vez só.
const quadro = () => document.getElementById('aviso');

/** Fala uma frase curta no leitor de tela, sem mexer no foco. */
export function avisar(texto) {
  const q = quadro();
  if (!q || !texto) return;
  q.textContent = '';
  setTimeout(() => { q.textContent = String(texto).replace(/\s+/g, ' ').trim(); }, 30);
}

const TOCAVEIS = 'button:not(:disabled), a[href], select, summary';
const visivel = (e) => e.isConnected && !e.disabled && e.checkVisibility?.() !== false;
const firme = (e) => { if (!e.matches(`${TOCAVEIS}, input, textarea, [tabindex]`)) e.tabIndex = -1; e.focus({ preventScroll: true }); };

/** Leva o foco ao começo do que importa em `onde`: o marcado, o resultado, a pergunta ou o título. */
export function focarTela(onde) {
  for (const s of ['[data-foco]', '.resultado', '.pergunta', 'h2', 'h3']) { const e = [...onde.querySelectorAll(s)].find(visivel); if (e) { firme(e); return; } }
}

/** O botão tocado sumiu no redesenho? Volta para o mesmo botão, para um vizinho ou para o título. */
function recuperar({ alvo, igual, pais, raiz }) {
  if (document.activeElement && document.activeElement !== document.body) return;
  if (visivel(alvo)) return;
  const main = document.getElementById('conteudo'), onde = raiz.isConnected && raiz.open !== false ? raiz : main;
  const mesmo = igual && [...onde.querySelectorAll(igual)].find(visivel);
  if (mesmo) { firme(mesmo); return; }
  const casa = pais.find((p) => p.isConnected && p !== raiz && visivel(p)), vizinho = casa && [...casa.querySelectorAll(TOCAVEIS)].find(visivel);
  if (vizinho) firme(vizinho); else focarTela(onde);
}

export function cuidarDoFoco() {
  addEventListener('click', (e) => {
    const alvo = e.target.closest?.('button, a, summary');
    if (!alvo) return;
    const dados = [...alvo.attributes].filter((a) => a.name.startsWith('data-') && a.name !== 'data-estado').map((a) => `[${a.name}="${CSS.escape(a.value)}"]`).join('');
    const raiz = alvo.closest('dialog') ?? document.getElementById('conteudo'), pais = [];
    for (let p = alvo.parentElement; p && p !== raiz; p = p.parentElement) pais.push(p);
    const perda = { alvo, igual: dados && alvo.tagName + dados, pais, raiz };
    setTimeout(() => recuperar(perda), 60);
  }, true);
  // Resposta que já nasce escrita não é lida sozinha: passa pelo aviso.
  const ver = (mudancas) => {
    for (const m of mudancas) for (const n of m.addedNodes) {
      if (n.nodeType !== 1 || n.parentElement?.closest('[role=status], [aria-live]')) continue;
      const s = n.matches('[role=status]') ? n : n.querySelector('[role=status]:not(:empty)');
      if (s?.textContent.trim()) avisar(s.textContent);
    }
  };
  for (const x of ['conteudo', 'folha']) new MutationObserver(ver).observe(document.getElementById(x), { childList: true, subtree: true });
}
