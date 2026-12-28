// Chaves de pergunta no resumo dos anos fechados (ADR 006): sem repetir o id da técnica, o progresso cabe na nuvem.
const CHAVES_JUNTAS = /^(#|-Q)(\d+)$/;
/** ["-Q13"] da técnica F01 → ["F01-Q1", "F01-Q3"]. Chave inteira (formato anterior ou de outra técnica) fica como está. */
export const abrirChaves = (id, lista) => (Array.isArray(lista) ? lista : []).flatMap((c) => {
  const m = CHAVES_JUNTAS.exec(c);
  return m ? [...m[2]].map((n) => `${id}${m[1]}${n}`) : [c];
});
/** O contrário de abrirChaves. Só junta número de um algarismo; o resto fica por extenso. Repetida sai. */
export function juntarChaves(id, lista) {
  const juntas = { '#': '', '-Q': '' }, inteiras = [];
  for (const c of new Set(abrirChaves(id, lista))) {
    const m = String(c).startsWith(id) ? /^(#|-Q)(\d)$/.exec(String(c).slice(id.length)) : null;
    if (m) juntas[m[1]] += m[2]; else inteiras.push(c);
  }
  return [...Object.entries(juntas).filter(([, n]) => n).map(([tipo, n]) => tipo + n), ...inteiras];
}
