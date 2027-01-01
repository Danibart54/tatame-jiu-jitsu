// Exame simulado: sorteio de técnicas do roteiro para demonstrar com o corpo. Quem avalia é o próprio aluno.
// Não é quiz: não conta para a meta, as sequências, as revisões nem o domínio.
import { diferencaDias, inicioSemana } from '../nucleo/datas.js';
import { sorteador } from '../nucleo/sorteio.js';
import { feita } from './descanso.js';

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

/** Técnicas por simulado: cresce com o que está parado há mais de duas semanas. Na reta final, um por dia, de 15. */
export const SEMANAL = [10, 15, 20], DIARIO = 15, RETA = 7, MINIMO = 5;
/**
 * Simulado da semana: o que já passou no quiz e está há mais tempo sem ser visto (01/01/2027). O quiz descansa 30 dias; é aqui
 * que se descobre o que sumiu. Vale qualquer simulado da semana, a partir de cinco técnicas. Não conta para meta nem sequência.
 * Nos 7 dias antes do exame não há técnica nova: o simulado passa a ser diário, e é ele que evita chegar com técnica esquecida.
 * Devolve { ids, feito, dias, diario } ou null, quando há pouca técnica feita, a semana está em pausa ou o exame é hoje. `dias` é o tempo da mais parada.
 */
export function daSemana(estado, tecnicas, hoje) {
  const seg = inicioSemana(hoje), p = (t) => estado.progresso?.[t.id], simulados = estado.jogos?.simulados ?? [];
  const exame = estado.config?.exame?.data, prazo = exame >= hoje ? diferencaDias(hoje, exame) : null, diario = prazo !== null && prazo <= RETA;
  if (estado.pausas?.[seg]?.ativa || prazo === 0) return null;
  const falhou = new Map([...ultimos(simulados)].filter(([, x]) => x.r !== 'fez')), demonstrada = new Map();
  for (const s of simulados) for (const x of s.itens) if (!(demonstrada.get(x.id) >= s.data)) demonstrada.set(x.id, s.data);
  const vista = (t) => [p(t).ultima ?? '', demonstrada.get(t.id) ?? ''].sort()[1];
  const lista = tecnicas.filter((t) => t.bloco <= 10 && feita(p(t)));
  if (lista.length < MINIMO) return null;
  const feito = inteiros(simulados).filter((s) => s.data >= (diario ? hoje : seg) && s.data <= hoje).reduce((n, s) => n + s.itens.length, 0) >= MINIMO;
  const paradas = lista.filter((t) => !vista(t) || diferencaDias(vista(t), hoje) > 14).length, tamanho = diario ? DIARIO : SEMANAL[paradas > 40 ? 2 : paradas > 20 ? 1 : 0];
  const fila = [...lista].sort((a, b) => Number(falhou.has(b.id)) - Number(falhou.has(a.id)) || vista(a).localeCompare(vista(b)) || Number(!!b.obrigatoria) - Number(!!a.obrigatoria) || a.bloco - b.bloco || a.id.localeCompare(b.id)).slice(0, tamanho);
  const antiga = fila.map(vista).filter(Boolean).sort()[0];
  return { ids: fila.map((t) => t.id), feito, dias: antiga ? diferencaDias(antiga, hoje) : 0, diario };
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

// O placar físico considera só a demonstração mais recente, mesmo se o aluno
// escreveu sobre a mesma técnica depois. Uma escrita incompleta ainda sugere revisão.
export function preparacao(tecnicas, simulados, sugestoes = []) {
  const roteiro = tecnicas.filter(t => t.bloco >= 1 && t.bloco <= 10);
  const validas = new Set(roteiro.map(t => t.id));
  const fisico = ultimos(simulados.map(s => ({ ...s, itens: s.itens.filter(x => !x.escrita) })));
  const obrigatorias = roteiro.filter(t => t.obrigatoria);
  const feitas = lista => lista.filter(t => fisico.get(t.id)?.r === 'fez').length;
  const reforcos = new Map();
  for (const t of faltaram(simulados, roteiro)) reforcos.set(t.id, 'simulado');
  for (const s of sugestoes) {
    if (validas.has(s.id) && !reforcos.has(s.id) && ['defesa', 'dificuldade', 'quiz'].includes(s.tipo))
      reforcos.set(s.id, s.tipo === 'quiz' ? 'quiz' : 'treino');
  }
  return {
    total: roteiro.length, demonstradas: roteiro.filter(t => fisico.has(t.id)).length,
    completas: feitas(roteiro), obrigatorias: obrigatorias.length, completasObrigatorias: feitas(obrigatorias),
    reforcos: [...reforcos].map(([id, origem]) => ({ id, origem })),
  };
}

// No máximo metade de cada grupo vem do reforço. O restante mantém o rodízio
// clássico, com a mesma quantidade de obrigatórias e sem repetir técnicas.
export function personalizado(tecnicas, simulados, tamanho, chave, reforcos) {
  const normal = sortear(tecnicas, simulados, tamanho, chave);
  if (!reforcos.length) return normal;
  const porId = new Map(tecnicas.filter(t => t.bloco >= 1 && t.bloco <= 10).map(t => [t.id, t]));
  const escolhidas = [];
  for (const obrigatoria of [true, false]) {
    const pertence = id => porId.has(id) && !!porId.get(id).obrigatoria === obrigatoria;
    const grupo = normal.filter(pertence);
    const alvos = [...new Set(reforcos.map(r => r.id).filter(pertence))].slice(0, Math.floor(grupo.length / 2));
    const fila = grupo.filter(id => !alvos.includes(id));
    const blocos = new Set(alvos.map(id => porId.get(id).bloco));
    while (alvos.length < grupo.length) {
      const i = fila.findIndex(id => !blocos.has(porId.get(id).bloco));
      const [id] = fila.splice(Math.max(0, i), 1);
      blocos.add(porId.get(id).bloco);
      alvos.push(id);
    }
    escolhidas.push(...alvos);
  }
  return sorteador(chave).misturar(escolhidas);
}

// Compara erros de dias distintos sem inflar o peso de várias tentativas no mesmo dia.
export function priorizarErros(reforcos, estado, inicio, fim) {
  const falhas = new Map();
  for (const a of estado.analises ?? []) {
    if (!(a.data>=inicio && a.data<=fim && a.total>0 && a.acertos>=0 && a.acertos<a.total)) continue;
    if (!falhas.has(a.tecnicaId)) falhas.set(a.tecnicaId,new Set());
    falhas.get(a.tecnicaId).add(a.data);
  }
  const peso = id => (falhas.get(id)?.size ?? 0) + (estado.progresso?.[id]?.dominada ? 0 : 1);
  return [...reforcos].sort((a,b)=>peso(b.id)-peso(a.id));
}
