// Exame simulado: o app chama a técnica, o aluno demonstra, confere os passos e diz como foi.
import { gravarLocal, lerLocal } from '../nucleo/armazenamento.js';
import { base, nomeBloco, tecnica } from '../nucleo/dados.js';
import { dataCurta } from '../nucleo/datas.js';
import * as E from '../nucleo/estado.js';
import * as S from '../regras/simulado.js';
import { usuarioAtual } from '../nucleo/sincronizacao.js';
import { esc, ICONES } from '../nucleo/ui.js';
import { estudar } from './analise.js';

// O celular pode fechar a página no meio da demonstração: o simulado aberto fica só neste aparelho.
const chave = () => 'tatame.simulado.v1.' + (usuarioAtual()?.uid ? 'conta.' + encodeURIComponent(usuarioAtual().uid) : 'visitante');
const VALE = 24 * 3600e3;
const guardar = (x) => gravarLocal(chave(), x);
function aberto() {
  const x = lerLocal(chave());
  if (!x || !Array.isArray(x.ids) || !x.ids.length || !Array.isArray(x.itens) || x.itens.length >= x.ids.length || !(Date.now() - x.em < VALE) || x.ids.some((id) => !tecnica(id))) return null;
  return x;
}

const topo = (onde) => `<header class="cab-analise"><a class="voltar" href="#/planejamento/exame">${ICONES.voltar}Exame</a><span class="apoio onde">${onde}</span></header>`;
const focar = (el) => { window.scrollTo(0, 0); el.querySelector('[data-foco]')?.focus({ preventScroll: true }); };
const n = (x, um, varios) => `${x} ${x === 1 ? um : varios}`;
const simulados = () => E.obter().jogos.simulados;

/** Os passos para o aluno comparar com o que fez. */
export function conferirHtml(t) {
  const lista = (itens) => itens.map((p) => `<li>${esc(p)}</li>`).join('');
  return `<section class="cartao" aria-labelledby="t-conferir"><h3 id="t-conferir">Confira</h3>
      <ol>${lista(t.passos)}</ol>
      <h4>Pontos de atenção</h4><ul>${lista(t.pontos_atencao)}</ul>
      <p class="sem-margem"><strong>Erro comum:</strong> ${esc(t.erro_comum)}</p></section>`;
}

function comecar(el, irPara, ids) {
  guardar({ ids, itens: [], conferindo: '', em: Date.now() });
  chamada(el, irPara);
  focar(el);
}

export function renderSimulado(el, irPara) {
  const x = aberto(), feitos = simulados(), c = S.cobertura(feitos, base.tecnicas), falta = S.faltaram(feitos, base.tecnicas), ultimo = S.inteiros(feitos).at(-1);
  el.innerHTML = `<div class="simulado">
    ${topo('')}
    <h2 class="titulo-tela" tabindex="-1" data-foco>Exame simulado</h2>
    <p>O app chama uma técnica do roteiro. Você demonstra sem consultar, confere os passos e marca como foi.</p>
    ${x ? `<section class="cartao" aria-labelledby="t-aberto"><h3 id="t-aberto">Simulado em andamento</h3>
      <p>Você está na técnica ${x.itens.length + 1} de ${x.ids.length}.</p>
      <div class="linha"><button type="button" class="botao fita" data-continuar>Continuar</button><button type="button" class="botao texto" data-descartar>Descartar</button></div></section>` : ''}
    <section class="cartao" aria-labelledby="t-novo"><h3 id="t-novo">${x ? 'Ou comece outro' : 'Quantas técnicas?'}</h3>
      <div class="simulado-tamanhos">${[['curto', 'Rápido'], ['medio', 'Médio'], ['longo', 'Completo']].map(([k, nome]) => `<button type="button" class="botao ${k === 'curto' && !x ? 'fita' : 'secundario'}" data-tamanho="${k}">${nome} · ${S.TAMANHOS[k]}</button>`).join('')}</div>
      <p class="apoio">Entram obrigatórias e técnicas de vários blocos, primeiro as que nunca caíram. É um sorteio do app: o examinador pode cobrar de outro jeito.</p>
      <p class="apoio sem-margem"><strong>Com parceiro:</strong> combine o ritmo e solte ao primeiro sinal. <strong>Sozinho:</strong> faça devagar, no ar, e fale os passos em voz alta. Quedas, só no tatame e com parceiro.</p></section>
    ${ultimo ? `<section class="cartao" aria-labelledby="t-como"><h3 id="t-como">Como está</h3>
      <p>Último, em ${esc(dataCurta(ultimo.data))}: ${ultimo.itens.filter((i) => i.r === 'fez').length} de ${ultimo.itens.length} feitas inteiras.</p>
      <p class="apoio">${c.vistas} de ${c.total} técnicas do roteiro já caíram. ${c.feitas} saíram inteiras na última vez.</p>
      ${falta.length ? `<button type="button" class="botao secundario largo" data-refazer>Refazer ${falta.length === 1 ? 'a que faltou' : `${Math.min(falta.length, S.TAMANHOS.medio)} que faltaram`}</button>` : ''}</section>` : ''}
  </div>`;
  el.querySelector('[data-continuar]')?.addEventListener('click', () => { chamada(el, irPara); focar(el); });
  el.querySelector('[data-descartar]')?.addEventListener('click', () => { guardar(null); renderSimulado(el, irPara); focar(el); });
  el.querySelectorAll('[data-tamanho]').forEach((b) => b.addEventListener('click', () => comecar(el, irPara, S.sortear(base.tecnicas, feitos, b.dataset.tamanho, Date.now()))));
  el.querySelector('[data-refazer]')?.addEventListener('click', () => comecar(el, irPara, falta.slice(0, S.TAMANHOS.medio).map((t) => t.id)));
}

function chamada(el, irPara) {
  const x = aberto();
  if (!x) { renderSimulado(el, irPara); return; }
  const t = tecnica(x.ids[x.itens.length]);
  el.innerHTML = `<div class="simulado">
    ${topo(`${x.itens.length + 1} de ${x.ids.length}`)}
    <p class="apoio sem-margem">${esc(nomeBloco(t.bloco))}${t.obrigatoria ? ' · <strong>obrigatória</strong>' : ''}</p>
    <h2 class="simulado-nome" tabindex="-1" data-foco>${esc(t.nome)}</h2>
    <p>Começa em: <strong>${esc(t.posicao_partida)}</strong></p>
    ${t.seguranca ? `<p class="simulado-cuidado"><strong>Cuidado:</strong> ${esc(t.seguranca)}</p>` : ''}
    ${x.conferindo ? `${conferirHtml(t)}
      ${x.conferindo === 'esqueceu' ? '<button type="button" class="botao fita largo alto" data-r="esqueceu">Próxima</button>'
        : `<h3 id="q-como">Como foi?</h3><div class="simulado-respostas" role="group" aria-labelledby="q-como">${Object.entries(S.RESULTADOS).map(([k, r]) => `<button type="button" class="botao secundario alto" data-r="${k}">${r}</button>`).join('')}</div>`}`
      : `<p>Demonstre do começo ao fim, sem consultar.</p>
      <button type="button" class="botao fita largo alto" data-conferir="fez">Já fiz, conferir</button>
      <button type="button" class="botao discreto largo mt-2" data-conferir="esqueceu">Não lembro</button>`}
    ${x.itens.length ? '<button type="button" class="botao texto mt-3" data-encerrar>Encerrar aqui e ver o resultado</button>' : ''}
  </div>`;
  el.querySelectorAll('[data-conferir]').forEach((b) => b.addEventListener('click', () => {
    guardar({ ...x, conferindo: b.dataset.conferir, em: Date.now() });
    chamada(el, irPara);
    const alvo = el.querySelector('#t-conferir');
    alvo.tabIndex = -1;
    alvo.focus({ preventScroll: true });
    alvo.scrollIntoView({ block: 'nearest' });
  }));
  el.querySelectorAll('[data-r]').forEach((b) => b.addEventListener('click', () => {
    const itens = [...x.itens, { id: t.id, r: b.dataset.r }];
    if (itens.length === x.ids.length) { encerrar(el, irPara, itens); return; }
    guardar({ ...x, itens, conferindo: '', em: Date.now() });
    chamada(el, irPara);
    focar(el);
  }));
  el.querySelector('[data-encerrar]')?.addEventListener('click', () => encerrar(el, irPara, x.itens));
}

function encerrar(el, irPara, itens) {
  guardar(null);
  E.registrarSimulado(itens);
  const de = (r) => itens.filter((x) => x.r === r).map((x) => tecnica(x.id)), fez = de('fez').length;
  const falta = [...de('esqueceu'), ...de('travou')];
  const grupo = (titulo, ts) => (ts.length ? `<h3>${titulo}</h3><ul class="lista">${ts.map((t) => `<li><a class="item" href="#/tecnica/${esc(t.id)}"><span class="corpo"><span class="nome">${esc(t.nome)}</span><br><span class="meta">${esc(nomeBloco(t.bloco))}${t.obrigatoria ? ' · obrigatória' : ''}</span></span><span class="seta">${ICONES.seta}</span></a></li>`).join('')}</ul>` : '');
  el.innerHTML = `<div class="simulado">${topo('Fim do simulado')}
    <section class="cartao"><h2 tabindex="-1" data-foco>${fez} de ${itens.length} feitas inteiras</h2>
      <p class="sem-margem">${falta.length ? `${n(falta.length, 'técnica precisa', 'técnicas precisam')} de treino. Leve a lista para a próxima aula.` : 'Tudo saiu do começo ao fim. No próximo, tente o tamanho maior.'}</p></section>
    ${grupo('Esqueci', de('esqueceu'))}${grupo('Travei', de('travou'))}
    <div class="linha mt-3">${falta.length ? '<button type="button" class="botao fita" data-estudar>Fazer o quiz delas</button><button type="button" class="botao secundario" data-refazer>Refazer só essas</button>' : ''}<button type="button" class="botao discreto" data-outro>Novo simulado</button></div>
    <p class="apoio">O resultado não muda a meta do dia nem as revisões. Sem técnica nova para ver, o plano do exame reforça primeiro o que travou aqui.</p></div>`;
  const ids = falta.map((t) => t.id);
  el.querySelector('[data-estudar]')?.addEventListener('click', () => estudar('simulado', { fila: ids, tecnicaId: ids[0] }, irPara));
  el.querySelector('[data-refazer]')?.addEventListener('click', () => comecar(el, irPara, ids));
  el.querySelector('[data-outro]').addEventListener('click', () => { renderSimulado(el, irPara); focar(el); });
  focar(el);
}

/** Chamada curta para o plano do exame e a prontidão. */
export function simuladoHtml() {
  const u = S.inteiros(simulados()).at(-1);
  return `<section class="cartao" aria-labelledby="t-simulado"><h4 id="t-simulado">Exame simulado</h4>
    <p>${u ? `Último: ${u.itens.filter((x) => x.r === 'fez').length} de ${u.itens.length} feitas inteiras, em ${esc(dataCurta(u.data))}.` : 'O quiz mostra se você sabe. O simulado mostra se você faz.'}</p>
    <a class="botao secundario largo" href="#/simulado">${aberto() ? 'Continuar o simulado' : 'Fazer um simulado'}</a></section>`;
}
