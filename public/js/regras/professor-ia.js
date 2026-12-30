// O que vai para a IA do Professor e o que se aceita de volta (ADR 019).
// Vão a pergunta, números dos últimos 30 dias e fichas públicas. Nunca caderno, dúvidas, dor, nomes, apelidos, datas ou e-mail.
// Volta só o que cita as fichas enviadas: técnica de fora derruba a resposta, e fica a do próprio app.
import { base, buscar, tecnica, textoBusca } from '../nucleo/dados.js';
import { somarDias } from '../nucleo/datas.js';
import { sugestoesComFoco } from './foco.js';
import { responderProfessor } from './professor-particular.js';
import { finalizacoesSofridas } from './rolas.js';

export const MAX_FICHAS = 10;
const contar = (ids) => { const m = new Map(); for (const id of ids) { const t = id && tecnica(id); if (t) m.set(t.id, (m.get(t.id) ?? 0) + 1); } return [...m].sort((a, b) => b[1] - a[1]); };
const POSICOES = ['meia guarda profunda', 'meia guarda', 'guarda fechada', 'guarda aberta', 'borboleta', 'aranha', 'joelho na barriga', 'norte sul', '4 apoios', '100 kg', 'montada', 'costas', 'de la riva', 'em pe'];

/** Números do último mês, só com nomes de técnica do acervo. */
export function historicoCurto(estado, data) {
  const dentro = (x) => x.data >= somarDias(data, -29) && x.data <= data, treinos = (estado.treinos ?? []).filter(dentro), quiz = (estado.analises ?? []).filter((a) => dentro(a) && a.total > 0);
  const nomes = (l) => l.slice(0, 5).map(([id, n]) => ({ tecnica: tecnica(id).nome, vezes: n })), placar = (lado) => {
    const m = {}; for (const t of treinos) for (const x of t.placar?.[lado] ?? []) m[x.resultado] = (m[x.resultado] ?? 0) + 1; return m;
  };
  const ultimo = new Map(); for (const a of [...quiz].sort((x, y) => (x.ts ?? 0) - (y.ts ?? 0))) ultimo.set(a.tecnicaId, a);
  return {
    dias: 30, treinos: treinos.length, quizzes: quiz.length,
    faixa: ['branca', 'azul', 'roxa', 'marrom', 'preta'].includes(estado.perfil?.faixa) ? estado.perfil.faixa : null,
    placar_a_favor: placar('eu'), placar_contra: placar('sofri'),
    finalizado_por: nomes(contar(treinos.flatMap((t) => finalizacoesSofridas(t).map((x) => x.tecnicaId)))),
    funcionou: nomes(contar(treinos.flatMap((t) => (t.placar?.eu ?? []).map((x) => x.tecnicaId)))),
    travou: nomes(contar(treinos.flatMap((t) => t.naoFuncionouIds ?? []))),
    errou_no_quiz: [...ultimo.values()].filter((a) => a.acertos < 0.8 * a.total && tecnica(a.tecnicaId)).slice(-5).map((a) => tecnica(a.tecnicaId).nome),
  };
}

const ficha = (t) => ({ id: t.id, nome: t.nome, de: t.posicao_partida, para: t.posicao_chegada, objetivo: t.objetivo, passos: t.passos, atencao: t.pontos_atencao, erro: t.erro_comum, se_reagir: t.reacao_parceiro, cuidado: t.seguranca });
/** Fichas que servem à pergunta: as da resposta do app, a busca, a posição citada e a defesa do que mais pega o aluno. */
export function escolherFichas(pergunta, estado, data, local = responderProfessor(pergunta, estado, {}, data)) {
  const q = ` ${textoBusca(pergunta.replace(/[^\p{L}\p{N}-]+/gu, ' '))} `, posicao = POSICOES.find((p) => q.includes(` ${p} `));
  const daPosicao = posicao ? base.tecnicas.filter((t) => ` ${textoBusca(t.posicao_partida)} `.includes(` ${posicao} `) && t.nivel <= 3).sort((a, b) => Number(!!b.obrigatoria) - Number(!!a.obrigatoria) || a.nivel - b.nivel || a.bloco - b.bloco) : [];
  const sofridas = contar((estado.treinos ?? []).filter((t) => t.data >= somarDias(data, -29) && t.data <= data).flatMap((t) => finalizacoesSofridas(t).map((x) => x.tecnicaId))).slice(0, 2);
  const defesas = sofridas.flatMap(([id]) => (tecnica(id).ligacoes ?? []).filter((l) => l.tipo === 'defesa').slice(0, 2).map((l) => l.id)), sugeridas = sugestoesComFoco(estado, base.tecnicas, data).sugestoes.map((s) => s.id);
  const ids = [...(local.fontes ?? []).map((t) => t?.id), ...buscar(pergunta, 4).map((t) => t.id), ...daPosicao.slice(0, 5).map((t) => t.id), ...defesas, ...sugeridas];
  return [...new Set(ids.map((id) => id && tecnica(id)?.id).filter(Boolean))].slice(0, MAX_FICHAS).map((id) => tecnica(id));
}

/** null quando a pergunta não deve ir para a IA: dor e lesão têm resposta fixa, e sem ficha não há o que citar. */
export function montarPedido(pergunta, estado, data, anterior) {
  const texto = String(pergunta ?? '').trim().slice(0, 240), local = responderProfessor(texto, estado, {}, data);
  if (!texto || /Interrompa o treino/.test(local.texto)) return null;
  const fichas = escolherFichas(texto, estado, data, local);
  if (!fichas.length) return null;
  return { pergunta: texto, historico: historicoCurto(estado, data), fichas: fichas.map(ficha), ...(anterior ? { anterior: { pergunta: anterior.pergunta.slice(0, 240), resposta: anterior.resposta.slice(0, 600) } } : {}) };
}

const GOLPES = ['kimura', 'americana', 'omoplata', 'triangulo', 'guilhotina', 'mata leao', 'ezequiel', 'armlock', 'arco e flecha', 'chave de calcanhar', 'chave de pe', 'katagatame', 'darce', 'anaconda', 'leg lock', 'mao de vaca', 'berimbolo', 'baratoplata', 'gogoplata', 'cervical', 'bote', 'barrigada', 'upa'];
/** Técnicas que a resposta cita e que não estavam no pedido. */
export function foraDasFichas(texto, pedido) {
  const plano = (x) => ` ${textoBusca(x.replace(/[^\p{L}\p{N}\s'’-]+/gu, ' '))} `, dito = plano(texto);
  const enviado = plano(JSON.stringify([pedido.fichas, pedido.pergunta, pedido.historico, pedido.anterior ?? '', pedido.fichas.flatMap((f) => tecnica(f.id)?.apelidos ?? [])]));
  const nomes = base.tecnicas.map((t) => textoBusca(t.nome.replace(/\(.*?\)/g, ''))).filter((n) => n.includes(' '));
  return [...new Set([...GOLPES.map(textoBusca), ...nomes])].filter((n) => n && dito.includes(` ${n} `) && !enviado.includes(` ${n} `));
}
/** Resposta pronta para a tela, ou null se não presta. */
export function conferirResposta(r, pedido) {
  const limpo = (x, n) => (typeof x === 'string' ? x.replace(/\s*\(?\b[A-Z]{1,3}\d{2}\b\)?/g, '').replace(/\s+/g, ' ').trim().slice(0, n) : '');
  const texto = limpo(r?.resposta, 1200), acao = limpo(r?.acao, 240), enviadas = new Set(pedido.fichas.map((f) => f.id));
  const ids = [...new Set((Array.isArray(r?.fichas) ? r.fichas : []).filter((id) => enviadas.has(id)))].slice(0, 3);
  if (texto.length < 20 || !ids.length || foraDasFichas(`${texto} ${acao}`, pedido).length) return null;
  const fontes = ids.map((id) => tecnica(id));
  return { ia: true, texto, acao, fontes, seguranca: fontes.find((t) => t.seguranca)?.seguranca ?? 'Pratique com supervisão e solte ao primeiro sinal do parceiro.', contexto: { id: ids[0], opcoes: ids.slice(1) } };
}
