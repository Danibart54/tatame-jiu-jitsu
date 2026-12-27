// Cena a cena (antes, Cadeia do parceiro): o boneco faz a técnica, o parceiro reage e você escolhe o próximo golpe.
// A escolha certa continua do lugar em que os corpos estão. Treino livre: não conta para meta nem sequências.
import { carregarBonecos } from '../jogos/acervo.js';
import { DECISOES, inicioDaCena, opcoes, podeSerCena, resumo, rota, roteiro, somar } from '../jogos/cena.js';
import { interpolar } from '../jogos/emenda.js';
import { miniatura, montarVista } from '../jogos/vista3d.js';
import { base, posicaoDoTexto, serveNoFoco, tecnica } from '../nucleo/dados.js';
import { hoje } from '../nucleo/datas.js';
import * as E from '../nucleo/estado.js';
import { semear } from '../nucleo/sorteio.js';
import { desenhoPosicaoHtml, esc, ICONES, montarDesenhos, pontaHtml } from '../nucleo/ui.js';
import { estudar } from './analise.js';

const PASSO = 1250, EMENDA = 1100, ESPERA = 6000;
const reduzido = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const minuscula = (s) => { const x = String(s ?? '').replace(/\.$/, ''); return x.charAt(0).toLowerCase() + x.slice(1); };
const frase = (s) => `${String(s ?? '').replace(/\.$/, '')}.`;
const nome = (id) => esc(tecnica(id)?.nome ?? '');
const serve = (t) => serveNoFoco(t, E.obter().config.foco);

// { rota, n, fase, elos, opcoes, fora, filme, lista, texto, partida, recordeAntes, tempo }
// n: técnica em cena. fase: 'carregando' | 'tecnica' | 'escolha' | 'certa' | 'fim'. texto: sem boneco, a cena segue escrita.
let jogo = null, palco = null, animacao = 0;

export function renderCadeia(el, irPara) {
  parar();
  if (!jogo) return renderInicio(el, irPara);
  montarTela(el, irPara);
}

function inicio(id = null, motivo = '') {
  return id ? { id, motivo } : inicioDaCena(E.obter(), base.tecnicas, hoje(), { serve, fracos: E.elosFracos(), partidas: E.obter().cadeia.partidas });
}

function renderInicio(el, irPara) {
  const comeco = inicio(), fracos = E.elosFracos().filter((l) => podeSerCena(tecnica(l.de))).slice(0, 5), recorde = E.recordeCadeia();
  el.innerHTML = `
    <a class="voltar" href="#/jogar">${ICONES.voltar}Jogar</a>
    <h2 class="titulo-tela">Cena a cena</h2>
    <div class="cartao">
      <p>Você é o boneco azul e faz uma técnica no parceiro amarelo. A cena para, o texto diz como ele reagiu e você escolhe o que fazer. Se a escolha encaixar, a luta continua dali. Se não, você vê o motivo e escolhe de novo.</p>
      <p class="apoio">No resultado, só vale a primeira escolha de cada cena.</p>
      ${comeco ? `<p class="mt-2"><strong>${nome(comeco.id)}</strong><br><span class="apoio">${esc(comeco.motivo)}</span></p>
      <button type="button" class="botao fita largo alto" data-comecar="${comeco.id}">${ICONES.elos}Começar a luta</button>` : '<p class="apoio">Nenhuma técnica do seu foco de treino tem cena ainda. Mude o foco em Ajustes.</p>'}
      ${recorde ? `<div class="linha sem-quebra mt-3">${pontaHtml({ graus: recorde, total: DECISOES, rotulo: `Recorde: ${recorde} de ${DECISOES} seguidas` })}
        <span class="num num-m" aria-hidden="true">${recorde}<span class="de"> de ${DECISOES}</span></span><span class="apoio">recorde seguido</span></div>` : ''}
    </div>
    ${fracos.length ? `<section class="secao" aria-labelledby="t-fracos">
      <h3 id="t-fracos">Onde você travou</h3>
      <p class="apoio">Toque para começar uma luta por essa cena.</p>
      <ul class="lista">${fracos.map((l) => `<li><button type="button" class="item" data-comecar="${l.de}"><span class="corpo"><span class="nome">${nome(l.de)}</span><br>
        <span class="meta">Quando ele ${esc(minuscula(tecnica(l.de).reacao_parceiro))}</span></span><span class="seta">${ICONES.seta}</span></button></li>`).join('')}</ul>
    </section>` : ''}
    <p class="sutil pequeno">Os bonecos são esquemas tirados dos passos das fichas. No detalhe, vale o vídeo da aula. Treino livre: não conta para a meta do dia nem para a sequência.</p>`;
  el.querySelectorAll('[data-comecar]').forEach((b) => b.addEventListener('click', () => comecar(el, irPara, b.dataset.comecar)));
}

function comecar(el, irPara, id) {
  const comTudo = rota(id, serve), caminho = comTudo.length > 1 ? comTudo : rota(id);
  jogo = { rota: caminho, n: 0, fase: 'carregando', elos: [], opcoes: null, fora: [], vistas: [], filme: [], lista: [], texto: false, partida: null, recordeAntes: E.recordeCadeia(), semente: Date.now(), tempo: 0 };
  montarTela(el, irPara);
  window.scrollTo(0, 0);
}

// ---------- a tela: o palco fica, só o painel troca ----------
function montarTela(el, irPara) {
  const g = jogo;
  el.innerHTML = `
    <header class="cab-analise">
      <button type="button" class="voltar" data-sair>${ICONES.voltar}Sair</button>
      <h2 class="visual-oculto">Cena a cena</h2>
      <span class="onde mov-legenda"><span class="bola-eu">Você</span><span class="bola-par">Parceiro</span></span>
      <span data-ponta></span>
    </header>
    <p class="visual-oculto" role="status" data-aviso></p>
    <section class="posicao-3d em-cena" aria-live="off" aria-label="A luta">
      <div class="palco-cena" ${g.texto ? 'hidden' : ''}><div data-vista></div></div>
      <div class="painel-cena"></div>
    </section>`;
  const q = (s) => el.querySelector(s);
  palco = { el, irPara, q, painel: q('.painel-cena'), vista: null, trecho: -1 };
  q('[data-sair]').onclick = () => { guardar(); parar(); jogo = null; irPara('#/jogar'); };
  // Voltar à tela no meio da luta retoma a mesma cena.
  if (g.fase === 'carregando') return preparar();
  if (!g.texto) montarPalco();
  ponta();
  if (g.fase === 'fim') return painelFim();
  if (g.fase === 'tecnica') return cenaTecnica();
  if (g.fase === 'certa') return painelCerta(false);
  painelEscolha(null);
}

const vivo = (g, p) => jogo === g && palco === p && p.painel.isConnected;
const dados = (id) => carregarBonecos(tecnica(id).bloco).then((b) => { const seq = b.sequencias.find((s) => s.tecnica_id === id); if (!seq) throw Error('Sem boneco'); return { id, seq, poses: b.poses }; });
const noPrazo = (promessa) => Promise.race([promessa, new Promise((_, erro) => { setTimeout(() => erro(Error('Demorou')), ESPERA); })]);

/** Traz os bonecos da técnica em cena e da seguinte (é ela que diz em que quadro o parceiro reage). */
async function preparar() {
  const g = jogo, p = palco;
  ponta();
  if (!g.texto) {
    p.painel.innerHTML = '<p class="apoio" role="status">Montando a cena…</p>';
    try {
      const faltam = g.rota.slice(g.filme.length, g.n + 2);
      const prontos = await noPrazo(Promise.all(faltam.map(dados)));
      if (!vivo(g, p)) return;
      for (const d of prontos) g.filme = somar(g.filme, d);
      g.lista = roteiro(g.filme);
      g.tempo = inicioDo(g.n);
      if (!p.vista) montarPalco();
      // O resto vem enquanto você joga.
      g.rota.slice(g.n + 2).reduce((antes, id) => antes.then(() => carregarBonecos(tecnica(id).bloco)), Promise.resolve()).catch(() => {});
    } catch {
      if (!vivo(g, p)) return;
      g.texto = true;
      p.q('.palco-cena').hidden = true;
    }
  }
  g.fase = 'tecnica';
  cenaTecnica();
}

function ponta() {
  const g = jogo, decisoes = g.rota.length - 1;
  const estados = Array.from({ length: decisoes }, (_, i) => (g.elos[i] ? (!g.elos[i].acertou ? 'x' : g.elos[i].quase ? 'q' : 'c') : i === g.elos.length && g.fase !== 'fim' ? 'h' : ''));
  palco.q('[data-ponta]').innerHTML = pontaHtml({ estados, tamanho: 'p', rotulo: `${resumo(g.elos).deCara} de ${decisoes} de primeira` });
}
const avisar = (texto) => { const a = palco.q('[data-aviso]'); if (a) a.textContent = texto; };

// ---------- o boneco ----------
const inicioDo = (n) => jogo.lista.findIndex((x) => x.trecho === n);
const fimDo = (n) => jogo.lista.findLastIndex((x) => x.trecho === n);
const posesDo = (n) => jogo.lista.filter((x) => x.trecho === n).map((x) => x.pose);

function montarPalco() {
  const g = jogo, p = palco, k = Math.min(g.lista.length - 1, Math.round(g.tempo)), atual = g.lista[k];
  p.vista = montarVista(p.q('[data-vista]'), { pose: atual.pose, poses: posesDo(atual.trecho), camera: atual.camera, proporcao: 0.56, angulos: false, rotulo: 'A luta: você de azul, o parceiro de amarelo' });
  p.trecho = atual.trecho;
}

/** Desenha o ponto v da luta. Ao cruzar para outra técnica, a câmera vai junto; no corte, a imagem troca no meio. */
function mostrar(v, movendo = false) {
  const g = jogo, p = palco, l = g.lista;
  g.tempo = Math.max(0, Math.min(l.length - 1, v));
  const i = Math.floor(g.tempo), j = Math.min(l.length - 1, i + 1), u = g.tempo - i, corte = l[j].entrada === 'corte', perto = l[Math.round(g.tempo)];
  const em = u && !corte ? l[j] : perto;
  if (em.trecho !== p.trecho) { p.trecho = em.trecho; p.vista.cena(posesDo(em.trecho), em.camera, { suave: movendo && !corte && !reduzido(), ms: EMENDA }); }
  p.q('[data-vista]').style.opacity = u && corte && movendo ? String(Math.abs(u - 0.5) * 2) : '';
  p.vista.mostrar(!u ? l[i].pose : corte ? perto.pose : interpolar(l[i].pose, l[j].pose, u * u * u * (10 + u * (6 * u - 15)), p.trajetoria ??= {}), { destaque: l[i].trecho === l[j].trecho ? perto.destaque : [], movendo });
  return perto;
}

function parar() { cancelAnimationFrame(animacao); animacao = 0; }

/** Anda do ponto atual até `ate`. aCada recebe o quadro mais perto; aoFim só roda se chegar lá. */
function tocar(ate, { aCada = () => {}, aoFim = () => {} } = {}) {
  parar();
  const g = jogo, p = palco;
  if (reduzido()) { aCada(mostrar(ate)); aoFim(); return; }
  let antes = performance.now();
  const quadro = (agora) => {
    if (!vivo(g, p)) return;
    const j = Math.min(g.lista.length - 1, Math.floor(g.tempo) + 1), v = Math.min(ate, g.tempo + Math.min(80, Math.max(0, agora - antes)) / (g.lista[j].entrada === 'passo' ? PASSO : EMENDA));
    antes = agora;
    if (v >= ate) { animacao = 0; aCada(mostrar(ate)); aoFim(); return; }
    aCada(mostrar(v, true));
    animacao = requestAnimationFrame(quadro);
  };
  animacao = requestAnimationFrame(quadro);
}

// ---------- os painéis ----------
const falaHtml = (rotulo, texto, classe = '') => `<h3 class="fala${classe}" tabindex="-1"><small>${rotulo}</small>${esc(texto)}</h3>`;
const focar = (seletor) => palco.painel.querySelector(seletor)?.focus({ preventScroll: true });
const ultima = () => jogo.n === jogo.rota.length - 1;

/** A técnica em cena anda até o parceiro reagir; a última vai até o fim. */
function cenaTecnica() {
  const g = jogo, p = palco, t = tecnica(g.rota[g.n]), quieto = reduzido(), depois = ultima() ? 'Ver o resultado' : 'Ir para a reação';
  const seguir = () => { parar(); if (!g.texto) mostrar(fimDo(g.n)); if (ultima()) { g.fase = 'fim'; ponta(); painelFim(); } else { g.fase = 'escolha'; painelEscolha(null); } };
  p.painel.innerHTML = `${falaHtml('Você faz', t.nome)}
    ${g.texto ? `<ol class="passos-cena">${t.passos.map((x) => `<li>${esc(frase(x))}</li>`).join('')}</ol>` : '<p class="mov-texto" role="status"></p>'}
    <div class="mov-acoes">${g.texto ? '' : `<button type="button" class="botao secundario" data-andar>${quieto ? 'Próximo passo' : 'Pausar'}</button>`}
      <button type="button" class="botao ${g.texto || quieto ? 'fita' : 'secundario'}" data-seguir>${depois}</button></div>
    ${g.texto ? '<p class="apoio">O boneco não carregou. A luta segue por escrito.</p><button type="button" class="botao discreto" data-tentar>Tentar o boneco de novo</button>' : ''}`;
  avisar(`Você faz ${t.nome}, de ${t.posicao_partida} para ${t.posicao_chegada}.`);
  p.painel.querySelector('[data-seguir]').onclick = seguir;
  p.painel.querySelector('[data-tentar]')?.addEventListener('click', () => { Object.assign(g, { texto: false, fase: 'carregando', filme: [], lista: [] }); montarTela(p.el, p.irPara); });
  focar('.fala');
  if (g.texto) return;
  const andar = p.painel.querySelector('[data-andar]'), texto = p.painel.querySelector('.mov-texto');
  const passo = (x) => { const s = frase(t.passos[x.passo]); if (texto.textContent !== s) texto.textContent = s; };
  const aoFim = ultima() ? () => { andar.disabled = true; p.painel.querySelector('[data-seguir]').classList.replace('secundario', 'fita'); } : seguir;
  passo(mostrar(Math.max(g.tempo, inicioDo(g.n))));
  if (quieto) { andar.onclick = () => { if (g.tempo >= fimDo(g.n)) seguir(); else passo(mostrar(g.tempo + 1)); }; return; }
  const rodar = () => { andar.textContent = 'Pausar'; tocar(fimDo(g.n), { aCada: passo, aoFim }); };
  andar.onclick = () => { if (animacao) { parar(); passo(mostrar(g.tempo)); andar.textContent = 'Continuar'; } else rodar(); };
  rodar();
}

const FIRME = 400; // o painel troca sozinho: o toque que já vinha descendo não pode virar resposta
function painelEscolha(erro) {
  const g = jogo, p = palco, t = tecnica(g.rota[g.n]), pronto = performance.now() + FIRME;
  if (!g.opcoes) { g.opcoes = opcoes(t.id, semear(t.id + g.semente), { fora: g.rota, vistas: g.vistas, serve }); g.vistas.push(...g.opcoes.map((o) => o.id)); }
  const certa = tecnica(g.rota[g.n + 1]);
  p.painel.innerHTML = `${falaHtml(`Decisão ${g.n + 1} de ${g.rota.length - 1} · O parceiro reage`, frase(t.reacao_parceiro), ' par')}
    ${erro ? erroHtml(erro, certa) : ''}
    <p class="apoio" id="o-que-fazer">${erro ? 'Escolha de novo.' : 'E agora, o que você faz?'}</p>
    <div class="alternativas" role="group" aria-labelledby="o-que-fazer">${g.opcoes.filter((o) => !g.fora.includes(o.id)).map((o) => `<button type="button" class="alternativa" data-op="${o.id}"><span>${nome(o.id)}</span></button>`).join('')}</div>`;
  p.painel.querySelectorAll('[data-op]').forEach((b) => { b.onclick = (e) => { if (!e.detail || performance.now() > pronto) escolher(g.opcoes.find((o) => o.id === b.dataset.op)); }; });
  montarDesenhos(p.painel);
  p.q('.em-cena').scrollIntoView({ block: 'start', behavior: reduzido() ? 'auto' : 'smooth' });
  focar(erro ? '.tit' : '.fala');
}

function erroHtml(o, certa) {
  const x = tecnica(o.id);
  if (o.tipo === 'outra') return `<div class="explicacao quase"><h4 class="tit" tabindex="-1">${ICONES.elos}Também sai daqui</h4>${esc(x.nome)} começa nesta posição, e a ficha a usa quando ele ${esc(frase(minuscula(o.reacao)))} Não conta como erro, mas também não é a resposta para o que ele fez agora.</div>`;
  return `<div class="explicacao errou"><h4 class="tit" tabindex="-1">${ICONES.x}Não encaixa aqui</h4>
    <div class="por-que">${desenhoPosicaoHtml(posicaoDoTexto(x.posicao_partida)?.id)}<span>${esc(x.nome)} ${o.doParceiro ? 'é golpe de quem está do outro lado' : 'começa em outra posição'}: ${esc(x.posicao_partida)}. Agora a posição é: ${esc(certa.posicao_partida)}.</span></div></div>`;
}

function escolher(o) {
  const g = jogo, de = g.rota[g.n], certa = g.rota[g.n + 1], acertou = o.tipo === 'certa';
  // Só a primeira escolha de cada cena vale. A que também sai daqui não conta como erro: fica anotada em `quase`.
  if (o.tipo === 'outra') g.quase = true;
  else if (g.elos.length === g.n) { g.elos.push({ de, certa, escolhida: o.id, acertou, ...(g.quase ? { quase: true } : {}) }); ponta(); }
  if (!acertou) { g.fora.push(o.id); painelEscolha(o); return; }
  Object.assign(g, { fase: 'certa', n: g.n + 1, opcoes: null, fora: [], quase: false });
  painelCerta(true);
}

/** Os corpos passam de uma técnica para a outra na hora; a luta só segue no toque. */
function painelCerta(andar) {
  const g = jogo, p = palco, c = tecnica(g.rota[g.n]), corte = !g.texto && g.filme[g.n]?.tipo === 'corte';
  p.painel.innerHTML = `<div class="explicacao"><h4 class="tit">${ICONES.check}Encaixou</h4><strong>${esc(c.nome)}</strong><br>${esc(frase(c.objetivo))}</div>
    ${corte ? `<p class="apoio">Entre uma técnica e outra, vocês mudaram de posição: ${esc(c.posicao_partida)}.</p>` : ''}
    <button type="button" class="botao fita largo alto" data-continuar>${ultima() ? 'Ver o fim da luta' : 'Continuar a luta'}</button>`;
  p.painel.querySelector('[data-continuar]').onclick = () => { parar(); g.fase = 'carregando'; preparar(); };
  if (!g.texto) { if (andar) tocar(inicioDo(g.n)); else mostrar(inicioDo(g.n)); }
  avisar(`Encaixou: ${c.nome}.`);
  focar('[data-continuar]');
}

function guardar() {
  const g = jogo;
  if (g && !g.partida && g.elos.length) g.partida = E.registrarCadeia({ inicio: g.rota[0], elos: g.elos });
}

function painelFim() {
  guardar();
  const g = jogo, p = palco, r = resumo(g.elos), v = r.virada, d = r.comDica.length, novo = g.partida.acertos > g.recordeAntes;
  const quando = (l) => `em ${nome(l.de)}, quando ele ${esc(minuscula(tecnica(l.de).reacao_parceiro))}`;
  const treino = v ?? g.elos[0], a = tecnica(treino.de), b = tecnica(treino.certa), cuidado = [...new Set([a.seguranca, b.seguranca].filter(Boolean))].map(frase).join(' ');
  p.painel.innerHTML = `<section class="resultado" tabindex="-1" aria-label="Resultado da luta">
      <div class="placar">${r.deCara}<span class="de">/${g.elos.length}</span></div>
      <div class="frase"><p><strong>De primeira${novo ? ' · novo recorde' : ''}</strong></p><p class="apoio">${v ? 'Em outro dia, a luta volta para onde você travou.' : 'A luta seguiu do começo ao fim.'}${d ? ` Em ${d === 1 ? 'uma cena' : `${d} cenas`}, você leu a posição, mas só respondeu à reação dele depois da dica.` : ''}</p></div></section>
    <div class="grade-2">${g.texto ? `<button type="button" class="botao secundario" data-revisar="${treino.de}">Abrir ${nome(treino.de)}</button>` : '<button type="button" class="botao fita" data-rever>Rever a luta</button>'}
      <button type="button" class="botao ${g.texto ? 'fita' : 'secundario'}" data-outra>Outra luta</button></div>
    ${v ? `<div class="explicacao errou"><h4 class="tit">Onde o rumo mudou</h4>${r.erros.length === 1 ? 'Uma escolha mudou o rumo: ' : `${r.erros.length} escolhas mudaram o rumo. Comece pela primeira: `}${quando(v)}. Ali, uma boa resposta é <strong>${nome(v.certa)}</strong>.</div>` : ''}
    <div class="explicacao"><h4 class="tit">Para o próximo treino</h4>Combine com o parceiro: você faz ${esc(a.nome)}, ele ${esc(minuscula(a.reacao_parceiro))} e você responde com ${esc(b.nome)}. Comecem nesta posição: ${esc(a.posicao_partida)}. Repitam três vezes, devagar.${cuidado ? `<br><strong>Cuidado:</strong> ${esc(cuidado)}` : ''}</div>
    ${g.texto ? '' : `<ol class="mov-tira" aria-label="As técnicas da luta">${g.filme.map((x, i) => `<li><button type="button" data-ir="${i}" aria-label="${i + 1}: ${nome(x.id)}"><span></span><b aria-hidden="true">${i + 1}</b></button></li>`).join('')}</ol>`}
    <ol class="lista cadeia-elos">${g.elos.map((l) => `<li class="item"><span class="marca-txt ${l.acertou ? 'ok' : 'nao'}">${l.acertou ? ICONES.check : ICONES.x}</span>
      <span class="corpo"><span class="nome">${nome(l.de)} → ${nome(l.certa)}</span>${l.acertou ? (l.quase ? '<br><span class="meta">Depois da dica</span>' : '') : `<br><span class="meta">Você escolheu ${nome(l.escolhida)}</span>`}</span></li>`).join('')}</ol>
    ${v && !g.texto ? `<button type="button" class="botao discreto" data-revisar="${v.de}">Estudar ${nome(v.de)}</button>` : ''}
    <p class="sutil pequeno mov-origem">Os bonecos são esquemas tirados dos passos das fichas. No detalhe, vale o vídeo da aula.</p>`;
  p.painel.querySelectorAll('[data-revisar]').forEach((x) => { x.onclick = () => { parar(); jogo = null; estudar('avulsa', { tecnicaId: x.dataset.revisar }, p.irPara); }; });
  p.painel.querySelector('[data-outra]').onclick = () => { parar(); jogo = null; renderInicio(p.el, p.irPara); window.scrollTo(0, 0); };
  avisar(`Fim da luta: ${r.deCara} de ${g.elos.length} de primeira.`);
  focar('.resultado');
  if (g.texto) return;
  const rever = p.painel.querySelector('[data-rever]'), fim = g.lista.length - 1, tira = [...p.painel.querySelectorAll('[data-ir]')];
  const marcar = (x) => tira.forEach((k, i) => { if (i === x.trecho) k.setAttribute('aria-current', 'step'); else k.removeAttribute('aria-current'); });
  tira.forEach((k, i) => { const poses = posesDo(i); miniatura(k.firstElementChild, poses[0], { camera: g.filme[i].camera, proporcao: 0.72, poses }); k.onclick = () => { parar(); rever.textContent = 'Rever a luta'; marcar(mostrar(inicioDo(i))); }; });
  rever.onclick = () => {
    if (reduzido()) { marcar(mostrar(g.tempo >= fim ? 0 : g.tempo + 1)); rever.textContent = g.tempo >= fim ? 'Rever a luta' : 'Próximo quadro'; return; }
    if (animacao) { parar(); mostrar(g.tempo); rever.textContent = 'Continuar'; return; }
    if (g.tempo >= fim) mostrar(0);
    rever.textContent = 'Pausar';
    tocar(fim, { aCada: marcar, aoFim: () => { rever.textContent = 'Rever a luta'; } });
  };
}
