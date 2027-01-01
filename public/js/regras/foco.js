// Uma só escolha por dia. A tela Hoje, as missões e o Professor particular mostram o mesmo foco.
// Só lê os registros: não altera plano, revisões, metas nem histórico.
import { feita as passouNoQuiz } from './descanso.js';
import { guiasDefesa, serveNoFoco } from '../nucleo/dados.js';
import { diferencaDias, somarDias } from '../nucleo/datas.js';
import { cicloAtivo } from './ciclo.js';
import { diagnosticar, proporMissao } from './evolucao.js';
import { orientarAluno } from './treinador.js';

/** Golpes sofridos nos últimos 30 dias cuja resposta ainda não foi trabalhada, do mais importante ao menos.
 * O que termina hoje continua na lista até o fim do dia; amanhã sai. */
function* defesasAbertas(estado, tecnicas, data) {
  const entrada = { treinos: estado.treinos ?? [], analises: estado.analises ?? [], progresso: estado.progresso ?? {},
    tecnicas: tecnicas.filter(t => serveNoFoco(t, estado.config?.foco)), data };
  const ontem = somarDias(data, -1), vistos = new Set();
  for (;;) {
    const jogo = diagnosticar({ ...entrada, ignorar: vistos });
    if (!jogo) return;
    vistos.add(jogo.ataqueId);
    const resolvido = jogo.defesaId ? proporMissao(jogo, { ...entrada, data: ontem }).concluida
      : entrada.treinos.some(t => t.data > jogo.ultima && t.data < data);
    if (!resolvido) yield { jogo, missao: proporMissao(jogo, entrada) };
  }
}
/** O golpe sofrido mais importante ainda em aberto. As missões usam este, todo dia. */
export const defesaPrioritaria = (estado, tecnicas, data) => defesasAbertas(estado, tecnicas, data).next().value ?? null;

function focoDaDefesa(defesa, nome) {
  const { jogo } = defesa, guia = jogo.defesaId ? null : guiasDefesa(jogo.ataqueId)[0];
  return {
    ...defesa, ataqueId: jogo.ataqueId, id: jogo.defesaId ?? jogo.ataqueId, desde: jogo.ultima,
    tipo: jogo.defesaId ? 'defesa' : 'orientacao', ...(guia ? { guiaId: guia.id } : {}),
    motivo: `Você registrou “${nome(jogo.ataqueId)}” contra você ${jogo.vezes === 1 ? '1 vez' : jogo.vezes + ' vezes'} nos últimos 30 dias.`,
    acao: jogo.defesaId ? defesa.missao.quiz ? 'O quiz da defesa está feito. Falta testar com orientação no treino.' : 'Acerte o quiz da defesa e teste com orientação no treino.'
      : guia ? 'Leia os três passos do guia e teste devagar no próximo treino.'
        : 'Mostre a situação ao seu professor e peça uma opção de defesa.',
  };
}

/** Tudo o que os registros pedem, em ordem: { defesas, resto }. */
function pendencias(estado, tecnicas, data) {
  const porId = new Map(tecnicas.map(t => [t.id, t])), semana = somarDias(data, -7);
  const estudada = id => (estado.analises ?? []).some(a => a.tecnicaId === id && a.aprovada && a.data >= semana && a.data <= data);
  const defesas = [...defesasAbertas(estado, tecnicas, data)].map(d => focoDaDefesa(d, id => porId.get(id).nome)), ja = new Set(defesas.map(d => d.id));
  const resto = orientarAluno(estado, tecnicas, data, Infinity).sugestoes.filter(s => !['defesa', 'orientacao', 'aplicacao'].includes(s.tipo) &&
    !ja.has(s.id) && !(s.tipo === 'dificuldade' && estudada(s.id)));
  return { defesas, resto };
}

/**
 * O que a pessoa já fez não volta ao destaque (pedido do dono, 01/01/2027): passou no quiz, sai a partir do dia seguinte.
 * Só um quiz errado depois disso traz de volta. Levou o mesmo golpe? As missões cobram. Revisão vencida mora no botão de
 * revisões e no quiz pré-aula. O plano escolhido e o ciclo são decisão da pessoa e não passam por aqui.
 */
function porFazer(lista, estado, data) {
  const ultima = new Map(), hoje = new Set();
  for (const a of estado.analises ?? []) {
    if (a.data >= data) { hoje.add(a.tecnicaId); continue; }
    const antes = ultima.get(a.tecnicaId);
    if (!antes || a.data > antes.data || (a.data === antes.data && (a.ts ?? 0) >= (antes.ts ?? 0))) ultima.set(a.tecnicaId, a);
  }
  const feita = id => { const a = ultima.get(id), p = estado.progresso?.[id]; return a ? !!a.aprovada : !hoje.has(id) && passouNoQuiz(p); };
  return lista.filter(x => x.tipo !== 'revisao' && !feita(x.id));
}

/** Em que dias depois do registro a pendência vira foco. Depois do último, uma vez por semana. */
const VOLTAS = [1, 4, 8, 13, 19, 26];
/** As pendências que têm vez neste dia. As que nasceram no mesmo dia entram em fila, uma por dia. */
function comVez(lista, data) {
  const fila = new Map();
  return lista.filter(x => {
    const lugar = fila.get(x.desde) ?? 0, idade = diferencaDias(x.desde ?? '2026-01-01', data) - lugar;
    fila.set(x.desde, lugar + 1);
    return VOLTAS.includes(idade) || (idade > 26 && (idade - 26) % 7 === 0);
  });
}

function planejado(estado, tecnicas, data) {
  const id = estado.planos?.[data]?.tecnicaId;
  return tecnicas.some(t => t.id === id) ? { tipo: 'plano', id, motivo: 'Você escolheu esta técnica para hoje.', acao: 'Faça o quiz e tente a técnica no treino.' } : null;
}
function doCiclo(estado, tecnicas, data) {
  const ciclo = cicloAtivo(estado, tecnicas, data);
  return ciclo && { tipo: 'ciclo', id: ciclo.idDeHoje, ciclo, motivo: `Ciclo de ${ciclo.tema.nome.toLowerCase()}, dia ${ciclo.dia} de 14.`,
    acao: ciclo.revendo ? 'Reta final: feche o que falta no quiz ou no treino.' : 'Faça o quiz e tente no treino de hoje ou de amanhã.' };
}

/** O que os registros mais pedem agora, sem olhar de quem é a vez. O resumo da semana usa este. */
export function prioridadeAtual(estado, tecnicas, data) {
  const { defesas, resto } = pendencias(estado, tecnicas, data), plano = planejado(estado, tecnicas, data);
  if (plano && plano.id !== defesas[0]?.id) return plano;
  return defesas[0] ?? doCiclo(estado, tecnicas, data) ?? resto[0] ?? null;
}

/** Os registros como estavam no começo do dia: o que foi feito depois não muda o que a tela mostrou. */
function deManha(estado, data) {
  const antes = x => x.data < data;
  return { ...estado, treinos: (estado.treinos ?? []).filter(antes), analises: (estado.analises ?? []).filter(antes) };
}

/**
 * O foco do dia: { tipo, id, motivo, acao, ataqueId?, guiaId?, jogo?, missao? }, ou null quando é a vez do rodízio.
 * A mesma técnica não fica dois dias seguidos (pedido do dono, 31/12/2026): a pendência volta espaçada.
 * As exceções são escolhas da pessoa: o plano do dia e o ciclo, que dá dois dias a cada técnica.
 */
export function focoDoDia(estado, tecnicas, data, conferir = 3) {
  const { defesas, resto } = pendencias(estado, tecnicas, data), plano = planejado(estado, tecnicas, data);
  // Escolheu justamente a defesa que está em aberto? Ela vem com as etapas da defesa.
  if (plano) return defesas.find(d => d.jogo.defesaId === plano.id) ?? plano;
  const ciclo = doCiclo(estado, tecnicas, data), d = comVez(porFazer(defesas, estado, data), data), r = ciclo ? [] : comVez(porFazer(resto, estado, data), data);
  if (!d.length && !r.length) return ciclo;
  // O que esteve aqui ontem dá a vez. Ontem também pulou o que veio antes dele: por isso a conta volta alguns dias.
  const antes = somarDias(data, -1), ontem = conferir ? focoDoDia(deManha(estado, antes), tecnicas, antes, conferir - 1)?.id : null, outra = l => l.find(x => x.id !== ontem);
  return outra(d) ?? ciclo ?? outra(r) ?? null;
}

/** Sugestões do professor com o foco do dia sempre em primeiro. */
export function sugestoesComFoco(estado, tecnicas, data) {
  const { sugestoes, lacunas } = orientarAluno(estado, tecnicas, data);
  const foco = focoDoDia(estado, tecnicas, data);
  if (!foco) return { sugestoes, lacunas };
  const igual = sugestoes.find(s => s.id === foco.id);
  const primeiro = igual && foco.tipo !== 'plano' ? igual : foco;
  return { sugestoes: [primeiro, ...sugestoes.filter(s => s.id !== foco.id)].slice(0, 3), lacunas };
}
