// Treino em preenchimento, guardado a cada toque só neste aparelho. Vira treino quando o aluno salva.
// Fica fora do progresso sincronizado: um rascunho não conta na sequência, nas metas nem nas revisões.
import { lerLocal, gravarLocal } from '../nucleo/armazenamento.js';

import { usuarioAtual } from '../nucleo/sincronizacao.js';

// A chave antiga não registra o autor. Não atribua seu conteúdo à primeira
// pessoa que fizer login. O conteúdo legado continua intacto no dispositivo.
export const escopoRascunho = (uid = usuarioAtual()?.uid) =>
  'tatame.treino.rascunhos.v2.' + (uid ? 'conta.' + encodeURIComponent(uid) : 'visitante');
const ler = () => {
  const x = lerLocal(escopoRascunho());
  return x && typeof x === 'object' && !Array.isArray(x) ? x : {};
};
const gravar = (r) => gravarLocal(escopoRascunho(), Object.keys(r).length ? r : null);

export const novaChave = () => 'novo-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/** registro: { dados, base, editadoEm, em }. `base` é o formulário como abriu, para saber se algo mudou. */
export const guardarRascunho = (chave, registro) => gravar({ ...ler(), [chave]: registro });

export function apagarRascunho(chave) {
  const r = ler();
  if (!(chave in r)) return;
  delete r[chave];
  gravar(r);
}

const valido = (r) => r?.dados && typeof r.dados === 'object' && typeof r.dados.data === 'string';

/** Alterações não salvas de um treino que já existe. */
export function rascunhoDoTreino(id) {
  const r = ler()[id];
  return valido(r) ? { chave: id, ...r } : null;
}

/** Treino novo não terminado nesse dia (o mais recente). */
export function rascunhoNovo(data) {
  return Object.entries(ler()).filter(([k, r]) => k.startsWith('novo-') && valido(r) && r.dados.data === data)
    .map(([chave, r]) => ({ chave, ...r })).sort((a, b) => String(b.em).localeCompare(String(a.em)))[0] ?? null;
}

/** Dias com treino novo não terminado (marca no calendário). */
export const diasComRascunho = () => new Set(Object.entries(ler()).filter(([k, r]) => k.startsWith('novo-') && valido(r)).map(([, r]) => r.dados.data));
