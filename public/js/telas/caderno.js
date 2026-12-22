// Caderno da aula: lista, busca e a folha de anotar. As mesmas anotações aparecem na ficha e antes do quiz.
import { gravarLocal, lerLocal } from '../nucleo/armazenamento.js';
import { tecnica } from '../nucleo/dados.js';
import { dataCurta, dataLonga, hoje } from '../nucleo/datas.js';
import * as E from '../nucleo/estado.js';
import { usuarioAtual } from '../nucleo/sincronizacao.js';
import { abrirFolha, esc, escolherTecnica, fecharFolha, ICONES, toast } from '../nucleo/ui.js';
import * as C from '../regras/caderno.js';

// Anotação sem salvar: fica só neste aparelho, separada por conta.
const chave = () => 'tatame.caderno.v1.' + (usuarioAtual()?.uid ? 'conta.' + encodeURIComponent(usuarioAtual().uid) : 'visitante');

const nomes = (ids, links) => ids.filter(tecnica).map((id) => (links ? `<a href="#/tecnica/${esc(id)}">${esc(tecnica(id).nome)}</a>` : esc(tecnica(id).nome))).join(' · ');

/** Anotações da técnica. Sem `editar` (antes do quiz) nada tira o aluno da sessão. */
export function notasHtml(id, { editar = false } = {}) {
  const notas = C.daTecnica(E.obter().caderno, id);
  if (!notas.length && !editar) return '';
  const uma = (n) => `<li><p class="nota-texto">${esc(n.texto)}</p><p class="apoio sem-margem">${esc(dataCurta(n.data))}${editar ? ` <button type="button" class="botao texto" data-nota="${esc(n.id)}" aria-label="Editar anotação de ${esc(dataCurta(n.data))}">Editar</button>` : ''}</p></li>`;
  return `<section class="cartao caderno-ficha mt-3" aria-labelledby="t-caderno"><h3 id="t-caderno">Do seu caderno</h3>
    ${notas.length ? `<ul class="notas">${notas.slice(0, 2).map(uma).join('')}</ul>` : '<p class="apoio">O que o professor ensinou sobre esta técnica aparece aqui e antes do quiz.</p>'}
    ${notas.length > 2 ? `<details><summary>Mais antigas · ${notas.length - 2}</summary><ul class="notas">${notas.slice(2).map(uma).join('')}</ul></details>` : ''}
    ${editar ? `<button type="button" class="botao discreto" data-anotar>${ICONES.mais}Anotar</button>` : ''}</section>`;
}

/** Liga os botões de notasHtml. */
export function ligarNotas(el, tecnicaId, aoMudar) {
  el.querySelector('[data-anotar]')?.addEventListener('click', () => abrirNota({ tecnicaId, aoMudar }));
  el.querySelectorAll('[data-nota]').forEach((b) => b.addEventListener('click', () => abrirNota({ nota: E.obter().caderno.find((n) => n.id === b.dataset.nota), aoMudar })));
}

/** Folha de anotar. Anotação nova não terminada volta de onde parou. */
export function abrirNota({ nota, tecnicaId, aoMudar, dados, aviso = '' } = {}) {
  const dono = chave();
  if (!dados) {
    const salvo = nota ? null : lerLocal(dono);
    const retomada = typeof salvo?.texto === 'string' && salvo.texto.trim() && /^\d{4}-\d{2}-\d{2}$/.test(salvo.data) && Array.isArray(salvo.tecnicaIds);
    dados = nota ? structuredClone(nota) : retomada ? { data: salvo.data, texto: salvo.texto, tecnicaIds: salvo.tecnicaIds.filter(tecnica) } : { data: hoje(), texto: '', tecnicaIds: [] };
    if (retomada) aviso = 'Continuando a anotação que você não salvou.';
    if (tecnicaId && !dados.tecnicaIds.includes(tecnicaId)) dados.tecnicaIds.push(tecnicaId);
  }
  const original = nota && JSON.stringify([nota.data, nota.texto, nota.tecnicaIds]);
  let encerrado = false;
  const corpo = abrirFolha(nota ? 'Editar anotação' : 'Nova anotação', `
    <form data-form-caderno>
      ${aviso ? `<p class="aviso-ajustes">${esc(aviso)}</p>` : ''}
      <label class="campo" for="nota-texto">O que o professor ensinou</label>
      <textarea id="nota-texto" rows="7" maxlength="${C.MAX_TEXTO}" required placeholder="Ex.: na barrigada, prender o braço antes de subir o quadril">${esc(dados.texto)}</textarea>
      <fieldset><legend>Técnicas <span class="sutil pequeno dica-legenda">(a anotação aparece na revisão delas)</span></legend><div class="linha" data-tecnicas></div></fieldset>
      <label class="campo" for="nota-data">Dia da aula</label>
      <input id="nota-data" type="date" required min="2000-01-01" max="${hoje()}" value="${esc(dados.data)}">
      <div class="grade-2 rodape-form">${nota ? '<button type="button" class="botao perigo" data-excluir>Excluir</button>' : '<span></span>'}
        <button type="submit" class="botao alto">Salvar</button></div>
    </form>`, () => {
    if (encerrado || dono !== chave()) return;
    if (!nota && dados.texto.trim()) toast('Anotação guardada neste aparelho. Abra de novo para salvar.');
    else if (nota && JSON.stringify([dados.data, dados.texto, dados.tecnicaIds]) !== original && dados.texto.trim()) {
      // Tocar fora não perde a edição.
      E.salvarNota(dados);
      toast('Anotação atualizada.');
      aoMudar?.();
    }
  });
  const texto = corpo.querySelector('#nota-texto'), data = corpo.querySelector('#nota-data'), lista = corpo.querySelector('[data-tecnicas]');
  const guardar = () => {
    dados.texto = texto.value;
    if (data.validity.valid) dados.data = data.value;
    if (!nota && dono === chave()) gravarLocal(dono, dados.texto.trim() ? { data: dados.data, texto: dados.texto, tecnicaIds: dados.tecnicaIds } : null);
  };
  const desenhar = () => {
    lista.innerHTML = dados.tecnicaIds.map((id) => `<button type="button" class="chip" data-tirar="${esc(id)}" aria-label="Remover ${esc(tecnica(id)?.nome ?? id)}">${esc(tecnica(id)?.nome ?? id)} ✕</button>`).join('')
      + `<button type="button" class="chip tecnica" data-ligar>${dados.tecnicaIds.length ? '+ Outra técnica' : 'Escolher técnica…'}</button>`;
  };
  desenhar();
  guardar(); // inclui a técnica que acabou de voltar do seletor
  corpo.addEventListener('input', guardar);
  lista.addEventListener('click', ({ target }) => {
    const tirar = target.closest('[data-tirar]');
    if (tirar) { dados.tecnicaIds = dados.tecnicaIds.filter((id) => id !== tirar.dataset.tirar); desenhar(); guardar(); lista.querySelector('[data-ligar]').focus(); return; }
    if (!target.closest('[data-ligar]')) return;
    guardar();
    encerrado = true; // a folha é uma só: o seletor a ocupa e depois devolve
    const voltar = () => { if (dono === chave()) abrirNota({ nota, aoMudar, dados }); };
    escolherTecnica('Técnica da anotação', (id) => { if (!dados.tecnicaIds.includes(id)) dados.tecnicaIds.push(id); voltar(); }, voltar);
  });
  corpo.querySelector('[data-excluir]')?.addEventListener('click', () => {
    if (dono !== chave() || !confirm('Excluir esta anotação?')) return;
    encerrado = true;
    E.excluirNota(nota.id);
    fecharFolha();
    toast('Anotação excluída.');
    aoMudar?.();
  });
  corpo.querySelector('form').addEventListener('submit', (e) => {
    e.preventDefault();
    guardar();
    if (dono !== chave()) return;
    if (!dados.texto.trim()) { texto.setCustomValidity('Escreva a anotação.'); texto.reportValidity(); texto.addEventListener('input', () => texto.setCustomValidity(''), { once: true }); return; }
    encerrado = true;
    E.salvarNota(dados);
    if (!nota) gravarLocal(dono, null);
    fecharFolha();
    toast('Anotação salva.');
    aoMudar?.();
  });
  if (!dados.texto) setTimeout(() => texto.focus(), 50);
}

let busca = '', soDuvidas = false;
export function renderCaderno(el) {
  const estado = E.obter();
  const temDuvida = estado.treinos.some(C.duvidaAberta), vazio = !estado.caderno.length && !estado.treinos.some((t) => String(t.duvidas ?? '').trim());
  if (!temDuvida) soDuvidas = false;
  const refazer = () => { if (el.querySelector('.caderno')) renderCaderno(el); };
  el.innerHTML = `<div class="caderno">
    <a class="voltar" href="#/estudar">${ICONES.voltar}Estudar</a>
    <h2 class="titulo-tela">Caderno da aula</h2>
    <p>Anote o que o professor ensinou e ligue à técnica. A anotação volta na ficha e antes do quiz.</p>
    <button type="button" class="botao fita largo alto" data-nova>${ICONES.mais}Nova anotação</button>
    ${vazio ? '<p class="apoio mt-3">Você também pode anotar ao registrar o treino.</p>' : `
    <label class="campo" for="busca-caderno">Buscar no caderno</label>
    <input id="busca-caderno" type="search" autocomplete="off" value="${esc(busca)}" placeholder="Palavra ou técnica">
    ${temDuvida ? `<div class="chips mt-2"><button type="button" class="chip" data-duvidas aria-pressed="${soDuvidas}">Só dúvidas para o professor</button></div>` : ''}
    <div data-lista aria-live="polite"></div>`}</div>`;
  el.querySelector('[data-nova]').addEventListener('click', () => abrirNota({ aoMudar: refazer }));
  const caixa = el.querySelector('[data-lista]');
  if (!caixa) return;
  const listar = () => {
    const itens = C.linhaDoTempo(estado.caderno, estado.treinos, { busca, duvidas: soDuvidas, nome: (id) => tecnica(id)?.nome ?? '' });
    let dia = '';
    caixa.innerHTML = itens.map((x) => {
      const titulo = x.data === dia ? '' : `<h3>${esc(dataLonga(x.data))}${x.data.slice(0, 4) === hoje().slice(0, 4) ? '' : ` de ${x.data.slice(0, 4)}`}</h3>`;
      dia = x.data;
      const ligadas = nomes(x.tecnicaIds, true);
      return `${titulo}<article class="cartao">${x.tipo === 'duvida' ? `<span class="selo ${x.aberta ? 'sol' : ''}">${x.aberta ? 'Dúvida do treino' : 'Dúvida já perguntada'}</span>` : ''}
        <p class="nota-texto">${esc(x.texto)}</p>${ligadas ? `<p class="apoio">${ligadas}</p>` : ''}
        ${x.tipo === 'nota' ? `<button type="button" class="botao texto" data-nota="${esc(x.id)}">Editar</button>` : `<button type="button" class="botao texto" data-duvida="${esc(x.id)}" data-aberta="${x.aberta}">${x.aberta ? 'Já perguntei' : 'Ainda não perguntei'}</button>`}</article>`;
    }).join('') || '<p class="vazio">Nada encontrado com essa busca.</p>';
    ligarNotas(caixa, null, refazer);
    caixa.querySelectorAll('[data-duvida]').forEach((b) => b.addEventListener('click', () => {
      E.marcarDuvida(b.dataset.duvida, b.dataset.aberta === 'true');
      refazer();
      el.querySelector(`[data-duvida="${CSS.escape(b.dataset.duvida)}"]`)?.focus();
    }));
  };
  listar();
  el.querySelector('#busca-caderno').addEventListener('input', ({ target }) => { busca = target.value; listar(); });
  el.querySelector('[data-duvidas]')?.addEventListener('click', ({ currentTarget: b }) => { soDuvidas = !soDuvidas; b.setAttribute('aria-pressed', String(soDuvidas)); listar(); });
}
