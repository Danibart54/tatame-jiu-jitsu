// Prato: diário de alimentação, plano e evolução do corpo. Mesmo site, mesma conta e mesmo visual do Tatame.
import * as E from './nucleo/estado.js';
import * as N from './nucleo/nuvem.js';
import { definirBase } from './regras/alimentos.js';
import { esquecerTreinos } from './nucleo/contexto.js';
import { refazerIndice } from './telas/comida.js';
import { esc, ICONES, toast } from './nucleo/ui.js';
import { acompanharVirada } from '../../js/nucleo/datas.js';
import { lerLocal, registrarErro } from '../../js/nucleo/armazenamento.js';
import { aplicarTema } from '../../js/nucleo/tema.js';
import * as Hoje from './telas/hoje.js';
import * as Conversa from './telas/conversa.js';
import * as Plano from './telas/plano.js';
import * as Corpo from './telas/corpo.js';
import * as Evolucao from './telas/evolucao.js';
import * as Perfil from './telas/perfil.js';

const main = document.getElementById('conteudo'), conta = document.getElementById('botao-conta');
const telas = { hoje: Hoje.desenhar, conversa: Conversa.desenhar, plano: Plano.desenhar, fontes: Plano.desenharFontes, corpo: Corpo.desenhar, evolucao: Evolucao.desenhar, perfil: Perfil.desenhar };
const NOMES = { hoje: 'Hoje', conversa: 'Conversa', plano: 'Plano', fontes: 'Fontes', corpo: 'Corpo', evolucao: 'Evolução', perfil: 'Perfil' };
const rota = () => { const [r, ...p] = location.hash.replace(/^#\/?/, '').split('/'); return [telas[r] ? r : 'hoje', p]; };
let pendente = false;

function desenhar(navegou = false) {
  const [r, p] = rota();
  // Quem está escrevendo em um formulário não perde o que digitou por causa de uma mudança que chegou da nuvem.
  if (!navegou && (document.getElementById('folha').open || (r === 'perfil' && main.contains(document.activeElement) && document.activeElement.matches('input')))) { pendente = true; return; }
  pendente = false;
  const y = scrollY;
  try { Promise.resolve(telas[r](main, p)).catch((e) => registrarErro(e, `prato: ${r}`)); } catch (e) {
    registrarErro(e, `prato: ${r}`);
    main.innerHTML = '<div class="cartao"><h2>Esta tela falhou</h2><p>Seus registros estão guardados. Volte para Hoje ou recarregue.</p><a class="botao" href="#/hoje">Ir para Hoje</a></div>';
  }
  document.querySelectorAll('[data-aba]').forEach((a) => { if (a.dataset.aba === (r === 'fontes' ? 'plano' : r)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  document.title = `${NOMES[r]} · Prato`;
  if (navegou) { scrollTo(0, 0); main.querySelector('h2')?.focus({ preventScroll: true }); } else scrollTo(0, y);
}
function mostrarConta() {
  const u = N.usuarioAtual(), s = N.obterSituacao(), info = document.getElementById('sync-info');
  conta.hidden = false;
  conta.toggleAttribute('data-logado', !!u);
  conta.innerHTML = u ? esc((u.nome ?? u.email ?? '?').trim()[0]?.toUpperCase() ?? '?') : ICONES.pessoa;
  conta.setAttribute('aria-label', u ? 'Perfil e conta' : 'Perfil e entrar');
  info.dataset.estado = s.estado;
  info.textContent = s.estado === 'erro' ? N.textoSituacao() : '';
}

/** Com o teclado aberto, a barra de abas sai da frente do que você escreve. */
function vigiarTeclado() {
  const v = window.visualViewport;
  v?.addEventListener('resize', () => document.body.classList.toggle('teclado', innerHeight - v.height > 140 && document.activeElement?.matches('input:not([type=radio], [type=checkbox])')));
}

async function iniciar() {
  aplicarTema(lerLocal('tatame.progresso.v1')?.config?.tema);
  E.iniciar();
  try {
    const r = await fetch('data/alimentos.json');
    if (!r.ok) throw Error(`alimentos: ${r.status}`);
    definirBase((await r.json()).alimentos);
  } catch (e) {
    registrarErro(e, 'prato: abrir');
    main.innerHTML = '<div class="cartao"><h2>Não consegui abrir a tabela de alimentos</h2><p>Confira a internet e tente de novo. Seus registros estão guardados.</p><button type="button" class="botao">Tentar de novo</button></div>';
    main.querySelector('button').onclick = () => location.reload();
    return;
  }
  refazerIndice();
  addEventListener('hashchange', () => { const f = document.getElementById('folha'); if (f.open) f.close(); desenhar(true); });
  document.getElementById('folha').addEventListener('close', () => { if (pendente) setTimeout(desenhar); });
  conta.onclick = () => { location.hash = '#/perfil'; };
  E.aoMudar((de) => { if (de === 'fora') { refazerIndice(); toast('Registros atualizados com os de outro aparelho.'); } desenhar(); });
  let uid;
  N.aoMudarSituacao(() => { mostrarConta(); const novo = N.usuarioAtual()?.uid ?? null; if (novo !== uid) { uid = novo; if (rota()[0] === 'perfil') desenhar(); } });
  acompanharVirada(() => { esquecerTreinos(); desenhar(); });
  vigiarTeclado();
  mostrarConta();
  desenhar(true);
  N.iniciar();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch((e) => registrarErro(e, 'prato: service worker'));
}
iniciar();
