// A luta do baralho na tela. As regras ficam em baralho.js; aqui só as fases:
// escolher → pergunta → retorno → ataque → (socorro) → defesa → escolher … → fim.
import * as B from '../jogos/baralho.js';
import { carregarPerguntas, posicao, serveNoFoco, tecnica } from '../nucleo/dados.js';
import { hoje } from '../nucleo/datas.js';
import * as E from '../nucleo/estado.js';
import { desenhoPosicaoHtml, esc, ICONES, montarDesenhos, toast } from '../nucleo/ui.js';
import { baralhoAtual, chefeHtml, forcaHtml, listaTecnicas, tipoCarta } from './jogar.js';
import { alternativasHtml } from './principio.js';

let luta = null; // { p, fase, chefao, semana, j, pergunta, escolha, efeito, ataque, leitura, defesa, nota }
let comeco = 'em-pe';

/** Entrada pela rota. Continua a luta em andamento; encerrada, ou de outro tipo, começa de novo. */
export function renderLuta(el, irPara, param) {
  const chefao = param === 'chefe';
  if (luta && (luta.registro || luta.chefao !== chefao)) luta = null;
  if (luta) desenhar(el, irPara);
  else telaInicio(el, irPara, chefao);
}

function desenhar(el, irPara) {
  const telas = { escolher: telaEscolher, pergunta: telaPergunta, retorno: telaPergunta, socorro: telaPergunta, ataque: telaAtaque, defesa: telaAtaque, fim: telaFim };
  telas[luta.fase](el, irPara);
  montarDesenhos(el);
}

function mostrar(el, irPara, fase, mudancas = {}) {
  Object.assign(luta, mudancas, { fase });
  desenhar(el, irPara);
  window.scrollTo(0, 0);
  el.querySelector('[data-foco]')?.focus({ preventScroll: true });
}

/** Depois da resposta, a tela fica onde está e o botão de seguir aparece. */
function levarAoBotao(el) {
  const b = el.querySelector('[data-seguir]');
  b?.focus({ preventScroll: true });
  b?.scrollIntoView({ block: 'nearest' });
}

function telaInicio(el, irPara, chefao) {
  const data = hoje();
  const { chefe, aberto, semana } = B.chefeDaSemana(data);
  const { cartas } = baralhoAtual();
  el.innerHTML = `<div class="jogar">
    <a class="voltar" href="#/jogar">${ICONES.voltar}Jogar</a>
    <h2 class="titulo-tela">${chefao ? 'Enfrentar o chefão' : 'Baralho de luta'}</h2>
    ${chefao ? chefeHtml(data, false) : ''}
    <div class="cartao">
      <h3>Como funciona</h3>
      <ol class="regras-luta">
        <li>Jogue uma carta que sirva para a posição e responda sobre ela.</li>
        <li>Ele ataca. Pelo começo do movimento, diga que golpe vem.</li>
        <li>Finalização certa tira fôlego. Quem zera é finalizado.</li>
        <li>Depois de ${B.RODADAS} rodadas, vencem os pontos. No empate, vale o fôlego.</li>
      </ol>
      ${chefao ? `<p class="apoio">Você começa em: ${esc(posicao(chefe.inicio).nome)}. Ele tem mais fôlego e golpes mais fortes.</p>`
        : `<fieldset><legend>Onde começar</legend><div class="chips">${Object.entries(B.INICIOS).map(([id, r]) => `<button type="button" class="chip" data-inicio="${id}" aria-pressed="${comeco === id}">${r}</button>`).join('')}</div></fieldset>`}
      <p class="apoio">${cartas.length} cartas no baralho. <a href="#/baralho">Mudar as cartas</a></p>
      ${chefao && !aberto ? '<p><strong>A luta abre na sexta-feira.</strong></p><a class="botao secundario largo" href="#/luta">Treinar com o baralho</a>'
        : '<button type="button" class="botao fita largo alto" data-comecar>Começar a luta</button>'}
    </div></div>`;
  el.querySelectorAll('[data-inicio]').forEach((b) => b.addEventListener('click', () => {
    comeco = b.dataset.inicio;
    el.querySelectorAll('[data-inicio]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  }));
  el.querySelector('[data-comecar]')?.addEventListener('click', () => {
    // Uma luta é com ou sem kimono, nunca as duas: em "todas", os golpes dele e as cartas emprestadas são de kimono.
    const foco = E.obter().config.foco === 'nogi' ? 'nogi' : 'gi';
    luta = { chefao, semana: chefao ? semana : null, p: B.novaPartida({ cartas, chefe: chefao ? chefe : null, inicio: comeco, serve: (t) => serveNoFoco(t, foco) }) };
    mostrar(el, irPara, 'escolher');
  });
}

function moldura(el, irPara, corpo) {
  const { p } = luta;
  const lado = (nome, x, teto, eu) => `<div class="lutador${eu ? ' eu' : ''}"><span class="nome">${esc(nome)}</span><strong class="num num-m">${x.pontos}<span class="visual-oculto"> pontos</span></strong>
    <span class="folego"><span class="barra" aria-hidden="true"><span style="width:${(x.folego / teto) * 100}%"></span></span><span class="apoio">Fôlego ${x.folego}</span></span></div>`;
  el.innerHTML = `<div class="jogar">
    <header class="cab-analise"><button type="button" class="voltar" data-sair>${ICONES.voltar}Sair</button><span class="apoio onde">${p.fim ? 'Fim de luta' : `Rodada ${p.rodada} de ${B.RODADAS}`}</span></header>
    <div class="placar-luta">${lado('Você', p.eu, B.FOLEGO, true)}${lado(p.rival.nome, p.ele, luta.chefao ? B.FOLEGO + 2 : B.FOLEGO, false)}</div>
    ${corpo}</div>`;
  el.querySelector('[data-sair]').addEventListener('click', () => {
    if (!p.fim && p.decisoes && !confirm('Sair agora encerra esta luta sem registrar. Sair?')) return;
    luta = null;
    irPara('#/jogar');
  });
}

const lugarHtml = () => `<div class="lugar">${desenhoPosicaoHtml(luta.p.pos)}<div><p class="apoio sem-margem">Você está em</p><h2 tabindex="-1" data-foco>${esc(posicao(luta.p.pos).nome)}</h2></div></div>`;

function efeitoTexto(r, meu) {
  if (!r) return '';
  if (r.finalizou) return meu ? 'Ele bateu. Fim de luta!' : 'O golpe encaixou e você bateu.';
  const partes = [];
  if (r.pontos) partes.push(`${meu ? 'Você' : 'Ele'} fez ${r.pontos} pontos.`);
  if (r.dano) partes.push(`${meu ? 'Ele' : 'Você'} perdeu ${r.dano} de fôlego.`);
  if (r.ganho) partes.push(`${meu ? 'Você' : 'Ele'} recuperou fôlego.`);
  return `${partes.join(' ')} Agora você está em: ${posicao(luta.p.pos).nome}.`;
}

function telaEscolher(el, irPara) {
  const { p } = luta;
  const opcoes = B.jogadas(p);
  const outras = p.cartas.filter((c) => !c.usada && !opcoes.some((j) => j.id === c.id));
  const aviso = !opcoes.length ? 'Nenhuma carta serve aqui.' : opcoes[0].avulsa ? 'Seu baralho não tem carta para cá. O parceiro emprestou esta:' : 'Escolha uma carta:';
  const cartaHtml = (j) => {
    const pontos = B.pontosDe(j.t);
    const custos = [`Gasta ${j.custo} de fôlego`, pontos && `vale ${pontos} pontos`, !j.pode && 'falta fôlego', j.t.objetivo_tipo === 'finalizar' && 3 + j.forca >= p.ele.folego && 'pode finalizar'].filter(Boolean).join(' · ');
    return `<button type="button" class="carta" data-carta="${esc(j.id)}" ${j.pode ? '' : 'disabled'}>
      <span class="carta-topo"><span class="apoio">${[tipoCarta(j.t), j.cansada && 'cansada', j.emprestada && 'emprestada'].filter(Boolean).join(' · ')}</span>${forcaHtml(j.forca)}</span>
      <strong>${esc(j.t.nome)}</strong><span class="apoio">${custos}</span></button>`;
  };
  moldura(el, irPara, `${lugarHtml()}
    <p><strong>Sua vez.</strong> ${aviso}</p>
    <div class="mao">${opcoes.map(cartaHtml).join('')}
      <button type="button" class="carta respirar" data-respirar><strong>Respirar</strong><span class="apoio">Recupera até ${B.DESCANSO} de fôlego e passa a vez</span></button></div>
    ${outras.length ? `<details class="mt-3"><summary>Cartas para outras posições (${outras.length})</summary><ul class="outras">${outras.map((c) => {
      const t = tecnica(c.id);
      return `<li>${esc(t.nome)}<span class="apoio">${B.ehDefesa(t) ? 'Entra quando ele atacar' : esc(t.posicao_partida)}</span></li>`;
    }).join('')}</ul></details>` : ''}`);
  el.querySelectorAll('[data-carta]').forEach((b) => b.addEventListener('click', () => perguntar(el, irPara, opcoes.find((j) => j.id === b.dataset.carta), 'pergunta')));
  el.querySelector('[data-respirar]').addEventListener('click', () => { B.respirar(p); vezDele(el, irPara); });
}

async function perguntar(el, irPara, j, fase) {
  const minha = luta;
  el.querySelectorAll('button:not([data-sair])').forEach((b) => { b.disabled = true; });
  let pergunta = null;
  try {
    await carregarPerguntas([j.t]);
    // Saiu da tela enquanto baixava: não sorteia nem desenha por cima da outra tela.
    if (luta !== minha || !el.querySelector('.placar-luta')) return;
    pergunta = B.perguntaDaCarta(luta.p, j.t);
  } catch { /* sem internet e sem as perguntas guardadas */ }
  if (luta !== minha || !el.querySelector('.placar-luta')) return;
  if (pergunta) { mostrar(el, irPara, fase, { j, pergunta, escolha: null, efeito: null }); return; }
  toast('Não deu para abrir a pergunta desta carta. Confira a internet.');
  if (fase === 'socorro') defender(el, irPara, null); else desenhar(el, irPara);
}

/** Pergunta de uma carta: a sua jogada ou a carta de defesa na hora do golpe. */
function telaPergunta(el, irPara) {
  const { p, j, pergunta: { q, ordem }, escolha, fase } = luta;
  const feito = escolha !== null, certo = feito && Number(escolha) === q.correta, defesa = fase === 'socorro';
  moldura(el, irPara, `
    <p class="apoio sem-margem">${defesa ? 'Você não leu o golpe. Última chance, sua carta de defesa:' : 'Você jogou'}</p>
    <h2 class="nome-jogada">${esc(j.t.nome)}</h2>
    <p class="pergunta" tabindex="-1" data-foco>${esc(q.enunciado)}</p>
    ${alternativasHtml(ordem.map((i) => ({ id: String(i), texto: q.alternativas[i] })), String(q.correta), escolha, q.enunciado)}
    ${feito ? `<div class="explicacao ${certo ? '' : 'errou'}" role="status"><div class="tit">${certo ? `${ICONES.check}A carta entrou` : `${ICONES.x}A carta falhou`}</div>${esc(q.explicacoes[escolha])}${certo ? '' : ` ${esc(q.explicacoes[q.correta])}`}
      <p class="efeito">${certo ? esc(efeitoTexto(luta.efeito, true)) : 'Você gastou fôlego e ele descansou.'}</p></div>
      <button type="button" class="botao fita largo alto mt-3" data-seguir>${p.fim ? 'Ver resultado' : 'Vez dele'}</button>` : ''}`);
  if (!feito) el.querySelectorAll('[data-op]').forEach((b) => b.addEventListener('click', () => {
    const acertou = Number(b.dataset.op) === q.correta;
    if (defesa) { defender(el, irPara, acertou, q.explicacoes[q.correta]); return; }
    Object.assign(luta, { efeito: B.jogar(p, j.id, acertou), escolha: b.dataset.op, fase: 'retorno' });
    desenhar(el, irPara);
    levarAoBotao(el);
  }));
  el.querySelector('[data-seguir]')?.addEventListener('click', () => (p.fim ? encerrar(el, irPara) : vezDele(el, irPara)));
}

function vezDele(el, irPara) {
  mostrar(el, irPara, 'ataque', { ataque: B.ataqueDoRival(luta.p), leitura: null, defesa: null, nota: '' });
}

/** salvou: null sem carta de defesa; true ou false conforme a resposta sobre ela. */
function defender(el, irPara, salvou, explicacao = '') {
  const { p, ataque, leitura, j } = luta;
  const nota = salvou === null ? '' : `${j.t.nome} ${salvou ? 'segurou' : 'não segurou'}. ${explicacao}`;
  Object.assign(luta, { defesa: B.defender(p, ataque, leitura, salvou), nota, fase: 'defesa' });
  desenhar(el, irPara);
  levarAoBotao(el);
}

function telaAtaque(el, irPara) {
  const { p, ataque: a, leitura, defesa, nota } = luta;
  const seguir = `<button type="button" class="botao fita largo alto mt-3" data-seguir>${p.fim || p.rodada >= B.RODADAS ? 'Ver resultado' : 'Próxima rodada'}</button>`;
  if (!a) moldura(el, irPara, `${lugarHtml()}<div class="explicacao" role="status"><div class="tit">Ele segurou a posição e respirou</div>Fôlego dele: ${p.ele.folego}.</div>${seguir}`);
  else {
    const certo = defesa?.acertou || defesa?.salvou;
    const titulo = defesa?.acertou ? 'Você leu o golpe' : certo ? 'A carta de defesa segurou' : 'O golpe entrou';
    moldura(el, irPara, `${defesa ? '' : lugarHtml()}
      <h3>Ele começa assim:</h3>
      <ul class="sinais">${a.sinais.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
      <p class="pergunta">O que vem aí?</p>
      ${alternativasHtml(a.opcoes.map((t) => ({ id: t.id, texto: t.nome })), a.t.id, defesa ? leitura : null, 'O que vem aí?')}
      ${defesa ? `<div class="explicacao ${certo ? '' : 'errou'}" role="status"><div class="tit">${certo ? ICONES.check : ICONES.x}${titulo}</div>
        ${defesa.acertou ? 'Ele gastou fôlego à toa.' : `Era ${esc(a.t.nome)}. ${esc(nota)}`}
        ${defesa.efeito ? `<p class="efeito">${esc(efeitoTexto(defesa.efeito, false))}</p>` : ''}</div>${seguir}` : ''}`);
  }
  if (a && !defesa) el.querySelectorAll('[data-op]').forEach((b) => b.addEventListener('click', () => {
    luta.leitura = b.dataset.op;
    const carta = luta.leitura === a.t.id ? null : B.socorro(p, a);
    if (carta) perguntar(el, irPara, carta, 'socorro');
    else defender(el, irPara, null);
  }));
  el.querySelector('[data-seguir]')?.addEventListener('click', () => (B.virarRodada(p) ? encerrar(el, irPara) : mostrar(el, irPara, 'escolher')));
}

function encerrar(el, irPara) {
  luta.registro ??= E.registrarLuta(B.resumo(luta.p, luta.semana));
  mostrar(el, irPara, 'fim');
}

function telaFim(el, irPara) {
  const { p, chefao } = luta;
  const como = { finalizacao: `Por finalização: ${tecnica(p.fim.tecnicaId)?.nome ?? ''}`, pontos: `Por pontos: ${p.eu.pontos} a ${p.ele.pontos}`, folego: 'Empate nos pontos, decidido no fôlego' }[p.fim.motivo];
  moldura(el, irPara, `
    <section class="cartao" aria-label="Resultado da luta"><h2 tabindex="-1" data-foco>${p.fim.venceu ? 'Você venceu!' : 'Ele venceu desta vez'}</h2><p>${esc(como)}.</p>
      <p class="apoio sem-margem">${p.acertos} de ${p.decisoes} decisões certas.${p.fim.venceu ? '' : ' Perder não tira nada.'}</p></section>
    ${p.erros.length ? `<h3>Onde travou</h3>${listaTecnicas(p.erros, () => 'Rever a ficha')}` : ''}
    ${p.semCarta.length ? `<p class="apoio mt-3">Faltou carta para: ${esc(p.semCarta.map((id) => posicao(id).nome).join('; '))}. Aprove uma técnica dessas posições no quiz.</p>` : ''}
    <div class="linha mt-3"><button type="button" class="botao fita" data-de-novo>Lutar de novo</button><a class="botao discreto" href="#/jogar">Voltar a Jogar</a></div>`);
  el.querySelector('[data-de-novo]').addEventListener('click', () => { renderLuta(el, irPara, chefao ? 'chefe' : ''); window.scrollTo(0, 0); });
}
