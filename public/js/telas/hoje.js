import { lerLocal, gravarLocal } from '../nucleo/armazenamento.js';
import { montarMissoes } from './missoes.js';
import { montarRegra } from './regra.js';
import { montarCapa } from '../nucleo/video.js';
import { exameLinhaHtml, ligarExame } from './exame.js';
import { exameAtivo, planoExame } from '../regras/exame.js';
import { conferencias } from '../regras/manutencao.js';
import { focoDoDia } from '../regras/foco.js';
import { professorSemanal } from '../regras/professor.js';
import { contextualizar } from '../regras/evolucao.js';
import { base, guiasDefesa, tecnica, nomeBloco, serveNoFoco } from '../nucleo/dados.js';
import * as E from '../nucleo/estado.js';
import { inicioSemana, hoje, dataLonga, dataCurta, rodizioDiario, somarDias } from '../nucleo/datas.js';
import { esc, escolherTecnica, toast, pontaHtml, ICONES } from '../nucleo/ui.js';
import { estudar } from './analise.js';
import { abrirTreino } from './treino.js';
import { rascunhoNovo } from '../regras/rascunho-treino.js';
import { abrirModoTatame } from './tatame.js';
import * as S from '../nucleo/sincronizacao.js';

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
  // Com o exame marcado, o que falta do dia vem antes do rodízio.
  const doExame = planoExame(E.obter(), base.tecnicas, data)?.hoje.fila ?? [];
  // Sem exame marcado, a obrigatória dominada há muito tempo volta aqui: uma por vez, para não tomar o dia.
  const conferir = exameAtivo(E.obter(), data) || E.obter().pausas?.[inicioSemana(data)]?.ativa ? null
    : conferencias(E.obter(), base.tecnicas, data).find(t => serveNoFoco(t, config.foco));
  if (plano) {
    incluir(plano.id, 'Plano do dia');
    doExame.forEach(id => incluir(id, 'Plano do exame'));
    incluir(conferir?.id, 'Conferir se ainda lembra');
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
    doExame.forEach(id => incluir(id, 'Plano do exame'));
    incluir(disponiveis[0]?.id, 'Sugestão do dia');
    incluir(conferir?.id, 'Conferir se ainda lembra');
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
  return `<div class="mudou">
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
    </div>`;
}

/** Duas etapas da defesa: quiz e prática. Só aparece quando o foco do dia é uma defesa. */
function etapasDefesaHtml({ jogo, missao }, luta) {
  const exemplo = luta && base.lutaPorId.get(luta.lutaId);
  const feito = n => n ? 'Feito' : 'A fazer';
  return `<details class="missao-defesa"><summary>Etapas da defesa · ${missao.concluida ? 'concluídas' : (Number(missao.quiz) + Number(missao.pratica)) + ' de 2'}</summary>
    <ol>
      <li><strong>${feito(missao.quiz)}</strong> · Acerte pelo menos 4 de 5 perguntas sobre a defesa.</li>
      <li><strong>${feito(missao.pratica)}</strong> · Com a defesa no plano do dia, teste com orientação e registre “Saiu” ou “Quase” no treino.</li>
    </ol>
    ${exemplo ? `<details><summary>Exemplo de ${luta.tecnicaId === jogo.defesaId ? 'defesa' : 'ataque'} em luta</summary>
      <p>${esc(exemplo.atletas.map(a => a.nome).join(' × '))} · ${esc(exemplo.ano)}</p>
      <p>${esc(exemplo.momentos.find(m => m.ordem === luta.ordem).descricao)}</p>
      <a class="botao texto" href="#/tecnica/${esc(luta.tecnicaId)}">Ver ficha com a luta</a>
    </details>` : ''}
  </details>`;
}

/** Quanto o golpe mais sofrido pesou na semana. É participação, nunca chance de defesa. */
function golpesDaSemana(p) {
  const golpe = tecnica(p.jogo?.ataqueId);
  if (golpe) return `<p class="apoio mt-2 sem-margem">${esc(golpe.nome)} apareceu em ${p.participacao}% das finalizações sofridas na semana (${p.jogo.vezes} de ${p.sofridas}). ${E.treinarDefesas().length ? '<a href="#/estudar#defesas">Treinar defesas</a>' : ''}</p>`;
  return p.sofridas ? '<p class="apoio mt-2 sem-margem">Identifique o golpe no placar do treino para receber a defesa certa.</p>' : '';
}

/** Pausa por lesão, viagem ou descanso, na semana atual ou na anterior. */
function pausaHtml(semana, data) {
  const passada = E.resumoSemana(somarDias(data, -7));
  const linha = (s, nome) => s.pausa
    ? `<p class="apoio">${nome} em pausa · ${esc(E.MOTIVOS_PAUSA[s.pausa])} <button type="button" class="botao texto" data-pausa="" data-semana="${s.seg}">Retirar pausa</button></p>`
    : s.cumprida ? '' : `<p class="apoio sem-margem">${nome}</p><div class="chips">${Object.entries(E.MOTIVOS_PAUSA).map(([k, r]) =>
      `<button type="button" class="chip" data-pausa="${k}" data-semana="${s.seg}">${r}</button>`).join('')}</div>`;
  const linhas = linha(semana, 'Esta semana') + linha(passada, 'Semana passada');
  return linhas && `<details class="mt-2" ${semana.pausa ? 'open' : ''}><summary>${semana.pausa ? 'Semana em pausa' : 'Pausar a semana'}</summary>
    <p class="apoio">A semana em pausa não soma nem zera as semanas seguidas. Os dias seguidos não mudam.</p>${linhas}</details>`;
}

// Partes recolhidas que o aluno abriu: continuam abertas quando a tela se refaz.
const abertas = new Set();
function dobra(id, titulo, resumo, conteudo) {
  return conteudo && `<details class="dobra" data-dobra="${id}" ${abertas.has(id) ? 'open' : ''}><summary><h3>${titulo}</h3><span>${resumo}</span></summary><div class="dobra-corpo">${conteudo}</div></details>`;
}

/** Dias seguidos e os últimos sete dias, ao lado do título. */
function ritmoHtml() {
  const r = E.sequenciaDias(), letras = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  return `<section class="ritmo" aria-label="Dias seguidos">
    <p><strong>${r.atual} ${r.atual === 1 ? 'dia seguido' : 'dias seguidos'}</strong>${r.hojeFeito ? 'Hoje já conta' : r.atual ? 'Falta contar hoje' : 'Comece hoje'}</p>
    <ol>${r.semana.map((d, i) => `<li class="${d.feito ? 'contou' : ''}${i === 6 ? ' agora' : ''}"><span>${i === 6 ? 'hoje' : letras[new Date(d.data + 'T12:00').getDay()]}</span><span>${d.feito ? ICONES.check : Number(d.data.slice(-2))}<span class="visual-oculto">${d.feito ? 'Contou' : 'Não contou'}</span></span></li>`).join('')}</ol>
  </section>`;
}

const ATALHOS = [['#/caderno', 'caderno', 'Caderno da aula'], ['#/simulado', 'prancheta', 'Exame simulado'], ['#/professor', 'conversa', 'Professor particular'],
  ['#/filme', 'camera', 'Analisar meu rola'], ['#/planejamento', 'agenda', 'Planejar semana'], ['#/alem', 'coracao', 'Além do tatame']];

export function renderHoje(el, irPara) {
  const data = hoje();
  const plano = E.plano(data) ?? {};
  const planejada = plano.tecnicaId && tecnica(plano.tecnicaId);
  const pend = E.revisoesPendentes();
  const semana = E.resumoSemana();
  const seqSem = E.sequenciaSemanas();
  const treinouHoje = E.treinosDoDia(data);
  const estado = E.obter();
  // Um foco só: plano escolhido, golpe sofrido, dificuldade, quiz ou revisão, nessa ordem.
  const foco = focoDoDia(estado, base.tecnicas, data);
  const guia = foco?.guiaId && guiasDefesa(foco.ataqueId)[0];
  const semDados = !estado.treinos.length && !estado.analises.length;
  const professor = professorSemanal(E.obter(), base.tecnicas, data);
  const luta = foco?.tipo === 'defesa' ? contextualizar(foco.jogo, base.tecnicas, base.lutas) : null;
  // Uma meta só de análises: vale quiz pré-aula, aleatório, trilha, revisão ou posição escolhida.
  const metaAnalises = E.metaAnalisesDoDia(data);
  const feitasHoje = E.analisesFeitasNoDia(data);
  const faltam = Math.max(0, metaAnalises - feitasHoje);
  // O quiz pré-aula completa o que falta; com a meta cumprida, oferece outra sequência do dia.
  const tamanhoQuiz = faltam || metaAnalises;

  const alvoId = plano.tecnicaId ?? (foco?.guiaId ? undefined : foco?.id);
  const { destaque, sugestoes: relacionadas } = selecaoDoDia(alvoId, data);
  const exame = planoExame(estado, base.tecnicas, data);
  const porque = foco ? foco.motivo + ' ' + foco.acao : exame?.hoje.fila.includes(destaque.id)
    ? 'Esta técnica vem do seu plano do exame.' : semDados
    ? 'Poucos dados: esta técnica vem do rodízio do dia. Faça um quiz ou registre um treino para o foco ser seu.'
    : 'Nada pendente nos seus registros. Esta técnica vem do rodízio do dia.';

  // Só o marco manual fica na tela: as análises aparecem na ponta da meta e o treino no botão de registrar.
  const marcos = planejada ? [{ id: 'tentar3', texto: `Tentar ${planejada.nome} 3 vezes no rola`, feito: !!plano.tentar3 }] : [];
  const pos = (n) => (n === 1 ? '1 posição' : `${n} posições`);
  const metrica = (feito, meta, rotulo) => `<div><span class="num num-m">${feito}<span class="de"> de ${meta}</span></span><span class="rot">${rotulo}</span>
      ${pontaHtml({ graus: Math.min(feito, meta), total: meta, tamanho: 'p' })}</div>`;
  const login = S.configurada() && !S.usuarioAtual();
  const novidades = E.novidadesParaHoje({ data });
  // Um próximo passo só: o plano do exame, se houver algo para hoje; senão, o quiz que completa a meta.
  const exameAgora = !!exame?.hoje.fila.length;
  const preAula = (tipo) => `<button type="button" class="botao ${tipo} largo" data-pre-aula>${faltam ? 'Completar a meta' : 'Quiz pré-aula'} · ${pos(tamanhoQuiz)}</button>`;

  el.innerHTML = `
    <div class="cabeca-tela" data-dia-hoje="${data}"><div><h2 class="titulo-tela">Hoje</h2><p class="data-hoje">${esc(dataLonga(data))}</p></div>
      ${ritmoHtml()}</div>


      <section class="ficha-plano destaque" aria-labelledby="t-plano">
        <div class="linha sem-quebra">
          <h3 id="t-plano">${planejada ? 'Plano do dia' : 'Foco de hoje'}</h3>
          <span class="espaco"></span>
          <button type="button" class="botao texto" data-escolher-plano>${planejada ? 'Trocar' : 'Escolher técnica'}</button>
        </div>
        ${guia ? `<h4 class="nome-plano"><a href="#/guia/${esc(guia.id)}">${esc(guia.nome)}</a></h4>
        <p class="apoio">${esc(porque)}</p>
        <a class="botao secundario largo" href="#/guia/${esc(guia.id)}">Ler a defesa</a>
        <p class="apoio mt-3 sem-margem">Para o quiz de hoje</p>` : ''}
        <h4 class="nome-plano"><a href="#/tecnica/${destaque.id}">${esc(destaque.nome)}</a></h4>
        ${guia ? '' : `<p class="apoio">${esc(porque)}</p>`}
        <a hidden class="capa" aria-label="Abrir vídeo da técnica" href="#/tecnica/${destaque.id}"></a>
        <p class="rota">${esc(destaque.posicao_partida)} <span class="seta" aria-label="leva a">→</span> ${esc(destaque.posicao_chegada)}</p>
        <button type="button" class="botao fita largo alto" data-quiz-dia>Iniciar quiz · 5 perguntas ${ICONES.seta}</button>
        ${foco?.tipo === 'defesa' ? etapasDefesaHtml(foco, luta) : ''}
        ${foco?.tipo === 'defesa' && !planejada ? '<button type="button" class="botao discreto largo mt-2" data-plano-defesa>Usar no plano de hoje</button>' : ''}
        ${planejada ? `
        ${planejada.ancora_memoria || planejada.dica_drill ? `<div class="leve-treino">
          ${planejada.ancora_memoria ? `<p class="rot-leve">Para lembrar no treino</p><p class="ancora">${esc(planejada.ancora_memoria)}</p>` : ''}
          ${planejada.dica_drill ? `<details class="drill"><summary>Drill de 1 minuto</summary><p>${esc(planejada.dica_drill)}</p></details>` : ''}
        </div>` : ''}
        <button type="button" class="botao secundario largo mt-2" data-na-aula>${ICONES.expandir}Na aula: passo a passo</button>` : ''}
      </section>

    <div class="hoje-dia">
      <section class="cartao" aria-labelledby="t-meta">
        <div class="secao-cabeca"><h3 id="t-meta">Meta do dia</h3><span class="espaco"></span>
          ${pontaHtml({ graus: Math.min(feitasHoje, metaAnalises), total: metaAnalises, rotulo: `${Math.min(feitasHoje, metaAnalises)} de ${metaAnalises} análises` })}
          <span class="num num-m" aria-hidden="true">${Math.min(feitasHoje, metaAnalises)}<span class="de"> de ${metaAnalises}</span></span></div>
        ${marcos.map((m) => `
        <label class="marco ${m.feito ? 'feito' : ''}">
          <input type="checkbox" ${m.feito ? 'checked' : ''} data-marco="${m.id}">
          <span class="texto">${esc(m.texto)}</span>
        </label>`).join('')}
        ${exame ? exameLinhaHtml(exame) : ''}
        ${faltam || exameAgora ? '' : '<p class="apoio mt-2">Meta cumprida. Se for treinar, registre depois da aula.</p>'}
        ${preAula(exameAgora || !faltam ? 'discreto' : 'secundario')}
        ${exame ? '' : '<a class="botao texto" href="#/planejamento/exame">Marcar a data do exame</a>'}
      </section>
      <section class="registrar" aria-labelledby="t-treino">
        <h3 id="t-treino" class="visual-oculto">Treino</h3>
        <a class="botao secundario largo mb-pre" href="#/pretreino">Ler antes do treino · 1 minuto</a>
        <button type="button" class="botao ${treinouHoje.length ? 'discreto' : ''} largo alto" data-treino>${rascunhoNovo(data) ? 'Continuar treino não terminado' : `${ICONES.mais}${treinouHoje.length ? 'Registrar outro treino' : 'Registrar treino de hoje'}`}</button>
        ${treinouHoje.length ? '<p class="apoio">Treino de hoje registrado. Hoje já conta na sequência.</p>' : ''}
      </section>
    </div>

    <div class="hoje-mais">
      <nav class="atalhos" aria-label="Atalhos">${ATALHOS.map(([href, icone, nome]) => `<a class="atalho" href="${href}"><span class="marca-ic">${ICONES[icone]}</span>${nome}</a>`).join('')}</nav>
      ${pend.length ? `<section class="painel-coral" aria-labelledby="t-rev">
        <div class="secao-cabeca"><h3 id="t-rev">Revisões</h3><span class="espaco"></span><span class="num num-m">${pend.length}</span></div>
        <p class="apoio">Posições com erro ou que não funcionaram no treino voltam após 1, 3 e 7 dias.</p>
        <button type="button" class="botao secundario largo" data-revisar>Revisar agora</button>
      </section>` : ''}
      <div class="hoje-treino"><div data-missoes-hoje></div><div class="cartao" data-regra></div></div>
      <div class="hoje-semana"><section class="cartao" aria-labelledby="t-semana">
        <div class="linha"><h3 id="t-semana">Semana</h3><span class="espaco"></span><span class="selo sol">${seqSem} ${seqSem === 1 ? 'semana seguida' : 'semanas seguidas'}</span></div>
        <div class="metricas">
          ${metrica(semana.treinos, semana.metaTreinos, 'treinos')}
          ${metrica(semana.estudos, semana.metaEstudos, 'dias de estudo')}
          ${semana.metaMobilidade ? metrica(semana.mobilidade, semana.metaMobilidade, 'mobilidade') : ''}
        </div>
        <p class="apoio mt-3 sem-margem">${semana.cumprida ? 'Meta cumprida nesta semana!' : semana.pausa ? 'Semana em pausa. A sequência está guardada.' : 'A sequência conta semanas cumpridas, não dias seguidos.'}
          ${E.mobilidadeDoDia(data).length ? 'Mobilidade de hoje feita.' : 'Mobilidade: 1 a 2 sessões por semana, 15 a 30 minutos.'}</p>
        <a class="botao texto" href="#/progresso#ajustes">Ajustar meta</a>
        ${golpesDaSemana(professor)}
        ${pausaHtml(semana, data)}
      </section>
      <div class="hoje-dobras">
      ${dobra('novidades', 'Mudou no tatame', novidades.length === 1 ? '1 novidade' : `${novidades.length} novidades`, novidadesHtml(novidades))}
      ${dobra('sugestoes', planejada ? 'Ligadas ao plano' : 'Se sobrar tempo', relacionadas.length === 1 ? '1 técnica' : `${relacionadas.length} técnicas`, relacionadas.length ? `<ul class="lista">${relacionadas.map((s) => `<li><a class="item" href="#/tecnica/${s.id}"><span class="corpo"><span class="nome">${esc(tecnica(s.id).nome)}</span><br><span class="meta">${esc(s.motivo)}</span></span><span class="seta">${ICONES.seta}</span></a></li>`).join('')}</ul>` : '')}
      </div></div>
      ${login ? `<div class="rodape-login">
        <p class="apoio">O progresso está só neste aparelho. Entre com sua conta Google para ter o mesmo progresso no celular e no computador.</p>
        <button type="button" class="botao discreto" data-entrar-google>Entrar com Google</button>
      </div>` : ''}
    </div>`;

  el.querySelectorAll('[data-dobra]').forEach((d) => d.addEventListener('toggle', () => (d.open ? abertas.add(d.dataset.dobra) : abertas.delete(d.dataset.dobra))));
  montarCapa(el.querySelector('.capa'), destaque);
  ligarExame(el, exame, irPara);
  montarMissoes(el.querySelector('[data-missoes-hoje]'));
  montarRegra(el.querySelector('[data-regra]'));
  el.querySelector('[data-quiz-dia]').addEventListener('click', () => estudar('avulsa', { tecnicaId: destaque.id }, irPara));
  el.querySelector('[data-plano-defesa]')?.addEventListener('click', () => {
    if (!E.plano(data)?.tecnicaId) {
      E.definirPlano(data, { tecnicaId: foco.id });
      toast('Defesa adicionada ao plano de hoje.');
    }
    renderHoje(el, irPara);
    el.querySelector('[data-quiz-dia]').focus();
  });
  const escolherPlano = () => escolherTecnica('Técnica que vou treinar', (id) => { E.definirPlano(data, { tecnicaId: id }); toast('Plano do dia definido.'); renderHoje(el, irPara); });
  el.querySelector('[data-escolher-plano]')?.addEventListener('click', escolherPlano);
  el.querySelector('[data-pre-aula]').addEventListener('click', () => {
    const fila = filaPreAula(alvoId, tamanhoQuiz, data);
    if (!fila.length) return toast('Você já analisou todas as posições deste foco hoje.');
    estudar('pre-aula', { fila, data, tecnicaId: fila[0] }, irPara);
  });
  el.querySelector('[data-na-aula]')?.addEventListener('click', () => abrirModoTatame(planejada, { aoSalvarTreino: () => renderHoje(el, irPara) }));
  el.querySelectorAll('[data-treino]').forEach((b) => b.addEventListener('click', () => abrirTreino(data, null, () => { renderHoje(el, irPara); el.querySelector('[data-treino]')?.focus({ preventScroll: true }); })));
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
  el.querySelectorAll('[data-pausa]').forEach((b) => b.addEventListener('click', () => {
    E.pausarSemana(b.dataset.pausa || null, b.dataset.semana);
    toast(b.dataset.pausa ? 'Semana em pausa. A sequência fica guardada.' : 'Pausa retirada.');
    renderHoje(el, irPara);
  }));
  el.querySelector('[data-revisar]')?.addEventListener('click', () => estudar('revisoes', {}, irPara));
  // "Revisar" só abre a análise da técnica: nada é agendado sozinho.
  el.querySelectorAll('[data-revisar-novidade]').forEach((b) => b.addEventListener('click', () => estudar('avulsa', { tecnicaId: b.dataset.revisarNovidade }, irPara)));
  el.querySelector('[data-novidades-vistas]')?.addEventListener('click', () => {
    E.marcarNovidadesVistas(novidades.map((n) => n.chave));
    renderHoje(el, irPara);
  });
  el.querySelectorAll('[data-marco]').forEach((c) => c.addEventListener('change', () => { E.definirPlano(data, { [c.dataset.marco]: c.checked }); renderHoje(el, irPara); }));
}
