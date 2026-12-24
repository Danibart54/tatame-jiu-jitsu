// Exame simulado: sorteio de técnicas do roteiro para demonstrar com o corpo. Quem avalia é o próprio aluno.
// Não é quiz: não conta para a meta, as sequências, as revisões nem o domínio.
import { sorteador } from '../nucleo/sorteio.js';

export const TAMANHOS = { curto: 6, medio: 12, longo: 20 };
const OBRIGATORIAS = { curto: 2, medio: 3, longo: 6 };
export const RESULTADOS = { fez: 'Fiz inteira', travou: 'Travei no meio', esqueceu: 'Esqueci' };
export const GUARDADOS = 60;

/** Só simulados completos, do mais antigo ao mais novo. */
export function normalizarSimulados(lista) {
  return (Array.isArray(lista) ? lista : []).filter((s) => typeof s?.id === 'string' && s.id && Number.isFinite(s.ts) && typeof s.data === 'string' && Array.isArray(s.itens))
    .map((s) => ({ id: s.id, ts: s.ts, data: s.data, ...(s.roleta === true ? { roleta: true } : {}), itens: s.itens.filter((x) => typeof x?.id === 'string' && Object.hasOwn(RESULTADOS, x.r)).map(({ id, r }) => ({ id, r })) }))
    .filter((s) => s.itens.length).sort((a, b) => a.ts - b.ts || a.id.localeCompare(b.id))
    // A roleta guarda uma técnica por vez: cota separada, para não empurrar os simulados para fora.
    .filter((s, i, l) => l.slice(i + 1).filter((x) => !!x.roleta === !!s.roleta).length < GUARDADOS);
}

/** Só os simulados inteiros, sem as giradas da roleta. */
export const inteiros = (simulados) => simulados.filter((s) => !s.roleta);

/** O resultado mais recente de cada técnica: id → { r, ts }. */
export function ultimos(simulados) {
  const m = new Map();
  for (const s of [...(simulados ?? [])].sort((a, b) => a.ts - b.ts)) for (const x of s.itens) m.set(x.id, { r: x.r, ts: s.ts });
  return m;
}

/** O que travou ou sumiu na última vez: esquecidas primeiro, depois as obrigatórias. */
export function faltaram(simulados, tecnicas) {
  const m = ultimos(simulados);
  return tecnicas.filter((t) => t.bloco <= 10 && m.has(t.id) && m.get(t.id).r !== 'fez')
    .sort((a, b) => Number(m.get(b.id).r === 'esqueceu') - Number(m.get(a.id).r === 'esqueceu') || Number(!!b.obrigatoria) - Number(!!a.obrigatoria) || a.bloco - b.bloco);
}

/**
 * Sorteio do roteiro: uma cota de obrigatórias e o resto espalhado pelos blocos.
 * Em cada bloco vem antes o que nunca caiu, depois o que falhou e, por fim, o mais antigo.
 */
export function sortear(tecnicas, simulados, tamanho, chave) {
  const s = sorteador(chave), m = ultimos(simulados), roteiro = tecnicas.filter((t) => t.bloco <= 10);
  const peso = (t) => (!m.has(t.id) ? 0 : m.get(t.id).r !== 'fez' ? 1 : 2);
  const fila = (lista) => s.misturar(lista).sort((a, b) => peso(a) - peso(b) || (m.get(a.id)?.ts ?? 0) - (m.get(b.id)?.ts ?? 0));
  const escolhidas = fila(roteiro.filter((t) => t.obrigatoria)).slice(0, OBRIGATORIAS[tamanho]);
  const blocos = s.misturar([...new Set(roteiro.map((t) => t.bloco))]).map((b) => fila(roteiro.filter((t) => t.bloco === b && !t.obrigatoria)));
  for (let volta = 0; escolhidas.length < TAMANHOS[tamanho] && blocos.some((b) => b[volta]); volta++) {
    for (const b of blocos) if (b[volta] && escolhidas.length < TAMANHOS[tamanho]) escolhidas.push(b[volta]);
  }
  return s.misturar(escolhidas).map((t) => t.id);
}

/** Quanto do roteiro já foi demonstrado e quanto saiu inteiro na última vez. */
export function cobertura(simulados, tecnicas) {
  const m = ultimos(simulados), roteiro = tecnicas.filter((t) => t.bloco <= 10);
  return { total: roteiro.length, vistas: roteiro.filter((t) => m.has(t.id)).length, feitas: roteiro.filter((t) => m.get(t.id)?.r === 'fez').length };
}

export const SEGUNDOS_ROLETA = 60;
/**
 * Roleta do professor: uma técnica só. Uma em cada três é obrigatória; nas outras, o bloco sai primeiro.
 * filtro: 'tudo', 'obrigatorias' ou 'faltaram'. Não repete as `recentes` enquanto houver outra.
 */
export function girar(tecnicas, simulados, filtro, chave, recentes = []) {
  const s = sorteador(chave), m = ultimos(simulados), roteiro = tecnicas.filter((t) => t.bloco <= 10);
  const obrigatorias = roteiro.filter((t) => t.obrigatoria);
  let lista = filtro === 'obrigatorias' ? obrigatorias : filtro === 'faltaram' ? faltaram(simulados, tecnicas) : s.acaso() < 1 / 3 ? obrigatorias : null;
  if (!lista) { const b = s.um([...new Set(roteiro.map((t) => t.bloco))]); lista = roteiro.filter((t) => t.bloco === b); }
  const outras = lista.filter((t) => !recentes.includes(t.id));
  if (outras.length) lista = outras;
  // Dobra a chance do que nunca caiu ou falhou, sem tirar a surpresa.
  return s.um(lista.flatMap((t) => (m.get(t.id)?.r === 'fez' ? [t] : [t, t])))?.id ?? null;
}
