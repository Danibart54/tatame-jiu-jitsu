import { hoje, somarDias } from '../nucleo/datas.js';
import { finalizacoesSofridas } from '../regras/rolas.js';
import { base, buscar, buscarGuias, tecnica, serveNoFoco } from '../nucleo/dados.js';
import { obter, definirConfig } from '../nucleo/estado.js';
import { abrirFolha, fecharFolha, esc, toast, ICONES } from '../nucleo/ui.js';

const consultar = id => tecnica(id) ?? base.guias?.find(g => g.id === id);
const link = id => '#/' + (tecnica(id) ? 'tecnica/' : 'guia/') + encodeURIComponent(id);

function escolherPasso(titulo, escolher) {
  const corpo = abrirFolha(titulo, `
    <label for="busca-passo">Buscar técnica ou guia por nome, posição ou código</label>
    <input type="search" id="busca-passo" autocomplete="off" maxlength="100">
    <div data-opcoes></div>`);
  const input = corpo.querySelector('input');
  const opcoes = corpo.querySelector('[data-opcoes]');
  const grupo = (rotulo, lista) => lista.length ? `<h3 class="mt-3">${rotulo} · ${lista.length}</h3>
    <ul class="lista">${lista.map(t => `<li><button type="button" class="item" data-id="${esc(t.id)}">
      <span class="corpo"><span class="nome">${esc(t.nome)}</span><br>
      <span class="meta">${esc(t.id)} · ${esc(t.posicao_partida)}</span></span>
    </button></li>`).join('')}</ul>` : '';
  function atualizar() {
    const tecnicas = buscar(input.value, base.tecnicas.length, obter().videosCustom);
    const guias = buscarGuias(input.value);
    const lista = grupo('Técnicas', tecnicas);
    const textos = grupo('Guias de estudo', guias);
    opcoes.innerHTML = (guias.length && guias.length < tecnicas.length ? textos + lista : lista + textos)
      || '<p role="status">Nenhum passo encontrado.</p>';
  }
  input.oninput = atualizar;
  opcoes.onclick = e => {
    const b = e.target.closest('[data-id]');
    if (!b) return;
    fecharFolha();
    escolher(b.dataset.id);
  };
  atualizar();
  input.focus();
}

// Lista plana em ordem de criação. O pai vem antes do filho, inclusive após uma exclusão.
// Só os IDs entram no backup do aluno. Os nomes vêm sempre da versão atual do catálogo.
const LIMITE = 100;
export function lerJogo(valor, resolver = consultar) {
  const nos = [];
  const vistos = new Set([0]);
  if (!Array.isArray(valor)) return nos;
  for (const no of valor.slice(0, LIMITE)) {
    if (!Number.isSafeInteger(no?.id) || no.id <= 0 || vistos.has(no.id) || !vistos.has(no.pai)) continue;
    const t = typeof no.tecnicaId === 'string' && resolver(no.tecnicaId);
    if (!t || nos.some(n => n.pai === no.pai && n.tecnicaId === t.id)) continue;
    vistos.add(no.id);
    nos.push({ id: no.id, pai: no.pai, tecnicaId: t.id });
  }
  return nos;
}

export function retirarRamo(nos, id) {
  const remover = new Set([id]);
  for (const no of nos) if (remover.has(no.pai)) remover.add(no.id);
  return nos.filter(n => !remover.has(n.id));
}

export function caminhoJogo(nos, id) {
  const caminho = [];
  for (let i = nos.length - 1; i >= 0; i--) {
    if (nos[i].id !== id) continue;
    caminho.unshift(nos[i]);
    id = nos[i].pai;
  }
  return caminho;
}

// Somente ligações direcionais liberadas pelo gerador. Um guia ou catálogo antigo
// continua editável, mas não ganha sugestões por semelhança de nomes.
export function orientarJogo(nos, atual, estado, data, resolver = consultar) {
  const inicio = somarDias(data, -29);
  const sofridas = new Map(), dificuldades = new Map();
  const contar = (mapa, id) => mapa.set(id, (mapa.get(id) ?? 0) + 1);
  for (const treino of estado.treinos ?? []) {
    if (!treino.data || treino.data < inicio || treino.data > data) continue;
    for (const golpe of finalizacoesSofridas(treino)) {
      if (golpe.tecnicaId) contar(sofridas, golpe.tecnicaId);
    }
    const falhas = new Set(treino.naoFuncionouIds ?? []);
    const p = treino.plano;
    if (p?.tecnicaId && p.tentou !== 'nao') {
      if (p.testou === 'saiu' || p.funcionou === 'sim') falhas.delete(p.tecnicaId);
      else if (p.testou === 'quase' || ['nao', 'parcial'].includes(p.funcionou)) falhas.add(p.tecnicaId);
    }
    for (const id of falhas) contar(dificuldades, id);
  }

  const estudada = id => !!estado.progresso?.[id]?.tentativas;
  const foco = estado.config?.foco;
  function opcoes(t, tipo) {
    if (!t || !serveNoFoco(t, foco)) return [];
    return (t.ligacoes ?? [])
      .filter(l => l.tipo === tipo && t.sugestoesJogo?.includes(l.id) && l.id !== t.id)
      .map(l => resolver(l.id))
      .filter(x => x && serveNoFoco(x, foco) && serveNoFoco(x, t.modalidade === 'ambos' ? 'todas' : t.modalidade)
        && x.nivel <= t.nivel + 1)
      .sort((a, b) => Number(estudada(b.id)) - Number(estudada(a.id)) || a.nivel - b.nivel);
  }
  const no = nos.find(n => n.id === atual);
  const t = no && resolver(no.tecnicaId);
  const caminho = new Set(caminhoJogo(nos, atual).map(n => n.tecnicaId));
  const filhos = nos.filter(n => n.pai === atual).map(n => n.tecnicaId);
  const respostas = opcoes(t, 'continuacao');
  const resposta = respostas.find(x => x.id === t.continuacao);
  const sugestoes = [];
  const incluir = (x, pai, motivo) => {
    if (!x || caminho.has(x.id) || nos.some(n => n.pai === pai && n.tecnicaId === x.id)) return;
    sugestoes.push({ tecnica: x, pai, motivo, estudada: estudada(x.id) });
  };
  if (resposta) incluir(resposta, atual, 'Resposta da ficha');
  const outra = respostas.find(x => x !== resposta && !filhos.includes(x.id) && !caminho.has(x.id));
  incluir(outra, atual, 'Outra continuação');
  // Uma variação é alternativa ao passo selecionado, não uma continuação dele.
  const variacao = opcoes(t, 'variacao').find(x => x.posicao_partida === t.posicao_partida &&
    !caminho.has(x.id) && !nos.some(n => n.pai === no.pai && n.tecnicaId === x.id));
  if (variacao) incluir(variacao, no.pai, 'Alternativa no mesmo ponto');

  const risco = [...sofridas].sort((a,b) => b[1]-a[1]).find(([id]) => resolver(id));
  let defesa;
  if (risco) {
    const [id, vezes] = risco;
    const ataque = resolver(id);
    const opcoesDefesa = opcoes(ataque, 'defesa');
    const treinada = opcoesDefesa.find(x => nos.some(n => n.tecnicaId === x.id));
    const alvo = treinada ?? opcoesDefesa[0];
    defesa = { ataque, vezes, alvo, no: alvo && nos.find(n => n.tecnicaId === alvo.id)?.id };
  }
  const revisar = nos.filter(n => dificuldades.has(n.tecnicaId))
    .sort((a,b) => dificuldades.get(b.tecnicaId) - dificuldades.get(a.tecnicaId))[0];
  return {
    defesa, sugestoes,
    reacao: resposta && t.reacao_parceiro,
    coberta: resposta && filhos.includes(resposta.id) ? resposta : null,
    revisar: revisar && { ...revisar, vezes: dificuldades.get(revisar.tecnicaId) },
  };
}

function prioridadesHtml({ defesa, revisar }, nome) {
  if (!defesa && !revisar) return '';
  const alvo = defesa?.alvo;
  return `<section class="criador-revisao">
    <h4>Prioridades dos últimos 30 dias</h4>
    ${defesa ? `<div>
      <p>Você sofreu <strong>${esc(defesa.ataque.nome)}</strong> ${defesa.vezes} ${defesa.vezes === 1 ? 'vez' : 'vezes'}.</p>
      ${alvo ? `<p>Defesa para estudar · <a href="${link(alvo.id)}">${esc(alvo.nome)}</a> · nível ${alvo.nivel}</p>
        <button type="button" class="botao secundario" data-defesa>${defesa.no ? 'Localizar no plano' : 'Incluir como entrada defensiva'}</button>`
        : '<p>Sem defesa confirmada para este nível e foco. Consulte seu professor sobre o primeiro sinal do ataque.</p>'}
    </div>` : ''}
    ${revisar ? `<div><p>Você registrou dificuldade em <strong>${nome(revisar)}</strong> em ${revisar.vezes} ${revisar.vezes === 1 ? 'treino' : 'treinos'}.</p>
      <button type="button" class="botao discreto" data-revisar-passo>Revisar passo no plano</button></div>` : ''}
  </section>`;
}

export function montarCriador(el) {
  let nos = lerJogo(obter().config.jogoPessoal);
  let atual = nos[0]?.id ?? 0;
  const nome = n => esc(consultar(n.tecnicaId).nome);
  const filhos = pai => nos.filter(n => n.pai === pai);

  function ramo(pai) {
    const lista = filhos(pai);
    if (!lista.length) return '';
    return `<ul>${lista.map(n => `<li>
      <button type="button" data-no="${n.id}" aria-pressed="${n.id === atual}">${nome(n)}</button>
      ${ramo(n.id)}
    </li>`).join('')}</ul>`;
  }

  function desenhar(focar = false) {
    const no = nos.find(n => n.id === atual);
    const t = no && consultar(no.tecnicaId);
    const caminho = caminhoJogo(nos, atual);
    const plano = orientarJogo(nos, atual, obter(), hoje());
    const { defesa, revisar, sugestoes, reacao, coberta } = plano;
    el.innerHTML = `<div class="cartao-cabeca">
      <h3 id="t-criador">Meu plano de jogo</h3>
      <button type="button" class="botao ${no ? 'secundario' : ''}" data-raiz>${ICONES.mais}${no ? 'Nova entrada' : 'Escolher primeira técnica'}</button>
    </div>
    <p class="apoio">${no ? 'Selecione um passo para conectar alternativas de ataque ou defesa. Cada escolha é salva com seu progresso.' : 'Comece por uma técnica que você usa no treino. Depois, adicione opções para cada reação do parceiro.'}</p>
    ${prioridadesHtml(plano, nome)}
    ${no ? `<div class="criador-grade">
      <div class="criador-arvore">${ramo(0)}</div>
      <div class="criador-passo">
        <p class="apoio">Passo ${caminho.length} · ${esc(t.id)}</p>
        <h4>${nome(no)}</h4>
        <p class="apoio">${esc(t.posicao_partida)} → ${esc(t.posicao_chegada)}</p>
        <button type="button" class="botao largo" data-continuacao>${ICONES.mais}Adicionar continuação</button>
        ${reacao ? `<p class="mt-3"><strong>Se o parceiro reagir</strong><br>${esc(reacao)}</p>` : ''}
        ${coberta ? `<p class="apoio">Resposta já no plano · ${esc(coberta.nome)}</p>` : ''}
        ${sugestoes.map(({tecnica: x, motivo, estudada}, i) => `
          <p class="apoio mt-3">${motivo} · nível ${x.nivel}${estudada ? ' · já estudada' : ''}</p>
          <button type="button" class="botao discreto largo" data-sugerida="${i}">${ICONES.mais}${esc(x.nome)}</button>`).join('')}
        ${!sugestoes.length && !coberta ? '<p class="apoio mt-2">Sem novas opções confirmadas para este passo. Combine a próxima ação com seu professor.</p>' : ''}
        ${revisar?.id === atual ? `<p class="mt-3"><strong>Na próxima prática</strong><br>${esc(t.dica_drill || t.pontos_atencao?.[0] || t.cuidado || t.passos?.[0])}</p>
          <p class="apoio">Com supervisão, registre se saiu ou quase saiu. Pare ao primeiro sinal de dor ou desistência.</p>` : ''}
        <div class="linha mt-2">
          <a class="botao texto" href="${esc(link(t.id))}">Estudar</a>
          <button type="button" class="botao texto" data-trocar>Trocar técnica</button>
          <button type="button" class="botao texto" data-remover>Excluir ramo</button>
        </div>
        ${caminho.length > 1 ? `<details><summary>Estudar caminho até aqui</summary>
          <ol>${caminho.map(n => `<li><a href="${esc(link(n.tecnicaId))}">${nome(n)}</a></li>`).join('')}</ol>
        </details>` : ''}
      </div>
    </div>` : ''}`;

    el.querySelector('[data-raiz]').onclick = () => escolherPasso('Escolher entrada', id => editar(id, 0));
    if (defesa?.alvo) el.querySelector('[data-defesa]').onclick = () => {
      if (!defesa.no) return editar(defesa.alvo.id, 0);
      atual = defesa.no;
      desenhar(true);
    };
    if (revisar) el.querySelector('[data-revisar-passo]').onclick = () => {
      atual = revisar.id;
      desenhar(true);
    };
    if (focar) el.querySelector('[aria-pressed="true"]')?.focus();
    if (!no) {
      if (focar) el.querySelector('[data-raiz]').focus();
      return;
    }
    for (const b of el.querySelectorAll('[data-no]')) b.onclick = () => {
      atual = Number(b.dataset.no);
      desenhar(true);
    };
    el.querySelector('[data-continuacao]').onclick = () =>
      escolherPasso('Continuar após ' + t.nome, id => editar(id, no.id));
    for (const b of el.querySelectorAll('[data-sugerida]')) b.onclick = () => {
      const proposta = sugestoes[b.dataset.sugerida];
      editar(proposta.tecnica.id, proposta.pai);
    };
    el.querySelector('[data-trocar]').onclick = () =>
      escolherPasso('Substituir e manter continuações', id => editar(id, no.pai, no.id));
    el.querySelector('[data-remover]').onclick = () => {
      const restantes = retirarRamo(nos, no.id);
      const n = nos.length - restantes.length;
      const corpo = abrirFolha('Excluir ramo?', `<p>Excluir “${nome(no)}”${n > 1 ? ' e todas as continuações (' + n + ' passos no total)' : ''}? Seu histórico de treino será mantido.</p>
        <div class="linha"><button type="button" class="botao discreto" data-cancelar>Cancelar</button>
        <button type="button" class="botao perigo" data-confirmar>Excluir ramo</button></div>`);
      corpo.querySelector('[data-cancelar]').onclick = fecharFolha;
      corpo.querySelector('[data-confirmar]').onclick = () => {
        fecharFolha();
        salvar(restantes, no.pai || restantes[0]?.id || 0);
      };
    };
  }

  function editar(tecnicaId, pai, trocar) {
    if (!consultar(tecnicaId)) return;
    if (filhos(pai).some(n => n.tecnicaId === tecnicaId && n.id !== trocar))
      return toast('Essa técnica já está nessa bifurcação.');
    if (trocar) return salvar(nos.map(n => n.id === trocar ? { ...n, tecnicaId } : n), trocar);
    if (nos.length >= LIMITE) return toast('Seu plano já tem ' + LIMITE + ' passos.');
    const id = (nos.at(-1)?.id ?? 0) + 1;
    salvar([...nos, { id, pai, tecnicaId }], id);
  }

  function salvar(novos, id) {
    const bruto = obter().config.jogoPessoal;
    const salvo = lerJogo(bruto);
    if (bruto != null && (!Array.isArray(bruto) || bruto.length !== salvo.length))
      return toast('Há passos indisponíveis. Atualize o catálogo antes de editar para preservar seu plano.');
    if (JSON.stringify(salvo) !== JSON.stringify(nos)) {
      montarCriador(el);
      return toast('O plano mudou em outro aparelho. Confira a nova versão antes de editar.');
    }
    definirConfig({ jogoPessoal: novos });
    nos = novos;
    atual = id;
    desenhar(true);
  }
  desenhar();
}
