import { lerLocal, gravarLocal } from '../armazenamento.js';
import { montarCapa } from '../video.js';
import { montarMissoes } from './missoes.js';
import { orientarAluno } from '../treinador.js';
import { professorSemanal } from '../professor.js';
import { orientar } from '../evolucao.js';
import { base, tecnica, nomeBloco, serveNoFoco } from '../dados.js';
import { linksGuiasDefesa } from './guias.js';
import * as E from '../estado.js';
import { hoje, dataLonga, dataCurta, rodizioDiario } from '../datas.js';
import { esc, escolherTecnica, toast, pontaHtml, ICONES } from '../ui.js';
import { estudar } from './analise.js';
import { abrirTreino } from './treino.js';
import { rascunhoNovo } from '../rascunho-treino.js';
import { abrirModoTatame } from './tatame.js';
import * as S from '../sincronizacao.js';

let visitante;
function perfilDiario() {
  const uid = S.usuarioAtual()?.uid;
  if (uid) return 'conta-' + uid;
  if (!visitante) {
    const chave = 'tatame.rodizio.v1';
    const salvo = typeof window !== 'undefined' && lerLocal(chave);
    visitante = typeof salvo === 'string' && salvo ? salvo : Math.random().toString(36).slice(2);
    if (!salvo && typeof window !== 'undefined') gravarLocal(chave, visitante);
  }
  return 'local-' + visitante;
}

// Uma permutação estável por conta. A data desloca a fila sem repetir o lote anterior.
function ordenarPorPerfil(lista, perfil) {
  let semente = 2166136261;
  for (const c of perfil) semente = Math.imul(semente ^ c.codePointAt(0), 16777619);
  const ordem = [...lista];
  for (let i = ordem.length - 1; i > 0; i--) {
    semente = (Math.imul(semente, 1664525) + 1013904223) >>> 0;
    const j = Math.floor(semente / 4294967296 * (i + 1));
    [ordem[i], ordem[j]] = [ordem[j], ordem[i]];
  }
  return ordem;
}

// A seleção avança sete posições a cada meia-noite (maior meta do pré-aula).
// A ordem é calculada antes de remover as já feitas, sem deslocar a fila restante.
export function selecaoDoDia(planoId, data = hoje(), perfil = perfilDiario()) {
  const { config, trilhaAtual } = E.obter();
  const plano = tecnica(planoId);
  const feitas = new Set(E.analisesDoDia(data).map(a => a.tecnicaId));
  const foco = ordenarPorPerfil(base.tecnicas.filter(t => serveNoFoco(t, config.foco)), perfil);
  const disponiveis = rodizioDiario(foco, data, 7).filter(t => !feitas.has(t.id));
  const opcoes = new Map();
  function incluir(id, motivo) {
    const t = tecnica(id);
    if (!t || feitas.has(id) || opcoes.has(id)) return;
    if (t !== plano && !serveNoFoco(t, config.foco)) return;
    opcoes.set(id, { id, motivo });
  }
  const pendentes = E.revisoesPendentes(data);
  if (plano) {
    incluir(plano.id, 'Plano do dia');
    const bloco = rodizioDiario(foco.filter(t => t.bloco === plano.bloco &&
      t !== plano && t.id !== plano.continuacao), data).filter(t => !feitas.has(t.id));
    const ligadas = rodizioDiario(plano.conexoes ?? [], data);
    incluir(plano.continuacao, 'Continuação se o parceiro defender');
    incluir(bloco[0]?.id, 'Mesmo bloco do plano');
    incluir(ligadas[0], 'Conectada na mesma trilha');
    pendentes.filter(id => tecnica(id)?.bloco === plano.bloco)
      .forEach(id => incluir(id, 'Revisão pendente do mesmo bloco'));
    ligadas.forEach(id => incluir(id, 'Conectada na mesma trilha'));
    bloco.forEach(t => incluir(t.id, 'Mesmo bloco do plano'));
  } else {
    incluir(disponiveis[0]?.id, 'Sugestão do dia');
    const tr = trilhaAtual && base.trilhaPorId.get(trilhaAtual.id);
    if (tr) incluir(tr.ids[trilhaAtual.indice], 'Próxima da trilha “' + tr.nome + '”');
    const revisao = pendentes.find(id => !opcoes.has(id) && !feitas.has(id)
      && tecnica(id) && serveNoFoco(tecnica(id), config.foco));
    incluir(revisao, 'Revisão pendente');
    incluir(disponiveis[1]?.id, 'Prática do dia');
  }
  pendentes.forEach(id => incluir(id, 'Revisão pendente'));
  disponiveis.forEach(t => incluir(t.id, nomeBloco(t.bloco)));
  const fila = [...opcoes.keys()];
  const destaque = plano ?? tecnica(fila[0]) ?? foco[0] ?? base.tecnicas[0];
  const sugestoes = [...opcoes.values()].filter(s => s.id !== destaque?.id).slice(0, 4);
  return { destaque, sugestoes, fila };
}

export const sugestoes = (planoId, data) => selecaoDoDia(planoId, data).sugestoes;
export const filaPreAula = (planoId, tamanho = E.tamanhoSequencia(), data) =>
  selecaoDoDia(planoId, data).fila.slice(0, tamanho);

const TIPOS_NOVIDADE = { nova: 'Técnica nova', ajuste: 'Ajuste', variacao: 'Variação', uniao: 'União' };

/**
 * "Mudou no tatame": até 2 novidades dos últimos 60 dias, primeiro as das técnicas que você já estudou.
 * Técnica dominada continua dominada; o cartão só sugere revisar.
 */
function novidadesHtml(itens) {
  if (!itens.length) return '';
  return `<section class="secao" aria-labelledby="t-mudou">
    <div class="cartao mudou">
      <h3 id="t-mudou">Mudou no tatame</h3>
      <ul class="lista-mudou">${itens.map((n) => {
        const t = tecnica(n.tecnica_id);
        return `<li>
          <p class="apoio sem-margem">${esc(TIPOS_NOVIDADE[n.tipo] ?? 'Mudança')} · ${esc(dataCurta(n.data))}${n.dominada ? ' · você já dominou' : n.estudada ? ' · você já estudou' : ''}</p>
          <p class="nome-mudou"><a href="#/tecnica/${esc(t.id)}">${esc(t.nome)}</a></p>
          <p class="sem-margem">${esc(n.resumo)}</p>
          ${n.dominada ? '<p class="apoio sem-margem mt-1">Continua dominada. Uma revisão rápida ajuda a pegar a mudança.</p>' : ''}
          ${n.estudada ? `<button type="button" class="botao secundario mt-2" data-revisar-novidade="${esc(t.id)}">Revisar</button>` : ''}
        </li>`;
      }).join('')}</ul>
      <button type="button" class="botao discreto largo mt-3" data-novidades-vistas>ok, visto</button>
    </div>
  </section>`;
}

function professorHtml(p, orientacao) {
  const t = tecnica(p.id);
  const golpe = tecnica(p.jogo?.ataqueId);
  const quizNaMissao = p.id === orientacao.jogo?.defesaId && !orientacao.missao?.quiz;
  const dicas = {
    defesa: 'No próximo treino, peça ao professor para mostrar a primeira reação. Pratique devagar e registre como saiu.',
    orientacao: 'Ainda não há defesa ligada a esse golpe. Leve a ficha ao professor e pergunte em que momento poderia ter evitado a entrada.',
    fundamentos: 'Releia o objetivo e o erro comum. Depois, tente acertar pelo menos 4 de 5 perguntas sem consultar a ficha.',
    retencao: 'Faz pelo menos 30 dias desde o último quiz desta posição. Tente lembrar o primeiro passo antes de rever a ficha.',
    aplicacao: 'Você acertou pelo menos 80% em cada posição estudada nesta semana. Teste esta com orientação e observe como o parceiro reage.',
    registro: p.sofridas ? 'Identifique o golpe no placar para receber sugestões de defesa.' :
      'Faça um quiz ou marque as finalizações no placar do treino para receber uma sugestão personalizada.',
  };
  return `<section class="cartao secao professor-semana" aria-labelledby="t-professor">
    <h3 id="t-professor">Professor da semana</h3>
    <p class="apoio mt-1">Desde ${esc(dataCurta(p.inicio))} · ${p.treinos} ${p.treinos === 1 ? 'treino' : 'treinos'}</p>
    ${golpe ? `<p>${esc(golpe.nome)} apareceu em <strong>${p.participacao}%</strong> das finalizações sofridas (${p.jogo.vezes} de ${p.sofridas}).</p>` : ''}
    ${t ? `<a href="#/tecnica/${esc(t.id)}"><strong>${esc(t.nome)}</strong></a>` : ''}
    ${p.quiz ? `<p class="apoio mt-1">${p.quiz.acertos} de ${p.quiz.total} acertos nesta posição na semana</p>` : ''}
    <p class="sem-margem mt-2">${p.foco === 'orientacao' && linksGuiasDefesa(p.id) ? `Leia como se defender: ${linksGuiasDefesa(p.id)}.` : esc(dicas[p.foco])}</p>
    ${t && !quizNaMissao && p.foco !== 'orientacao' ? '<button type="button" class="botao secundario largo mt-3" data-quiz-professor>Praticar no quiz</button>' : ''}
  </section>`;
}

function defesaHtml({ jogo, luta, missao }, planejada) {
  if (!jogo) return '';
  const ataque = tecnica(jogo.ataqueId);
  const defesa = tecnica(jogo.defesaId);
  const exemplo = luta && base.lutaPorId.get(luta.lutaId);
  const feito = n => n ? 'Feito' : 'A fazer';
  return `<section class="cartao secao missao-defesa" aria-labelledby="t-defesa">
    <div class="secao-cabeca">
      <h3 id="t-defesa">Missão de defesa</h3>
      ${missao ? `<span class="selo sol">${missao.concluida ? 'Concluída' : (Number(missao.quiz) + Number(missao.pratica)) + ' de 2'}</span>` : ''}
    </div>
    <p>Você sofreu <strong>${esc(ataque.nome)}</strong> ${jogo.vezes} ${jogo.vezes === 1 ? 'vez' : 'vezes'} nos últimos 30 dias.</p>
    ${defesa ? `
      <p class="sem-margem"><a href="#/tecnica/${esc(defesa.id)}"><strong>${esc(defesa.nome)}</strong></a></p>
      <ol>
        <li><strong>${feito(missao.quiz)}</strong> · Acerte pelo menos 4 de 5 perguntas sobre a defesa.</li>
        <li><strong>${feito(missao.pratica)}</strong> · Com a defesa no plano do dia, teste com orientação e registre “Saiu” ou “Quase” no treino.</li>
      </ol>
      ${!missao.quiz ? '<button type="button" class="botao secundario largo" data-quiz-defesa>Revisar a defesa</button>' : ''}
      ${!missao.pratica && !planejada ? '<button type="button" class="botao discreto largo mt-2" data-plano-defesa>Usar no plano de hoje</button>' : ''}
      ${!missao.pratica && planejada && planejada.id !== defesa.id ? '<p class="apoio">Você já escolheu outra técnica. Para mudar, toque em “Trocar” no plano do dia.</p>' : ''}
      <p class="apoio">A missão considera o que você fez desde o último registro desse golpe. Uma nova revisão vencida reabre a etapa do quiz.</p>
    ` : linksGuiasDefesa(ataque.id) ? `<p>Leia como se defender: ${linksGuiasDefesa(ataque.id)}. Depois, teste devagar no treino.</p>`
      : '<p>Esse golpe ainda não tem uma defesa vinculada. Peça ao professor que mostre como se proteger.</p>'}
    ${exemplo ? `<details><summary>Exemplo de ${luta.tecnicaId === jogo.defesaId ? 'defesa' : 'ataque'} em luta</summary>
      <p>${esc(exemplo.atletas.map(a => a.nome).join(' × '))} · ${esc(exemplo.ano)}</p>
      <p>${esc(exemplo.momentos.find(m => m.ordem === luta.ordem).descricao)}</p>
      <a class="botao texto" href="#/tecnica/${esc(luta.tecnicaId)}">Ver ficha com a luta</a>
    </details>` : ''}
  </section>`;
}

export function renderHoje(el, irPara) {
  const data = hoje();
  const plano = E.plano(data) ?? {};
  const planejada = plano.tecnicaId && tecnica(plano.tecnicaId);
  const pend = E.revisoesPendentes();
  const semana = E.resumoSemana();
  const seqSem = E.sequenciaSemanas();
  const treinouHoje = E.treinosDoDia(data);
  const { treinos, analises, progresso } = E.obter();
  const { sugestoes } = orientarAluno(E.obter(), base.tecnicas, data);
  const focoProfessor = tecnica(sugestoes[0]?.id);
  const professor = professorSemanal(E.obter(), base.tecnicas, data);
  const orientacao = orientar({ treinos, analises, progresso, tecnicas: base.tecnicas, lutas: base.lutas, data });
  const seq = E.obter().sequencia;
  // Uma meta só de análises: vale quiz pré-aula, aleatório, trilha, revisão ou posição escolhida.
  const metaAnalises = E.metaAnalisesDoDia(data);
  const feitasHoje = E.analisesFeitasNoDia(data);
  const faltam = Math.max(0, metaAnalises - feitasHoje);
  // O quiz pré-aula completa o que falta; com a meta cumprida, oferece outra sequência do dia.
  const tamanhoQuiz = faltam || metaAnalises;

  const { destaque, sugestoes: relacionadas } = selecaoDoDia(plano.tecnicaId, data);


  // Só o marco manual fica na tela: as análises aparecem na ponta da meta e o treino no botão de registrar.
  const marcos = planejada ? [{ id: 'tentar3', texto: `Tentar ${planejada.nome} 3 vezes no rola`, feito: !!plano.tentar3 }] : [];
  const tamSeq = E.tamanhoSequencia();
  const kimonoPadrao = E.obter().config.foco === 'nogi' ? 'sem kimono' : 'com kimono';
  const pos = (n) => (n === 1 ? '1 posição' : `${n} posições`);
  const metrica = (feito, meta, rotulo) => `<div><span class="num num-m">${feito}<span class="de"> de ${meta}</span></span><span class="rot">${rotulo}</span>
      ${pontaHtml({ graus: Math.min(feito, meta), total: meta, tamanho: 'p' })}</div>`;
  const login = S.configurada() && !S.usuarioAtual();
  const novidades = E.novidadesParaHoje({ data });

  el.innerHTML = `
    <div class="cabeca-tela" data-dia-hoje="${data}"><h2 class="titulo-tela">Hoje</h2><span class="apoio">${esc(dataLonga(data))}</span></div>


      <section class="ficha-plano destaque" aria-labelledby="t-plano">
        <div class="linha sem-quebra">
          <h3 id="t-plano">${planejada ? 'Plano do dia' : 'Sugestão do dia'}</h3>
          <span class="espaco"></span>
          <button type="button" class="botao texto" data-escolher-plano>${planejada ? 'Trocar' : 'Escolher técnica'}</button>
        </div>
        <h4 class="nome-plano"><a href="#/tecnica/${destaque.id}">${esc(destaque.nome)}</a></h4>
        <a hidden class="capa" aria-label="Abrir vídeo da técnica" href="#/tecnica/${destaque.id}"></a>
        <p class="rota">${esc(destaque.posicao_partida)} <span class="seta" aria-label="leva a">→</span> ${esc(destaque.posicao_chegada)}</p>
        <button type="button" class="botao fita largo alto" data-quiz-dia>Iniciar quiz · 5 perguntas ${ICONES.seta}</button>
        ${planejada ? `
        ${planejada.ancora_memoria || planejada.dica_drill ? `<div class="leve-treino">
          ${planejada.ancora_memoria ? `<p class="rot-leve">Para lembrar no treino</p><p class="ancora">${esc(planejada.ancora_memoria)}</p>` : ''}
          ${planejada.dica_drill ? `<details class="drill"><summary>Drill de 1 minuto</summary><p>${esc(planejada.dica_drill)}</p></details>` : ''}
        </div>` : ''}
        <button type="button" class="botao secundario largo mt-2" data-na-aula>${ICONES.expandir}Na aula: passo a passo</button>` : ''}
      </section>

    <div class="hoje-colunas">
    <div>
      <section class="secao" aria-labelledby="t-meta">
        <div class="secao-cabeca"><h3 id="t-meta">Meta do dia</h3><span class="espaco"></span>
          ${pontaHtml({ graus: Math.min(feitasHoje, metaAnalises), total: metaAnalises, rotulo: `${Math.min(feitasHoje, metaAnalises)} de ${metaAnalises} análises` })}
          <span class="num num-m" aria-hidden="true">${Math.min(feitasHoje, metaAnalises)}<span class="de"> de ${metaAnalises}</span></span></div>
        <p class="apoio mt-2 sem-margem">Análises de posições diferentes: quiz, aleatório, trilha ou revisão. Sequência de análises: ${seq.progresso} de ${tamSeq} aprovadas.</p>
        ${marcos.map((m) => `
        <label class="marco ${m.feito ? 'feito' : ''}">
          <input type="checkbox" ${m.feito ? 'checked' : ''} data-marco="${m.id}">
          <span class="texto">${esc(m.texto)}</span>
        </label>`).join('')}
      </section>
      <div data-missoes-hoje></div>
      <section class="registrar" aria-labelledby="t-treino">
        <h3 id="t-treino" class="visual-oculto">Depois do treino</h3>
        <button type="button" class="botao ${treinouHoje.length ? 'discreto' : ''} largo alto" data-treino>${rascunhoNovo(data) ? 'Continuar treino não terminado' : `${ICONES.mais}${treinouHoje.length ? 'Registrar outro treino' : 'Registrar treino de hoje'}`}</button>
        <p class="apoio">${treinouHoje.length ? 'Treino de hoje registrado. Hoje já conta na sequência.' : `Aula + rola, ${kimonoPadrao}, média, 1 h já vêm marcados.`}</p>
      </section>
    </div>

    <div>
      <div class="hoje-atalhos">
      <button type="button" class="botao secundario largo mt-3" data-pre-aula>${ICONES.pergunta}Quiz pré-aula · ${pos(tamanhoQuiz)}</button>
      <p class="apoio mt-2">O pré-aula e as sugestões mudam à meia-noite no horário local.</p>

      ${focoProfessor ? `<a class="foco-professor" href="#/professor">
        <span>Professor particular · seu foco</span>
        <strong>${esc(focoProfessor.nome)}</strong>
        <span>${esc(sugestoes[0].motivo)}</span>
      </a>` : ''}
      <a class="botao discreto largo mt-2" href="#/professor">${focoProfessor ? 'Ver orientações' : 'Professor particular'}</a>
      <a class="botao discreto largo mt-2" href="#/simulador">${ICONES.elos}Simulador de combate</a>
      </div>
      ${pend.length ? `<section class="secao" aria-labelledby="t-rev">
        <div class="painel-coral">
          <div class="secao-cabeca"><h3 id="t-rev">Revisões</h3><span class="espaco"></span><span class="num num-m">${pend.length}</span></div>
          <p class="apoio">Posições com erro ou que não funcionaram no treino voltam após 1, 3 e 7 dias.</p>
          <button type="button" class="botao secundario largo" data-revisar>Revisar agora</button>
        </div>
      </section>` : ''}

      ${professorHtml(professor, orientacao)}
      ${defesaHtml(orientacao, planejada)}
      ${novidadesHtml(novidades)}

      <section class="secao" aria-labelledby="t-semana">
        <div class="linha"><h3 id="t-semana">Semana</h3><span class="espaco"></span><span class="selo sol">${seqSem} semana(s) seguida(s)</span></div>
        <div class="metricas">
          ${metrica(semana.treinos, semana.metaTreinos, 'treinos')}
          ${metrica(semana.estudos, semana.metaEstudos, 'dias de estudo')}
          ${semana.metaMobilidade ? metrica(semana.mobilidade, semana.metaMobilidade, 'mobilidade') : ''}
        </div>
        <p class="apoio mt-3 sem-margem">${semana.cumprida ? 'Meta cumprida nesta semana!' : 'A sequência conta semanas cumpridas, não dias seguidos.'}
          ${E.mobilidadeDoDia(data).length ? 'Mobilidade de hoje feita.' : 'Mobilidade: 1 a 2 sessões por semana, 15 a 30 minutos.'}</p>
        <div class="linha mt-2"><a class="botao discreto" href="#/mobilidade">${E.mobilidadeDoDia(data).length ? 'Ver a rotina' : 'Mobilidade'} · nível ${E.nivelMobilidade()}</a><a class="botao texto" href="#/progresso#ajustes">Ajustar meta</a></div>
      </section>

      ${relacionadas.length ? `<section class="secao" aria-labelledby="t-sug">
        <h3 id="t-sug">${planejada ? 'Sugestões ligadas ao plano' : 'Sugestões'}</h3>
        <ul class="lista">${relacionadas.map((s) => `<li><a class="item" href="#/tecnica/${s.id}"><span class="corpo"><span class="nome">${esc(tecnica(s.id).nome)}</span><br><span class="meta">${esc(s.motivo)}</span></span><span class="seta">${ICONES.seta}</span></a></li>`).join('')}</ul>
      </section>` : ''}

      ${login ? `<div class="rodape-login">
        <p class="apoio">O progresso está só neste aparelho. Entre com sua conta Google para ter o mesmo progresso no celular e no computador.</p>
        <button type="button" class="botao discreto" data-entrar-google>Entrar com Google</button>
      </div>` : ''}
    </div>
    </div>`;

  montarMissoes(el.querySelector('[data-missoes-hoje]'));
  montarCapa(el.querySelector('.capa'), destaque);
  el.querySelector('[data-quiz-dia]').addEventListener('click', () => estudar('avulsa', { tecnicaId: destaque.id }, irPara));
  el.querySelector('[data-quiz-professor]')?.addEventListener('click', () =>
    estudar('avulsa', { tecnicaId: professor.id }, irPara));
  el.querySelector('[data-quiz-defesa]')?.addEventListener('click', () =>
    estudar('avulsa', { tecnicaId: orientacao.jogo.defesaId }, irPara));
  el.querySelector('[data-plano-defesa]')?.addEventListener('click', () => {
    if (!E.plano(data)?.tecnicaId) {
      E.definirPlano(data, { tecnicaId: orientacao.jogo.defesaId });
      toast('Defesa adicionada ao plano de hoje.');
    }
    renderHoje(el, irPara);
    el.querySelector('[data-quiz-dia]').focus();
  });
  const escolherPlano = () => escolherTecnica('Técnica que vou treinar', (id) => { E.definirPlano(data, { tecnicaId: id }); toast('Plano do dia definido.'); renderHoje(el, irPara); });
  el.querySelector('[data-escolher-plano]')?.addEventListener('click', escolherPlano);
  el.querySelector('[data-pre-aula]').addEventListener('click', () => {
    const fila = filaPreAula(plano.tecnicaId, tamanhoQuiz, data);
    if (!fila.length) return toast('Você já analisou todas as posições deste foco hoje.');
    estudar('pre-aula', { fila, data, tecnicaId: fila[0] }, irPara);
  });
  el.querySelector('[data-na-aula]')?.addEventListener('click', () => abrirModoTatame(planejada, { aoSalvarTreino: () => renderHoje(el, irPara) }));
  el.querySelectorAll('[data-treino]').forEach((b) => b.addEventListener('click', () => abrirTreino(data, null, () => renderHoje(el, irPara))));
  el.querySelector('[data-entrar-google]')?.addEventListener('click', async (e) => {
    const b = e.currentTarget;
    b.disabled = true;
    b.textContent = 'Entrando…';
    try {
      await S.entrar();
    } catch (err) {
      toast(err.message);
      b.disabled = false;
      b.textContent = 'Entrar com Google';
    }
  });
  el.querySelector('[data-revisar]')?.addEventListener('click', () => estudar('revisoes', {}, irPara));
  // "Revisar" só abre a análise da técnica: nada é agendado sozinho.
  el.querySelectorAll('[data-revisar-novidade]').forEach((b) => b.addEventListener('click', () => estudar('avulsa', { tecnicaId: b.dataset.revisarNovidade }, irPara)));
  el.querySelector('[data-novidades-vistas]')?.addEventListener('click', () => {
    E.marcarNovidadesVistas(novidades.map((n) => n.chave));
    renderHoje(el, irPara);
  });
  el.querySelectorAll('[data-marco]').forEach((c) => c.addEventListener('change', () => { E.definirPlano(data, { [c.dataset.marco]: c.checked }); renderHoje(el, irPara); }));
}
