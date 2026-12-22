import { obter } from '../nucleo/estado.js';
import { tecnica } from '../nucleo/dados.js';
import { esc, ICONES, toast } from '../nucleo/ui.js';
import { EVENTOS_ROLA, FAIXAS, POSICOES_FINAL, resumoRolas, sucessosDe } from '../regras/rolas.js';

// Uma edição por vez evita renderizar centenas de técnicas para cada evento.
function sequencia(detalhe, i, editando, catalogo, golpes) {
  const opcoes = (mapa, atual) => Object.entries(mapa).map(([valor, nome]) =>
    `<option value="${esc(valor)}" ${valor === atual ? 'selected' : ''}>${esc(nome)}</option>`).join('');
  const { apelido, eventos } = detalhe;
  const editor = (e, j) => {
    const lista = ['finalizacao', 'finalizacao_sofrida'].includes(e.tipo) ? golpes : catalogo;
    return `<div class="edicao-evento" data-edicao="${i}:${j}">
      <label>Acontecimento<select data-campo-evento="tipo">${opcoes(EVENTOS_ROLA, e.tipo)}</select></label>
      <label>Técnica<select data-campo-evento="tecnicaId">
        <option value="">Sem técnica informada</option>
        ${lista.map(t => `<option value="${esc(t.id)}" ${t.id === e.tecnicaId ? 'selected' : ''}>${esc(t.nome)} · ${esc(t.posicao_partida ?? t.id)}</option>`).join('')}
      </select></label>
      <label>Posição<select data-campo-evento="posicao">
        <option value="">Sem posição informada</option>
        ${opcoes(Object.fromEntries(POSICOES_FINAL.map(p => [p,p])), e.posicao)}
      </select></label>
      <div class="linha">
        <button type="button" class="chip" data-mover="-1" aria-label="Mover para antes" ${j ? '' : 'disabled'}>↑</button>
        <button type="button" class="chip" data-mover="1" aria-label="Mover para depois" ${j + 1 < eventos.length ? '' : 'disabled'}>↓</button>
        <button type="button" class="chip" data-apagar-evento>Excluir</button>
        <button type="button" class="botao" data-concluir-evento>Pronto</button>
      </div>
    </div>`;
  };
  return `<div class="sequencia-rola">
    <label>Apelido do parceiro
      <input type="text" data-apelido="${i}" autocomplete="off" maxlength="32" placeholder="Opcional" value="${esc(apelido)}" list="apelidos-rola">
    </label>
    ${eventos.length ? `<ol aria-label="Sequência do rola ${i+1}">${eventos.map((e,j) => `
      <li><button type="button" class="evento-rola" data-evento="${i}:${j}" aria-expanded="${editando === i+':'+j}">
        <span>${j+1}</span>
        <span>${EVENTOS_ROLA[e.tipo]}<small>${[e.tecnicaId && (tecnica(e.tecnicaId)?.nome ?? e.tecnicaId), e.posicao].filter(Boolean).map(esc).join(' · ')}</small></span>
        ${ICONES.seta}
      </button>${editando === i+':'+j ? editor(e,j) : ''}</li>`).join('')}</ol>` : ''}
    <select data-adicionar-evento="${i}" aria-label="Adicionar acontecimento ao rola ${i+1}">
      <option value="">+ Próximo acontecimento</option>${opcoes(EVENTOS_ROLA)}
    </select>
  </div>`;
}

export function editarRolas(el, dados, golpes, tecnicas) {
  const catalogo = [...tecnicas].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const resultados = { derrubar:'queda', inverter:'raspagem', passar:'passagem', finalizar:'finalizacao' };
  const mediveis = catalogo.filter(t => resultados[t.objetivo_tipo]);
  const apelidos = new Set(obter().treinos.flatMap(t => (t.rolas?.detalhes ?? []).map(d => d.apelido)).filter(Boolean));
  let editando = '';

  const r = dados.rolas ??= { faixas: [], dificuldades: [], tentativas: [] };
  r.detalhes ??= r.faixas.map(() => ({ apelido: '', eventos: [] }));
  const nome = id => esc(tecnica(id)?.nome ?? id);
  const render = () => {
    el.innerHTML = `
      <summary>Rolas e tentativas <span class="apoio">· ${r.faixas.length || 'opcional'}</span></summary>
      <p class="apoio">Adicione cada rola na ordem em que aconteceu. Faixa e apelido são opcionais. Use um apelido exclusivo, sem nome real. Ao ativar a sincronização, os apelidos também ficam salvos na sua conta.</p>
      <p class="apoio">Registre a sequência para analisar parceiros e padrões do jogo. Indique a técnica de cada ação para acompanhar conquistas. Preencha o placar do dia à parte. Ele não soma os eventos daqui.</p>
      <datalist id="apelidos-rola">${[...apelidos].map(a => `<option value="${esc(a)}"></option>`).join('')}</datalist>
      ${r.faixas.map((faixa, i) => `<div class="linha-rola">
        <label for="parceiro-${i}">Rola ${i + 1}</label>
        <select id="parceiro-${i}" data-faixa-rola="${i}"><option value="">Sem faixa informada</option>
        ${Object.entries(FAIXAS).map(([id, rotulo]) => `<option value="${id}" ${id === faixa ? 'selected' : ''}>${rotulo}</option>`).join('')}</select>
        <button type="button" class="icone-botao" data-tirar-rola="${i}" aria-label="Excluir rola ${i + 1}">${ICONES.x}</button></div>
        ${sequencia(r.detalhes[i], i, editando, catalogo, golpes)}`).join('')}
      <button type="button" class="botao discreto largo mt-2" data-novo-rola>${ICONES.mais}Adicionar rola</button>
      <label class="campo" for="tentativa-golpe">Tentativas por técnica</label>
      <p class="apoio">Inclua os acertos no total e marque cada sucesso no placar do dia com a mesma técnica. Sem acertos no placar, a taxa será zero.</p>
      <select id="tentativa-golpe"><option value="">Adicionar técnica…</option>
      ${mediveis.filter(t => !r.tentativas.some(x => x.tecnicaId === t.id)).map(t => `<option value="${esc(t.id)}">${esc(t.nome)} · ${esc(t.posicao_partida ?? t.id)}</option>`).join('')}</select>
      ${r.tentativas.map(({ tecnicaId, total }, i) => `<div class="linha-rola tentativa-rola">
        <label for="tentativa-${i}">${nome(tecnicaId)}</label>
        <input type="number" inputmode="numeric" min="1" step="1" value="${total}" id="tentativa-${i}" data-total-rola="${i}" aria-label="Total de tentativas de ${nome(tecnicaId)}">
        <button type="button" class="icone-botao" data-tirar-golpe="${i}" aria-label="Remover tentativas de ${nome(tecnicaId)}">${ICONES.x}</button></div>`).join('')}
      <fieldset><legend>Onde tive dificuldade</legend><div class="chips">
        ${POSICOES_FINAL.map(p => `<button type="button" class="chip" data-dificuldade="${p}" aria-pressed="${r.dificuldades.includes(p)}">${p}</button>`).join('')}
      </div></fieldset>`;
  };
  render();
  el.addEventListener('input', ({ target }) => {
    if (target.hasAttribute('data-apelido')) r.detalhes[target.dataset.apelido].apelido = target.value;
    if (target.hasAttribute('data-total-rola')) r.tentativas[target.dataset.totalRola].total = target.valueAsNumber;
  });
  function editar(chave, foco) {
    editando = chave;
    render();
    el.querySelector(foco)?.focus();
  }
  el.addEventListener('change', ({ target }) => {
    const { adicionarEvento, campoEvento } = target.dataset;
    if (adicionarEvento !== undefined && target.value) {
      const eventos = r.detalhes[adicionarEvento].eventos;
      eventos.push({ tipo: target.value });
      editar(adicionarEvento + ':' + (eventos.length - 1), '[data-campo-evento="tecnicaId"]');
      return;
    }
    if (campoEvento) {
      const [i,j] = editando.split(':');
      const evento = r.detalhes[i].eventos[j];
      if (target.value) evento[campoEvento] = target.value;
      else delete evento[campoEvento];
      if (campoEvento === 'tipo') {
        delete evento.tecnicaId;
        delete evento.posicao;
      }
      editar(editando, '[data-campo-evento="' + campoEvento + '"]');
      return;
    }
    if (target.hasAttribute('data-faixa-rola')) r.faixas[target.dataset.faixaRola] = target.value;
    if (target.id !== 'tentativa-golpe' || !target.value) return;
    const tecnicaId = target.value;
    const resultado = resultados[tecnica(tecnicaId)?.objetivo_tipo];
    r.tentativas.push({ tecnicaId, resultado, total: Math.max(1, sucessosDe(dados.placar, tecnicaId, resultado)) });
    render();
    const campo = el.querySelector('#tentativa-' + (r.tentativas.length - 1));
    campo.focus();
    campo.select();
  });
  el.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const { dificuldade, tirarRola, tirarGolpe, evento, mover } = b.dataset;
    if (evento) {
      const aberto = editando === evento;
      editar(aberto ? '' : evento, aberto ? '[data-evento="' + evento + '"]' : '[data-campo-evento="tipo"]');
      return;
    }
    if (b.closest('[data-edicao]')) {
      const [i, j] = editando.split(':').map(Number);
      const eventos = r.detalhes[i].eventos;
      if (mover) {
        const k = j + Number(mover);
        [eventos[k], eventos[j]] = [eventos[j], eventos[k]];
        editar(i + ':' + k, '[data-evento="' + i + ':' + k + '"]');
      } else {
        if (b.hasAttribute('data-apagar-evento')) eventos.splice(j, 1);
        editar('', '[data-adicionar-evento="' + i + '"]');
      }
      return;
    }
    if (dificuldade) {
      const marcado = r.dificuldades.includes(dificuldade);
      if (marcado) r.dificuldades.splice(r.dificuldades.indexOf(dificuldade), 1);
      else r.dificuldades.push(dificuldade);
      b.setAttribute('aria-pressed', String(!marcado));
      return;
    }
    if (tirarRola !== undefined) {
      const d = r.detalhes[tirarRola];
      if ((d.apelido || d.eventos.length) && !confirm('Excluir este rola com o apelido e a sequência?')) return;
      r.faixas.splice(Number(tirarRola), 1);
      r.detalhes.splice(Number(tirarRola), 1);
      editando = '';
    } else if (tirarGolpe !== undefined) r.tentativas.splice(Number(tirarGolpe), 1);
    else if (b.hasAttribute('data-novo-rola')) {
      r.faixas.push('');
      r.detalhes.push({ apelido: '', eventos: [] });
      editar('', '[data-faixa-rola="' + (r.faixas.length - 1) + '"]');
      return;
    } else return;
    render();
    el.querySelector(tirarGolpe !== undefined ? '#tentativa-golpe' : '[data-novo-rola]').focus();
  });
  return () => {
    const i = r.tentativas.findIndex(x => !Number.isSafeInteger(x.total) || x.total < Math.max(1, sucessosDe(dados.placar, x.tecnicaId, x.resultado)));
    if (i === -1) return true;
    el.open = true;
    el.querySelector('#tentativa-' + i).focus();
    toast('Informe pelo menos uma tentativa e inclua todos os acertos que registrou com essa técnica.');
    return false;
  };
}

function amostra(x) {
  const q = obter().progresso[x.tecnicaId];
  const quiz = q?.perguntas ? Math.round(100 * q.acertos / q.perguntas) : null;
  const praticar = x.tentativas >= 5 && x.percentual < 50 && q?.perguntas >= 5 && quiz >= 80 && tecnica(x.tecnicaId);
  return `<div class="apoio amostra">Prática em ${x.treinos} treino${x.treinos === 1 ? '' : 's'}${x.tentativas < 5 ? ' · amostra pequena' : ''}
    · Quiz: ${quiz == null ? 'sem dados' : `${q.acertos}/${q.perguntas} (${quiz}%)`}
    ${praticar ? `<a href="#/laboratorio/${esc(x.tecnicaId)}">Levar a teoria ao treino</a>` : ''}</div>`;
}

export function montarRolas(el) {
  const r = resumoRolas(obter().treinos);
  const contagens = (titulo, itens) => itens.length ? `<p class="apoio"><strong>${titulo}</strong><br>${itens.map(([p, n]) => `${esc(p)} · ${n}`).join(' &nbsp; ')}</p>` : '';
  el.innerHTML = `<details class="cartao estatistica-rola">
    <summary>Desempenho nos rolas <span class="apoio">${r.quantidade ? '· ' + r.quantidade + (r.quantidade === 1 ? ' registrado' : ' registrados') : ''}</span></summary>
    ${r.comPlacar ? `<table><caption>Placar acumulado em ${r.comPlacar} ${r.comPlacar === 1 ? 'treino' : 'treinos'}</caption>
    <thead><tr><th scope="col">Resultado</th><th scope="col">Fiz</th><th scope="col">Sofri</th></tr></thead>
    <tbody>${[['raspagem','Raspagens'],['passagem','Passagens'],['finalizacao','Finalizações']].map(([k, nome]) =>
      `<tr><th scope="row">${nome}</th><td>${r.placar.eu[k] ?? 0}</td><td>${r.placar.sofri[k] ?? 0}</td></tr>`).join('')}</tbody></table>` : ''}
    ${contagens('Rolas por faixa do parceiro', r.faixas.map(([f,n]) => [FAIXAS[f] ?? 'Sem informação', n]))}
    ${contagens('Treinos com dificuldade por posição', r.dificuldades)}
    ${r.eficiencia.length ? `<h4>Acertos por tentativa</h4>
    ${r.eficiencia.map(x => `<div class="taxa-rola"><span>${esc(tecnica(x.tecnicaId)?.nome ?? x.tecnicaId)}</span>
      <strong>${x.sucessos}/${x.tentativas} · ${x.percentual}%</strong><progress value="${x.sucessos}" max="${x.tentativas}" aria-label="Taxa de sucesso em ${esc(tecnica(x.tecnicaId)?.nome ?? x.tecnicaId)}"></progress>${amostra(x)}</div>`).join('')}
    <p class="apoio">Cada taxa considera apenas os treinos com tentativas registradas para aquele golpe.</p>` :
    '<p class="apoio">Em Registrar treino, abra Rolas e tentativas para acompanhar sua eficiência por golpe.</p>'}
  </details>`;
}
