import { base, carregarPerguntas, posicaoDoTexto } from '../nucleo/dados.js';
import { obter, registrarSimulacao } from '../nucleo/estado.js';
import { esc, embaralhar, desenhoPosicaoHtml, montarDesenhos, ICONES } from '../nucleo/ui.js';
import { hoje } from '../nucleo/datas.js';
import { partidas, estilos, niveis, nivelSugerido, roteiro, decisao, avaliar } from '../jogos/simulador.js';

export function renderSimulador(el) {
  el.innerHTML = '<section class="sim41" aria-label="Simulador de combate"></section>';
  const tela = el.querySelector('.sim41');
  const buscar = seletor => tela.querySelector(seletor);
  let estilo = 'pressao', nivel, cronometrado = false, passos, jogadas;
  const acertos = () => jogadas.filter(j => j.acertou).length;
  const topo = `<a class="voltar" href="#/jogar">${ICONES.voltar}Jogar</a>`;
  function mostrar(html) {
    const primeiraTela = !tela.firstElementChild;
    tela.innerHTML = topo + html;
    const titulo = buscar('h2');
    titulo.tabIndex = -1;
    titulo.focus({ preventScroll: true });
    if (!primeiraTela) tela.scrollIntoView({ block: 'start' });
    montarDesenhos(tela);
  }
  function configurar() {
    const historico = obter().simulacoes ?? [];
    mostrar(`<h2 class="titulo-tela">Simulador de combate</h2>
      <p class="apoio">Leia a reação do parceiro e decida como seguir. Cada erro abre um desafio de recuperação na mesma técnica.</p>
      <form class="cartao sim-config">
        <fieldset><legend>Escolha seu adversário</legend>
        ${Object.entries(estilos).map(([id, e]) => `<label class="sim-rival">
          <input type="radio" name="estilo" value="${id}" ${id === estilo ? 'checked' : ''}>
          <span><strong>${e.nome}</strong><span class="apoio">${e.plano}</span></span></label>`).join('')}
        </fieldset>
        <div class="sim-ajustes">
        <label>Ritmo da sequência
          <select name="nivel">${Object.entries(niveis).map(([i,n]) => `<option value="${i}">${n.nome} · ${n.total} decisões</option>`).join('')}</select>
        </label>
        <label>Posição de partida
          <select name="partida"></select>
        </label>
        <p class="apoio" data-motivo></p>
        <label class="sim-tempo"><input type="checkbox" name="tempo" ${cronometrado ? 'checked' : ''}> <span data-tempo></span></label>
        <p class="apoio" data-historico></p>
        <button class="botao largo alto">Começar combate</button>
        <p class="apoio" role="status"></p>
        </div>
      </form>
      <p class="apoio">Ao acertar pelo menos 75%, você recebe a sugestão de subir de nível. A simulação tem placar próprio e não altera seu domínio técnico.</p>`);
    const form = buscar('form');
    const campo = form.elements.partida;
    let opcoes;
    campo.onchange = () => {
      const opcao = opcoes.find(o=>o.t.id===campo.value) ?? opcoes[0];
      buscar('[data-motivo]').textContent = opcao ?
        (campo.value ? opcao.t.posicao_partida : opcao.motivo) : 'Escolha outro estilo ou ritmo para seu foco.';
    };
    const atualizarTempo = () => {
      nivel = Number(form.elements.nivel.value);
      opcoes = partidas(base.porId, obter(), estilo, nivel, hoje());
      campo.innerHTML = opcoes.length ? `<option value="">Adaptativa · ${esc(opcoes[0].t.nome)}</option>` +
        opcoes.map(o=>`<option value="${esc(o.t.id)}">${esc(o.t.nome)}</option>`).join('') : '';
      campo.disabled = buscar('button').disabled = !opcoes.length;
      campo.onchange();
      buscar('[data-tempo]').textContent = 'Cronômetro de ' + niveis[nivel].segundos + ' s por decisão';
    };
    const trocar = () => {
      estilo = form.elements.estilo.value;
      form.elements.nivel.value = nivelSugerido(historico, estilo);
      atualizarTempo();
      const lista = historico.filter(s => s.estilo === estilo);
      const ultimo = lista.at(-1);
      buscar('[data-historico]').textContent = ultimo ?
        `${lista.length} sequência(s) contra esse estilo · Último placar ${ultimo.acertos}/${ultimo.total}` : 'Primeiro combate contra esse estilo.';
    };
    trocar();
    form.querySelectorAll('[name=estilo]').forEach(r => r.onchange = trocar);
    form.elements.nivel.onchange = atualizarTempo;
    form.onsubmit = async e => {
      e.preventDefault();
      cronometrado = form.elements.tempo.checked;
      const candidatas = campo.value ? opcoes.filter(o=>o.t.id===campo.value) : opcoes;
      const controles = form.querySelectorAll('input, select, button');
      controles.forEach(c => c.disabled = true);
      const status = buscar('[role=status]');
      status.textContent = 'Preparando combate…';
      passos = [];
      try {
        for (const { t, fichas } of candidatas) {
          await carregarPerguntas(fichas);
          if (!form.isConnected) return;
          passos = roteiro(base.porId, t.id, nivel);
          if (passos.length) break;
        }
      }
      catch {
        status.textContent = 'Não foi possível carregar as perguntas. Tente novamente.';
        return;
      } finally {
        controles.forEach(c => c.disabled = false);
      }
      if (!form.isConnected) return;
      if (!passos.length) {
        buscar('[role=status]').textContent = 'Sem sequência disponível. Escolha outro estilo ou nível.';
        return;
      }
      jogadas = [];
      rodada();
    };
  }

  function placar() {
    return `<div class="sim-placar"><strong>${estilos[estilo].nome} · ${niveis[nivel].nome}</strong>
      ${passos.map((_, i) => `<span class="${!jogadas[i] ? '' : jogadas[i].acertou ? 'sim-ok' : 'sim-erro'}">${!jogadas[i] ? i+1 : jogadas[i].acertou ? '✓' : '×'}</span>`).join('')}</div>`;
  }
  function rodada() {
    const atual = decisao(passos, jogadas);
    const { t, pergunta: q } = atual;
    const posicao = posicaoDoTexto(t.posicao_partida);
    const ordem = embaralhar([q.correta, ...embaralhar([0,1,2,3].filter(i => i !== q.correta)).slice(0, nivel === 1 ? 2 : 3)]);
    mostrar(`${placar()}<div class="cartao sim-rodada">
      <div class="sim-posicao">
      <div class="sim-contexto">
        <div><p class="apoio">${atual.recuperacao ? 'Recuperação' : 'Decisão'} ${jogadas.length+1} de ${passos.length}</p>
        <h2>${esc(t.posicao_partida)}</h2><p>${esc(t.nome)}</p></div>
        ${desenhoPosicaoHtml(posicao?.id)}</div>
      ${cronometrado ? '<strong role="timer"></strong>' : ''}
      </div>
      <div class="sim-acoes">
      <h3>${esc(q.enunciado)}</h3>
      ${ordem.map((i,k) => `<button class="sim-escolha" data-escolha="${i}"><b>${'ABCD'[k]}</b>${esc(q.alternativas[i])}</button>`).join('')}
      </div></div><button class="botao texto" data-sair>Abandonar sequência</button>`);
    const fim = performance.now() + niveis[nivel].segundos * 1000;
    let intervalo, respondida = false;
    function responder(i) {
      if (respondida || !tela.isConnected) return;
      respondida = true;
      clearInterval(intervalo);
      const j = avaliar(atual, cronometrado && performance.now() >= fim ? null : i);
      jogadas.push(j);
      const acabou = jogadas.length === passos.length;
      if (acabou) registrarSimulacao({ estilo, nivel, acertos: acertos(), total: passos.length, tecnicaId: passos[0].t.id,
        errosIds: jogadas.filter(x=>!x.acertou).map(x=>x.t.id) });
      mostrar(`${placar()}<div class="cartao">
        <h2>${j.acertou ? 'Boa leitura!' : j.escolha === null ? 'Tempo esgotado' : 'Reveja a decisão'}</h2>
        ${j.escolha === null ? '' : `<p>Você escolheu <strong>${esc(q.alternativas[i])}</strong></p>`}
        <p class="sim-resposta">${esc(j.consequencia)}</p>
        ${j.acertou ? '' : `<h3>${esc(q.alternativas[q.correta])}</h3><p>${esc(j.ajuste)}</p>`}
        <button class="botao largo" data-avancar>${acabou ? 'Ver resultado' : decisao(passos,jogadas).recuperacao ? 'Recuperar posição' : 'Seguir a sequência'}</button></div>`);
      buscar('[data-avancar]').onclick = acabou ? resultado : rodada;
    }
    tela.querySelectorAll('[data-escolha]').forEach(b => b.onclick = () => responder(Number(b.dataset.escolha)));
    buscar('[data-sair]').onclick = () => { clearInterval(intervalo); configurar(); };
    if (cronometrado) {
      const timer = buscar('[role=timer]');
      const atualizar = () => {
        if (!timer.isConnected) return clearInterval(intervalo);
        const segundos = Math.ceil((fim - performance.now()) / 1000);
        if (segundos <= 0) responder(null);
        else timer.textContent = segundos + ' s';
      };
      intervalo = setInterval(atualizar, 200);
      atualizar();
    }
  }

  function resultado() {
    const erros = [...new Set(jogadas.filter(j=>!j.acertou).map(j=>j.t))];
    mostrar(`${placar()}<h2>${acertos()} de ${jogadas.length} decisões certas</h2>
      <p>${acertos()/jogadas.length >= 0.75 && nivel < 3 ? 'Experimente o próximo nível.' : 'Explore outra sequência ou reveja as decisões.'}</p>
      <button class="botao" data-nova>Novo combate</button>
      ${erros.length ? `<section class="cartao mt-3"><h3>Decisões para praticar</h3>
        ${erros.map(t=>`<a class="botao texto" href="#/laboratorio/${esc(t.id)}">${esc(t.nome)} →</a>`).join('')}</section>` : ''}
      <h3>Seu caminho</h3>
      ${jogadas.map((j,i) => `<details class="cartao">
      <summary>${i+1}. ${esc(j.t.nome)} · ${j.acertou ? 'Acerto' : 'Rever'}</summary>
      <p>${esc(j.pergunta.enunciado)}</p>
      <strong>${esc(j.pergunta.alternativas[j.pergunta.correta])}</strong>
      <p>${esc(j.ajuste || j.consequencia)}</p>
      <a href="#/tecnica/${esc(j.t.id)}">Estudar técnica</a></details>`).join('')}`);
    buscar('[data-nova]').onclick = configurar;
  }
  configurar();
}
