// Roleta do professor: gira, sai uma técnica do exame e o aluno tem 60 segundos e uma chance.
import { base, nomeBloco, tecnica } from '../nucleo/dados.js';
import * as E from '../nucleo/estado.js';
import { esc, ICONES } from '../nucleo/ui.js';
import { avisar } from '../nucleo/leitor.js';
import * as S from '../regras/simulado.js';
import { conferirHtml } from './simulado.js';

const FILTROS = { tudo: 'Roteiro todo', obrigatorias: 'Só obrigatórias', faltaram: 'Onde travei' };
let filtro = 'tudo', vez = null, giro = 0; // vez: { id, fase: 'girando' | 'pronta' | 'valendo' | 'conferir', ate, acabou, r }
const recentes = [];
const simulados = () => E.obter().jogos.simulados;

// Setores de 36 graus, um por bloco do exame. O ponteiro fica em cima.
const ponto = (g, r) => [100 + r * Math.sin(g * Math.PI / 180), 100 - r * Math.cos(g * Math.PI / 180)].map((x) => x.toFixed(2)).join(' ');
const roda = () => `<div class="roleta" aria-hidden="true"><svg viewBox="0 0 200 200" data-roda style="transform:rotate(${giro}deg)">
  ${Array.from({ length: 10 }, (_, i) => `<path class="setor s${i % 2}" d="M100 100 L${ponto(i * 36 - 18, 96)} A96 96 0 0 1 ${ponto(i * 36 + 18, 96)} Z"/><text x="100" y="26" text-anchor="middle" transform="rotate(${i * 36} 100 100)">${i + 1}</text>`).join('')}
  <circle class="miolo" cx="100" cy="100" r="20"/></svg><span class="ponteiro"></span></div>`;

function focar(el) {
  window.scrollTo(0, 0);
  el.querySelector('[data-foco]')?.focus({ preventScroll: true });
}

export function renderRoleta(el) {
  // Quem saiu no meio perdeu a vez: a chance é uma só.
  if (vez && vez.fase !== 'conferir') vez = null;
  desenhar(el);
}

function desenhar(el) {
  const topo = `<a class="voltar" href="#/jogar">${ICONES.voltar}Jogar</a>`;
  if (!vez) { parada(el, topo); return; }
  const t = tecnica(vez.id);
  const nome = `<p class="apoio sem-margem">Bloco ${t.bloco} · ${esc(nomeBloco(t.bloco))}${t.obrigatoria ? ' · <strong>obrigatória</strong>' : ''}</p>
    <h2 class="simulado-nome" tabindex="-1" data-foco>${esc(t.nome)}</h2><p>Começa em: <strong>${esc(t.posicao_partida)}</strong></p>
    ${t.seguranca ? `<p class="simulado-cuidado"><strong>Cuidado:</strong> ${esc(t.seguranca)}</p>` : ''}`;
  if (vez.fase === 'girando') {
    el.innerHTML = `<div class="simulado">${topo}<h2 class="titulo-tela" tabindex="-1" data-foco>Girando…</h2>${roda()}</div>`;
  } else if (vez.fase === 'pronta') {
    el.innerHTML = `<div class="simulado">${topo}${nome}
      <p>Prepare o espaço ou o parceiro. O relógio só começa quando você tocar.</p>
      <button type="button" class="botao fita largo alto" data-valendo>Valendo · ${S.SEGUNDOS_ROLETA} segundos</button></div>`;
    el.querySelector('[data-valendo]').addEventListener('click', () => cronometrar(el));
  } else if (vez.fase === 'valendo') {
    el.innerHTML = `<div class="simulado">${topo}${nome}
      <p class="relogio" role="timer" aria-label="Segundos restantes" data-relogio>${S.SEGUNDOS_ROLETA}</p>
      <div class="barra" aria-hidden="true"><span data-barra></span></div>
      <button type="button" class="botao fita largo alto mt-3" data-terminei>Terminei</button></div>`;
    el.querySelector('[data-terminei]').addEventListener('click', () => conferir(el, false));
  } else {
    el.innerHTML = `<div class="simulado">${topo}${vez.acabou ? '<p class="selo sol">Tempo!</p>' : ''}${nome}
      ${conferirHtml(t)}
      ${vez.r ? `<p role="status"><strong>${S.RESULTADOS[vez.r]}.</strong> ${vez.r === 'fez' ? 'Mais uma do exame na mão.' : 'Ela entra no reforço do plano do exame.'}</p>
        <div class="linha"><button type="button" class="botao fita" data-girar>Girar de novo</button><a class="botao secundario" href="#/tecnica/${esc(t.id)}">Ver a técnica</a></div>`
    : `<h3 id="q-como">Como foi?</h3><div class="simulado-respostas" role="group" aria-labelledby="q-como">${Object.entries(S.RESULTADOS).map(([k, r]) => `<button type="button" class="botao secundario alto" data-r="${k}">${r}</button>`).join('')}</div>`}</div>`;
    el.querySelectorAll('[data-r]').forEach((b) => b.addEventListener('click', () => {
      vez.r = b.dataset.r;
      E.registrarSimulado([{ id: vez.id, r: vez.r }], true);
      desenhar(el);
      el.querySelector('[data-girar]').focus();
    }));
    el.querySelector('[data-girar]')?.addEventListener('click', () => girar(el));
  }
}

function parada(el, topo) {
  const faltam = S.faltaram(simulados(), base.tecnicas).length, giradas = simulados().filter((s) => s.roleta);
  if (filtro === 'faltaram' && !faltam) filtro = 'tudo';
  const fez = giradas.filter((s) => s.itens[0].r === 'fez').length;
  el.innerHTML = `<div class="simulado">${topo}
    <h2 class="titulo-tela" tabindex="-1" data-foco>Roleta do professor</h2>
    <p>Sai uma técnica do exame. Você tem ${S.SEGUNDOS_ROLETA} segundos e uma chance de demonstrar.</p>
    ${roda()}
    <div class="chips" role="group" aria-label="O que pode sair">${Object.entries(FILTROS).filter(([k]) => k !== 'faltaram' || faltam).map(([k, r]) => `<button type="button" class="chip" data-filtro="${k}" aria-pressed="${k === filtro}">${r}</button>`).join('')}</div>
    <button type="button" class="botao fita largo alto mt-3" data-girar>Girar</button>
    ${giradas.length ? `<p class="apoio">${giradas.length === 1 ? 'Última girada' : `Últimas ${giradas.length} giradas`}: ${fez} de ${giradas.length} ${giradas.length === 1 ? 'feita inteira' : 'feitas inteiras'}.</p>` : ''}
    <p class="apoio"><strong>Sozinho:</strong> faça devagar, no ar, e fale os passos. <strong>Com parceiro:</strong> solte ao primeiro sinal. Quedas, só no tatame e com parceiro.</p>
    <p class="apoio">Treino livre: não conta para a meta. O que travar entra no reforço do plano do exame.</p></div>`;
  el.querySelectorAll('[data-filtro]').forEach((b) => b.addEventListener('click', () => {
    filtro = b.dataset.filtro;
    el.querySelectorAll('[data-filtro]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  }));
  el.querySelector('[data-girar]').addEventListener('click', () => girar(el));
}

function girar(el) {
  const id = S.girar(base.tecnicas, simulados(), filtro, Date.now(), recentes) ?? S.girar(base.tecnicas, simulados(), 'tudo', Date.now(), recentes);
  recentes.push(id);
  if (recentes.length > 5) recentes.shift();
  const minha = vez = { id, fase: 'girando' };
  desenhar(el);
  focar(el);
  const alvo = -(tecnica(id).bloco - 1) * 36, svg = el.querySelector('[data-roda]');
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  giro = giro - (((giro - alvo) % 360) + 360) % 360 + (quieto ? 0 : 1800);
  svg.getBoundingClientRect(); // fixa o ponto de partida antes da transição
  svg.style.transform = `rotate(${giro}deg)`;
  setTimeout(() => {
    if (vez !== minha || !svg.isConnected) return;
    vez.fase = 'pronta';
    desenhar(el);
    focar(el);
  }, quieto ? 300 : 2900);
}

function cronometrar(el) {
  const minha = vez;
  vez.fase = 'valendo';
  vez.ate = Date.now() + S.SEGUNDOS_ROLETA * 1000;
  desenhar(el);
  focar(el);
  const relogio = el.querySelector('[data-relogio]'), barra = el.querySelector('[data-barra]');
  // Com o celular no chão, a tela não pode apagar no meio.
  let trava = null;
  navigator.wakeLock?.request('screen').then((x) => { if (vez === minha && minha.fase === 'valendo') trava = x; else x.release(); }).catch(() => {});
  const passo = setInterval(() => {
    const falta = Math.max(0, Math.ceil((minha.ate - Date.now()) / 1000));
    if (vez === minha && minha.fase === 'valendo' && relogio.isConnected && falta) {
      if (falta === 10 && relogio.textContent !== '10') avisar('10 segundos');
      relogio.textContent = falta;
      relogio.classList.toggle('fim', falta <= 10);
      barra.style.width = `${(falta / S.SEGUNDOS_ROLETA) * 100}%`;
      return;
    }
    clearInterval(passo);
    trava?.release().catch(() => {});
    if (vez !== minha || minha.fase !== 'valendo' || !relogio.isConnected) return;
    navigator.vibrate?.([200, 100, 200]);
    conferir(el, true);
    avisar('Tempo!');
  }, 250);
}

function conferir(el, acabou) {
  vez.fase = 'conferir';
  vez.acabou = acabou;
  desenhar(el);
  focar(el);
}
