// Uma só escolha por dia. A tela Hoje, as missões e o Professor particular mostram o mesmo foco.
// Só lê os registros: não altera plano, revisões, metas nem histórico.
import { guiasDefesa, serveNoFoco } from '../nucleo/dados.js';
import { somarDias } from '../nucleo/datas.js';
import { cicloAtivo } from './ciclo.js';
import { diagnosticar, proporMissao } from './evolucao.js';
import { orientarAluno } from './treinador.js';

/**
 * Golpe sofrido mais importante dos últimos 30 dias cuja resposta ainda não foi trabalhada.
 * O que termina hoje continua na tela até o fim do dia; amanhã o foco passa para o próximo.
 */
export function defesaPrioritaria(estado, tecnicas, data) {
  const entrada = { treinos: estado.treinos ?? [], analises: estado.analises ?? [], progresso: estado.progresso ?? {},
    tecnicas: tecnicas.filter(t => serveNoFoco(t, estado.config?.foco)), data };
  const ontem = somarDias(data, -1), resolvidos = new Set();
  for (;;) {
    const jogo = diagnosticar({ ...entrada, ignorar: resolvidos });
    if (!jogo) return null;
    const resolvido = jogo.defesaId ? proporMissao(jogo, { ...entrada, data: ontem }).concluida
      : entrada.treinos.some(t => t.data > jogo.ultima && t.data < data);
    if (!resolvido) return { jogo, missao: proporMissao(jogo, entrada) };
    resolvidos.add(jogo.ataqueId);
  }
}

/** { tipo, id, motivo, acao, ataqueId?, guiaId?, jogo?, missao? } ou null quando os registros não indicam nada. */
export function focoDoDia(estado, tecnicas, data) {
  const porId = new Map(tecnicas.map(t => [t.id, t]));
  const defesa = defesaPrioritaria(estado, tecnicas, data);
  const planoId = estado.planos?.[data]?.tecnicaId;
  if (porId.has(planoId) && planoId !== defesa?.jogo.defesaId)
    return { tipo: 'plano', id: planoId, motivo: 'Você escolheu esta técnica para hoje.', acao: 'Faça o quiz e tente a técnica no treino.' };
  if (defesa) {
    const { jogo } = defesa;
    const guia = jogo.defesaId ? null : guiasDefesa(jogo.ataqueId)[0];
    return {
      ...defesa, ataqueId: jogo.ataqueId, id: jogo.defesaId ?? jogo.ataqueId,
      tipo: jogo.defesaId ? 'defesa' : 'orientacao', ...(guia ? { guiaId: guia.id } : {}),
      motivo: `Você registrou “${porId.get(jogo.ataqueId).nome}” contra você ${jogo.vezes === 1 ? '1 vez' : jogo.vezes + ' vezes'} nos últimos 30 dias.`,
      acao: jogo.defesaId ? 'Acerte o quiz da defesa e teste com orientação no treino.'
        : guia ? 'Leia os três passos do guia e teste devagar no próximo treino.'
          : 'Mostre a situação ao seu professor e peça uma opção de defesa.',
    };
  }
  const ciclo = cicloAtivo(estado, tecnicas, data);
  if (ciclo) return { tipo: 'ciclo', id: ciclo.idDeHoje, ciclo, motivo: `Ciclo de ${ciclo.tema.nome.toLowerCase()}, dia ${ciclo.dia} de 14.`,
    acao: ciclo.revendo ? 'Reta final: feche o que falta no quiz ou no treino.' : 'Faça o quiz e tente no treino de hoje ou de amanhã.' };
  const semana = somarDias(data, -7);
  const estudada = id => (estado.analises ?? []).some(a => a.tecnicaId === id && a.aprovada && a.data >= semana && a.data <= data);
  const { sugestoes } = orientarAluno(estado, tecnicas, data, Infinity);
  return sugestoes.find(s => !['defesa', 'orientacao', 'aplicacao'].includes(s.tipo) &&
    !(s.tipo === 'dificuldade' && estudada(s.id))) ?? null;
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
