// Área Jogar: regra do dia, princípio secreto, chefão da semana e baralho. Tudo é treino livre.
import * as B from '../jogos/baralho.js';
import { base, posicaoDoTexto, serveNoFoco, tecnica } from '../nucleo/dados.js';
import { dataCurta, hoje } from '../nucleo/datas.js';
import * as E from '../nucleo/estado.js';
import { descobertas } from '../jogos/regra-do-dia.js';
import { esc, ICONES, toast } from '../nucleo/ui.js';
import { montarRegra } from './regra.js';

const NOMES_TIPO = { proteger: 'Proteger', sair: 'Sair', controlar: 'Controlar', derrubar: 'Derrubar', inverter: 'Raspar', finalizar: 'Finalizar', passar: 'Passar' };
export const tipoCarta = (t) => NOMES_TIPO[t.objetivo_tipo] ?? '';
export const forcaHtml = (n) => `<span class="forca" role="img" aria-label="Força ${n} de 3">${[1, 2, 3].map((i) => `<i class="${i <= n ? 'cheia' : ''}"></i>`).join('')}</span>`;

const itemTecnica = (id, meta) => `<li><a class="item" href="#/tecnica/${esc(id)}"><span class="corpo"><span class="nome">${esc(tecnica(id)?.nome ?? id)}</span><br><span class="meta">${esc(meta)}</span></span><span class="seta">${ICONES.seta}</span></a></li>`;
export const listaTecnicas = (ids, meta) => `<ul class="lista">${ids.map((id) => itemTecnica(id, meta(id))).join('')}</ul>`;

function cartasLiberadas() {
  const { progresso, config } = E.obter(), vencidas = E.revisoesPendentes();
  return B.liberadas(progresso, (t) => serveNoFoco(t, config.foco)).map((t) => B.carta(t.id, progresso, vencidas));
}

/** O baralho escolhido, só com cartas ainda liberadas. Sem escolha (ou com poucas), o app monta. */
export function baralhoAtual() {
  const livres = cartasLiberadas();
  const daqui = (ids) => ids.map((id) => livres.find((c) => c.id === id)).filter(Boolean).slice(0, B.TAMANHO);
  const escolhidas = daqui(E.obter().jogos.baralho.ids);
  const automatico = escolhidas.length < B.MINIMO;
  return { livres, automatico, cartas: automatico ? daqui(B.montarSozinho(livres)) : escolhidas };
}

export function chefeHtml(data, comBotao = true) {
  const { chefe, aberto, semana } = B.chefeDaSemana(data);
  const { jogos, progresso } = E.obter();
  const lutas = jogos.partidas.filter((p) => p.semana === semana && p.rival === chefe.id);
  const venceu = lutas.some((p) => p.venceu);
  return `<section class="cartao chefe" aria-labelledby="t-chefe">
    <div class="cartao-cabeca"><h3 id="t-chefe">Chefão da semana</h3><span class="selo ${venceu ? 'certo' : 'sol'}">${venceu ? 'Vencido' : aberto ? 'Aberto até domingo' : 'Abre na sexta'}</span></div>
    <p class="chefe-nome">${esc(chefe.nome)}</p>
    <p>${esc(chefe.plano)}</p>
    <p class="apoio">${esc(chefe.dica)}</p>
    <h4>Estude antes</h4>
    ${listaTecnicas(chefe.estudo, (id) => ((progresso[id]?.aprovacoes ?? 0) > 0 ? 'Aprovada no quiz' : 'Ainda não aprovada no quiz'))}
    ${lutas.length ? `<p class="apoio">${lutas.length === 1 ? '1 luta' : `${lutas.length} lutas`} nesta semana. Perder não tira nada.</p>` : ''}
    ${!comBotao ? '' : aberto ? '<a class="botao fita largo alto" href="#/luta/chefe">Enfrentar</a>' : '<p class="sem-margem"><strong>A luta abre na sexta-feira.</strong> Até lá, treine com o baralho.</p>'}
  </section>`;
}

export function renderJogar(el) {
  const data = hoje();
  const { jogos, treinos } = E.obter();
  const { cartas, automatico } = baralhoAtual();
  const cansadas = cartas.filter((c) => c.cansada).length;
  const principio = jogos.principios[data];
  const consertados = Object.values(jogos.consertos).filter((x) => x.resultado !== 'viu').length;
  const lidas = (jogo) => Object.entries(jogos.leitura).filter(([id, x]) => id.startsWith(jogo + ':') && x.resultado === 'acertou').length;
  const seloLidas = (n) => (n ? `<span class="selo sol">${n} ${n === 1 ? 'certa' : 'certas'}</span>` : '');
  const notas = descobertas(treinos).slice(0, 5);
  el.innerHTML = `<div class="jogar">
    <h2 class="titulo-tela">Jogar</h2>
    <p class="apoio">Treino livre: nada aqui conta para a meta do dia nem para as sequências.</p>
    <div class="jogar-grade">
      <section class="cartao destaque-jogo" aria-labelledby="t-baralho">
        <div class="cartao-cabeca"><h3 id="t-baralho">Baralho de luta</h3>${jogos.partidas.length ? `<span class="selo sol">${jogos.partidas.filter((p) => p.venceu).length} de ${jogos.partidas.length} vencidas</span>` : ''}</div>
        <p>Suas técnicas aprovadas viram cartas. Escolha a certa para a posição, responda sobre ela e leia o ataque dele.</p>
        <p class="apoio">${cartas.length} cartas${automatico ? ', escolhidas pelo app' : ''}${cansadas ? ` · ${cansadas} ${cansadas === 1 ? 'cansada, esperando' : 'cansadas, esperando'} revisão` : ''}</p>
        <a class="botao fita largo alto" href="#/luta">Lutar</a>
        <a class="botao discreto largo mt-2" href="#/baralho">Ver e montar o baralho</a>
      </section>
      ${chefeHtml(data)}
      <section class="cartao" aria-labelledby="t-domino">
        <div class="cartao-cabeca"><h3 id="t-domino">Efeito dominó</h3>${jogos.domino ? `<span class="selo sol">Recorde: ${jogos.domino.pontos}</span>` : ''}</div>
        <p>Cada técnica começa onde a anterior terminou. Até onde vai a sua corrente?</p>
        <a class="botao secundario largo" href="#/domino">Montar a corrente</a>
      </section>
      <section class="cartao" aria-labelledby="t-roleta">
        <div class="cartao-cabeca"><h3 id="t-roleta">Roleta do professor</h3></div>
        <p>Uma técnica do exame, 60 segundos e uma chance de demonstrar.</p>
        <a class="botao secundario largo" href="#/roleta">Girar a roleta</a>
      </section>
      <section class="cartao" aria-labelledby="t-filmar">
        <div class="cartao-cabeca"><h3 id="t-filmar">Filme-se e compare</h3></div>
        <p>Seu vídeo ao lado do vídeo do professor, em câmera lenta.</p>
        <a class="botao secundario largo" href="#/filmar">Escolher a técnica</a>
      </section>
      <section class="cartao" aria-labelledby="t-sinta">
        <div class="cartao-cabeca"><h3 id="t-sinta">Assista e sinta</h3></div>
        <p>Veja o trecho, imagine que é você e repita só na cabeça, em 2 ou 3 minutos.</p>
        <a class="botao secundario largo" href="#/sinta">Escolher a técnica</a>
      </section>
      <section class="cartao" aria-labelledby="t-principio">
        <div class="cartao-cabeca"><h3 id="t-principio">Princípio secreto</h3>${principio ? `<span class="selo certo">Hoje: ${principio.acertos} de 2</span>` : ''}</div>
        <p>Três técnicas diferentes, uma ideia em comum. Descubra qual é.</p>
        <a class="botao ${principio ? 'discreto' : 'secundario'} largo" href="#/principio">${principio ? 'Jogar outra' : 'Jogar a de hoje'}</a>
      </section>
      <section class="cartao" aria-labelledby="t-conserta">
        <div class="cartao-cabeca"><h3 id="t-conserta">Congela e conserta</h3>${consertados ? `<span class="selo sol">${consertados} ${consertados === 1 ? 'consertado' : 'consertados'}</span>` : ''}</div>
        <p>O boneco congela com uma parte do corpo no lugar errado. Ache qual é e arraste até o certo.</p>
        <a class="botao secundario largo" href="#/conserta">Consertar</a>
      </section>
      <section class="cartao" aria-labelledby="t-sombra">
        <div class="cartao-cabeca"><h3 id="t-sombra">Sombra</h3>${seloLidas(lidas('sombra'))}</div>
        <p>A silhueta aparece por 2 segundos. Que posição é e quem está em vantagem?</p>
        <a class="botao secundario largo" href="#/sombra">Ler a posição</a>
      </section>
      <section class="cartao" aria-labelledby="t-antes">
        <div class="cartao-cabeca"><h3 id="t-antes">Três segundos antes</h3>${seloLidas(lidas('antes'))}</div>
        <p>O movimento começa e congela. Escolha o que vem agora.</p>
        <a class="botao secundario largo" href="#/antes">Prever o movimento</a>
      </section>
      <section class="cartao" aria-labelledby="t-peso">
        <div class="cartao-cabeca"><h3 id="t-peso">Onde está o peso?</h3>${seloLidas(lidas('peso'))}</div>
        <p>Toque no ponto que segura, prende ou solta o corpo. Depois veja o que acontece.</p>
        <a class="botao secundario largo" href="#/peso">Achar o apoio</a>
      </section>
      <div class="cartao" data-regra></div>
    </div>
    ${notas.length ? `<section class="secao" aria-labelledby="t-notas"><h3 id="t-notas">O que você descobriu</h3>
      <ul class="descobertas">${notas.map((n) => `<li><p>${esc(n.texto)}</p><p class="apoio">${esc(dataCurta(n.data))} · ${esc(n.regra.texto)}</p></li>`).join('')}</ul></section>` : ''}
    <section class="secao" aria-labelledby="t-outros"><h3 id="t-outros">Outros treinos de decisão</h3>
      <ul class="lista">
        <li><a class="item" href="#/simulador"><span class="corpo"><span class="nome">Simulador de combate</span><br><span class="meta">Um lance por vez, com ou sem relógio</span></span><span class="seta">${ICONES.seta}</span></a></li>
        <li><a class="item" href="#/cadeia"><span class="corpo"><span class="nome">Cadeia do parceiro</span><br><span class="meta">Recorde: ${E.recordeCadeia()} de ${E.ELOS_CADEIA} elos</span></span><span class="seta">${ICONES.seta}</span></a></li>
      </ul></section>
  </div>`;
  montarRegra(el.querySelector('[data-regra]'));
}

export function renderBaralho(el) {
  const { livres, cartas, automatico } = baralhoAtual();
  const ids = cartas.map((c) => c.id);
  const grupos = new Map();
  for (const c of livres) {
    const pos = posicaoDoTexto(tecnica(c.id).posicao_partida);
    if (!grupos.has(pos.id)) grupos.set(pos.id, { nome: pos.nome, ordem: base.posicoes.indexOf(pos), cartas: [] });
    grupos.get(pos.id).cartas.push(c);
  }
  const linha = (c) => {
    const t = tecnica(c.id);
    const notas = [tipoCarta(t), B.ehDefesa(t) && 'entra quando ele atacar', c.emprestada && 'emprestada', c.cansada && 'cansada'].filter(Boolean).join(' · ');
    return `<label class="carta-linha"><input type="checkbox" value="${esc(c.id)}" ${ids.includes(c.id) ? 'checked' : ''}><span class="corpo"><strong>${esc(t.nome)}</strong><span class="apoio">${notas}</span></span>${forcaHtml(c.forca)}</label>`;
  };
  el.innerHTML = `<div class="jogar">
    <a class="voltar" href="#/jogar">${ICONES.voltar}Jogar</a>
    <h2 class="titulo-tela">Meu baralho</h2>
    <p>Aprove uma técnica no quiz e ela vira carta. As revisões deixam a carta mais forte. Com a revisão vencida, ela fica cansada e gasta mais fôlego.</p>
    <div class="linha baralho-topo"><span class="num num-m">${ids.length}<span class="de"> de ${B.TAMANHO}</span></span><span class="apoio">cartas${automatico ? ' escolhidas pelo app' : ''}</span><span class="espaco"></span><button type="button" class="botao discreto" data-auto>Montar para mim</button></div>
    <p class="apoio">Faltou carta para uma posição? O parceiro empresta uma básica na hora. O mínimo são ${B.MINIMO} cartas.</p>
    ${[...grupos.values()].sort((a, b) => a.ordem - b.ordem).map((g) => `<fieldset class="cartas-grupo"><legend>${esc(g.nome)}</legend>${g.cartas.map(linha).join('')}</fieldset>`).join('')}
    <a class="botao fita largo alto mt-4" href="#/luta">Lutar com este baralho</a>
  </div>`;
  const salvar = (lista, foco) => { E.salvarBaralho(lista); renderBaralho(el); el.querySelector(foco)?.focus({ preventScroll: true }); };
  el.querySelector('[data-auto]').addEventListener('click', () => { salvar(B.montarSozinho(livres), '[data-auto]'); toast('Baralho montado.'); });
  el.querySelectorAll('.carta-linha input').forEach((c) => c.addEventListener('change', () => {
    const lista = c.checked ? [...ids, c.value] : ids.filter((x) => x !== c.value);
    if (lista.length > B.TAMANHO) { c.checked = false; toast(`O baralho tem ${B.TAMANHO} cartas. Tire uma antes.`); return; }
    if (lista.length < B.MINIMO) { c.checked = true; toast(`Fique com pelo menos ${B.MINIMO} cartas.`); return; }
    salvar(lista, `input[value="${c.value}"]`);
  }));
}
