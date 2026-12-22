import { finalizacoesSofridas } from './rolas.js';
// Um recorte da semana local. Nenhum envio de histórico nem alteração no plano.
import { hoje, inicioSemana, diferencaDias } from '../nucleo/datas.js';
import { diagnosticar } from './evolucao.js';

export function professorSemanal({ treinos = [], analises = [], progresso = {} }, tecnicas, data = hoje()) {
  const inicio = inicioSemana(data);
  const naSemana = x => x.data >= inicio && x.data <= data;
  const sessoes = treinos.filter(naSemana);
  const estudos = analises.filter(naSemana);
  const sofridas = sessoes.flatMap(finalizacoesSofridas);
  const jogo = diagnosticar({ treinos: sessoes, tecnicas, progresso, analises: estudos, data });
  const resumo = { inicio, treinos: sessoes.length, sofridas: sofridas.length, jogo,
    participacao: jogo ? Math.round(100 * jogo.vezes / sofridas.length) : null };
  const ids = new Set(tecnicas.map(t => t.id));
  const taxas = new Map();
  for (const a of estudos) {
    if (!ids.has(a.tecnicaId) || !(a.total > 0) || !Number.isFinite(a.acertos)) continue;
    const taxa = taxas.get(a.tecnicaId) ?? { id: a.tecnicaId, acertos: 0, total: 0 };
    taxa.acertos += a.acertos;
    taxa.total += a.total;
    taxas.set(taxa.id, taxa);
  }
  // O percentual é a participação entre os golpes sofridos, nunca a chance de defesa.
  if (jogo) return { ...resumo, foco: jogo.defesaId ? 'defesa' : 'orientacao',
    id: jogo.defesaId ?? jogo.ataqueId, quiz: taxas.get(jogo.defesaId) };

  const menor = [...taxas.values()].sort((a,b) => a.acertos/a.total - b.acertos/b.total || b.total - a.total)[0];
  if (menor && menor.acertos < menor.total * 0.8)
    return { ...resumo, foco: 'fundamentos', id: menor.id, quiz: menor };

  const antiga = tecnicas.filter(t => progresso[t.id]?.ultima && diferencaDias(progresso[t.id].ultima, data) >= 30)
    .sort((a,b) => progresso[a.id].ultima.localeCompare(progresso[b.id].ultima))[0];
  if (antiga) return { ...resumo, foco: 'retencao', id: antiga.id };
  if (menor) return { ...resumo, foco: 'aplicacao', id: menor.id, quiz: menor };
  return { ...resumo, foco: 'registro' };
}
