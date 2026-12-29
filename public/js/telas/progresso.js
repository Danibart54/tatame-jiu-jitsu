import { montarLembrete } from './lembrete.js';
import { desligar as desligarLembrete, horario } from '../nucleo/lembrete.js';
import { faixasHtml } from './faixas.js';
import { montarCriador } from './criador.js';
import { abrirTreino } from './treino.js';
import { montarDNA } from './dna.js';
import { montarPadroes } from './padroes.js';
import { montarMapaJogo } from './mapa-jogo.js';
import { painelMensal } from './balanco.js';
import { montarRolas } from './rolas.js';
import { montarRevisaoRola } from './revisar-rola.js';
import { montarMapaConhecimento } from './mapa-conhecimento.js';
import { base, tecnica, tecnicasDaFase } from '../nucleo/dados.js';
import { linksGuiasDefesa } from './guias.js';
import * as E from '../nucleo/estado.js';
import { hoje, dataCurta } from '../nucleo/datas.js';
import { esc, pct, toast, baixarArquivo, pontaHtml, ICONES } from '../nucleo/ui.js';
import { desenharGrafico } from '../nucleo/graficos.js';
import * as S from '../nucleo/sincronizacao.js';
import { empacotar } from '../nucleo/pacote.js';
import { aplicarTema } from '../nucleo/tema.js';
import { errosRegistrados, registrarErro } from '../nucleo/armazenamento.js';

const TIPO_JOGO = { guardeiro: 'de guardeiro', passador: 'de passador', quedista: 'de quedista', misto: 'misto' };
const vezes = (n) => `${n} ${n === 1 ? 'vez' : 'vezes'}`;
const lista = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} e ${xs.at(-1)}` : xs[0] ?? '');
const linkTec = (id) => `<a href="#/tecnica/${id}">${esc(tecnica(id)?.nome ?? id)}</a>`;
const horaCurta = (iso) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const diaDe = (iso) => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/** Versão do app: o cache instalado pelo service worker (tatame-vNN) ou, sem ele, a VERSAO do sw.js. */
async function versaoDoApp() {
  try {
    const ks = (await globalThis.caches?.keys?.()) ?? [];
    const v = ks.filter((k) => /^tatame-v\d+$/.test(k)).sort((a, b) => Number(b.slice(8)) - Number(a.slice(8)))[0];
    if (v) return v;
  } catch (e) {
    registrarErro(e, 'versão do app');
  }
  try {
    const txt = await (await fetch('sw.js', { cache: 'no-store' })).text();
    return /VERSAO\s*=\s*'([^']+)'/.exec(txt)?.[1] ?? 'desconhecida';
  } catch {
    return 'desconhecida (sem internet e sem cache)';
  }
}

/** Relatório para colar na conversa com quem conserta: versões, aparelho e os últimos erros. Sem dados do progresso. */
async function relatorio() {
  const t = await tamanhoNaNuvem(), noAparelho = E.medirTamanho();
  const erros = errosRegistrados();
  const linhas = [
    `Tatame – relatório (${new Date().toLocaleString('pt-BR')})`,
    `App: ${await versaoDoApp()} · base: ${base.versao || '?'} · progresso: v${E.obter().versao ?? '?'} (o app grava v${E.VERSAO_ESTADO})`,
    `Navegador: ${navigator.userAgent}`,
    `Tela: ${innerWidth}x${innerHeight} · tema: ${E.obter().config.tema} · instalado: ${matchMedia('(display-mode: standalone)').matches ? 'sim' : 'não'} · online: ${navigator.onLine ? 'sim' : 'não'}`,
    `Progresso na nuvem: ${t.kb} KB de ${t.limiteKb} KB · neste aparelho: ${noAparelho.kb} KB · anos arquivados: ${E.anosArquivados().join(', ') || 'nenhum'}`,
    `Nuvem: ${S.configurada() ? S.textoSituacao() : 'desligada'}`,
    `Erros registrados: ${erros.length} (guarda os últimos 30)`,
    ...erros.slice().reverse().flatMap((x) => [
      `- ${x.em} · ${x.onde || '?'}${x.tela ? ` · ${x.tela}` : ''}${x.vezes ? ` · ${x.vezes} vezes` : ''}: ${x.msg}${x.codigo ? ` [${x.codigo}]` : ''}`,
      ...(x.pilha ? x.pilha.split('\n').slice(1, 4).map((l) => `    ${l.trim()}`) : []),
    ]),
  ];
  return linhas.join('\n');
}

/** Quanto do limite da nuvem o progresso usa. O número final é o do texto que viaja, que pode ir compactado. */
function tamanhoHtml(t) {
  const largura = Math.min(100, Math.max(1, Math.round(t.fracao * 100)));
  return `
      <p class="sutil pequeno">${t.kb.toLocaleString('pt-BR')} KB na nuvem de ${t.limiteKb.toLocaleString('pt-BR')} KB (${pct(t.fracao)}), o limite de cada aluno na nuvem.</p>
      <div class="barra${t.aviso ? ' cheia' : ''}" aria-hidden="true"><span style="width:${largura}%"></span></div>
      ${t.aviso ? `<p class="aviso-ajustes pequeno mt-2"><strong>Passou de 70% do limite.</strong> Exporte um backup. As análises de cada ano vão para o arquivo anual em 1º de abril do ano seguinte e liberam espaço; se chegar a 100%, a nuvem para de receber as mudanças (este aparelho continua salvando).</p>` : ''}`;
}
const tamanhoNaNuvem = async () => E.medirTamanho(E.obter(), await empacotar(E.obter()));

/** Ajustes → Backup, tamanho do progresso e "Sobre o app" (itens 20, 21 e 23). */
function backupHtml(usuario) {
  const desf = E.importacaoDesfazivel();
  const anos = E.anosArquivados();
  const nErros = errosRegistrados().length;
  return `
      <h4 class="titulo-grafico">Backup</h4>
      <p class="sutil pequeno">${usuario ? 'Com o login, o progresso fica neste aparelho e na nuvem. O backup é uma cópia extra.' : 'Sem login, o progresso fica só neste navegador. Exporte um backup de vez em quando.'}</p>
      <p class="sutil pequeno"><strong>Importar volta o progresso ao ponto do backup.</strong> Ele substitui o que está neste aparelho${usuario ? ', na nuvem e nos outros aparelhos conectados (quando sincronizarem)' : ''}, sem juntar: o que foi registrado depois do backup deixa de existir. Antes de importar, o app guarda uma cópia do progresso atual neste aparelho, e o botão "Desfazer importação" fica aqui por 7 dias.</p>
      <div class="grade-2">
        <button type="button" class="botao discreto" data-exportar>Exportar backup</button>
        <label class="botao discreto" for="arquivo-backup">Importar backup</label>
      </div>
      <input id="arquivo-backup" type="file" accept="application/json,.json" class="visual-oculto">
      ${desf ? `
      <div class="aviso-ajustes mt-2">
        <p class="pequeno">Backup importado em ${dataCurta(diaDe(desf.em))} às ${horaCurta(desf.em)}. "Desfazer" volta ao progresso de antes da importação${usuario ? ', também na nuvem' : ''} (até ${dataCurta(diaDe(new Date(new Date(desf.em).getTime() + E.DIAS_DESFAZER * 86400000).toISOString()))}).</p>
        <button type="button" class="botao discreto largo" data-desfazer>Desfazer importação</button>
      </div>` : ''}

      <h4 class="titulo-grafico">Tamanho do progresso</h4>
      <div data-tamanho>${tamanhoHtml(E.medirTamanho())}</div>
      <p class="sutil pequeno mt-2">${anos.length ? `Anos arquivados: ${anos.join(', ')}. Aqui fica o resumo (dias, sequência, conquistas e revisões continuam iguais); cada análise fica no arquivo anual e vai junto no backup.` : 'As análises de cada ano vão para o arquivo anual em 1º de abril do ano seguinte; aqui fica só o resumo.'}</p>

      <h4 class="titulo-grafico">Sobre o app</h4>
      <p class="sutil pequeno" data-versoes>App <span data-versao-app>…</span> · base ${esc(base.versao || '?')} · progresso v${E.obter().versao ?? E.VERSAO_ESTADO} · ${nErros === 1 ? '1 erro registrado' : `${nErros} erros registrados`}</p>
      <p class="sutil pequeno">Se algo der errado, toque em "Copiar relatório" e cole na conversa com quem cuida do app. Ele leva as versões e os últimos erros deste aparelho, nada do seu progresso, e não é enviado sozinho para lugar nenhum.</p>
      <button type="button" class="botao discreto largo" data-relatorio>Copiar relatório</button>`;
}

/** Cartão "Meu jogo": perfil declarado + placar dos rolas, em linguagem de treinador. */
function meuJogoHtml() {
  const j = E.meuJogo();
  const perfil = E.obter().perfil;
  const ROT = E.RESULTADOS_ROLA;
  const comInicio = j.inicio.baixo + j.inicio.cima + j.inicio.pe;
  const evid = [];
  if (comInicio) {
    const partes = [['baixo', 'por baixo'], ['cima', 'por cima'], ['pe', 'em pé']].filter(([k]) => j.inicio[k]).sort((a, b) => j.inicio[b[0]] - j.inicio[a[0]])
      .map(([k, r]) => `${j.inicio[k]} ${j.inicio[k] === 1 ? 'começou' : 'começaram'} ${r}`);
    evid.push(`Dos ${j.n} rola${j.n > 1 ? 's' : ''} com placar, ${lista(partes)}.`);
  } else if (j.n) evid.push(`${j.n} rola${j.n > 1 ? 's' : ''} com placar, sem o começo marcado.`);
  const top = Object.entries(j.eu).filter(([, n]) => n).sort((a, b) => b[1] - a[1]).slice(0, 3);
  if (top.length) evid.push(`No que deu certo: ${lista(top.map(([r, n]) => `${ROT[r].eu.toLowerCase()} ${vezes(n)}`))}.`);
  if (!j.preliminar && j.declarado && j.calculado && j.declarado !== j.calculado) evid.push(`Você se declarou ${E.ESTILOS[j.declarado].toLowerCase()}, mas o placar mostra outro jogo.`);
  const frase = j.tipo ? `Hoje seu jogo é <strong>${TIPO_JOGO[j.tipo]}</strong>.` : 'Ainda não dá para dizer qual é o seu jogo.';
  const nota = j.preliminar
    ? `Leitura preliminar: ${j.n} de ${E.JOGO_PRELIMINAR} rolas com placar${j.origem === 'declarado' ? '; por enquanto vale o estilo que você declarou' : ''}.`
    : `Leitura pelos ${j.n} rolas com placar.`;
  const sofriTop = Object.entries(j.sofri).filter(([, n]) => n).sort((a, b) => b[1] - a[1]).slice(0, 2);
  return `
    <section class="cartao meu-jogo" aria-labelledby="t-jogo">
      <div class="cartao-cabeca"><h3 id="t-jogo">Meu jogo</h3>${j.preliminar ? '<span class="selo">Preliminar</span>' : ''}</div>
      <p class="jogo-frase">${frase}</p>
      ${evid.map((x) => `<p class="sem-margem">${esc(x)}</p>`).join('')}
      <p class="apoio mt-2">${esc(nota)}${!j.n ? ' Marque o placar do rola no registro de treino.' : ''}${!perfil.estilo ? ' Declare seu estilo em Ajustes.' : ''}</p>
      <h4>Entram no seu jogo</h4>
      ${j.entram.length ? `<ul class="lista-jogo">${j.entram.map((c) => `<li>${linkTec(c.id)}<span class="apoio">${c.tipo === 'familia' ? 'mesma família de' : 'continua de'} ${esc(tecnica(c.de)?.nome ?? '')}</span></li>`).join('')}</ul>`
        : '<p class="apoio">Marque a técnica no que deu certo ou escolha suas guardas preferidas para ver o que encaixa.</p>'}
      <h4>Complicam seu jogo</h4>
      ${j.complicam.length ? `<ul class="lista-jogo">${j.complicam.map((c) => `<li><span><strong>${esc(tecnica(c.id)?.nome ?? c.id)}</strong> · ${vezes(c.vezes)}</span>
          <span class="apoio">${c.defesas.length ? `Defesa: ${c.defesas.map(linkTec).join(', ')}` : 'Defesa em breve na base'}</span></li>`).join('')}</ul>`
        : sofriTop.length ? `<p class="sem-margem">Mais frequente em "Fizeram comigo": ${esc(lista(sofriTop.map(([r, n]) => `${ROT[r].sofri.toLowerCase()} ${vezes(n)}`)))}.</p><p class="apoio">Marque a técnica para o app achar a defesa.</p>`
          : '<p class="apoio">Nada marcado em "Fizeram comigo" ainda.</p>'}
      <a class="botao texto" href="#/progresso#ajustes">Ajustar perfil</a>
    </section>`;
}

function perfilHtml(perfil) {
  const chips = (campo, opcoes) => Object.entries(opcoes).map(([v, r]) => `<button type="button" class="chip" data-perfil="${campo}" data-v="${v}" aria-pressed="${perfil[campo] === v}">${r}</button>`).join('');
  return `
      <h4 class="titulo-grafico">Perfil de jogo</h4>
      <p class="apoio sem-margem">Usado no cartão "Meu jogo". Toque de novo para desmarcar.</p>
      <fieldset><legend>Faixa</legend><div class="chips">${chips('faixa', E.FAIXAS)}</div></fieldset>
      <fieldset><legend>Estilo declarado</legend><div class="chips">${chips('estilo', E.ESTILOS)}</div></fieldset>
      <fieldset><legend>Guardas preferidas <span class="sutil pequeno dica-legenda">(uma ou mais)</span></legend><div class="chips">
        ${E.guardasDaBase().map((g) => `<button type="button" class="chip" data-guarda="${esc(g)}" aria-pressed="${perfil.guardas.includes(g)}">${esc(g)}</button>`).join('')}
      </div></fieldset>`;
}

function painelFinais() {
  const { eu, sofri } = E.finalizacoes();
  const coluna = ({ total, golpes, posicoes }, titulo, defesa) => `
    <h4>${titulo} · ${total}</h4>
    ${posicoes.length ? `<p class="apoio">${posicoes.map(([nome, n]) => esc(nome) + ' × ' + n).join(' · ')}</p>` : ''}
    <ul class="lista-jogo">${golpes.map(([id, n]) => {
      const links = defesa && id ? E.defesasDe(id).map(linkTec) : [];
      return `<li><span>${id ? linkTec(id) : 'Golpe não informado'} · ${vezes(n)}</span>
        ${defesa && id ? `<span class="apoio">${links.length ? 'Treine a defesa · ' + links.join(', ') : linksGuiasDefesa(id) ? 'Leia a defesa · ' + linksGuiasDefesa(id) : 'Sem defesa vinculada. Consulte seu professor.'}</span>` : ''}</li>`;
    }).join('')}</ul>`;
  return `<section class="cartao meu-jogo" aria-labelledby="t-finais">
    <h3 id="t-finais">Finalizações</h3>
    ${eu.total + sofri.total ? coluna(eu, 'Apliquei', false) + coluna(sofri, 'Sofri', true) +
      '<p class="apoio">Frequência em todos os treinos registrados. As tentativas sem finalização não entram na conta.</p>'
      : '<p class="apoio">Marque Rola no treino de hoje e registre as finalizações para ver seus golpes mais usados e as defesas para treinar.</p>'}
  </section>`;
}

function placarTreino() {
  const dias = E.sequenciaDias();
  const semana = E.resumoSemana();
  const meta = E.metaAnalisesDoDia();
  const feitas = E.analisesFeitasNoDia();
  const rotulos = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  return `<section id="ritmo" class="placar-treino" aria-labelledby="titulo-placar">
    <h3 id="titulo-placar">Seu ritmo</h3>
    <div class="linha"><strong class="num num-gg">${dias.atual}</strong>
      <div><b>${dias.atual === 1 ? 'dia seguido' : 'dias seguidos'}</b><br>Recorde de ${dias.recorde} ${dias.recorde === 1 ? 'dia' : 'dias'}</div></div>
    <ol aria-label="Últimos sete dias">${dias.semana.map((d,i) => `<li class="${d.feito ? 'contou' : ''}">
      ${i === 6 ? 'Hoje' : rotulos[new Date(d.data+'T12:00').getDay()]}
      <span>${d.feito ? '<span aria-hidden="true">✓</span>' : Number(d.data.slice(-2))}<span class="visual-oculto">${d.feito ? 'Contou' : 'Ainda sem meta cumprida'}</span></span>
    </li>`).join('')}</ol>
    <p>${dias.hojeFeito ? 'Hoje já conta para a sequência.' : `Registre um treino ou complete ${meta-feitas} ${meta-feitas === 1 ? 'análise' : 'análises'} para hoje contar.`}</p>
    <div class="grade-2">
      <div><strong>${feitas} / ${meta}</strong>análises hoje</div>
      <div><strong>${semana.treinos} / ${semana.metaTreinos}</strong>treinos na semana</div>
    </div>
  </section>`;
}

/** Recado curto que leva ao Prato, o app de nutrição que mora em /prato/ (ADR 014). */
const recadoPrato = () => `<aside class="recado-prato" aria-label="Prato, app de alimentação">
      <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48" fill="#FFFFFF"/><g stroke="#FFFFFF" stroke-width="3"><path d="M50 50V14a36 36 0 0 1 31.200 54z" fill="#B01E63"/><path d="M50 50l31.200 18a36 36 0 0 1-62.400 0z" fill="#D79E0B"/><path d="M50 50L18.800 68A36 36 0 0 1 50 14z" fill="#4A5FC1"/></g><circle cx="50" cy="50" r="13" fill="#FFFFFF"/></svg>
      <p>O próximo rola começa no prato.</p>
      <a class="botao" href="prato/#/hoje">Bora comer bem ${ICONES.seta}</a>
      <a class="recado-jornada" href="jornada/#/hoje">Ver treino e comida juntos</a>
    </aside>`;

export function renderProgresso(el, irPara) {
  const est = E.obter();
  const pr = E.prontidaoExame();
  const dom = E.dominioPorBloco();
  const evo = E.resumoEvolucao();
  const mod = E.resumoModalidades();
  const fmtHoras = (h) => `${(+h.toFixed(1)).toLocaleString('pt-BR')} h`;
  const usuario = S.usuarioAtual();
  const series = E.seriesSemanais(12);
  const rotSem = series.map((s) => dataCurta(s.seg));
  const conquistas = E.definicoesConquistas();
  const ganhas = conquistas.filter((c) => est.conquistas[c.id]).length;
  const { metaTreinos, metaEstudos, tema } = est.config;
  const jogo = conquistas.filter(c => c.grupo === 'jogo');
  const outras = conquistas.filter(c => c.grupo !== 'dominio' && c.grupo !== 'bloco' && c.grupo !== 'jogo');
  // Conquista de bloco: um patch por bloco com as 3 fitas (Estudou → Levou ao tatame → Dominou).
  const NOMES_ETAPA = ['Estudou', 'Levou ao tatame', 'Dominou'];
  const patchBloco = (b) => {
    const etapas = conquistas.filter((c) => c.bloco === b.id).sort((x, y) => x.etapa - y.etapa);
    const feitas = etapas.map((c) => !!est.conquistas[c.id]);
    const n = feitas.filter(Boolean).length;
    const e = E.etapasBloco(b.id);
    const detalhe = [`${e.aprovadas}/${e.total} aprovadas`, `${Math.min(e.tentadas, e.metaTatame)}/${e.metaTatame} tentada${e.metaTatame > 1 ? 's' : ''} no rola`, `${e.dominadas}/${e.total} dominadas`];
    return `<div class="conquista bloco ${n ? 'ganha' : ''}${feitas[2] ? ' completa' : ''}">
      <div class="c-nome">${esc(b.nome)}</div>
      ${pontaHtml({ estados: feitas.map((f) => (f ? 'c' : '')), dominada: feitas[2], tamanho: 'm', rotulo: `${b.nome}: ${n} de 3 etapas` })}
      <ul class="fitas">${etapas.map((c, i) => `<li class="${feitas[i] ? 'feita' : ''}">${feitas[i] ? ICONES.check : '<span class="fita-vazia" aria-hidden="true"></span>'}
        <span><span class="visual-oculto">${feitas[i] ? 'Feita: ' : 'Falta: '}</span>${NOMES_ETAPA[i]}<span class="c-desc">${feitas[i] ? dataCurta(est.conquistas[c.id]) : detalhe[i]}</span></span></li>`).join('')}</ul>
    </div>`;
  };

  el.innerHTML = `
    <h2 class="titulo-tela">Progresso</h2>
    <p class="subtitulo">Cada treino conta.</p>
    <nav class="atalhos-jogo" aria-label="Seções de progresso">
      <button type="button" aria-controls="resumo">Resumo</button>
      <button type="button" aria-controls="meu-jogo">Meu jogo</button>
      <button type="button" aria-controls="jogo-medalhas">Conquistas</button>
      <button type="button" aria-controls="ajustes">Ajustes</button>
    </nav>
    ${recadoPrato()}
    <div id="resumo">
    ${placarTreino()}
    ${painelMensal(est, hoje())}
    <section class="cartao" id="jogo-dna" aria-labelledby="t-dna" data-dna></section>
    ${faixasHtml(est, base.tecnicas, conquistas, true)}

    <section class="cartao" aria-labelledby="t-exame">
      <div class="cartao-cabeca"><h3 id="t-exame">Prontidão para o exame</h3><span class="selo ${pr.pronto ? 'certo' : 'sol'}">${pr.pronto ? 'Pronto pela regra do roteiro' : 'Em preparação'}</span></div>
      <div class="meta-numeros">
        <div class="meta-item"><div class="meta-valor">${pr.perguntas ? pct(pr.acerto) : '—'}</div><div class="sutil pequeno">acerto geral (meta 85%)</div>
          <div class="barra" aria-hidden="true"><span style="width:${Math.min(100, (pr.acerto / E.META_EXAME) * 100)}%"></span></div></div>
        <div class="meta-item"><div class="meta-valor">${pr.obrigatorias.length - pr.faltam.length} de ${pr.obrigatorias.length}</div><div class="sutil pequeno">obrigatórias dominadas</div>
          ${pontaHtml({ graus: pr.obrigatorias.length - pr.faltam.length, total: pr.obrigatorias.length, rotulo: `${pr.obrigatorias.length - pr.faltam.length} de ${pr.obrigatorias.length} obrigatórias dominadas` })}</div>
      </div>
      ${pr.pronto ? '<p class="mt-3">Você atingiu a regra do roteiro. O professor decide a data do exame.</p>' : `
        <h4 class="mt-4">O que falta</h4>
        <ul class="lista-simples">
          ${!pr.perguntas || pr.acerto < E.META_EXAME ? `<li>Subir o acerto geral para 85%${pr.perguntas ? ` (hoje ${pct(pr.acerto)})` : ''}.</li>` : ''}
          ${pr.faltam.map((t) => `<li>Dominar <a href="#/tecnica/${t.id}">${esc(t.nome)}</a> (${E.progresso(t.id).revisao ? `revisão ${E.progresso(t.id).revisao.etapa} de 3` : E.estudada(t.id) ? 'estudada' : 'não estudada'})</li>`).join('')}
        </ul>`}
      <p class="sutil pequeno mt-2">${pr.estudadas} de ${pr.total} técnicas do exame já estudadas. A fase de evolução não entra nesta conta.</p>
      <a class="botao discreto mt-2" href="#/planejamento/exame">Plano até o exame</a>
      <a class="botao discreto mt-2" href="#/simulado">Exame simulado</a>
    </section>



    <section class="cartao" aria-labelledby="t-evo">
      <div class="cartao-cabeca"><h3 id="t-evo">Evolução além do exame</h3><span class="nivel" data-n="5">${evo.dominadas} dominadas</span></div>
      <div class="meta-numeros">
        <div class="meta-item"><div class="meta-valor">${evo.estudadas} de ${evo.total}</div><div class="sutil pequeno">técnicas avançadas estudadas</div>
          <div class="barra" aria-hidden="true"><span style="width:${(evo.estudadas / evo.total) * 100}%"></span></div></div>
        <div class="meta-item"><div class="meta-valor">${evo.dominadas} de ${evo.total}</div><div class="sutil pequeno">técnicas avançadas dominadas</div>
          <div class="barra" aria-hidden="true"><span style="width:${(evo.dominadas / evo.total) * 100}%"></span></div></div>
      </div>
      <p class="sutil pequeno mt-2">Guardas modernas, raspagens e passagens avançadas, chaves de perna, costas e finalizações avançadas. Cada técnica mostra a base do exame que ela pressupõe.</p>
    </section>

    <section class="cartao" aria-labelledby="t-mod">
      <h3 id="t-mod">Kimono e sem kimono</h3>
      <div class="meta-numeros">
        <div class="meta-item"><div class="meta-valor">${mod.treinos.gi.n}</div><div class="sutil pequeno">treinos com kimono · ${fmtHoras(mod.treinos.gi.horas)}</div></div>
        <div class="meta-item"><div class="meta-valor">${mod.treinos.nogi.n}</div><div class="sutil pequeno">treinos sem kimono · ${fmtHoras(mod.treinos.nogi.horas)}</div></div>
      </div>
      ${[['gi', 'Técnicas de kimono'], ['nogi', 'Técnicas de sem kimono'], ['ambos', 'Servem para os dois']].map(([k, r]) => {
        const d = mod.tecnicas[k];
        return `<div class="dominio-linha">
          <div class="linha"><strong>${r}</strong><span class="espaco"></span><span class="sutil pequeno">${d.total} técnicas</span></div>
          <div class="barra mt-2" aria-hidden="true"><span style="width:${(d.estudadas / d.total) * 100}%"></span></div>
          <div class="dominio-numeros"><div><strong>${pct(d.estudadas / d.total)}</strong>estudadas</div><div><strong>${pct(d.acerto)}</strong>de acerto</div><div><strong>${d.dominadas}/${d.total}</strong>dominadas</div></div>
        </div>`;
      }).join('')}
      <p class="sutil pequeno mt-2">No registro do treino você marca com ou sem kimono. Em Estudar, o foco filtra os sorteios e a biblioteca.</p>
    </section>

    <section class="cartao inteira" aria-labelledby="t-dom">
      <h3 id="t-dom">Mapa de domínio por bloco</h3>
      <div class="fases-dominio">${base.fases.map((f) => {
        const blocos = dom.filter((d) => d.bloco.fase === f.id), soma = (k) => blocos.reduce((s, d) => s + d[k], 0);
        return `<details ${f.id === 'exame' ? 'open' : ''}><summary>${esc(f.nome)}<span class="sutil">${soma('estudadas')} de ${soma('total')} estudadas</span></summary>
          <div class="grade-blocos">${blocos.map((d) => `<a class="dominio-bloco" href="#/trilha/blo-${d.bloco.id}"><strong>${d.bloco.id}. ${esc(d.bloco.nome)}</strong><span class="feito">${d.estudadas}/${d.total}</span>
            <span class="barra" aria-hidden="true"><span style="width:${(d.estudadas / d.total) * 100}%"></span></span>
            <span class="apoio">${d.dominadas} ${d.dominadas === 1 ? 'dominada' : 'dominadas'} · ${d.acerto == null ? 'sem quiz ainda' : `${pct(d.acerto)} de acerto`}</span></a>`).join('')}</div></details>`;
      }).join('')}</div>
    </section>

    <section class="cartao inteira graficos" aria-labelledby="t-conh">
      <h3 id="t-conh">Conhecimento ao longo do tempo</h3>
      <div class="grafico-celula"><h4 class="titulo-grafico">Acerto por semana</h4><div data-g="acerto"></div></div>
      <div class="grafico-celula"><h4 class="titulo-grafico">Posições dominadas (acumulado)</h4><div data-g="dominadas"></div></div>
    </section>

    <section class="cartao inteira graficos" aria-labelledby="t-fis">
      <h3 id="t-fis">Dados físicos <span class="sutil pequeno dica-legenda">(opcionais, só para ter uma ideia)</span></h3>
      <div class="grafico-celula"><h4 class="titulo-grafico">Treinos por semana</h4><div data-g="treinos"></div></div>
      <div class="grafico-celula"><h4 class="titulo-grafico">Horas de tatame por semana</h4><div data-g="horas"></div></div>
      <div class="grafico-celula"><h4 class="titulo-grafico">Sessões de mobilidade por semana</h4><div data-g="mobilidade"></div></div>
      <div class="grafico-celula"><h4 class="titulo-grafico">Peso</h4><div data-g="peso"></div></div>
      <form class="linha mt-2" data-peso>
        <label class="visual-oculto" for="peso-kg">Peso de hoje em kg</label>
        <input id="peso-kg" type="number" inputmode="decimal" step="0.1" min="20" max="250" placeholder="Peso de hoje (kg)" class="campo-flex">
        <button class="botao" type="submit">Salvar peso</button>
      </form>
    </section>

    </div>
    <div id="meu-jogo">
    <section class="cartao" aria-labelledby="t-criador" data-criador></section>
    <nav class="treinador-links" aria-label="Aprofundar meu jogo">
      <a href="#/professor/lacunas">Minhas lacunas técnicas</a>
      <a href="#/arvore">Árvore de decisões</a>
      <a href="#/laboratorio">Laboratório de posições</a>
    </nav>
    ${meuJogoHtml()}
    <nav class="atalhos-jogo" aria-label="Atalhos do jogo">
      <button type="button" data-saltar="jogo-padroes">Parceiros e padrões</button>
      <button type="button" data-saltar="jogo-mapa">Mapa de jogo</button>
      <button type="button" data-saltar="jogo-saber">Mapa de conhecimento</button>
    </nav>
    <div data-rolas></div>
    <div id="jogo-padroes" data-padroes></div>
    <section id="jogo-mapa" class="cartao mapa-jogo" aria-labelledby="t-mapa-jogo" data-mapa-jogo></section>
    <section class="cartao" aria-labelledby="t-revisar-rola" data-revisao-rola></section>
    ${painelFinais()}
    <section id="jogo-saber" class="cartao mapa-saber" aria-labelledby="t-mapa-saber" data-mapa-saber></section>

    </div>
    <section class="cartao" id="jogo-medalhas" aria-labelledby="t-conq">
      <div class="cartao-cabeca"><h3 id="t-conq">Conquistas</h3><span class="sutil">${ganhas} de ${conquistas.length}</span></div>
      ${faixasHtml(est, base.tecnicas, conquistas)}
      <h4 class="titulo-grafico">No tatame e no simulador</h4>
      <p class="apoio">Marque as ações em Rolas e tentativas. Identifique a técnica para acompanhar variedade e retomadas. Respeite o sinal de desistência e encerre o movimento imediatamente.</p>
      <div class="conquistas">${jogo.map(c => {
        const ganha = est.conquistas[c.id];
        const valor = ganha ? c.meta : Math.min(c.atual, c.meta);
        return `<div class="conquista marco-jogo ${ganha ? 'ganha' : ''}">
          <div class="c-nome">${ganha ? ICONES.check : ''}${esc(c.nome)}</div>
          <div class="c-desc">${esc(c.descricao)}</div>
          <div class="c-progresso"><div class="barra" aria-hidden="true"><span style="width:${100 * valor / c.meta}%"></span></div>
          <span>${ganha ? 'Conquistada em ' + dataCurta(ganha) : valor + ' de ' + c.meta}</span></div>
        </div>`;
      }).join('')}</div>
      <a href="#/simulador" class="botao discreto largo mt-3">Treinar decisões</a>
      <h4 class="titulo-grafico">Frequência e estudo</h4>
      <div class="conquistas">${outras.map((c) => `
        <div class="conquista ${est.conquistas[c.id] ? 'ganha' : ''}"><div class="c-nome">${esc(c.nome)}</div><div class="c-desc">${esc(c.descricao)}${est.conquistas[c.id] ? ` · ${dataCurta(est.conquistas[c.id])}` : ''}</div></div>`).join('')}</div>
      <h4 class="titulo-grafico">Blocos: estudou, levou ao tatame, dominou</h4>
      <p class="apoio">Levou ao tatame = técnicas do bloco que você marcou como testadas no registro do treino (3 por bloco; 1 em Defesa pessoal e Quedas).</p>
      <div class="fases-dominio">${base.fases.map((f) => `<details ${f.id === 'exame' ? 'open' : ''}><summary>${esc(f.nome)}</summary><div class="conquistas blocos">${base.blocos.filter((b) => b.fase === f.id).map(patchBloco).join('')}</div></details>`).join('')}</div>
    </section>

    <section class="cartao" id="ajustes" aria-labelledby="t-aj">
      <h3 id="t-aj">Ajustes</h3>
      <fieldset><legend>Meta semanal de treinos</legend>
        <div class="linha"><button type="button" class="icone-botao" data-meta="metaTreinos" data-d="-1" aria-label="Menos treinos">−</button>
          <span class="meta-valor valor-ajuste">${metaTreinos}</span>
          <button type="button" class="icone-botao" data-meta="metaTreinos" data-d="1" aria-label="Mais treinos">+</button><span class="sutil">treinos por semana</span></div></fieldset>
      <fieldset><legend>Meta semanal de estudo</legend>
        <div class="linha"><button type="button" class="icone-botao" data-meta="metaEstudos" data-d="-1" aria-label="Menos dias de estudo">−</button>
          <span class="meta-valor valor-ajuste">${metaEstudos}</span>
          <button type="button" class="icone-botao" data-meta="metaEstudos" data-d="1" aria-label="Mais dias de estudo">+</button><span class="sutil">dias de estudo por semana</span></div></fieldset>
      <fieldset><legend>Meta semanal de mobilidade</legend>
        <div class="linha"><button type="button" class="icone-botao" data-meta="metaMobilidade" data-d="-1" aria-label="Menos sessões de mobilidade">−</button>
          <span class="meta-valor valor-ajuste">${est.config.metaMobilidade}</span>
          <button type="button" class="icone-botao" data-meta="metaMobilidade" data-d="1" aria-label="Mais sessões de mobilidade">+</button><span class="sutil">sessões por semana (0 desliga; o ideal é 1 a 2)</span></div></fieldset>

      ${perfilHtml(est.perfil)}

      <h4 class="titulo-grafico" id="conta">Conta e progresso na nuvem</h4>
      ${!S.configurada() ? `
        <p class="sutil pequeno">O login ainda não está ligado: falta colar a configuração do projeto Firebase no arquivo <code>js/firebase-config.js</code>. Até lá o progresso fica só neste navegador.</p>`
      : usuario ? `
        <p class="mt-1">Conectado como <strong>${esc(usuario.nome ?? usuario.email ?? '')}</strong>${usuario.email ? ` <span class="sutil">(${esc(usuario.email)})</span>` : ''}.</p>
        <p class="sutil pequeno" data-sync-texto>${esc(S.textoSituacao())}</p>
        <div class="grade-2"><button type="button" class="botao discreto" data-sync-agora>Salvar agora</button><button type="button" class="botao discreto" data-sair>Sair desta conta</button></div>`
      : `
        <p class="sutil pequeno">Entre com a sua conta Google em cada aparelho (celular e computador) e todo o progresso fica salvo na nuvem e aparece em todos. O que já está neste aparelho é juntado ao da nuvem no primeiro login, sem perder nada.</p>
        <button type="button" class="botao largo" data-entrar>Entrar com Google</button>`}
      <div data-lembrete></div>
      <fieldset><legend>Tema</legend><div class="chips">
        ${[['auto', 'Automático'], ['claro', 'Claro'], ['escuro', 'Escuro']].map(([v, r]) => `<button type="button" class="chip" data-tema="${v}" aria-pressed="${tema === v}">${r}</button>`).join('')}
      </div></fieldset>
${backupHtml(usuario)}
      <h4 class="titulo-grafico">Trechos marcados</h4>
      <p class="sutil pequeno">${E.totalTrechos() ? `${E.totalTrechos()} trecho(s) marcado(s) no player.` : 'Nenhum trecho marcado ainda: na página da técnica, toque em "Marcar trecho" embaixo do vídeo.'} O arquivo leva os trechos para a base de técnicas, que é pública. Suas notas não vão junto.</p>
      <button type="button" class="botao discreto largo" data-exportar-trechos>Exportar trechos marcados</button>
      <p class="sutil pequeno mt-4">Biblioteca com ${base.guias.length} guias e ${base.tecnicas.length} técnicas com quiz (${pr.total} do exame, ${base.fases.filter((f) => f.id !== 'exame').map((f) => `${tecnicasDaFase(f.id).length} de ${esc(f.nome)}`).join(', ')}; ${mod.tecnicas.gi.total} dependem do kimono, ${mod.tecnicas.nogi.total} são de sem kimono e ${mod.tecnicas.ambos.total} servem para os dois), versão ${esc(base.versao)}. Vídeos tocam dentro do app pelo player do YouTube.</p>
    </section>`;

  // Mantém formulários e o vídeo local montados ao trocar de seção.
  const abas = [...el.querySelectorAll('.atalhos-jogo button[aria-controls]')];
  function mostrarSecao(ativa) {
    for (const aba of abas) {
      const painel = el.querySelector('#' + aba.getAttribute('aria-controls'));
      aba.setAttribute('aria-pressed', String(aba === ativa));
      painel.hidden = aba !== ativa;
      if (painel.hidden) painel.querySelectorAll('video').forEach(v => v.pause());
    }
  }
  const destino = location.hash.split('#')[2];
  mostrarSecao(abas.find(a => a.getAttribute('aria-controls') === destino) ?? abas[0]);
  for (const aba of abas) aba.onclick = () => {
    mostrarSecao(aba);
    const id = aba.getAttribute('aria-controls');
    history.replaceState(history.state, '', '#/progresso' + (id === 'resumo' ? '' : '#' + id));
  };
  const dna = el.querySelector('[data-dna]');
  montarDNA(dna);
  dna.querySelector('[data-registrar]').onclick = () => abrirTreino(hoje(), null, () => renderProgresso(el, irPara));
  dna.querySelector('[data-abrir-jogo]').onclick = () => {
    abas[1].click();
    el.querySelector('#jogo-saber').scrollIntoView({ block: 'start' });
    el.querySelector('#jogo-saber').tabIndex = -1;
    el.querySelector('#jogo-saber').focus({ preventScroll: true });
  };
  montarPadroes(el.querySelector('[data-padroes]'));
  for (const b of el.querySelectorAll('[data-saltar]')) {
    b.onclick = () => {
      const alvo = el.querySelector('#' + b.dataset.saltar);
      alvo.tabIndex = -1;
      alvo.focus({ preventScroll: true });
      alvo.scrollIntoView({ block: 'start' });
    };
  }
  montarLembrete(el.querySelector('[data-lembrete]'));
  montarCriador(el.querySelector('[data-criador]'));
  montarRolas(el.querySelector('[data-rolas]'));
  montarMapaJogo(el.querySelector('[data-mapa-jogo]'));
  montarRevisaoRola(el.querySelector('[data-revisao-rola]'));
  montarMapaConhecimento(el.querySelector('[data-mapa-saber]'));
  const fmtPct = (v) => `${Math.round(v * 100)}%`;
  desenharGrafico(el.querySelector('[data-g="acerto"]'), { titulo: 'Acerto por semana', colunaValor: 'Acerto', tipo: 'linha', rotulos: rotSem, valores: series.map((s) => s.acerto), formato: fmtPct, max: 1 });
  desenharGrafico(el.querySelector('[data-g="dominadas"]'), { titulo: 'Posições dominadas', colunaValor: 'Dominadas', tipo: 'linha', rotulos: rotSem, valores: series.map((s) => s.dominadas), formato: (v) => String(Math.round(v)) });
  desenharGrafico(el.querySelector('[data-g="treinos"]'), { titulo: 'Treinos por semana', colunaValor: 'Treinos', tipo: 'barra', rotulos: rotSem, valores: series.map((s) => s.treinos), formato: (v) => String(Math.round(v)) });
  desenharGrafico(el.querySelector('[data-g="horas"]'), { titulo: 'Horas de tatame por semana', colunaValor: 'Horas', tipo: 'barra', rotulos: rotSem, valores: series.map((s) => s.horas), formato: (v) => `${(+v.toFixed(1)).toLocaleString('pt-BR')} h` });
  desenharGrafico(el.querySelector('[data-g="mobilidade"]'), { titulo: 'Sessões de mobilidade por semana', colunaValor: 'Sessões', tipo: 'barra', rotulos: rotSem, valores: series.map((s) => s.mobilidade), formato: (v) => String(Math.round(v)) });
  const pesos = est.pesos.slice(-20);
  desenharGrafico(el.querySelector('[data-g="peso"]'), { titulo: 'Peso', colunaValor: 'Peso', tipo: 'linha', rotulos: pesos.map((p) => dataCurta(p.data)), valores: pesos.map((p) => p.kg), formato: (v) => `${(+v.toFixed(1)).toLocaleString('pt-BR')} kg`, max: pesos.length ? Math.ceil(Math.max(...pesos.map((p) => p.kg)) / 10) * 10 + 10 : undefined });

  el.querySelector('[data-peso]').addEventListener('submit', (e) => {
    e.preventDefault();
    const kg = parseFloat(el.querySelector('#peso-kg').value.replace(',', '.'));
    if (!(kg > 20 && kg < 250)) { toast('Digite um peso entre 20 e 250 kg.'); return; }
    E.adicionarPeso(hoje(), kg);
    renderProgresso(el, irPara);
  });
  el.querySelectorAll('[data-meta]').forEach((b) => b.addEventListener('click', () => {
    const campo = b.dataset.meta;
    const [min, max] = campo === 'metaMobilidade' ? [0, 3] : [1, 7];
    const v = Math.max(min, Math.min(max, est.config[campo] + Number(b.dataset.d)));
    E.definirConfig({ [campo]: v });
    renderProgresso(el, irPara);
    el.querySelector(`[data-meta="${campo}"][data-d="${b.dataset.d}"]`).focus();
  }));
  el.querySelectorAll('[data-perfil]').forEach((b) => b.addEventListener('click', () => {
    const { perfil: campo, v } = b.dataset;
    E.definirPerfil({ [campo]: est.perfil[campo] === v ? '' : v });
    renderProgresso(el, irPara);
    el.querySelector(`[data-perfil="${campo}"][data-v="${v}"]`)?.focus();
  }));
  el.querySelectorAll('[data-guarda]').forEach((b) => b.addEventListener('click', () => {
    const g = b.dataset.guarda;
    const atuais = E.obter().perfil.guardas;
    E.definirPerfil({ guardas: atuais.includes(g) ? atuais.filter((x) => x !== g) : [...atuais, g] });
    renderProgresso(el, irPara);
    [...el.querySelectorAll('[data-guarda]')].find((x) => x.dataset.guarda === g)?.focus();
  }));
  el.querySelectorAll('[data-tema]').forEach((b) => b.addEventListener('click', () => {
    E.definirConfig({ tema: b.dataset.tema });
    aplicarTema(b.dataset.tema);
    renderProgresso(el, irPara);
  }));
  el.querySelector('[data-entrar]')?.addEventListener('click', async (e) => {
    const botao = e.currentTarget;
    botao.disabled = true;
    botao.textContent = 'Entrando…';
    try {
      await S.entrar();
    } catch (err) {
      toast(err.message);
      botao.disabled = false;
      botao.textContent = 'Entrar com Google';
    }
  });
  el.querySelector('[data-sync-agora]')?.addEventListener('click', async () => {
    await S.sincronizar();
    toast(S.textoSituacao());
  });
  el.querySelector('[data-sair]')?.addEventListener('click', async () => {
    // O aviso do dia depende da conta: sem ela, ele tocaria mesmo com a meta feita.
    const tinha = horario();
    if (tinha) await desligarLembrete().catch(() => {});
    await S.sair();
    toast('Você saiu. O progresso continua salvo neste aparelho e na nuvem.' + (tinha ? ' O lembrete deste aparelho foi desligado.' : ''));
  });
  tamanhoNaNuvem().then((t) => { const d = el.querySelector('[data-tamanho]'); if (d) d.innerHTML = tamanhoHtml(t); }).catch((e) => registrarErro(e, 'medir tamanho'));
  versaoDoApp().then((v) => { const s = el.querySelector('[data-versao-app]'); if (s) s.textContent = v; });
  el.querySelector('[data-relatorio]').addEventListener('click', async () => {
    const texto = await relatorio();
    try {
      await navigator.clipboard.writeText(texto);
      toast('Relatório copiado. Cole na conversa com quem cuida do app.');
    } catch (err) {
      registrarErro(err, 'copiar relatório');
      baixarArquivo(`tatame-relatorio-${hoje()}.txt`, texto, 'text/plain');
      toast('Não deu para copiar; o relatório foi baixado como arquivo.');
    }
  });
  el.querySelector('[data-exportar]').addEventListener('click', async (e) => {
    const botao = e.currentTarget;
    botao.disabled = true;
    try {
      // Anos arquivados em outro aparelho: traz o detalhe da nuvem para o backup levar tudo.
      const faltam = await S.baixarArquivos();
      baixarArquivo(`tatame-backup-${hoje()}.json`, E.exportar());
      if (faltam.length) toast(`Backup salvo sem o detalhe das análises de ${faltam.join(', ')} (só o resumo). Entre na conta com internet e exporte de novo.`);
    } finally {
      botao.disabled = false;
    }
  });
  el.querySelector('[data-desfazer]')?.addEventListener('click', () => {
    if (!confirm(`Voltar ao progresso de antes da importação${usuario ? ', neste aparelho e na nuvem' : ''}? O que foi registrado depois da importação deixa de existir.`)) return;
    try {
      E.desfazerImportacao();
      aplicarTema(E.obter().config.tema);
      toast('Importação desfeita.');
      renderProgresso(el, irPara);
    } catch (err) {
      toast(err.message);
    }
  });
  el.querySelector('[data-exportar-trechos]').addEventListener('click', () => {
    if (!E.totalTrechos()) { toast('Nenhum trecho marcado ainda.'); return; }
    baixarArquivo(`tatame-trechos-${hoje()}.json`, E.exportarTrechos());
  });
  el.querySelector('#arquivo-backup').addEventListener('change', async (e) => {
    const arq = e.target.files[0];
    if (!arq) return;
    e.target.value = '';
    if (!confirm(`Importar volta o progresso ao ponto deste backup${usuario ? ', neste aparelho e na nuvem' : ''}. O que foi registrado depois dele deixa de existir. Dá para desfazer por 7 dias. Continuar?`)) return;
    try {
      E.importar(await arq.text());
      aplicarTema(E.obter().config.tema);
      toast('Backup importado. Para voltar, use "Desfazer importação".');
      renderProgresso(el, irPara);
    } catch (err) {
      if (!/backup|espaço|versão/.test(err.message)) registrarErro(err, 'importar backup');
      toast(`Não foi possível importar: ${err.message}`);
    }
  });
}
