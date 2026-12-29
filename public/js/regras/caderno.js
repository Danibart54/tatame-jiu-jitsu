// Caderno da aula: o que o professor ensinou, nas palavras do aluno, ligado às técnicas.
// Não conta para meta, sequências, revisões nem domínio.
export const MAX_TEXTO = 1200;
const DIA = /^\d{4}-\d{2}-\d{2}$/;

/** Só anotações completas, da mais antiga para a mais nova. */
export function normalizarCaderno(lista) {
  return (Array.isArray(lista) ? lista : []).filter((n) => typeof n?.id === 'string' && n.id && DIA.test(n.data) && typeof n.texto === 'string' && n.texto.trim())
    .map((n) => ({
      id: n.id, data: n.data, texto: n.texto.trim().slice(0, MAX_TEXTO),
      tecnicaIds: [...new Set((Array.isArray(n.tecnicaIds) ? n.tecnicaIds : []).filter((x) => typeof x === 'string' && x))],
      ...(typeof n.treinoId === 'string' && n.treinoId ? { treinoId: n.treinoId } : {}),
      criadoEm: typeof n.criadoEm === 'string' ? n.criadoEm : '', editadoEm: typeof n.editadoEm === 'string' ? n.editadoEm : '',
    }))
    .sort((a, b) => a.data.localeCompare(b.data) || a.criadoEm.localeCompare(b.criadoEm) || a.id.localeCompare(b.id));
}

/** Dúvida do treino ainda não perguntada. Guarda o texto perguntado: se o aluno mudar a dúvida, ela reabre. */
export const duvidaAberta = (t) => { const d = String(t?.duvidas ?? '').trim(); return !!d && t.duvidaPerguntada !== d; };

/** Anotações ligadas à técnica, da mais nova para a mais antiga. */
export const daTecnica = (notas, id) => notas.filter((n) => n.tecnicaIds.includes(id)).reverse();

/** Técnicas da anotação de um treino editado: só muda o que mudou no treino; o que foi ligado à mão fica. */
export const acompanhar = (daNota, antes, depois) =>
  [...new Set([...daNota.filter((id) => depois.includes(id) || !antes.includes(id)), ...depois.filter((id) => !antes.includes(id))])];

const simples = (s) => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/**
 * Linha do tempo do caderno, da mais nova para a mais antiga: anotações e as dúvidas escritas nos treinos.
 * `nome(id)` dá o nome da técnica, para a busca achar por ela também.
 */
export function linhaDoTempo(notas, treinos, { busca = '', duvidas = false, nome = (_id) => '' } = {}) {
  const itens = [
    ...(duvidas ? [] : notas.map((n) => ({ tipo: 'nota', ...n }))),
    ...treinos.filter((t) => (duvidas ? duvidaAberta(t) : String(t.duvidas ?? '').trim())).map((t) => ({ tipo: 'duvida', aberta: duvidaAberta(t), id: t.id, data: t.data, texto: t.duvidas.trim(), tecnicaIds: t.tecnicaIds ?? [], criadoEm: t.criadoEm ?? '' })),
  ];
  const palavras = simples(busca).split(/\s+/).filter(Boolean);
  return itens.filter((x) => {
    const onde = simples([x.texto, ...x.tecnicaIds.map(nome)].join(' '));
    return palavras.every((p) => onde.includes(p));
  }).sort((a, b) => b.data.localeCompare(a.data) || b.criadoEm.localeCompare(a.criadoEm));
}
