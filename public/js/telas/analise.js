import { montarRelato } from '../nucleo/relatar.js';
import { hoje } from '../nucleo/datas.js';
// Análise de uma posição: vídeo + ficha (recolhida) → 5 perguntas → resultado.
import { base, prepararQuiz, tecnica, nomeBloco, nomePrincipio, tecnicasDaFase, serveNoFoco, NOMES_FOCO } from '../nucleo/dados.js';
import * as E from '../nucleo/estado.js';
import { perfilQuiz } from '../regras/adaptativo.js';
import { esc, nivelHtml, modalidadeHtml, toast, embaralhar, pontaHtml, ICONES, montarDesenhos, desenhoPosicaoHtml } from '../nucleo/ui.js';
import { posicaoDoTexto } from '../nucleo/dados.js';
import { montarVideo, montarTrechoIframe, textoTrecho } from '../nucleo/video.js';
import { lutasHtml } from './lutas.js';
import { notasHtml } from './caderno.js';

// ---------- sessão de estudo (fica na memória enquanto o app está aberto) ----------
let sessao = null;
export const sessaoAtual = () => sessao;

const MODOS = {
  trilha: 'Trilha',
  'revisao-aleatoria': 'Aleatório – revisão',
  desafio: 'Aleatório – desafio',
  'desafio-evolucao': 'Desafio de evolução',
  revisoes: 'Revisões pendentes',
  'pre-aula': 'Quiz pré-aula',
  exame: 'Plano do exame',
  simulado: 'Depois do simulado',
  avulsa: 'Análise',
};

/** ids indexa o progresso salvo. Só os percursos definem o avanço automático.
 * Se o cache ainda tiver a base antiga, cada item temático fica independente. */
export function percursosDe(tr) {
  return tr.tipo === 'sequencia' ? [tr.ids] : tr.percursos ?? tr.ids.map(id => [id]);
}

/** Começa uma sessão e devolve a primeira técnica (ou null se não houver). */
export function iniciarSessao(modo, opcoes = {}) {
  sessao = { modo, feitas: [], ...opcoes };
  if (modo === 'trilha') {
    const tr = base.trilhaPorId.get(opcoes.trilhaId);
    sessao.indice = opcoes.indice ?? 0;
    sessao.atual = tr.ids[sessao.indice];
    sessao.percurso = percursosDe(tr).find(p => p.includes(sessao.atual));
    if (!sessao.percurso) return null;
    sessao.passo = sessao.percurso.indexOf(sessao.atual);
    E.definirTrilhaAtual(tr.id, sessao.indice);
  } else {
    sessao.atual = opcoes.tecnicaId ?? sortear();
  }
  return sessao.atual;
}

function sortear() {
  const s = sessao;
  const fora = new Set([...s.feitas, s.atual]);
  let pool = [];
  if (s.modo === 'revisao-aleatoria') pool = base.tecnicas.filter((t) => E.estudada(t.id)).map((t) => t.id);
  else if (s.modo === 'desafio') pool = base.tecnicas.map((t) => t.id);
  else if (s.modo === 'desafio-evolucao') pool = tecnicasDaFase('evolucao').map((t) => t.id);
  else if (s.modo === 'revisoes') return E.revisoesPendentes().find((id) => !fora.has(id)) ?? null;
  else if (['pre-aula', 'exame', 'simulado'].includes(s.modo)) return s.fila.find((id) => !fora.has(id)) ?? null;
  else return null;
  // Modos aleatórios respeitam o foco escolhido (kimono, sem kimono ou tudo).
  const foco = E.obter().config.foco;
  pool = pool.filter((id) => serveNoFoco(tecnica(id), foco));
  const livres = pool.filter((id) => !fora.has(id));
  const lista = livres.length ? livres : pool.filter((id) => id !== s.atual);
  return lista.length ? lista[Math.floor(Math.random() * lista.length)] : null;
}

function avancar() {
  sessao.feitas.push(sessao.atual);
  sessao.youtubeId = null;
  if (sessao.modo === 'trilha') {
    const tr = base.trilhaPorId.get(sessao.trilhaId);
    sessao.passo += 1;
    sessao.atual = sessao.percurso[sessao.passo] ?? null;
    if (sessao.atual) {
      sessao.indice = tr.ids.indexOf(sessao.atual);
      E.definirTrilhaAtual(tr.id, sessao.indice);
    } else E.definirTrilhaAtual(null);
  } else {
    sessao.atual = sortear();
  }
  return sessao.atual;
}

// ---------- tela ----------
let fase = 'estudo';
let quiz = null;
let registrado = null;
let desmontarVideo = null;

export function renderAnalise(el, irPara) {
  desmontarVideo?.();
  desmontarVideo = null;
  if (!sessao?.atual) {
    if (sessao) return renderFimSessao(el, irPara);
    irPara('#/estudar');
    return;
  }
  const t = tecnica(sessao.atual);
  if (fase === 'estudo') return renderEstudo(el, t, irPara);
  if (fase === 'quiz') return renderPergunta(el, t, irPara);
  return renderResultado(el, t, irPara);
}

function cabecalho(t) {
  const s = sessao;
  let onde = MODOS[s.modo];
  const foco = E.obter().config.foco;
  if (foco && foco !== 'todas' && /aleatoria|desafio/.test(s.modo)) onde += ` · foco: ${NOMES_FOCO[foco]}`;
  if (s.modo === 'trilha') {
    const tr = base.trilhaPorId.get(s.trilhaId);
    onde = `${tr.nome} · ${s.percurso.length === 1 ? 'Estudo individual' : `${s.passo + 1} de ${s.percurso.length}`}`;
  } else if (['pre-aula', 'exame', 'simulado'].includes(s.modo)) {
    onde = `${MODOS[s.modo]} · ${s.feitas.length + 1} de ${s.fila.length}`;
  }
  const seq = E.obter().sequencia;
  const tam = E.tamanhoSequencia();
  return `
    <header class="cab-analise">
      <button type="button" class="voltar" data-sair>${ICONES.voltar}Sair</button>
      <span class="apoio onde">${esc(onde)}</span>
      ${pontaHtml({ graus: seq.progresso, total: tam, tamanho: 'p', rotulo: `Sequência: ${seq.progresso} de ${tam} análises aprovadas` })}
    </header>
    <section class="placa-tecnica">
      <h2>${esc(t.nome)}</h2>
      <div class="meta">
        ${nivelHtml(t.nivel)}<span class="selo">${esc(nomeBloco(t.bloco))}</span>${modalidadeHtml(t)}
        ${t.obrigatoria ? '<span class="selo obrigatoria">Obrigatória do exame</span>' : ''}
        ${E.dominada(t.id) ? '<span class="selo certo">Dominada</span>' : ''}
      </div>
      <div class="meta">${esc(t.posicao_partida)} <span aria-label="leva a">→</span> ${esc(t.posicao_chegada)}</div>
    </section>`;
}

/** Partida → chegada; com `links`, cada posição leva ao mapa (#/posicao/<id>) e mostra o desenho quando houver. */
export function posicoesFichaHtml(t, links, navegar = true) {
  if (!links) return `${esc(t.posicao_partida)} → ${esc(t.posicao_chegada)}`;
  const uma = (texto, papel) => {
    const p = posicaoDoTexto(texto);
    const nome = navegar && p && !p.especial ? `<a href="#/posicao/${esc(p.id)}">${esc(texto)}</a>` : esc(texto);
    return `<div class="rota-pos"><span class="sutil pequeno">${papel}</span>${p ? desenhoPosicaoHtml(p.id) : ''}<span class="rota-nome">${nome}</span></div>`;
  };
  return `<div class="rota-posicoes">${uma(t.posicao_partida, 'Parte de')}${uma(t.posicao_chegada, 'Chega em')}</div>`;
}

export function fichaHtml(t, aberta = false, { links = false } = {}) {
  const cont = tecnica(t.continuacao);
  const conexoes = t.conexoes.map((id) => tecnica(id)).filter(Boolean);
  return `
    <details class="ficha"${aberta ? ' open' : ''}>
      <summary>Ficha da técnica ${aberta ? '' : '(toque para abrir — tente responder antes)'}</summary>
      <dl>
        <dt>Posição</dt><dd>${posicoesFichaHtml(t, links)}</dd>
        <dt>Objetivo</dt><dd>${esc(t.objetivo)}</dd>
        <dt>Pré-requisito</dt><dd>${esc(t.prerequisito)}</dd>
        <dt>Passos</dt><dd><ol>${t.passos.map((p) => `<li>${esc(p)}</li>`).join('')}</ol></dd>
        <dt>Pontos de atenção</dt><dd><ul>${t.pontos_atencao.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></dd>
        <dt>Erro comum</dt><dd>${esc(t.erro_comum)}</dd>
        <dt>Princípios</dt><dd>${t.principios.map((p) => `${esc(nomePrincipio(p.id))}${p.principal ? ' (principal)' : ''}`).join(' · ')}</dd>
        ${t.reacao_parceiro ? `<dt>Se o parceiro…</dt><dd>${esc(t.reacao_parceiro)} → <strong>${esc(cont?.nome ?? '')}</strong></dd>` : cont ? `<dt>Continuação</dt><dd>${esc(cont.nome)}</dd>` : ''}
        ${t.seguranca ? `<dt>Segurança</dt><dd>${esc(t.seguranca)}</dd>` : ''}
        ${t.ancora_memoria ? `<dt>Para lembrar</dt><dd><strong>${esc(t.ancora_memoria)}</strong></dd>` : ''}
        ${t.dica_drill ? `<dt>Drill de 1 minuto</dt><dd>${esc(t.dica_drill)}</dd>` : ''}
        <dt>Técnicas conectadas</dt><dd>${conexoes.map((c) => esc(c.nome)).join(' · ')}</dd>
      </dl>
      ${lutasHtml(t)}
    </details>`;
}

function ligarSair(el, irPara) {
  el.querySelector('[data-sair]')?.addEventListener('click', () => {
    sessao = null;
    fase = 'estudo';
    irPara(history.length > 1 ? 'voltar' : '#/estudar');
  });
}

function renderEstudo(el, t, irPara) {
  const perfil = perfilQuiz(t, E.obter(), base.tecnicas);
  const houveErros = E.erradasDaUltima(t.id).length > 0;
  const final = E.ehRevisaoFinal(t.id);
  const somaHoje = E.primeiraDoDia(t.id);
  const avisos = [
    houveErros ? 'O quiz prioriza as perguntas que você errou e que se aplicam a esta análise.' : '',
    final ? 'Revisão de 7 dias: 1 das 5 perguntas é de uma técnica vizinha e conta para aprovar.' : '',
    somaHoje ? '' : 'Você já analisou esta posição hoje: esta tentativa é treino e não soma na sequência de análises.',
  ].filter(Boolean);
  el.innerHTML = `
    ${cabecalho(t)}
    <div class="estudo-video">
    <div data-video></div>
    <div class="estudo-ficha">
    ${fichaHtml(t)}
    ${notasHtml(t.id)}
    <section class="secao">
      <p>Responda <strong>5 perguntas</strong>. Aprova com 4 acertos.</p>
      ${perfil ? `<p class="aviso-quiz"><strong>Quiz adaptativo · ${esc(perfil.nome)}</strong><br>${esc(perfil.motivo)}</p>` : ''}
      <p class="apoio aviso-quiz" data-aviso-video role="status"></p>
      ${avisos.map((a) => `<p class="apoio aviso-quiz">${esc(a)}</p>`).join('')}
      <button type="button" class="botao largo alto" data-comecar>Já assisti — responder</button>
    </section>
    </div></div>`;
  ligarSair(el, irPara);
  const comecar = el.querySelector('[data-comecar]');
  const aviso = el.querySelector('[data-aviso-video]');
  const estudo = sessao;
  desmontarVideo = montarVideo(el.querySelector('[data-video]'), t, {
    youtubeId: estudo.youtubeId,
    aoSelecionar(id) {
      estudo.youtubeId = id;
      const oficial = t.videos.some(v => v.youtube_id === id);
      aviso.hidden = oficial;
      aviso.textContent = oficial ? '' : id
        ? 'Com seu vídeo pessoal, o quiz usa perguntas gerais da técnica.'
        : 'Sem vídeo disponível, o quiz usa perguntas gerais da técnica.';
      comecar.textContent = id ? 'Já assisti — responder' : 'Responder sem vídeo';
    },
  });
  comecar.addEventListener('click', async () => {
    comecar.disabled = true;
    comecar.setAttribute('aria-busy', 'true');
    try {
      await prepararQuiz(t, E.ehRevisaoFinal(t.id));
    } catch {
      if (comecar.isConnected) toast('Não foi possível abrir o quiz. Tente novamente ou atualize a página.');
      return;
    } finally {
      comecar.disabled = false;
      comecar.removeAttribute('aria-busy');
    }
    if (!comecar.isConnected || sessao !== estudo || sessao.atual !== t.id) return;
    const youtubeId = navigator.onLine ? estudo.youtubeId : null;
    // 5 perguntas: as erradas da última vez primeiro; na revisão de 7 dias, 1 de técnica vizinha.
    // As alternativas são embaralhadas a cada tentativa.
    const diaPreAula = sessao.modo === 'pre-aula' ? sessao.data : undefined;
    const escolhidas = E.montarQuiz(t, { diaPreAula, youtubeId, prioridade: perfil?.prioridade, semVideo: !youtubeId }).map((p) => {
      // `original` guarda o índice da alternativa para achar a explicação dela depois de embaralhar.
      const ordem = embaralhar(p.alternativas.map((texto, i) => ({ texto, certa: i === p.correta, original: i })));
      return { ...p, ordem };
    });
    if (escolhidas.length !== 5) {
      toast('Faltam perguntas para esta análise. Tente outro vídeo.');
      return;
    }
    quiz = { perguntas: escolhidas, i: 0, respostas: [], youtubeId };
    registrado = null;
    fase = 'quiz';
    renderAnalise(el, irPara);
  });
}

/** Perguntas novas explicam cada alternativa: mostra por que a escolhida errou e por que a certa acerta. */
function explicacaoHtml(p, acertou) {
  const titulo = acertou ? `<div class="tit">${ICONES.check}Certo</div>` : `<div class="tit">${ICONES.x}Não foi dessa vez</div>`;
  if (!p.explicacoes) return `${titulo}${esc(p.explicacao)}`;
  const limpa = (s) => { const x = s.replace(/^Certo[:!.]?\s*/i, ''); return x.charAt(0).toUpperCase() + x.slice(1); };
  const certa = p.explicacoes[p.correta];
  if (acertou) return `${titulo}${esc(limpa(certa))}`;
  const escolhida = p.ordem[quiz.escolha];
  return `${titulo}${esc(p.explicacoes[escolhida.original])}
    <br><strong>A certa:</strong> ${esc(p.alternativas[p.correta])}. ${esc(limpa(certa))}`;
}

function revisaoHtml(trecho, i) {
  if (!trecho) return '';
  const acao = trecho.origem === 'aprovado'
    ? `Rever trecho confirmado${trecho.outraAula ? ' em outra aula' : ''} · ${textoTrecho(trecho)}`
    : trecho.origem === 'pessoal' ? `Rever minha marcação · ${textoTrecho(trecho)}`
      : 'Rever aula completa';
  return `<div class="mt-3">
    <button type="button" class="botao secundario largo" data-ver-trecho="${i}" aria-expanded="false"
      aria-controls="trecho-${i}">${esc(acao)}</button>
    <div class="trecho-alvo" data-trecho-quiz id="trecho-${i}"></div>
  </div>`;
}

// Um único player de revisão por vez. Fechar o painel interrompe o áudio.
function ligarRevisoes(el, trechos, det) {
  const botoes = el.querySelectorAll('[data-ver-trecho]');
  function fechar() {
    for (const b of botoes) {
      if (b.getAttribute('aria-expanded') !== 'true') continue;
      b.setAttribute('aria-expanded', 'false');
      b.nextElementSibling.replaceChildren();
    }
  }
  for (const b of botoes) b.onclick = () => {
    const aberto = b.getAttribute('aria-expanded') === 'true';
    fechar();
    if (aberto) return;
    if (det?.open) det.open = false;
    const trecho = trechos[b.dataset.verTrecho];
    const caixa = b.nextElementSibling;
    montarTrechoIframe(caixa, { ...trecho, titulo: `Revisão de ${tecnica(trecho.tecnicaId).nome}` });
    b.setAttribute('aria-expanded', 'true');
    if (navigator.onLine === false) {
      caixa.insertAdjacentHTML('beforeend', '<button type="button" class="botao texto">Tentar novamente</button>');
      caixa.querySelector('button').onclick = () => { fechar(); b.focus(); b.click(); };
    } else {
      const link = document.createElement('a');
      link.className = 'botao texto';
      link.href = `https://www.youtube.com/watch?v=${trecho.youtube_id}&t=${trecho.inicio_seg}s`;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = 'Abrir no YouTube';
      caixa.append(link);
    }
  };
  det?.addEventListener('toggle', () => { if (det.open) fechar(); });
}

function renderPergunta(el, t, irPara) {
  const p = quiz.perguntas[quiz.i];
  const resp = quiz.respostas[quiz.i];
  // Ponta de 5 graus: cheio = acertou, x = errou, contorno amarelo = pergunta atual.
  const estados = quiz.perguntas.map((_, i) => {
    const r = quiz.respostas[i];
    return r == null ? (i === quiz.i ? 'h' : '') : r ? 'c' : 'x';
  });
  const acertos = quiz.respostas.filter(Boolean).length;
  const erros = quiz.respostas.filter((r) => r === false).length;
  const rotulo = `Pergunta ${quiz.i + 1} de 5. Acertou ${acertos}, errou ${erros}.`;
  // Após responder, o aluno pode rever o momento confirmado mesmo que tenha acertado.
  const trecho = resp === false || (resp === true && p.revisoes_video?.length) ? E.revisaoQuiz(p, t, quiz.youtubeId) : null;
  el.innerHTML = `
    ${cabecalho(t)}
    <div class="progresso-quiz">
      ${pontaHtml({ estados, tamanho: 'quiz', rotulo, nova: resp ? quiz.i : -1 })}
      <span class="num" aria-hidden="true">${quiz.i + 1}<span class="de"> de 5</span></span>
      <span class="espaco"></span>
      <span class="apoio">Meta de 4 acertos</span>
    </div>
    <div class="quiz-rodada">
    <div class="quiz-enunciado">
    ${p.vizinha ? `<p class="selo vizinha">Técnica vizinha: ${esc(tecnica(p.vizinha)?.nome ?? '')}</p>` : ''}
    <h3 class="pergunta" tabindex="-1" id="enunciado">${esc(p.enunciado)}</h3>
    </div>
    <div class="alternativas${resp != null ? ' respondida' : ''}" role="group" aria-labelledby="enunciado">
      ${p.ordem.map((a, i) => {
        const estado = resp == null ? '' : a.certa ? 'certa' : quiz.escolha === i ? 'errada' : '';
        const letra = estado === 'certa' ? ICONES.check : estado === 'errada' ? ICONES.x : 'ABCD'[i];
        return `<button type="button" class="alternativa" data-alt="${i}" ${resp != null ? 'disabled' : ''} data-estado="${estado}">
          <span class="letra">${letra}</span><span>${esc(a.texto)}${estado === 'certa' ? ' <span class="visual-oculto">(resposta certa)</span>' : estado === 'errada' ? ' <span class="visual-oculto">(sua resposta, errada)</span>' : ''}</span></button>`;
      }).join('')}
    </div></div>
    ${resp != null ? `
      <div class="explicacao ${resp ? '' : 'errou'}" role="status">
        ${explicacaoHtml(p, resp)}
      </div>
      ${resp === false ? `<div class="mapa-transicao">${posicoesFichaHtml((p.vizinha && tecnica(p.vizinha)) || t, true, false)}</div>` : ''}
      ${revisaoHtml(trecho, 0)}
      <button type="button" class="botao largo alto" data-proxima>${quiz.i < 4 ? 'Próxima pergunta' : 'Ver resultado'}</button>` : ''}
    <button type="button" class="botao texto" data-relatar-pergunta>Reportar problema na pergunta</button>
    <details class="ficha"><summary>Rever o vídeo</summary><div data-video class="video-rever"></div></details>`;
  ligarSair(el, irPara);
  montarRelato(el.querySelector('[data-relatar-pergunta]'), (p.vizinha && tecnica(p.vizinha)) || t, { pergunta: p });
  if (resp === false) montarDesenhos(el);
  const det = el.querySelector('details.ficha');
  det.addEventListener('toggle', () => {
    if (!det.isConnected) return;
    if (!det.open) {
      desmontarVideo?.();
      desmontarVideo = null;
      det.querySelector('[data-video]').replaceChildren();
      return;
    }
    const alvo = (p.vizinha && tecnica(p.vizinha)) || t;
    const youtubeId = p.youtube_id ?? (p.vizinha ? null : quiz.youtubeId);
    desmontarVideo = montarVideo(det.querySelector('[data-video]'), alvo, { youtubeId });
  });

  el.querySelectorAll('[data-alt]').forEach((b) => b.addEventListener('click', () => {
    const i = Number(b.dataset.alt);
    quiz.escolha = i;
    quiz.respostas[quiz.i] = p.ordem[i].certa;
    renderAnalise(el, irPara);
    el.querySelector('[data-proxima]')?.focus();
  }));
  ligarRevisoes(el, [trecho], det);
  el.querySelector('[data-proxima]')?.addEventListener('click', () => {
    quiz.escolha = null;
    if (quiz.i < 4) quiz.i += 1; else fase = 'resultado';
    renderAnalise(el, irPara);
    el.querySelector('.pergunta')?.focus({ preventScroll: true });
    el.querySelector('.progresso-quiz, .resultado')?.scrollIntoView({ block: 'start' });
  });
}

function renderResultado(el, t, irPara) {
  const acertos = quiz.respostas.filter(Boolean).length;
  if (!registrado) {
    registrado = E.registrarAnalise({
      tecnicaId: t.id, acertos, total: 5, modo: sessao.modo,
      perguntas: quiz.perguntas.map((p) => p.chave),
      erradas: quiz.perguntas.filter((_, i) => !quiz.respostas[i]).map((p) => p.chave),
    });
    registrado.eventos.filter((e) => e.tipo !== 'revisao').forEach((e) => toast(e.texto));
  }
  const { aprovada, eventos, contaSequencia } = registrado;
  const resposta = aprovada && E.dominada(t.id) && t.reacao_parceiro && tecnica(t.continuacao);
  const erradas = quiz.perguntas.filter((_, i) => !quiz.respostas[i]);
  const trechos = erradas.map(p => E.revisaoQuiz(p, t, quiz.youtubeId));
  const fimPercurso = sessao.modo === 'trilha' && sessao.passo + 1 === sessao.percurso.length;
  const proximoTexto = fimPercurso ? 'Encerrar estudo' : !aprovada ? 'Pular para a próxima' :
    sessao.modo === 'trilha' ? 'Próxima posição do percurso' : 'Próxima posição';
  el.innerHTML = `
    ${cabecalho(t)}
    <section class="resultado" aria-label="Resultado">
      <div class="placar">${acertos}<span class="de">/5</span></div>
      <div class="frase">
        <p><strong>${aprovada ? 'Aprovado!' : 'Quase lá — precisa de 4 acertos.'}</strong></p>
        ${pontaHtml({ estados: quiz.respostas.map((r) => (r ? 'c' : 'x')), tamanho: 'quiz', rotulo: `${acertos} acertos em 5` })}
      </div>
      ${eventos.filter((e) => e.tipo === 'revisao').map((e) => `<p class="sutil sem-margem">${esc(e.texto)}</p>`).join('')}
      ${contaSequencia ? '' : `<p class="sutil sem-margem">Treino: esta tentativa não soma na sequência de análises. Só a 1ª análise do dia de cada posição soma${aprovada ? '' : '; amanhã ela volta na revisão e aí conta'}.</p>`}
      <div class="grade-2">
        <button type="button" class="botao empilhado ${aprovada ? 'discreto' : ''}" data-refazer>Refazer para treinar<span class="apoio-botao">não soma na sequência</span></button>
        <button type="button" class="botao ${aprovada ? '' : 'discreto'}" data-seguir>${proximoTexto}</button>
      </div>
    </section>
    ${erradas.length ? `<div class="cartao mt-4"><h3>Revise o que errou</h3>${erradas.map((p,i) => `
      <p>${p.vizinha ? `<span class="apoio">De ${esc(tecnica(p.vizinha)?.nome ?? '')}</span><br>` : ''}<strong>${esc(p.enunciado)}</strong><br>Resposta certa: ${esc(p.alternativas[p.correta])}<br><span class="sutil">${esc(p.explicacao)}</span></p>
      ${revisaoHtml(trechos[i],i)}`).join('')}</div>` : ''}
    ${resposta ? `<section class="cartao mt-4">
      <h3>Desafio de transição · sem nota</h3>
      <p>${esc(t.reacao_parceiro)}</p>
      <p>Como você continuaria diante dessa reação?</p>
      <details class="drill"><summary>Conferir uma opção</summary>
        <a href="#/tecnica/${esc(resposta.id)}">${esc(resposta.nome)}</a>
      </details>
    </section>` : ''}
    ${fichaHtml(t, !aprovada)}`;
  ligarSair(el, irPara);
  ligarRevisoes(el, trechos);
  el.querySelector('[data-refazer]').addEventListener('click', () => {
    fase = 'estudo';
    renderAnalise(el, irPara);
    window.scrollTo(0, 0);
  });
  el.querySelector('[data-seguir]').addEventListener('click', () => {
    avancar();
    fase = 'estudo';
    renderAnalise(el, irPara);
    window.scrollTo(0, 0);
  });
}

function renderFimSessao(el, irPara) {
  const s = sessao;
  const feitas = s.feitas.map((id) => tecnica(id)).filter(Boolean);
  const preAula = s.modo === 'pre-aula';
  const trilha = s.modo === 'trilha' && base.trilhaPorId.get(s.trilhaId);
  const titulo = trilha ? (s.percurso.length === 1 ? 'Estudo individual encerrado' : 'Fim do percurso') :
    preAula ? 'Quiz pré-aula concluído' : s.modo === 'exame' ? 'Plano de hoje concluído' : s.modo === 'simulado' ? 'Quiz do simulado concluído' : 'Nada mais por aqui';
  el.innerHTML = `
    <h2 class="titulo-tela">${titulo}</h2>
    <div class="cartao">
      ${preAula ? `<p>Qual vai ser a <strong>técnica do dia</strong>?</p>
        <div class="chips">${feitas.map((t) => `<button type="button" class="chip tecnica" data-plano="${t.id}">${esc(t.nome)}</button>`).join('')}</div>`
        : `<p>${feitas.length ? `Você analisou ${feitas.length} posição(ões) nesta sessão.` : 'Não há posições disponíveis neste modo agora.'}</p>`}
      <div class="linha mt-4">
        <a class="botao" href="#/hoje">Ir para Hoje</a>
        ${trilha ? `<a class="botao discreto" href="#/trilha/${esc(trilha.id)}">Voltar à trilha</a>` :
          s.modo === 'exame' ? '<a class="botao discreto" href="#/planejamento/exame">Ver o plano</a>' :
          s.modo === 'simulado' ? '<a class="botao discreto" href="#/simulado">Voltar ao simulado</a>' :
          '<a class="botao discreto" href="#/estudar">Estudar mais</a>'}
      </div>
    </div>`;
  el.querySelectorAll('[data-plano]').forEach((b) => b.addEventListener('click', () => {
    E.definirPlano(hoje(), { tecnicaId: b.dataset.plano });
    sessao = null;
    toast('Técnica do dia definida.');
    irPara('#/hoje');
  }));
  if (!preAula) sessao = null;
}

/** Atalho usado pelas outras telas. */
export function estudar(modo, opcoes, irPara) {
  fase = 'estudo';
  const id = iniciarSessao(modo, opcoes);
  if (!id && modo !== 'pre-aula') {
    toast(modo === 'revisao-aleatoria' ? 'Estude algumas posições primeiro para usar a revisão.' : 'Nenhuma posição disponível neste modo.');
    sessao = null;
    return;
  }
  irPara('#/analise');
}
