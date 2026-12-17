// Confere rascunhos de quiz em inbox/quiz/ antes da aprovação: node tools/checar-quiz-inbox.mjs ID1 ID2 ...
import fs from 'node:fs';
const base = JSON.parse(fs.readFileSync('public/data/tecnicas.json', 'utf8'));
const ids = new Set(base.tecnicas.map((t) => t.id));
let ruins = 0;
for (const id of process.argv.slice(2)) {
  const erros = [];
  let q;
  try { q = JSON.parse(fs.readFileSync(`inbox/quiz/${id}.json`, 'utf8')); } catch (e) { console.log(`${id}: JSON inválido ou ausente (${e.message.slice(0, 80)})`); ruins++; continue; }
  if (q.id_tecnica !== id) erros.push(`id_tecnica ${q.id_tecnica}`);
  if (q.tecnica) erros.push('tem bloco "tecnica" (não deveria neste lote)');
  const ps = q.perguntas ?? [];
  if (ps.length !== 8) erros.push(`${ps.length} perguntas`);
  const pos = [0, 0, 0, 0];
  ps.forEach((p, i) => {
    if (p.alternativas?.length !== 4 || new Set(p.alternativas.map((a) => a.trim().toLowerCase())).size !== 4) erros.push(`Q${i + 1}: alternativas`);
    if (p.explicacoes?.length !== 4) erros.push(`Q${i + 1}: explicacoes`);
    if (!(p.correta >= 0 && p.correta <= 3)) erros.push(`Q${i + 1}: correta`); else pos[p.correta]++;
    if (!p.enunciado || p.timestamp_seg != null) erros.push(`Q${i + 1}: enunciado/timestamp`);
    for (const m of JSON.stringify(p).matchAll(/\b([A-Z]{1,2}\d{2})\b/g)) if (!ids.has(m[1]) && /^(F|D|S|R|G|P|L|M|C|Q|GM|RA|PA|PE|CA|FA|NE|NC)\d{2}$/.test(m[1])) erros.push(`Q${i + 1}: id inexistente ${m[1]}`);
  });
  if (!q.ancora_memoria || !q.dica_drill) erros.push('sem âncora/drill');
  const rev = ps.filter((p) => p.revisao_professor).length;
  console.log(`${id}: ${erros.length ? 'ERRO ' + [...new Set(erros)].join('; ') : 'ok'} | certas por índice ${pos.join('/')} | revisão ${rev}`);
  if (erros.length) ruins++;
}
process.exit(ruins ? 1 : 0);
