import { readFileSync, readdirSync } from 'node:fs';

export function lerCatalogo() {
  const pasta = new URL('../data/tecnicas/', import.meta.url);
  const ids = new Set();
  const fichas = [];
  for (const arquivo of readdirSync(pasta).filter(f => f.endsWith('.json')).sort()) {
    const bloco = JSON.parse(readFileSync(new URL(arquivo, pasta), 'utf8'));
    if (!Array.isArray(bloco) || !bloco.length) throw Error(arquivo + ': esperada uma lista de técnicas não vazia');
    for (const t of bloco) {
      if (!/^[A-Z]+\d+$/.test(t?.id)) throw Error(arquivo + ': id inválido');
      const onde = arquivo + ' (' + t.id + ')';
      if (!Number.isInteger(t.bloco) || arquivo !== 'bloco-' + String(t.bloco).padStart(2, '0') + '.json')
        throw Error(onde + ': bloco incorreto');
      if (ids.has(t.id)) throw Error(onde + ': id duplicado');
      ids.add(t.id);
      if ('quiz' in t && (t.quiz?.id_tecnica !== t.id || !Array.isArray(t.quiz.perguntas) || !t.quiz.perguntas.length))
        throw Error(onde + ': quiz inválido ou de outra técnica');
      fichas.push(t);
    }
  }
  if (!fichas.length) throw Error('Catálogo vazio');
  return fichas;
}
