// Cartão pré-treino: uma coisa de cada, para ler em um minuto antes da aula. Só escolhe; não muda registro nenhum.
import { somarDias } from '../nucleo/datas.js';
import { daTecnica, duvidaAberta } from './caderno.js';

const recente = (data, x, dias) => x.data <= data && x.data > somarDias(data, -dias);

/** `focoId`: técnica em destaque em Hoje. `missoes`: as propostas para o próximo treino. */
export function montarCartao({ treinos = [], caderno = [] }, { focoId, missoes = [], data }) {
  const daNovaParaVelha = [...treinos].sort((a, b) => b.data.localeCompare(a.data) || String(b.criadoEm ?? '').localeCompare(String(a.criadoEm ?? '')));
  const doFoco = daTecnica(caderno, focoId).find((n) => n.data <= data);
  return {
    // A missão da técnica em foco vem primeiro: uma coisa só na cabeça.
    missao: missoes.find((m) => m.tecnicaId && m.tecnicaId === focoId) ?? missoes[0] ?? null,
    nota: doFoco ?? caderno.filter((n) => n.data <= data).at(-1) ?? null,
    notaDoFoco: !!doFoco,
    duvida: daNovaParaVelha.find((t) => recente(data, t, 60) && duvidaAberta(t)) ?? null,
    dor: daNovaParaVelha.find((t) => recente(data, t, 14) && t.dor === 'sim') ?? null,
  };
}
