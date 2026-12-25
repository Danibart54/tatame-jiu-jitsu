// Rascunhos de quiz que esperam a aprovação do dono: inbox/quiz/bloco-NN.json, uma lista por bloco.
// Aprovado sai daqui e vai para o campo `quiz` da ficha (tools/aplicar-quiz.mjs). O histórico fica no Git.
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const pasta = new URL('../inbox/quiz/', import.meta.url);
const ARQUIVO = /^bloco-\d{2}(-[a-z])?\.json$/; // bloco-11.json, ou bloco-11-a.json quando dois agentes dividem o bloco

/** Grava em arquivo temporário e troca de nome: uma parada no meio não deixa JSON pela metade. */
export function gravarJson(url, dados) {
  const destino = fileURLToPath(url);
  mkdirSync(dirname(destino), { recursive: true });
  writeFileSync(destino + '.tmp', JSON.stringify(dados, null, 2) + '\n');
  // No Windows a troca falha se outro programa estiver lendo o arquivo naquele instante: tenta de novo por até 2 segundos.
  for (let i = 0; ; i++) try { renameSync(destino + '.tmp', destino); break; } catch (e) { if (i > 19 || !['EPERM', 'EACCES', 'EBUSY'].includes(e.code)) throw e; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100); }
}

/** { rascunhos: Map id → { quiz, arquivo }, problemas: [] }. */
export function lerRascunhos() {
  const rascunhos = new Map(), problemas = [];
  for (const arquivo of existsSync(pasta) ? readdirSync(pasta).filter((a) => a !== '.gitkeep' && !a.endsWith('.json.tmp')).sort() : []) {
    if (!ARQUIVO.test(arquivo)) { problemas.push(`inbox/quiz/${arquivo}: nome fora do padrão (use bloco-NN.json)`); continue; }
    let lista;
    try { lista = JSON.parse(readFileSync(new URL(arquivo, pasta), 'utf8')); } catch (e) { problemas.push(`inbox/quiz/${arquivo}: JSON inválido (${e.message.slice(0, 80)})`); continue; }
    if (!Array.isArray(lista) || !lista.length) { problemas.push(`inbox/quiz/${arquivo}: esperada uma lista de quizzes não vazia`); continue; }
    for (const quiz of lista) {
      const id = quiz?.id_tecnica;
      if (typeof id !== 'string') problemas.push(`inbox/quiz/${arquivo}: quiz sem id_tecnica`);
      else if (rascunhos.has(id)) problemas.push(`${id}: rascunho repetido em ${rascunhos.get(id).arquivo} e ${arquivo}`);
      else rascunhos.set(id, { quiz, arquivo });
    }
  }
  return { rascunhos, problemas };
}

/** Tira os ids da pasta; arquivo que fica vazio é apagado. */
export function retirarRascunhos(ids) {
  const fora = new Set(ids), { rascunhos } = lerRascunhos();
  for (const arquivo of new Set(ids.map((id) => rascunhos.get(id)?.arquivo).filter(Boolean))) {
    const ficam = [...rascunhos.values()].filter((r) => r.arquivo === arquivo && !fora.has(r.quiz.id_tecnica)).map((r) => r.quiz);
    if (ficam.length) gravarJson(new URL(arquivo, pasta), ficam); else rmSync(new URL(arquivo, pasta));
  }
}

/** Aceita ids (GM01), blocos (11 ou bloco-11) ou --lote (tudo o que está na pasta). */
export function escolherIds(args, rascunhos, blocoDe) {
  if (args[0] === '--lote') return [...rascunhos.keys()];
  return [...new Set(args.flatMap((a) => {
    const bloco = /^(?:bloco-)?(\d{1,2})$/.exec(a);
    if (!bloco) return [a];
    const ids = [...rascunhos].filter(([id, r]) => (blocoDe(id) ?? r.quiz.tecnica?.bloco) === Number(bloco[1])).map(([id]) => id);
    if (!ids.length) throw Error(`Nenhum rascunho do bloco ${bloco[1]}.`);
    return ids;
  }))];
}
