// Além do tatame: tudo que ajuda o jiu-jitsu fora do treino. Uma entrada (#/alem) e uma tela por assunto (#/alem/<id>).
import * as A from '../regras/alem.js';
import { tecnica } from '../nucleo/dados.js';
import { hoje, somarDias } from '../nucleo/datas.js';
import * as E from '../nucleo/estado.js';
import { sorteador } from '../nucleo/sorteio.js';
import { entradaHtml, esc, ICONES, toast } from '../nucleo/ui.js';
import { avisar } from '../nucleo/leitor.js';
import { montarRelogio, pararRelogio, seloDuracao } from './relogio.js';

const TELAS = { corpo: telaCorpo, respirar: telaRespirar, forca: telaForca, habito: telaHabito, mente: telaMente, lutas: telaLutas, cultura: telaCultura, nomes: telaNomes, rounds: telaRounds };
const topo = (titulo, texto = '') => `<a class="voltar" href="#/alem">${ICONES.voltar}Além do tatame</a><h2 class="titulo-tela" tabindex="-1" data-foco>${titulo}</h2>${texto ? `<p class="sutil">${texto}</p>` : ''}`;
const alem = () => E.obter().alem;
const lista = (itens) => `<ul class="alem-lista">${itens.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
const linkTecnica = (id) => { const t = tecnica(id); return t ? `<a class="chip" href="#/tecnica/${esc(id)}">${esc(t.nome)}</a>` : ''; };

export function renderAlem(el, id = '') {
  pararRelogio();
  if (TELAS[id]) { el.innerHTML = '<div class="alem"></div>'; TELAS[id](el.firstElementChild); return; }
  const corpo = A.leituraDoCorpo(alem().dias[hoje()]), habito = A.HABITOS.find((h) => h.id === alem().habito?.id), semana = E.resumoSemana(), planos = alem().planos.lista.length;
  const grupo = (nome, itens) => `<h3 class="grupo-titulo">${nome}</h3><div class="entradas">${itens.join('')}</div>`;
  el.innerHTML = `<div class="alem">
    <h2 class="titulo-tela">Além do tatame</h2>
    <p class="sutil">Corpo, cabeça e cultura para o jiu-jitsu render mais. É apoio: não conta para a meta do dia nem para as sequências.</p>
    <a class="alem-hoje" href="#/alem/corpo"><span class="marca-ic">${ICONES.coracao}</span><span><strong>${corpo ? esc(corpo.titulo) : 'Como você está hoje?'}</strong><span class="desc">${corpo ? 'Toque para mudar as respostas.' : 'Três toques e o app sugere se é dia de apertar ou de pegar leve.'}</span></span>${ICONES.seta}</a>
    ${grupo('Corpo', [
      entradaHtml('#/mobilidade', 'corpo', 'Mobilidade', 'Rotina guiada de 1 a 2 vezes por semana.', semana.metaMobilidade ? `<span class="selo ${semana.mobilidade >= semana.metaMobilidade ? 'certo' : 'sol'}">${semana.mobilidade} de ${semana.metaMobilidade} na semana</span>` : ''),
      entradaHtml('#/alem/forca', 'raio', 'Força em casa', 'Quatro circuitos curtos com relógio, sem academia.'),
      entradaHtml('#/alem/habito', 'check', 'Hábito da semana', habito ? habito.nome : 'Escolha um só e marque os dias.', habito ? `<span class="selo sol">${feitosNaSemana()} de 7</span>` : ''),
      entradaHtml('#/alem/rounds', 'relogio', 'Cronômetro e placar', 'Rounds, descanso e pontos para usar no rola.')])}
    ${grupo('Cabeça', [
      entradaHtml('#/alem/respirar', 'olho', 'Respirar', 'Para acalmar, dormir ou focar antes do treino.'),
      entradaHtml('#/alem/mente', 'ideia', 'Se acontecer, eu faço', 'Planos prontos para a hora em que dá branco.', planos ? `<span class="selo sol">${planos} ${planos === 1 ? 'plano' : 'planos'}</span>` : '')])}
    ${grupo('Outras lutas e cultura', [
      entradaHtml('#/alem/lutas', 'elos', 'Outras lutas', 'Judô, wrestling, sambo, MMA: o que você já leva e o que pegar.'),
      entradaHtml('#/alem/nomes', 'pergunta', 'Decifre o nome', 'O japonês das técnicas, peça por peça.'),
      entradaHtml('#/alem/cultura', 'mapa', 'História, etiqueta e higiene', 'De onde veio e como se comportar no tatame.')])}
  </div>`;
}

/* ---------- como estou hoje ---------- */
function telaCorpo(el) {
  const dia = hoje();
  const desenhar = () => {
    const d = alem().dias[dia] ?? {}, r = A.leituraDoCorpo(d);
    el.innerHTML = `${topo('Como você está hoje?', 'Só você vê. Serve para escolher o tamanho do treino.')}
      ${A.PERGUNTAS_CORPO.map(([k, pergunta, ops]) => `<fieldset class="cartao"><legend>${pergunta}</legend><div class="chips tres">${ops.map((o, i) => `<button type="button" class="chip" data-k="${k}" data-v="${i}" aria-pressed="${d[k] === i}">${o}</button>`).join('')}</div></fieldset>`).join('')}
      <div role="status">${r ? `<section class="alem-resposta ${r.tipo}"><h3>${esc(r.titulo)}</h3><p>${esc(r.texto)}</p><div class="chips">${{ parar: [['#/estudar', 'Estudar'], ['#/alem/respirar', 'Respirar']], leve: [['#/mobilidade', 'Mobilidade'], ['#/jogar', 'Jogar']], normal: [['#/pretreino', 'Ler antes do treino'], ['#/mobilidade', 'Mobilidade']], forte: [['#/pretreino', 'Ler antes do treino'], ['#/alem/forca', 'Força em casa']] }[r.tipo].map(([h, n]) => `<a class="chip" href="${h}">${n}</a>`).join('')}</div></section>` : ''}</div>
      ${semanaCorpo(dia)}
      <p class="sutil pequeno mt-4">É uma ajuda simples, não um exame. Dor forte, tontura ou lesão são assunto para um profissional de saúde.</p>`;
    el.querySelectorAll('[data-k]').forEach((b) => { b.onclick = () => { E.marcarDiaAlem(dia, { [b.dataset.k]: +b.dataset.v }); const foco = `[data-k="${b.dataset.k}"][data-v="${b.dataset.v}"]`; desenhar(); el.querySelector(foco).focus(); }; });
  };
  desenhar();
}
function semanaCorpo(dia) {
  const dias = Array.from({ length: 7 }, (_, i) => somarDias(dia, i - 6)).map((d) => [d, A.leituraDoCorpo(alem().dias[d])]);
  if (dias.filter(([, r]) => r).length < 2) return '';
  return `<h3>Últimos 7 dias</h3><ol class="alem-dias">${dias.map(([d, r]) => `<li class="${r?.tipo ?? 'vazio'}"><span class="visual-oculto">${d.split('-').reverse().slice(0, 2).join('/')}: ${r ? esc(r.titulo) : 'sem resposta'}</span><i aria-hidden="true"></i><small aria-hidden="true">${'DSTQQSS'[new Date(d + 'T12:00').getDay()]}</small></li>`).join('')}</ol><p class="alem-chave sutil pequeno"><span class="forte">Apertar</span><span class="normal">Normal</span><span class="leve">Leve</span><span class="parar">Cuidar</span></p>`;
}

/* ---------- respirar ---------- */
function telaRespirar(el) {
  let minutos = 3;
  el.innerHTML = `${topo('Respirar', 'Sentado ou deitado, ombros soltos. Se ficar tonto, pare e respire normal.')}
    <div class="chips" role="group" aria-label="Duração">${[1, 3, 5].map((m) => `<button type="button" class="chip" data-min="${m}" aria-pressed="${m === minutos}">${m} min</button>`).join('')}</div>
    <div class="alem-cartoes">${A.RESPIRACOES.map((r) => `<section class="cartao"><h3>${esc(r.nome)}</h3><p class="sem-margem"><strong>${esc(r.quando)}</strong></p><p>${esc(r.como)}</p><p class="sutil pequeno">${r.partes.map((p) => `${esc(p[0].toLowerCase())} ${p[1]}\u00a0s`).join(' · ')}</p><button type="button" class="botao fita largo" data-r="${r.id}">Começar</button></section>`).join('')}</div>
    <p class="sutil pequeno">Em um estudo com 111 pessoas, 5 minutos por dia de suspiro duplo melhoraram o humor mais do que meditar pelo mesmo tempo.</p>`;
  el.querySelectorAll('[data-min]').forEach((b) => { b.onclick = () => { minutos = +b.dataset.min; el.querySelectorAll('[data-min]').forEach((o) => o.setAttribute('aria-pressed', String(o === b))); }; });
  el.querySelectorAll('[data-r]').forEach((b) => { b.onclick = () => {
    const r = A.RESPIRACOES.find((x) => x.id === b.dataset.r), voltar = () => telaRespirar(el);
    abrirRelogio(el, r.nome, A.fasesRespiracao(r, minutos), { respirar: true, voltar, fim: 'Pronto. Repare como o corpo está agora.' });
  }; });
}

/** Tela do relógio e a de fim, com volta para quem abriu. */
function abrirRelogio(el, nome, fases, { respirar = false, voltar, fim, embaixo = '' }) {
  el.innerHTML = `<h2 class="titulo-tela" tabindex="-1" data-foco>${esc(nome)}</h2><div data-relogio></div><div data-embaixo>${embaixo}</div>`;
  window.scrollTo(0, 0);
  montarRelogio(el.querySelector('[data-relogio]'), fases, { respirar, aoSair: voltar, aoFim: () => {
    el.querySelector('[data-relogio]').innerHTML = `<section class="cartao alem-fim"><span class="marca-ic">${ICONES.check}</span><h3 tabindex="-1" data-foco-fim>Terminou</h3><p>${esc(fim)}</p><button type="button" class="botao fita largo" data-voltar>Voltar</button></section>`;
    el.querySelector('[data-voltar]').onclick = voltar;
    el.querySelector('[data-foco-fim]').focus();
  } });
}

/* ---------- força ---------- */
function telaForca(el) {
  let ritmo = 'normal';
  const desenhar = () => {
    el.innerHTML = `${topo('Força em casa', 'Duas vezes por semana já é o recomendado para adultos. Melhor em dia sem treino pesado.')}
      <div class="chips" role="group" aria-label="Ritmo">${A.RITMOS.map((r) => `<button type="button" class="chip" data-ritmo="${r.id}" aria-pressed="${r.id === ritmo}">${r.nome}: ${r.faz} s por ${r.para} s</button>`).join('')}</div>
      <div class="alem-cartoes">${A.CIRCUITOS.map((c) => `<section class="cartao"><div class="cartao-cabeca"><h3>${esc(c.nome)}</h3>${seloDuracao(A.fasesCircuito(c, ritmo))}</div><p class="sutil">${esc(c.para)}</p>
        <ol class="alem-exercicios">${c.itens.map(([n, d]) => `<li><strong>${esc(n)}</strong><span>${esc(d)}</span></li>`).join('')}</ol><button type="button" class="botao fita largo" data-c="${c.id}">Começar</button></section>`).join('')}</div>
      <p class="sutil pequeno">Aqueça antes. Dor na articulação é sinal para parar. Se você tem lesão ou problema de saúde, fale com um profissional.</p>`;
    el.querySelectorAll('[data-ritmo]').forEach((b) => { b.onclick = () => { ritmo = b.dataset.ritmo; desenhar(); el.querySelector(`[data-ritmo="${ritmo}"]`).focus(); }; });
    el.querySelectorAll('[data-c]').forEach((b) => { b.onclick = () => { const c = A.CIRCUITOS.find((x) => x.id === b.dataset.c); abrirRelogio(el, c.nome, A.fasesCircuito(c, ritmo), { voltar: desenhar, fim: 'Circuito completo. Beba água e solte os ombros.' }); }; });
  };
  desenhar();
}

/* ---------- hábito ---------- */
const diasDaSemana = () => { const h = hoje(), n = (new Date(h + 'T12:00').getDay() + 6) % 7; return Array.from({ length: 7 }, (_, i) => somarDias(h, i - n)); };
const feitosNaSemana = () => diasDaSemana().filter((d) => alem().dias[d]?.habito === alem().habito?.id).length;
function telaHabito(el) {
  const h = A.HABITOS.find((x) => x.id === alem().habito?.id), dia = hoje();
  el.innerHTML = `${topo('Hábito da semana', 'Um só de cada vez. Falhar um dia não zera nada.')}
    ${h ? `<section class="cartao"><h3>${esc(h.nome)}</h3><p>${esc(h.porque)}</p>
      <div class="alem-semana" role="group" aria-label="Dias da semana">${diasDaSemana().map((d, i) => { const f = alem().dias[d]?.habito === h.id; return `<button type="button" data-dia="${d}" aria-pressed="${f}" ${d > dia ? 'disabled' : ''} aria-label="${['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'][i]}${d === dia ? ', hoje' : ''}"><small aria-hidden="true">${['S', 'T', 'Q', 'Q', 'S', 'S', 'D'][i]}</small><span aria-hidden="true">${f ? ICONES.check : ''}</span></button>`; }).join('')}</div></section>` : ''}
    <h3>${h ? 'Trocar de hábito' : 'Escolha o seu'}</h3>
    <div class="entradas">${A.HABITOS.filter((x) => x.id !== h?.id).map((x) => `<button type="button" class="alem-opcao" data-h="${x.id}"><strong>${esc(x.nome)}</strong><span class="desc">${esc(x.porque)}</span></button>`).join('')}</div>`;
  el.querySelectorAll('[data-dia]').forEach((b) => { b.onclick = () => { const d = b.dataset.dia; E.marcarDiaAlem(d, { habito: alem().dias[d]?.habito === h.id ? null : h.id }); telaHabito(el); el.querySelector(`[data-dia="${d}"]`).focus(); }; });
  el.querySelectorAll('[data-h]').forEach((b) => { b.onclick = () => { E.escolherHabito(b.dataset.h); telaHabito(el); window.scrollTo(0, 0); el.querySelector('[data-foco]').focus({ preventScroll: true }); toast('Hábito escolhido. Marque o dia quando fizer.'); }; });
}

/* ---------- se acontecer, eu faço ---------- */
const SUGESTOES = [['eu ficar nervoso na fila do exame', 'solto o ar devagar três vezes e penso só no primeiro passo'], ['ele amassar e eu não conseguir respirar', 'viro de lado, monto a moldura e respiro curto'], ['eu esquecer o próximo passo', 'volto para a base e recomeço do passo anterior'], ['eu me irritar no rola', 'bato na mão dele, ajeito a faixa e recomeço mais leve']];
function telaMente(el) {
  const planos = alem().planos.lista;
  el.innerHTML = `${topo('Se acontecer, eu faço', 'Decidir antes evita decidir no susto. Estudos com atletas viram que planos assim ajudam a manter o foco quando bate o nervosismo.')}
    ${planos.length ? `<ul class="alem-planos">${planos.map((p, i) => `<li><p><b>Se</b> ${esc(p.se)},<br><b>eu</b> ${esc(p.entao)}.</p><button type="button" class="icone-botao" data-apagar="${i}" aria-label="Apagar este plano">${ICONES.x}</button></li>`).join('')}</ul>` : ''}
    ${planos.length < 5 ? `<form class="cartao" data-form><h3>${planos.length ? 'Outro plano' : 'Seu primeiro plano'}</h3>
      <label class="campo" for="p-se">Se acontecer</label><input type="text" id="p-se" name="se" maxlength="120" required placeholder="ele grudar na minha gola">
      <label class="campo" for="p-en">Eu faço</label><input type="text" id="p-en" name="entao" maxlength="120" required placeholder="quebro a pegada antes de andar">
      <button class="botao fita largo mt-3">Guardar plano</button></form>
      <h3>Ideias para começar</h3><div class="entradas">${SUGESTOES.filter(([se]) => !planos.some((p) => p.se === se)).map(([se, en], i) => `<button type="button" class="alem-opcao" data-sug="${i}" data-se="${esc(se)}" data-en="${esc(en)}"><span><b>Se</b> ${esc(se)}, <b>eu</b> ${esc(en)}.</span></button>`).join('')}</div>` : '<p class="sutil">Cinco planos é o bastante para lembrar. Apague um para trocar.</p>'}
    <p class="sutil pequeno mt-4">Seus planos aparecem no cartão pré-treino.</p>`;
  const refazer = () => { telaMente(el); el.querySelector('[data-foco]').focus({ preventScroll: true }); };
  const f = el.querySelector('[data-form]');
  if (f) f.onsubmit = (e) => { e.preventDefault(); const limpar = (s) => s.trim().replace(/[.,;]+$/, ''); E.salvarPlanos([...planos, { se: limpar(f.se.value).replace(/^se /i, ''), entao: limpar(f.entao.value).replace(/^eu /i, '') }]); toast('Plano guardado.'); refazer(); };
  el.querySelectorAll('[data-sug]').forEach((b) => { b.onclick = () => { f.se.value = b.dataset.se; f.entao.value = b.dataset.en; f.scrollIntoView({ block: 'center' }); f.entao.focus(); }; });
  el.querySelectorAll('[data-apagar]').forEach((b) => { b.onclick = () => { E.salvarPlanos(planos.filter((_, i) => i !== +b.dataset.apagar)); refazer(); }; });
}

/* ---------- outras lutas ---------- */
function telaLutas(el) {
  el.innerHTML = `${topo('Outras lutas', 'O que muda na regra, o que você já leva pronto e o que vale trazer para o seu jogo.')}
    ${A.LUTAS.map((l, i) => `<details class="cartao" name="lutas"${i ? '' : ' open'}><summary>${esc(l.nome)}</summary><p><strong>${esc(l.resumo)}</strong></p>${lista(l.regra)}
      <h3 class="menor">Você já leva</h3><div class="chips">${l.leva.map(linkTecnica).join('')}</div><h3 class="menor">Vale estudar</h3><div class="chips">${l.pega.map(linkTecnica).join('')}</div>
      <p class="alem-roube"><strong>Traga para cá:</strong> ${esc(l.roube)}</p></details>`).join('')}
    <p class="sutil pequeno">Regras resumidas. Para competir, leia o regulamento do evento.</p>`;
}

/* ---------- cultura ---------- */
function telaCultura(el) {
  el.innerHTML = `${topo('História, etiqueta e higiene')}
    <section class="cartao"><h3>De onde veio</h3><ol class="alem-historia">${A.HISTORIA.map(([d, t]) => `<li><b>${esc(d)}</b><span>${esc(t)}</span></li>`).join('')}</ol><p class="sutil pequeno sem-margem">As datas do começo no Brasil variam de um pesquisador para outro.</p></section>
    <div class="alem-cartoes"><section class="cartao"><h3>Etiqueta</h3>${lista(A.ETIQUETA)}</section><section class="cartao"><h3>Higiene</h3>${lista(A.HIGIENE)}</section></div>`;
}

/* ---------- decifre o nome ---------- */
function telaNomes(el) {
  const rodada = A.rodadaNomes(sorteador(Date.now()));
  let i = 0, certas = 0;
  const pergunta = () => {
    const n = rodada[i];
    el.innerHTML = `${topo('Decifre o nome')}<p class="apoio">${i + 1} de ${rodada.length}</p><p class="alem-nome" lang="ja-Latn">${esc(n.nome)}</p><h3 id="q-nome">O que ele diz, palavra por palavra?</h3>
      <div class="alem-respostas" role="group" aria-labelledby="q-nome">${n.opcoes.map((o) => `<button type="button" class="botao discreto" data-o="${esc(o)}">${esc(o)}</button>`).join('')}</div><div data-retorno role="status"></div>`;
    el.querySelectorAll('[data-o]').forEach((b) => { b.onclick = () => {
      const ok = b.dataset.o === n.certa;
      if (ok) certas++;
      el.querySelectorAll('[data-o]').forEach((o) => { o.disabled = true; if (o.dataset.o === n.certa) o.classList.add('certo'); else if (o === b) o.classList.add('errado'); });
      el.querySelector('[data-retorno]').innerHTML = `<div class="explicacao ${ok ? '' : 'errou'}"><div class="tit">${ok ? ICONES.check : ICONES.x}${ok ? 'Isso' : 'Quase'}</div>${n.partes.map(([p, t]) => `<b>${esc(p)}</b> = ${esc(t)}`).join(' · ')}. Na academia, é ${esc(n.uso)}.</div><button type="button" class="botao fita largo alto mt-3" data-seguir>${i < rodada.length - 1 ? 'Próximo' : 'Ver resultado'}</button>`;
      const s = el.querySelector('[data-seguir]');
      s.onclick = () => { i++; if (i < rodada.length) pergunta(); else fim(); window.scrollTo(0, 0); el.querySelector('[data-foco]').focus({ preventScroll: true }); };
      s.focus({ preventScroll: true }); s.scrollIntoView({ block: 'nearest' });
    }; });
  };
  const fim = () => { el.innerHTML = `${topo('Decifre o nome')}<section class="cartao"><h3>${certas} de ${rodada.length} decifrados</h3><p>As mesmas peças voltam em quase todo nome: com umas vinte palavras você lê o resto sozinho.</p><button type="button" class="botao fita largo" data-outra>Outra rodada</button></section>`; el.querySelector('[data-outra]').onclick = () => telaNomes(el); };
  pergunta();
}

/* ---------- cronômetro e placar ---------- */
let ajuste = { rounds: 5, minutos: 5, descanso: 60 };
function telaRounds(el) {
  const escolhas = [['rounds', 'Rounds', [1, 3, 5, 8, 10], (v) => v], ['minutos', 'Duração', [2, 3, 5, 6, 8, 10], (v) => `${v} min`], ['descanso', 'Descanso', [0, 30, 60, 120], (v) => (v ? v < 60 ? `${v} s` : `${v / 60} min` : 'Sem')]];
  el.innerHTML = `${topo('Cronômetro e placar', 'Apita no começo, no fim e quando faltam 10 segundos. A tela fica acesa.')}
    ${escolhas.map(([k, nome, vs, f]) => `<fieldset class="cartao"><legend>${nome}</legend><div class="chips">${vs.map((v) => `<button type="button" class="chip" data-k="${k}" data-v="${v}" aria-pressed="${ajuste[k] === v}">${f(v)}</button>`).join('')}</div></fieldset>`).join('')}
    <button type="button" class="botao fita largo alto" data-iniciar>Começar</button>`;
  el.querySelectorAll('[data-k]').forEach((b) => { b.onclick = () => { ajuste = { ...ajuste, [b.dataset.k]: +b.dataset.v }; el.querySelectorAll(`[data-k="${b.dataset.k}"]`).forEach((o) => o.setAttribute('aria-pressed', String(o === b))); }; });
  el.querySelector('[data-iniciar]').onclick = () => {
    abrirRelogio(el, 'Rola', A.fasesRola(ajuste), { voltar: () => telaRounds(el), fim: 'Acabou. Agradeça o parceiro e registre o treino.', embaixo: '<section class="cartao placar" aria-label="Placar" data-placar></section>' });
    placar(el.querySelector('[data-placar]'));
  };
}
function placar(el) {
  const jogadas = [], soma = (q) => jogadas.filter((j) => j[0] === q).reduce((s, j) => s + j[2], 0);
  const dizer = () => avisar(`Você ${soma('eu')}, parceiro ${soma('ele')}`);
  const desenhar = () => {
    el.innerHTML = `<div class="placar-topo">${[['eu', 'Você'], ['ele', 'Parceiro']].map(([q, n]) => `<div class="${q}"><span>${n}</span><b class="num">${soma(q)}</b></div>`).join('')}</div>
      <div class="placar-botoes">${['eu', 'ele'].map((q) => `<div role="group" aria-label="${q === 'eu' ? 'Pontos seus' : 'Pontos dele'}">${A.PONTOS.map(([n, v], i) => `<button type="button" class="botao discreto" data-q="${q}" data-p="${i}">${n} <b>+${v}</b></button>`).join('')}</div>`).join('')}</div>
      ${jogadas.length ? `<button type="button" class="botao texto" data-desfazer>Desfazer: ${esc(jogadas.at(-1)[1])}</button>` : '<p class="sutil pequeno sem-margem">Pontos do jiu-jitsu esportivo com kimono. A posição precisa ficar firme por 3 segundos.</p>'}`;
    el.querySelectorAll('[data-p]').forEach((b) => { b.onclick = () => { const [n, v] = A.PONTOS[b.dataset.p], onde = `[data-q="${b.dataset.q}"][data-p="${b.dataset.p}"]`; jogadas.push([b.dataset.q, n, v]); desenhar(); dizer(); el.querySelector(onde).focus({ preventScroll: true }); }; });
    el.querySelector('[data-desfazer]')?.addEventListener('click', () => { jogadas.pop(); desenhar(); dizer(); });
  };
  desenhar();
}
