// Aplica quizzes já conferidos pela sessão principal: confere, grava no bloco da técnica e tira o rascunho da pasta.
// Uso: node tools/aplicar-quiz.mjs 11            (bloco inteiro)
//      node tools/aplicar-quiz.mjs GM01 GM02     (só estas)
//      node tools/aplicar-quiz.mjs --lote        (tudo o que está em inbox/quiz/)
//      acrescente --substituir para trocar o quiz de uma técnica que já tem um aprovado.
// Só a sessão principal roda, depois de ler e corrigir tudo. O dono não aprova nem vê as perguntas. Depois: node tools/gerar-dados.mjs e os testes.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { lerCatalogo } from './catalogo.mjs';
import { escolherIds, gravarJson, lerRascunhos, retirarRascunhos } from './rascunhos-quiz.mjs';

const args = process.argv.slice(2).filter((a) => a !== '--substituir');
const substituir = process.argv.includes('--substituir');
const parar = (m) => { console.error(m); process.exit(1); };
if (!args.length) parar('Diga o bloco, os ids ou --lote. Ex.: node tools/aplicar-quiz.mjs 11');

const { rascunhos, problemas } = lerRascunhos();
if (problemas.length) parar('Corrija a pasta de rascunhos antes:\n  ' + problemas.join('\n  '));
const fichas = new Map(lerCatalogo().map((t) => [t.id, t]));
let ids;
try { ids = escolherIds(args, rascunhos, (id) => fichas.get(id)?.bloco); } catch (e) { parar(e.message); }
if (!ids.length) parar('Não há rascunhos esperando aprovação.');
for (const id of ids) {
  if (!rascunhos.has(id)) parar(`${id}: sem rascunho em inbox/quiz/.`);
  if (!fichas.has(id)) parar(`${id}: a ficha ainda não está em data/tecnicas/. Inclua a técnica primeiro.`);
  if (fichas.get(id).quiz && !substituir) parar(`${id}: já tem quiz aprovado. Use --substituir se a troca foi aprovada.`);
}
const checagem = spawnSync(process.execPath, [fileURLToPath(new URL('checar-quiz-inbox.mjs', import.meta.url)), ...ids], { cwd: fileURLToPath(new URL('..', import.meta.url)), encoding: 'utf8' });
if (checagem.status !== 0) parar('O checador recusou, nada foi aplicado:\n' + checagem.stdout + checagem.stderr);

const agora = new Date();
const data = [agora.getFullYear(), agora.getMonth() + 1, agora.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
for (const bloco of new Set(ids.map((id) => fichas.get(id).bloco))) {
  const url = new URL(`../data/tecnicas/bloco-${String(bloco).padStart(2, '0')}.json`, import.meta.url);
  const lista = JSON.parse(readFileSync(url, 'utf8'));
  for (const t of lista) {
    if (!ids.includes(t.id)) continue;
    const { quiz: q, arquivo } = rascunhos.get(t.id);
    // O checador acima já exigiu o selo: raciocínio, apoio na ficha e antichute.
    t.quiz = { id_tecnica: t.id, aprovado_em: data, entendimento: data, origem: 'inbox/quiz/' + arquivo, perguntas: q.perguntas, ancora_memoria: q.ancora_memoria, dica_drill: q.dica_drill };
  }
  gravarJson(url, lista);
}
retirarRascunhos(ids);
console.log(`${ids.length} quiz(zes) aplicados: ${ids.join(' ')}. Rascunhos restantes: ${rascunhos.size - ids.length}.`);
