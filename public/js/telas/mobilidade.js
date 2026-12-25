// Rotina de flexibilidade e mobilidade: escolher o nível, fazer a sessão guiada
// (com timer nos itens por tempo) e registrar como foi.
import * as E from '../nucleo/estado.js';
import { esc, toast, pontaHtml, ICONES } from '../nucleo/ui.js';
import { EXERCICIOS, NIVEIS_MOBILIDADE, SESSOES_PARA_SUBIR, CUIDADO_GERAL, doseTexto, duracaoItem } from '../regras/mobilidade-dados.js';

const NOMES_DIFICULDADE = { facil: 'Fácil', ok: 'Na medida', dificil: 'Difícil' };

let sessao = null; // { nivel, indice, feitos:Set, inicio }
let timer = null;  // { restante, total, id }

function pararTimer() {
  if (timer?.id) clearInterval(timer.id);
  timer = null;
}

const nivelDados = (n) => NIVEIS_MOBILIDADE.find((x) => x.nivel === n) ?? NIVEIS_MOBILIDADE[0];
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export function renderMobilidade(el, irPara) {
  pararTimer();
  if (sessao) return sessao.indice >= nivelDados(sessao.nivel).itens.length ? renderFim(el, irPara) : renderItem(el, irPara);

  const nivel = E.nivelMobilidade();
  const dados = nivelDados(nivel);
  const semana = E.resumoSemana();
  const noNivel = E.sessoesMobilidade().filter((s) => s.nivel === nivel).length;
  const sugestao = E.sugestaoMobilidade(SESSOES_PARA_SUBIR, NIVEIS_MOBILIDADE.length);
  const ultimas = E.sessoesMobilidade().slice(-5).reverse();

  el.innerHTML = `
    <a class="voltar" href="#/alem">${ICONES.voltar}Além do tatame</a>
    <h2 class="titulo-tela">Mobilidade e flexibilidade</h2>
    <p class="sutil">Faça 1 a 2 sessões por semana, de preferência em dias sem treino pesado ou depois do treino. Começa fácil e aumenta aos poucos.</p>

    ${sugestao === 'subir' ? `<div class="cartao aviso-certo"><p><strong>Pronto para subir de nível.</strong> Você fez ${noNivel} sessões no nível ${nivel} sem achar difícil.</p>
      <button type="button" class="botao" data-nivel="${nivel + 1}">Subir para o nível ${nivel + 1}</button></div>` : ''}
    ${sugestao === 'descer' ? `<div class="cartao aviso-erro"><p><strong>As duas últimas sessões foram difíceis.</strong> Voltar um nível ajuda a ganhar amplitude sem se machucar.</p>
      <button type="button" class="botao discreto" data-nivel="${nivel - 1}">Voltar para o nível ${nivel - 1}</button></div>` : ''}

    <section class="cartao" aria-labelledby="t-mob">
      <div class="cartao-cabeca"><h3 id="t-mob">Nível ${nivel} · ${esc(dados.nome)}</h3><span class="sutil">cerca de ${dados.minutos} min</span></div>
      <p class="sutil">${esc(dados.descricao)}</p>
      <div class="meta-numeros">
        <div class="meta-item"><div class="meta-valor">${semana.mobilidade} de ${semana.metaMobilidade || E.obter().config.metaMobilidade}</div><div class="sutil pequeno">sessões nesta semana</div>
          <div class="barra" aria-hidden="true"><span style="width:${Math.min(100, (semana.mobilidade / Math.max(1, E.obter().config.metaMobilidade)) * 100)}%"></span></div></div>
        <div class="meta-item"><div class="meta-valor">${Math.min(noNivel, SESSOES_PARA_SUBIR)} de ${SESSOES_PARA_SUBIR}</div><div class="sutil pequeno">${nivel < NIVEIS_MOBILIDADE.length ? 'sessões para poder subir' : 'nível máximo'}</div>
          ${pontaHtml({ graus: Math.min(noNivel, SESSOES_PARA_SUBIR), total: SESSOES_PARA_SUBIR, rotulo: `${Math.min(noNivel, SESSOES_PARA_SUBIR)} de ${SESSOES_PARA_SUBIR} sessões no nível` })}</div>
      </div>
      <button type="button" class="botao largo mt-3" data-comecar>Começar sessão</button>
      <p class="sutil pequeno mt-3 sem-margem">${esc(CUIDADO_GERAL)}</p>
    </section>

    <section class="cartao" aria-labelledby="t-niveis">
      <h3 id="t-niveis">Escolher o nível</h3>
      <div class="chips" role="group" aria-label="Nível da rotina">
        ${NIVEIS_MOBILIDADE.map((n) => `<button type="button" class="chip" data-nivel="${n.nivel}" aria-pressed="${n.nivel === nivel}">${n.nivel}. ${esc(n.nome)}</button>`).join('')}
      </div>
      <details class="mt-3"><summary>Ver os ${dados.itens.length} exercícios do nível ${nivel}</summary>
        <ol>${dados.itens.map((it) => `<li><strong>${esc(EXERCICIOS[it.ex].nome)}</strong> · ${esc(doseTexto(it))}<br><span class="sutil pequeno">${esc(EXERCICIOS[it.ex].alvo)}</span></li>`).join('')}</ol>
      </details>
    </section>

    <section class="cartao" aria-labelledby="t-hist">
      <h3 id="t-hist">Últimas sessões</h3>
      ${ultimas.length ? `<ul class="lista">${ultimas.map((s) => `<li class="item"><span class="corpo"><span class="nome">${esc(s.data.split('-').reverse().join('/'))} · nível ${s.nivel}</span><br><span class="meta">${esc(NOMES_DIFICULDADE[s.dificuldade] ?? '')} · ${s.feitos}/${s.total} exercícios · ${s.minutos} min</span></span></li>`).join('')}</ul>`
        : '<p class="sutil">Nenhuma sessão ainda. A primeira leva uns 15 minutos.</p>'}
    </section>`;

  el.querySelector('[data-comecar]').addEventListener('click', () => {
    sessao = { nivel, indice: 0, feitos: new Set(), inicio: Date.now() };
    renderMobilidade(el, irPara);
  });
  el.querySelectorAll('[data-nivel]').forEach((b) => b.addEventListener('click', () => {
    E.definirNivelMobilidade(Number(b.dataset.nivel));
    renderMobilidade(el, irPara);
  }));
}

function renderItem(el, irPara) {
  const dados = nivelDados(sessao.nivel);
  const item = dados.itens[sessao.indice];
  const ex = EXERCICIOS[item.ex];
  const total = duracaoItem(item);
  el.innerHTML = `
    <div class="linha entre">
      <button type="button" class="voltar" data-sair>${ICONES.voltar}Sair</button>
      <span class="sutil pequeno">Nível ${sessao.nivel} · ${sessao.indice + 1} de ${dados.itens.length}</span>
    </div>
    <div class="barra barra-sessao" aria-hidden="true"><span style="width:${(sessao.indice / dados.itens.length) * 100}%"></span></div>
    <h2 class="titulo-tela junto">${esc(ex.nome)}</h2>
    <p class="sutil">${esc(ex.alvo)}</p>
    <section class="cartao">
      <p class="meta-valor">${esc(doseTexto(item))}</p>
      <ol class="lista-simples">${ex.passos.map((p) => `<li>${esc(p)}</li>`).join('')}</ol>
      ${ex.dica ? `<p class="pequeno mt-2 sem-margem"><strong>Dica:</strong> ${esc(ex.dica)}</p>` : ''}
      ${ex.cuidado ? `<p class="pequeno mt-2 sem-margem cuidado"><strong>Cuidado:</strong> ${esc(ex.cuidado)}</p>` : ''}
    </section>
    ${item.seg ? `<section class="cartao relogio">
      <div class="meta-valor" data-relogio aria-live="polite">${mmss(total)}</div>
      <p class="sutil pequeno mt-1">${item.lados ? 'Troque de lado na metade do tempo.' : 'Tempo total do exercício.'}</p>
      <button type="button" class="botao secundario" data-timer>Iniciar timer</button>
    </section>` : ''}
    <div class="grade-2 mt-3">
      <button type="button" class="botao discreto" data-pular>Pular</button>
      <button type="button" class="botao" data-feito>Feito, próximo</button>
    </div>`;

  const proximo = (feito) => {
    if (feito) sessao.feitos.add(sessao.indice);
    sessao.indice += 1;
    renderMobilidade(el, irPara);
  };
  el.querySelector('[data-feito]').addEventListener('click', () => proximo(true));
  el.querySelector('[data-pular]').addEventListener('click', () => proximo(false));
  el.querySelector('[data-sair]').addEventListener('click', () => {
    pararTimer();
    sessao = null;
    renderMobilidade(el, irPara);
  });

  const botao = el.querySelector('[data-timer]');
  const relogio = el.querySelector('[data-relogio]');
  botao?.addEventListener('click', () => {
    if (timer?.id) { // pausar
      clearInterval(timer.id);
      timer.id = null;
      botao.textContent = 'Continuar';
      return;
    }
    timer = timer ?? { restante: total, total };
    botao.textContent = 'Pausar';
    timer.id = setInterval(() => {
      if (!document.body.contains(relogio)) return pararTimer();
      timer.restante -= 1;
      relogio.textContent = mmss(Math.max(0, timer.restante));
      if (item.lados && timer.restante === Math.floor(total / 2)) toast('Agora o outro lado.');
      if (timer.restante <= 0) {
        pararTimer();
        botao.textContent = 'Recomeçar timer';
        navigator.vibrate?.(200);
        toast('Tempo! Toque em “Feito, próximo”.');
      }
    }, 1000);
  });
}

function renderFim(el, irPara) {
  const dados = nivelDados(sessao.nivel);
  const minutos = Math.max(1, Math.round((Date.now() - sessao.inicio) / 60000));
  el.innerHTML = `
    <h2 class="titulo-tela">Sessão concluída</h2>
    <section class="cartao">
      <p>Nível ${sessao.nivel} · ${sessao.feitos.size} de ${dados.itens.length} exercícios · ${minutos} min.</p>
      <h3>Como foi?</h3>
      <p class="sutil">Isso decide quando subir de nível: depois de ${SESSOES_PARA_SUBIR} sessões sem achar difícil.</p>
      <div class="grade-2">
        ${Object.entries(NOMES_DIFICULDADE).map(([k, r]) => `<button type="button" class="botao ${k === 'ok' ? '' : 'discreto'}" data-dif="${k}">${r}</button>`).join('')}
      </div>
    </section>`;
  el.querySelectorAll('[data-dif]').forEach((b) => b.addEventListener('click', () => {
    const sugestao = E.registrarMobilidade({ nivel: sessao.nivel, dificuldade: b.dataset.dif, minutos, feitos: sessao.feitos.size, total: dados.itens.length });
    sessao = null;
    toast(sugestao === 'subir' ? 'Sessão salva. Você já pode subir de nível!' : 'Sessão de mobilidade salva.');
    renderMobilidade(el, irPara);
  }));
}
