// Árvore de decisões: por onde dá para seguir a partir de uma técnica.
import { sorteador } from '../nucleo/sorteio.js';
import { serveNoFoco, tecnica } from '../nucleo/dados.js';

/** Tipos de ramo, na ordem em que aparecem. */
export const RAMOS = {
  continuacao: 'Continuar a sequência',
  defesa: 'Trocar de lado e defender',
  ataque: 'Ver o ataque que origina a defesa',
  variacao: 'Comparar variações',
  familia: 'Voltar à técnica principal',
  vem_antes: 'Explorar entradas',
};
const inversos = { ataque: 'defesa', familia: 'variacao', vem_antes: 'continuacao' };

// Cada ligação inversa precisa da autorização no sentido da ficha original.
// "Vizinho" e a semelhança dos nomes não estabelecem uma transição.
export function ramosArvore(t, foco = 'todas', resolver = tecnica) {
  const itens = [];
  const vistos = new Set([t.id]);
  for (const tipo of Object.keys(RAMOS)) {
    for (const l of t.ligacoes ?? []) {
      if (l.tipo !== tipo || vistos.has(l.id)) continue;
      const alvo = resolver(l.id);
      if (!alvo || !serveNoFoco(alvo, foco)) continue;
      if (inversos[tipo]) {
        if (!alvo.sugestoesJogo?.includes(t.id) ||
            !alvo.ligacoes?.some(x => x.id === t.id && x.tipo === inversos[tipo])) continue;
      } else if (!t.sugestoesJogo?.includes(l.id)) continue;
      vistos.add(l.id);
      const reacao = tipo === 'continuacao' && alvo.id === t.continuacao ? t.reacao_parceiro : '';
      itens.push({ tipo, alvo, reacao });
    }
  }
  return itens;
}

// A URL guarda uma trilha de exploração, não uma sequência de golpes.
// Rejeita saltos inseridos no link e preserva o trecho válido do caminho.
export function caminhoArvore(param, foco, resolver = tecnica) {
  const caminho = [];
  for (const id of param.split('~')) {
    const atual = caminho.at(-1);
    const t = resolver(id);
    if (!t || caminho.some(x => x.id === t.id)) break;
    if (atual && !ramosArvore(atual, foco, resolver).some(r => r.alvo.id === t.id)) break;
    caminho.push(t);
  }
  return caminho;
}

// Não tratar uma defesa do parceiro ou a entrada de outra posição como
// alternativa de quem iniciou o golpe. Só a reação explícita autoriza encadear.
export function planoB(t, ramos, progresso = {}) {
  if (t.reacao_parceiro?.trim()) {
    const resposta = ramos.find(r => r.tipo === 'continuacao' && r.alvo.id === t.continuacao &&
      r.reacao === t.reacao_parceiro && serveNoFoco(r.alvo, t.modalidade));
    if (resposta) return { alvo: resposta.alvo, motivo: 'Se o parceiro reagir assim · ' + resposta.reacao };
  }
  const estudada = alvo => Number(!!progresso[alvo.id]?.aprovacoes);
  const opcao = ramos.filter(r => r.tipo === 'variacao' && r.alvo.posicao_partida === t.posicao_partida &&
    r.alvo.objetivo_tipo === t.objetivo_tipo && serveNoFoco(r.alvo, t.modalidade) && r.alvo.nivel <= t.nivel)
    .sort((a,b) => estudada(b.alvo) - estudada(a.alvo) || a.alvo.nivel - b.alvo.nivel)[0];
  return opcao ? { alvo: opcao.alvo, motivo: 'Recomece na mesma posição e compare esta variação.' } : null;
}

export const enderecoArvore = (caminho) => '#/arvore/' + caminho.map((t) => encodeURIComponent(t.id)).join('~');

// Só a reação escrita na ficha define uma resposta. Outros ramos são caminhos
// de estudo legítimos, mas não comprovam que aquela reação leva a eles.
export function desafioArvore(atual, ramos, semente) {
  const certo = ramos.find(r => r.tipo === 'continuacao' && r.alvo.id === atual.continuacao && r.reacao?.trim());
  if (!certo) return null;
  const sorteio = sorteador(semente);
  const demais = sorteio.misturar(ramos.filter(r => r !== certo && r.alvo.nome !== certo.alvo.nome));
  const opcoes = [certo];
  for (const r of demais) {
    if (!opcoes.some(o => o.alvo.nome === r.alvo.nome)) opcoes.push(r);
    if (opcoes.length === 3) break;
  }
  return opcoes.length > 1 ? { certo, opcoes: sorteio.misturar(opcoes) } : null;
}
