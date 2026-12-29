import { carregarBonecos } from '../jogos/acervo.js';
import { ligarNotas, notasHtml } from './caderno.js';
import { daParaSentir } from './sinta.js';
import { listaGuias } from './guias.js';
import { montarBuscas } from './buscas.js';
import { buscarGuias, base, tecnica, nomeBloco, buscar, faseDe, baseDoExame, serveNoFoco, NOMES_FOCO, NOMES_MODALIDADE } from '../nucleo/dados.js';
import * as E from '../nucleo/estado.js';
import { entradaHtml, esc, nivelHtml, modalidadeHtml, pontaHtml, pontaTecnicaHtml, ICONES, montarDesenhos } from '../nucleo/ui.js';
import { estudar, percursosDe, fichaHtml } from './analise.js';
import { montarVideo, montarCapa } from '../nucleo/video.js';
import { abrirModoTatame } from './tatame.js';

let abaTrilhas = 'sequencia';

/** Ponta da técnica: 1 grau pela aprovação, +1 por revisão concluída, ouro = dominada. */
const estadoIcone = (id, atual = false) => pontaTecnicaHtml(E.progresso(id), { atual });

const modo = (id, nome, meta, parado = false) => `<li><button type="button" class="item" data-modo="${id}" ${parado ? 'disabled' : ''}><span class="corpo"><span class="nome">${nome}</span><br><span class="meta">${meta}</span></span>${ICONES.seta}</button></li>`;

const progressoTrilha = (tr) => tr.ids.filter((id) => E.progresso(id).aprovacoes > 0).length;

function painelDefesas() {
  const golpes = E.treinarDefesas();
  if (!golpes.length) return '';
  return `<details id="defesas" class="cartao" ${location.hash.endsWith('#defesas') ? 'open' : ''}>
    <summary>Treinar defesas · ${esc(tecnica(golpes[0].id).nome)}</summary>
    <p class="apoio">Finalizações que você sofreu nos últimos 30 dias. Veja o movimento e teste a leitura da posição.</p>
    ${golpes.map(g=>`<h4>${esc(tecnica(g.id).nome)} · ${g.vezes}×</h4>
      ${g.defesas.map(id=>{
        const t = tecnica(id), video = t.videos.some(v=>!v.revisao);
        return `<p>${esc(t.nome)}</p><div class="chips">
          <a class="chip" href="#/tecnica/${id}">${video?'Ver vídeo':t.videos.length?'Vídeo de revisão':'Ver ficha'}</a>
          ${base.tecnicasComBoneco?.includes(id)?`<a class="chip" href="#/tecnica/${id}#movimento">Treinar em 3D</a>`:''}
          <button type="button" class="chip" data-defesa="${id}">Quiz da defesa</button>
        </div>`;
      }).join('')}`).join('')}
  </details>`;
}

export function renderEstudar(el, irPara) {
  const trilhasAbertas = el.querySelector("#trilhas")?.open;
  const pesquisa = el.querySelector('#busca-bib')?.value ?? '';
  const pend = E.revisoesPendentes().length;
  const estudadas = base.tecnicas.filter((t) => E.estudada(t.id)).length;
  const atual = E.obter().trilhaAtual;
  const trAtual = atual && base.trilhaPorId.get(atual.id);
  const seq = E.obter().sequencia;
  const foco = E.obter().config.foco ?? 'todas';
  const serve = (id) => serveNoFoco(tecnica(id), foco);
  // Trilha aparece se pelo menos metade das técnicas serve para o foco.
  const trilhas = base.trilhas[abaTrilhas].filter((tr) => foco === 'todas' || tr.ids.filter(serve).length * 2 >= tr.ids.length);
  const noFoco = base.tecnicas.filter((t) => serveNoFoco(t, foco)).length;
  const evo = E.resumoEvolucao();
  const pr = E.prontidaoExame();
  const plano = E.plano()?.tecnicaId;
  const mapa = [plano, trAtual?.ids[atual.indice], 'M01'].filter(id => id && tecnica(id)).map(id => tecnica(id))
    .find(t => serve(t.id)) ?? base.tecnicas.find(t => serve(t.id));
  const baseExame = pr.estudadas / pr.total;

  el.innerHTML = `
    <h2 class="titulo-tela">Estudar</h2>
    <p class="subtitulo">Uma técnica de cada vez.</p>
    <section class="biblioteca" aria-label="Biblioteca de técnicas">
      <label class="buscador">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
        <input id="busca-bib" aria-label="Buscar técnica" type="search" placeholder="Buscar técnica..." maxlength="400" autocomplete="off">
      </label>
    <div class="chips rotulado" role="group" aria-label="Foco do estudo">
      ${Object.entries(NOMES_FOCO).map(([k, r]) => `<button type="button" class="chip" data-foco="${k}" aria-pressed="${foco === k}">${r}</button>`).join('')}
    </div>
      <details class="rapidas"><summary>Buscas rápidas</summary>
      <div class="chips mt-2" aria-label="Buscas rápidas">
        ${['Defesa de single leg', 'Defesa de double leg', 'Ezequiel'].map(q =>
          `<button type="button" class="chip" data-busca-rapida>${q}</button>`).join('')}
      </div>
      <p class="apoio">Descreva o que aconteceu ou procure por nome, posição, código ou link do YouTube.</p>
      </details>
      <p class="apoio" data-resumo-busca role="status"></p>
      <div data-pedidos></div>
      <div data-guias></div>
      <ul class="lista" data-bib></ul>
    </section>
    ${mapa ? `<section class="cartao destaque">
      <span class="etiqueta">${esc(mapa.id)}</span>
      <h3 class="nome-plano">${esc(mapa.nome)}</h3>
      <a hidden class="capa" aria-label="Abrir vídeo da técnica" href="#/tecnica/${mapa.id}"></a>
      <p class="rota">${esc(mapa.posicao_partida)} → ${esc(mapa.posicao_chegada)}</p>
      <a class="botao" href="#/tecnica/${mapa.id}">Ver vídeo e estudar ${ICONES.seta}</a>
    </section>` : ''}
    <div class="estudo-trilhas">
    ${painelDefesas()}
    <details hidden class="cartao galeria-exame"></details>
    <a class="atalho-trilha" href="#/guias">Explorar ${base.guias.length} guias de estudo ${ICONES.seta}</a>
    <h3 class="titulo-trilhas">Trilhas</h3>
    ${trilhas.slice(0,2).map(tr => `<a class="atalho-trilha" href="#/trilha/${tr.id}">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/></svg>
      ${esc(tr.nome)}${ICONES.seta}</a>`).join('')}
    <details class="cartao" id="trilhas" ${trilhasAbertas ? 'open' : ''}>
      <summary>Explorar todas as trilhas</summary>
      <div class="chips rotulado" role="group" aria-label="Tipo de trilha">
        ${[['sequencia', 'Por sequência'], ['principio', 'Por princípio'], ['bloco', 'Por bloco']].map(([k, r]) => `<button type="button" class="chip" data-aba-trilha="${k}" aria-pressed="${abaTrilhas === k}">${r}</button>`).join('')}
      </div>
      <ul class="lista">
        ${trilhas.map((tr, i) => {
          const feitas = progressoTrilha(tr);
          const titulo = tr.fase && (i === 0 || trilhas[i - 1].fase !== tr.fase)
            ? `<li><h4 class="fase-titulo" ${tr.fase === 'evolucao' ? 'id="trilhas-evo"' : tr.fase === 'nogi' ? 'id="trilhas-nogi"' : ''}>${esc(base.fases.find((f) => f.id === tr.fase)?.nome ?? '')}</h4></li>` : '';
          return `${titulo}<li><a class="item" href="#/trilha/${tr.id}"><span class="corpo"><span class="nome">${esc(tr.nome)}</span><br><span class="meta">${esc(tr.descricao)}</span>
            <span class="barra" aria-hidden="true"><span style="width:${(feitas / tr.ids.length) * 100}%"></span></span></span>
            <span class="sutil pequeno">${feitas}/${tr.ids.length}</span></a></li>`;
        }).join('')}
      </ul>
    </details>
    <button type="button" class="botao texto largo" data-perguntar>Perguntar ao professor ${ICONES.seta}</button>
    </div>
    <div class="estudo-pratica">
    <h3 class="titulo-trilhas">Praticar e consultar</h3>
    <nav class="entradas" aria-label="Explorar e praticar">
      ${entradaHtml('#/posicoes', 'mapa', 'Mapa de posições', 'Diga onde você está e veja o que fazer dali.')}
      ${entradaHtml('#/arvore', 'arvore', 'Árvore de decisões', 'Explore reações e defesas a partir de uma técnica.')}
      ${entradaHtml('#/laboratorio', 'alvo', 'Laboratório de posições', 'Escolha uma posição e teste sua próxima ação.')}
      ${entradaHtml('#/simulado', 'prancheta', 'Exame simulado', 'O app chama a técnica, você demonstra e confere.')}
      ${entradaHtml('#/caderno', 'caderno', 'Caderno da aula', 'O que o professor ensinou, ligado a cada técnica.')}
      ${base.lutas?.length ? entradaHtml('#/lutas', 'trofeu', 'Lutas de verdade', `${base.lutas.length} lutas lance a lance, com as lições de cada uma.`) : ''}
    </nav>
    ${trAtual ? `<div class="cartao">
      <h3>Continuar trilha</h3>
      <p class="sutil">${esc(trAtual.nome)} · ${Math.min(atual.indice + 1, trAtual.ids.length)} de ${trAtual.ids.length}</p>
      <button type="button" class="botao largo" data-continuar>${atual.indice < trAtual.ids.length ? `Continuar: ${esc(tecnica(trAtual.ids[atual.indice])?.nome ?? '')}` : 'Recomeçar trilha'}</button>
    </div>` : ''}
    <section class="cartao" aria-labelledby="t-quiz">
      <div class="cartao-cabeca"><h3 id="t-quiz">Treinar com perguntas</h3>${pontaHtml({ graus: seq.progresso, total: E.tamanhoSequencia(), rotulo: `${seq.progresso} de ${E.tamanhoSequencia()} análises aprovadas` })}</div>
      <p class="sutil">${seq.progresso} de ${E.tamanhoSequencia()} análises aprovadas · ${seq.completasNoNivel} de ${E.SEQUENCIAS_PARA_SUBIR} sequências para subir de nível${seq.nivel === 2 ? ' (nível máximo)' : ''}</p>
      <ul class="lista">
        ${modo('revisoes', 'Revisões pendentes', pend ? `${pend} para hoje` : 'Nada para revisar agora', !pend)}
        ${modo('revisao-aleatoria', 'Sorteio de revisão', estudadas ? `Entre as ${estudadas} posições que você já estudou` : 'Estude a primeira posição para liberar', !estudadas)}
        ${modo('desafio', 'Desafio', `Entre ${foco === 'todas' ? `todas as ${noFoco}` : `as ${noFoco} que servem para ${NOMES_FOCO[foco].toLowerCase()}`}`)}
      </ul>
    </section>
    <section class="cartao" aria-labelledby="t-fase-evo">
      <div class="cartao-cabeca"><h3 id="t-fase-evo">Fase de evolução</h3><span class="nivel" data-n="5">${evo.estudadas} de ${evo.total}</span></div>
      <p class="sutil">${evo.total} técnicas além do exame. Cada uma mostra a base que ela pressupõe.</p>
      <div class="barra" aria-hidden="true"><span style="width:${(evo.estudadas / evo.total) * 100}%"></span></div>
      <p class="sutil pequeno mt-2">${evo.estudadas} estudadas · ${evo.dominadas} dominadas${baseExame < 0.3 ? ' · dica: avance antes na base do exame' : ''}</p>
      <div class="grade-2">
        <button type="button" class="botao discreto" data-trilhas-evo>Ver trilhas</button>
        <button type="button" class="botao discreto" data-modo="desafio-evolucao">Desafio</button>
      </div>
    </section>
    </div>`;

  if (mapa) montarCapa(el.querySelector('.capa'), mapa);
  montarDesenhos(el);
  el.querySelector('[data-continuar]')?.addEventListener('click', () => {
    const idx = atual.indice < trAtual.ids.length ? atual.indice : 0;
    estudar('trilha', { trilhaId: trAtual.id, indice: idx }, irPara);
  });
  for (const b of el.querySelectorAll('[data-defesa]')) {
    b.onclick = () => estudar('avulsa', { tecnicaId:b.dataset.defesa }, irPara);
  }
  el.querySelectorAll('[data-modo]').forEach((b) => b.addEventListener('click', () => estudar(b.dataset.modo, {}, irPara)));
  el.querySelectorAll('[data-foco]').forEach((b) => b.addEventListener('click', () => {
    E.definirConfig({ foco: b.dataset.foco });
    renderEstudar(el, irPara);
    el.querySelector(`[data-foco="${b.dataset.foco}"]`).focus();
  }));
  el.querySelector('[data-trilhas-evo]').addEventListener('click', () => {
    if (abaTrilhas === 'principio') { abaTrilhas = 'sequencia'; renderEstudar(el, irPara); }
    el.querySelector('#trilhas').open = true;
    const alvo = el.querySelector('#trilhas-evo');
    alvo?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  });
  el.querySelectorAll('[data-aba-trilha]').forEach((b) => b.addEventListener('click', () => { abaTrilhas = b.dataset.abaTrilha; renderEstudar(el, irPara); el.querySelector(`[data-aba-trilha="${abaTrilhas}"]`).focus(); }));

  const painel = el.querySelector('.galeria-exame');
  let galeria, limparCapas;
  const input = el.querySelector('#busca-bib');
  const lista = el.querySelector('[data-bib]');
  el.querySelector('[data-perguntar]').onclick = () => irPara('#/professor', input.value.trim());
  const pedidos = montarBuscas(el.querySelector('[data-pedidos]'));
  const desenhar = () => {
    const todas = input.value.trim() ? buscar(input.value, base.tecnicas.length, E.obter().videosCustom) : [];
    const dentro = todas.filter(t => serveNoFoco(t, foco));
    const fora = todas.filter(t => !serveNoFoco(t, foco));
    const r = [...dentro, ...fora].slice(0, 30);
    const guias = input.value.trim() ? buscarGuias(input.value) : [];
    el.querySelector('[data-guias]').innerHTML = listaGuias(guias, 4);
    pedidos(todas.length || guias.length ? '' : input.value.trim());
    const resumo = el.querySelector('[data-resumo-busca]');
    const quantidade = new Set(r.flatMap(t => t.videos.map(v => v.youtube_id))).size;
    resumo.textContent = !input.value.trim() ? '' : !r.length ? (guias.length ? 'Resultados em guias de estudo' : 'Nenhuma técnica encontrada.') :
      `${r.length === todas.length ? r.length : r.length + ' de ' + todas.length} técnica${todas.length === 1 ? '' : 's'} · ${quantidade} vídeo${quantidade === 1 ? '' : 's distintos'}`;
    limparCapas?.();
    lista.innerHTML = r.map((t, i) => `
      ${i === dentro.length ? `<li class="apoio mt-3">Fora do foco “${esc(NOMES_FOCO[foco])}”</li>` : ''}
      <li class="resultado-exame">${galeria?.botaoCapa(t.id) ?? ''}<a class="item" href="#/tecnica/${t.id}">${estadoIcone(t.id)}<span class="corpo"><span class="nome">${esc(t.nome)}</span><br>
      <span class="meta">${esc(t.id)} · ${esc(nomeBloco(t.bloco))} · ${esc(NOMES_MODALIDADE[t.modalidade])} · ${t.videos.length} vídeo${t.videos.length === 1 ? '' : 's'}</span></span></a></li>`).join('');
    limparCapas = galeria?.ligarCapas(lista);
  };
  for (const b of el.querySelectorAll('[data-busca-rapida]')) b.onclick = () => {
    input.value = b.textContent;
    desenhar();
  };
  input.value = pesquisa;
  desenhar();
  input.addEventListener('input', desenhar);
  // A busca textual continua disponível mesmo que o módulo 3D não carregue.
  import('./galeria-exame.js').then(modulo => {
    if (!painel.isConnected) return;
    galeria = modulo;
    galeria.montarGaleria(painel);
    painel.hidden = false;
    if (input.value.trim()) desenhar();
  }, () => painel.remove());
}

export function renderTrilha(el, id, irPara) {
  const tr = base.trilhaPorId.get(id);
  if (!tr) return irPara('#/estudar');
  const atual = E.obter().trilhaAtual;
  const idxAtual = atual?.id === id ? atual.indice : -1;
  const percursos = percursosDe(tr);
  const ligados = percursos.filter(p => p.length > 1);
  const individuais = percursos.filter(p => p.length === 1).flat();
  const ordem = percursos.flat();
  const retomar = tr.ids[idxAtual];
  const inicio = tr.ids.indexOf(retomar ?? ordem.find(x => !E.progresso(x).aprovacoes) ?? ordem[0]);
  const relacoes = { continuacao: 'Continuação', defesa: 'Defesa do parceiro', variacao: 'Variação', vizinho: 'Técnica relacionada' };
  function lista(ids, avulsas = false) {
    return ids.map((tid, passo) => {
      const t = tecnica(tid), i = tr.ids.indexOf(tid);
      const anterior = !avulsas && passo && tecnica(ids[passo - 1]);
      const tipo = anterior && anterior.ligacoes?.find(l => l.id === tid && relacoes[l.tipo])?.tipo;
      return `<li><button type="button" class="item" data-i="${i}">${estadoIcone(tid, i === inicio)}
        <span class="corpo">${tipo ? `<span class="meta">${relacoes[tipo]}</span><br>` : ''}
          <span class="nome">${avulsas ? '' : (passo + 1) + '. '}${esc(t.nome)}</span><br>
          <span class="meta">${esc(t.posicao_partida)} → ${esc(t.posicao_chegada)}</span></span>${nivelHtml(t.nivel)}</button></li>`;
    }).join('');
  }
  el.innerHTML = `
    <a class="voltar" href="#/estudar">${ICONES.voltar}Estudar</a>
    <h2 class="titulo-tela">${esc(tr.nome)}</h2>
    <p class="sutil">${esc(tr.descricao)}</p>
    ${tr.tipo !== 'sequencia' ? '<p>Escolha um percurso para treinar posições relacionadas. No fim, volte aqui para escolher o próximo. Os estudos individuais terminam após uma técnica.</p>' : ''}
    <button type="button" class="botao fita largo" data-iniciar>${retomar ? 'Continuar' : 'Começar'} · ${esc(tecnica(tr.ids[inicio]).nome)}</button>
    ${ligados.map((p, i) => `<div class="cartao mt-4">
      <div class="cartao-cabeca"><h3>Percurso ${i + 1}</h3><span class="sutil">${p.filter(id => E.progresso(id).aprovacoes).length} de ${p.length} aprovadas</span></div>
      <ol class="lista">${lista(p)}</ol></div>`).join('')}
    ${individuais.length ? `<div class="cartao mt-4"><h3>Estudos individuais</h3>
      <ul class="lista">${lista(individuais, true)}</ul></div>` : ''}`;
  el.querySelector('[data-iniciar]').addEventListener('click', () => estudar('trilha', { trilhaId: id, indice: inicio }, irPara));
  el.querySelectorAll('[data-i]').forEach((b) => b.addEventListener('click', () => estudar('trilha', { trilhaId: id, indice: Number(b.dataset.i) }, irPara)));
}

/** Para técnicas da fase de evolução: as técnicas do exame em que ela se apoia. */
function baseHtml(t) {
  if (faseDe(t) === 'exame') return '';
  const bases = baseDoExame(t);
  const prontas = bases.filter((b) => E.progresso(b.id).aprovacoes > 0).length;
  return `<div class="cartao mt-4">
    <div class="cartao-cabeca"><h3>Base do exame para esta técnica</h3><span class="sutil pequeno">${prontas} de ${bases.length} aprovadas</span></div>
    <p class="sutil pequeno">${prontas === bases.length ? 'Você já passou na base. Bom momento para evoluir.' : 'Vale estudar antes a base que ainda falta: a técnica avançada parte dela.'}</p>
    <ul class="lista">${bases.map((b) => `<li><a class="item" href="#/tecnica/${b.id}">${estadoIcone(b.id)}<span class="corpo"><span class="nome">${esc(b.nome)}</span><br><span class="meta">${esc(nomeBloco(b.bloco))}</span></span>${nivelHtml(b.nivel)}</a></li>`).join('')}</ul>
  </div>`;
}

function guiasDaTecnica(t) {
  const guias = base.guias.filter(g => g.tecnica_id === t.id || g.defende?.includes(t.id));
  return guias.length ? `<h3 class="mt-3">Guias relacionados</h3>${listaGuias(guias, 4)}` : '';
}

let desmontar = null;
export function renderTecnica(el, id, irPara) {
  desmontar?.();
  const t = tecnica(id);
  if (!t) return irPara('#/estudar');
  const p = E.progresso(id);
  el.innerHTML = `
    <button type="button" class="voltar" data-voltar>${ICONES.voltar}Voltar</button>
    <h2 class="titulo-tela junto">${esc(t.nome)}</h2>
    ${t.apelidos?.length ? `<p class="apoio">Também chamada de ${esc(t.apelidos.slice(0, 4).join(', '))}</p>` : ''}
    <div class="linha mt-2">${nivelHtml(t.nivel)}<span class="selo">${esc(nomeBloco(t.bloco))}</span>${modalidadeHtml(t)}
      ${t.obrigatoria ? '<span class="selo obrigatoria">Obrigatória do exame</span>' : ''}${p.dominada ? '<span class="selo certo">Dominada</span>' : ''}</div>
    ${base.tecnicasComBoneco?.includes(t.id)?'<button type="button" class="botao secundario ver-movimento" data-ver-movimento>Ver movimento com bonecos</button>':''}
    <div class="estudo-video">
    <div class="estudo-fontes"><div data-video></div>
      ${base.tecnicasComBoneco?.includes(t.id)?'<section class="cartao mov" id="movimento" tabindex="-1" aria-label="Bonecos articulados">Carregando movimento…</section>':''}
    </div>
    <div class="estudo-ficha">
    <div class="linha sem-quebra mt-3">${pontaTecnicaHtml(p, { tamanho: 'm' })}<p class="sutil pequeno sem-margem">${p.tentativas ? `${p.tentativas} análise(s), ${p.perguntas ? Math.round((p.acertos / p.perguntas) * 100) : 0}% de acerto.` : 'Ainda não estudada.'}
      ${p.revisao ? ` Próxima revisão: ${p.revisao.proxima.split('-').reverse().join('/')} (${p.revisao.etapa}ª de 3).` : ''}</p></div>
    <button type="button" class="botao fita largo mt-3" data-analisar>Analisar esta posição (5 perguntas)</button>
    <button type="button" class="botao secundario largo mt-2" data-na-aula>${ICONES.expandir}Na aula: passo a passo</button>
    <nav class="treinador-links" aria-label="Praticar esta técnica">
      <a href="#/arvore/${esc(t.id)}">Árvore de decisões</a>
      <a href="#/laboratorio/${esc(t.id)}">Laboratório de posições</a>
      <a href="#/filmar/${esc(t.id)}">Filme-se e compare</a>
      ${daParaSentir(t) ? `<a href="#/sinta/${esc(t.id)}">Assista e sinta</a>` : ''}
    </nav>
    <div data-caderno>${notasHtml(t.id, { editar: true })}</div>
    ${baseHtml(t)}
    ${fichaHtml(t, true, { links: true })}
    ${guiasDaTecnica(t)}
    </div></div>`;
  el.querySelector('[data-voltar]').addEventListener('click', () => irPara('voltar'));
  let youtubeId = null;
  desmontar = montarVideo(el.querySelector('[data-video]'), t, { aoSelecionar: id => { youtubeId = id; } });
  el.querySelector('[data-analisar]').addEventListener('click', () => estudar('avulsa', { tecnicaId: id, youtubeId }, irPara));
  el.querySelector('[data-na-aula]').addEventListener('click', () => abrirModoTatame(t));
  const caderno = el.querySelector('[data-caderno]');
  const refazerNotas = () => {
    if (!caderno.isConnected) return;
    caderno.innerHTML = notasHtml(t.id, { editar: true });
    ligarNotas(caderno, t.id, refazerNotas);
  };
  ligarNotas(caderno, t.id, refazerNotas);
  montarDesenhos(el);
  const alvo=el.querySelector('#movimento');
  if(alvo){
    el.querySelector('[data-ver-movimento]').onclick=()=>{
      alvo.focus({preventScroll:true});
      alvo.scrollIntoView({block:'center'});
    };
    const abrir=async()=>{
      try{
        const [{montarMovimento},banco]=await Promise.all([
          import('./movimento.js'),carregarBonecos(t.bloco)
        ]);
        if(alvo.isConnected)montarMovimento(alvo,t,banco,async id=>{
          const outra=tecnica(id);
          return [outra,await carregarBonecos(outra.bloco)];
        });
        if (alvo.isConnected && location.hash.endsWith('#movimento')) el.querySelector('[data-ver-movimento]').click();
      }catch{
        alvo.innerHTML='<p>Não foi possível carregar a animação.</p><button type="button" class="botao secundario">Tentar novamente</button>';
        alvo.querySelector('button').onclick=abrir;
      }
    };
    abrir();
  }
}
