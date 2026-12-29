// Meu plano de jogo: a árvore de passos que o aluno monta e as sugestões para cada ponto.
import { base, serveNoFoco, tecnica } from '../nucleo/dados.js';
import { somarDias } from '../nucleo/datas.js';
import { finalizacoesSofridas } from './rolas.js';

/** Um passo pode ser técnica ou guia. */
export const consultar = (id) => tecnica(id) ?? base.guias?.find((g) => g.id === id);

// Lista plana em ordem de criação. O pai vem antes do filho, inclusive após uma exclusão.
// Só os IDs entram no backup do aluno. Os nomes vêm sempre da versão atual do catálogo.
export const LIMITE = 100;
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
