// Folha do exame: o roteiro inteiro em uma lista, com a situação de cada técnica. Só lê; não muda nada no estudo.
import { feita } from './descanso.js';
/** 'dominada' | 'feita' (passou no quiz) | 'vista' (fez e ainda não passou) | 'nova' */
export function situacaoDe(p) {
  if (p?.dominada) return 'dominada';
  if (feita(p)) return 'feita';
  return p?.tentativas > 0 ? 'vista' : 'nova';
}
export const SITUACOES = { dominada: 'dominada', feita: 'feita', vista: 'falta passar', nova: 'falta ver' };
export const estaFeita = (t) => t.situacao === 'dominada' || t.situacao === 'feita';
export const FILTROS = { tudo: 'Tudo', falta: 'Só o que falta', obrigatorias: 'Obrigatórias' };

/** Blocos 1 a 10 na ordem do roteiro. `falta` = tudo que ainda não passou no quiz. */
export function folhaDoExame(tecnicas, progresso = {}, filtro = 'tudo') {
  const blocos = new Map();
  for (const t of tecnicas) {
    if (t.bloco > 10) continue;
    const situacao = situacaoDe(progresso[t.id]);
    if ((filtro === 'falta' && estaFeita({ situacao })) || (filtro === 'obrigatorias' && !t.obrigatoria)) continue;
    blocos.set(t.bloco, [...(blocos.get(t.bloco) ?? []), { id: t.id, nome: t.nome, obrigatoria: !!t.obrigatoria, situacao }]);
  }
  return [...blocos].sort(([a], [b]) => a - b).map(([bloco, itens]) => ({ bloco, itens: itens.sort((a, b) => Number(b.obrigatoria) - Number(a.obrigatoria)) }));
}
/** Em texto, para mandar por mensagem. `nomeDe(bloco)` dá o nome. */
export const textoDaFolha = (blocos, nomeDe) => ['Folha do exame', ...blocos.map((b) => `${nomeDe(b.bloco)}\n${b.itens.map((t) => `${estaFeita(t) ? '[x]' : '[ ]'} ${t.nome}${t.obrigatoria ? ' (obrigatória)' : ''}`).join('\n')}`)].join('\n\n');
