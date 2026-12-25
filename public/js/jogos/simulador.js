import { serveNoFoco } from '../nucleo/dados.js';
import { somarDias } from '../nucleo/datas.js';

// A simulação encadeia perguntas gerais da base publicada, sem editar o quiz do aluno.
export const estilos = {
  pressao: { nome: 'Pressão', plano: 'Recupere a iniciativa após o controle ou ataque.', inicios: ['S03', 'S05', 'S04'] },
  guardeiro: { nome: 'Guardeiro', plano: 'Abra caminho pelas pernas de quem recompõe a guarda.', inicios: ['P01', 'P02', 'P03'] },
  defensivo: { nome: 'Defensivo', plano: 'Ajuste o ataque à defesa do parceiro.', inicios: ['M03', 'M06', 'M10'] },
};
export const niveis = {
  1: { nome: 'Base', total: 3, segundos: 40 },
  2: { nome: 'Ritmo', total: 4, segundos: 25 },
  3: { nome: 'Desafio', total: 5, segundos: 15 },
};

export function nivelSugerido(historico, estilo) {
  return historico.reduce((n, s) => s.estilo === estilo && s.acertos / s.total >= 0.75 && niveis[s.nivel]
    ? Math.max(n, Math.min(3, Number(s.nivel) + 1)) : n, 1);
}

export function roteiro(porId, inicio, nivel) {
  const passos = [];
  let t = porId.get(inicio);
  while (passos.length < niveis[nivel].total) {
    if (!t || passos.some(p => p.t.id === t.id)) return [];
    const buscar = tipo => t.perguntas?.find(q => q.tipo === tipo && !q.revisao_professor && !q.youtube_id && q.timestamp_seg == null &&
      q.alternativas?.length === 4 && q.alternativas[q.correta] && q.explicacoes?.length === 4);
    const avancar = buscar('continuacao'), recuperar = buscar('situacao');
    if (!avancar || !recuperar) return [];
    passos.push({ t, avancar, recuperar });
    t = porId.get(t.continuacao);
  }
  return passos;
}

// Falha interrompe a sequência e abre um desafio contextual da mesma técnica.
// A rodada seguinte retoma a trajetória demonstrada após a correção.
export function decisao(passos, jogadas) {
  if (jogadas.length >= passos.length) return null;
  const anterior = jogadas.at(-1);
  const recuperar = anterior && !anterior.acertou && !anterior.recuperacao;
  const indice = anterior ? anterior.indice + (recuperar ? 0 : 1) : 0;
  // A recuperação já ocupou uma decisão, voltar à técnica seguinte.
  const { t, avancar, recuperar: contexto } = passos[indice];
  return { t, indice, recuperacao: !!recuperar, pergunta: recuperar ? contexto : avancar };
}

export function avaliar(atual, escolha) {
  const { pergunta: q } = atual;
  const esgotou = escolha === null;
  return { ...atual, escolha, acertou: escolha === q.correta,
    consequencia: esgotou ? 'O tempo terminou antes da escolha.' : q.explicacoes[escolha],
    ajuste: escolha === q.correta ? '' : q.explicacoes[q.correta] };
}

// Usar somente metadados para escolher a sequência antes de baixar perguntas.
// O último passo também precisa de uma continuação válida para a decisão final.
function trajeto(porId, inicio, total, foco) {
  const lista = [];
  let t = inicio;
  for (let i=0; i<total; i++) {
    if (!t || lista.includes(t) || !serveNoFoco(t,foco) ||
        !t.sugestoesJogo?.includes(t.continuacao) ||
        !t.ligacoes?.some(l=>l.tipo==='continuacao' && l.id===t.continuacao)) return [];
    lista.push(t);
    t = porId.get(t.continuacao);
  }
  if (!t || !serveNoFoco(t, foco)) return [];
  const modos = new Set([...lista,t].map(x=>x.modalidade).filter(m=>m!=='ambos'));
  return modos.size > 1 ? [] : lista;
}

const rival = (t,estilo) => estilos[estilo].inicios.includes(t.id) || ({
  pressao: ['sair','proteger'].includes(t.objetivo_tipo),
  guardeiro: t.objetivo_tipo === 'passar',
  defensivo: t.objetivo_tipo === 'finalizar' || t.objetivo_tipo === 'controlar',
})[estilo];

export function partidas(porId, estado, estilo, nivel, dia) {
  const inicio = somarDias(dia,-29);
  const recente = x => x.data >= inicio && x.data <= dia;
  const anteriores = (estado.simulacoes ?? []).filter(s=>s.estilo===estilo && recente(s)).slice(-8);
  const erros = new Set(anteriores.flatMap(s=>Array.isArray(s.errosIds)?s.errosIds:[]));
  const dificeis = new Set((estado.treinos ?? []).filter(recente).flatMap(t=>t.naoFuncionouIds ?? []));
  const ultima = new Map();
  for (const q of estado.analises ?? []) {
    if (!recente(q) || !(q.total>0 && q.acertos>=0 && q.acertos<=q.total)) continue;
    const u = ultima.get(q.tecnicaId);
    if (!u || q.data>u.data || (q.data===u.data && q.ts>=u.ts)) ultima.set(q.tecnicaId,q);
  }
  for (const [id,q] of ultima) if (q.acertos/q.total<0.8) dificeis.add(id);
  const opcoes = [];
  for (const t of porId.values()) {
    if (t.bloco <= 2 || !rival(t,estilo)) continue;
    const fichas = trajeto(porId,t,niveis[nivel].total,estado.config?.foco);
    if (!fichas.length) continue;
    const erro = fichas.find(x=>erros.has(x.id));
    const treino = fichas.find(x=>dificeis.has(x.id));
    const vezes = anteriores.filter(s=>s.tecnicaId===t.id).length;
    const pontos = (erro ? 4 : 0) + (treino ? 2 : 0) + ([erro,treino].includes(t)?1:0) -
      vezes - (anteriores.at(-1)?.tecnicaId===t.id?9:0);
    const motivo = erro ? 'Reveja uma decisão do simulador em ' + erro.nome :
      treino ? 'Reforce um ponto do treino ou quiz em ' + treino.nome : 'Varie seu ponto de partida';
    opcoes.push({t,fichas,pontos,motivo});
  }
  return opcoes.sort((a,b)=>b.pontos-a.pontos || a.t.nivel-b.t.nivel);
}
