// Exame simulado: sorteio de técnicas do roteiro para demonstrar com o corpo. Quem avalia é o próprio aluno.
// Não é quiz: não conta para a meta, as sequências, as revisões nem o domínio.
import { sorteador } from '../nucleo/sorteio.js';

export const TAMANHOS = { curto: 6, medio: 12, longo: 20 };
const OBRIGATORIAS = { curto: 2, medio: 3, longo: 6 };
export const RESULTADOS = { fez: 'Fiz inteira', travou: 'Travei no meio', esqueceu: 'Esqueci' };
export const GUARDADOS = 60;

const contagem = (p) => Array.isArray(p) && p.length === 2 && p.every(Number.isInteger) && p[0] >= 0 && p[1] > 0 && p[0] <= p[1];
/** Escrita de memória guarda só quantos passos vieram: { escrita: true, passos: [lembrados, total] }. O texto nunca entra. */
const limparItem = ({ id, r, escrita, passos }) => ({ id, r, ...(escrita === true && contagem(passos) ? { escrita: true, passos: [...passos] } : {}) });

/** Resultado de quem escreveu, pelos passos que marcou. */
export const daEscrita = (id, lembrados, total) => ({ id, r: lembrados >= total ? 'fez' : lembrados ? 'travou' : 'esqueceu', escrita: true, passos: [lembrados, total] });

/** A última vez que a técnica foi escrita: { passos, ts } ou null. */
export function ultimaEscrita(simulados, id) {
  let u = null;
  for (const s of simulados ?? []) for (const x of s.itens) if (x.id === id && x.escrita && (!u || s.ts > u.ts)) u = { passos: x.passos, ts: s.ts };
  return u;
}

/** Texto para o caderno com os passos que não vieram. */
export const textoEscrita = (passos, lembrados) => {
  const falta = passos.filter((_, i) => !lembrados.has(i));
  return falta.length ? `De memória, faltou: ${falta.map((p) => `“${p}”`).join(', ')}.` : 'De memória: lembrei todos os passos.';
};

/** Demonstradas e escritas não se misturam: escrever não prova que o corpo faz. */
export function placar(itens) {
  const feitas = itens.filter((x) => !x.escrita), escritas = itens.filter((x) => x.escrita), inteiras = (l) => l.filter((x) => x.r === 'fez').length;
  return [feitas.length && `${inteiras(feitas)} de ${feitas.length} ${feitas.length === 1 ? 'feita inteira' : 'feitas inteiras'}`,
    escritas.length && `${inteiras(escritas)} de ${escritas.length} ${escritas.length === 1 ? 'escrita' : 'escritas'} sem faltar passo`].filter(Boolean).join(' · ');
}

/** Só simulados completos, do mais antigo ao mais novo. */
export function normalizarSimulados(lista) {
  return (Array.isArray(lista) ? lista : []).filter((s) => typeof s?.id === 'string' && s.id && Number.isFinite(s.ts) && typeof s.data === 'string' && Array.isArray(s.itens))
    .map((s) => ({ id: s.id, ts: s.ts, data: s.data, ...(s.roleta === true ? { roleta: true } : {}), itens: s.itens.filter((x) => typeof x?.id === 'string' && Object.hasOwn(RESULTADOS, x.r)).map(limparItem) }))
    .filter((s) => s.itens.length).sort((a, b) => a.ts - b.ts || a.id.localeCompare(b.id))
    // A roleta guarda uma técnica por vez: cota separada, para não empurrar os simulados para fora.
    .filter((s, i, l) => l.slice(i + 1).filter((x) => !!x.roleta === !!s.roleta).length < GUARDADOS);
}

/** Só os simulados inteiros, sem as giradas da roleta. */
export const inteiros = (simulados) => simulados.filter((s) => !s.roleta);

/**
 * O resultado mais recente de cada técnica: id → { r, ts }.
 * Escrita que falhou vale; escrita completa só apaga outra escrita, nunca uma demonstração que travou.
 */
export function ultimos(simulados) {
  const m = new Map(), escritas = new Map();
  for (const s of [...(simulados ?? [])].sort((a, b) => a.ts - b.ts)) for (const x of s.itens) {
    if (x.escrita) escritas.set(x.id, { r: x.r, ts: s.ts });
    else { m.set(x.id, { r: x.r, ts: s.ts }); escritas.delete(x.id); }
  }
  for (const [id, x] of escritas) if (x.r !== 'fez') m.set(id, x);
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
