// Rascunho de quiz em texto simples → inbox/quiz/bloco-NN-x.json, já conferido. Economiza escrita e evita JSON quebrado.
// Uso: node tools/montar-quiz.mjs <arquivo.txt> <letra>     monta, confere e diz que palavras entregam a certa
//      node tools/montar-quiz.mjs --prova <saida.json> IDs   prova cega sem o gabarito (F01 ou F01-Q3): rascunho, se houver, ou o quiz já aplicado
//      node tools/montar-quiz.mjs --mudadas <prova.json...>  códigos editados depois dessas provas: são os que pedem prova nova
//      node tools/montar-quiz.mjs --corrigir <prova.json> <respostas.json>   só códigos: confere, diverge ou ambígua
// Formato do texto (uma linha por item; "::" separa a alternativa da explicação):
//   @F01
//   ancora: frase curta          drill: exercício de 1 minuto          obs: dúvida (opcional)
//   1 | situacao | decidir | passos.1, erro_comum
//   Enunciado em uma linha
//   + certa :: por que é a certa
//   - errada :: por que não resolve esta situação        (três destas)
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { lerCatalogo } from './catalogo.mjs';
import { explicarChute } from './quiz-qualidade.mjs';
import { gravarJson, lerRascunhos } from './rascunhos-quiz.mjs';
import { corrigir, montarPedido } from './videos/prova-cega.mjs';
import { versaoPergunta } from './videos/evidencia.mjs';

/** Texto → quizzes no formato da pasta de rascunhos. Lança erro dizendo a linha com problema. */
export function lerTexto(texto) {
  const quizzes = []; let q = null, p = null;
  const erro = (n, m) => { throw Error(`linha ${n}: ${m}`); };
  const fechar = (n) => { if (p && (p.certas !== 1 || p.itens.length !== 4)) erro(n, `${p.id} precisa de uma certa (+) e três erradas (-)`); p = null; };
  texto.split(/\r?\n/).forEach((bruta, i) => {
    const l = bruta.trim(), n = i + 1; let m;
    if (!l) return;
    if ((m = /^@([A-Z]{1,2}\d{2})$/.exec(l))) { fechar(n); q = { id_tecnica: m[1], perguntas: [] }; quizzes.push(q); return; }
    if (!q) erro(n, 'comece com @ID');
    if ((m = /^(ancora|drill|obs):\s*(.+)$/i.exec(l))) { fechar(n); q[{ ancora: 'ancora_memoria', drill: 'dica_drill', obs: 'observacoes' }[m[1].toLowerCase()]] = m[2]; return; }
    if ((m = /^(\d)\s*\|\s*(\w+)\s*\|\s*(\w+)\s*\|\s*(.+)$/.exec(l))) {
      fechar(n); p = { id: `${q.id_tecnica}-Q${m[1]}`, tipo: m[2], raciocinio: m[3], apoio: m[4].split(',').map((x) => x.trim()).filter(Boolean), enunciado: '', itens: [], certas: 0 };
      if (q.perguntas.some((x) => x.id === p.id)) erro(n, `${p.id} repetida`);
      q.perguntas.push(p); return;
    }
    if (!p) erro(n, 'linha fora de uma pergunta');
    if ((m = /^([+-])\s*(.+?)\s*::\s*(.+)$/.exec(l))) { p.itens.push({ certa: m[1] === '+', texto: m[2], porque: m[3] }); p.certas += m[1] === '+'; return; }
    if (/^[+-]/.test(l)) erro(n, 'faltou "::" com a explicação');
    if (p.enunciado) erro(n, 'enunciado em mais de uma linha');
    p.enunciado = l;
  });
  fechar('fim');
  for (const x of quizzes) x.perguntas = x.perguntas.map(({ itens, certas, ...r }) => {
    const h = (a) => createHash('sha256').update(r.id + a.texto).digest('hex'), l = itens.toSorted((a, b) => (h(a) < h(b) ? -1 : 1));
    return { ...r, alternativas: l.map((a) => a.texto), correta: l.findIndex((a) => a.certa), explicacoes: l.map((a) => a.porque) };
  });
  return quizzes;
}

const itensDe = (ids) => {
  const { rascunhos } = lerRascunhos(), fichas = new Map(lerCatalogo().map((t) => [t.id, t]));
  return ids.flatMap((x) => { const [id, q] = x.split('-'), quiz = rascunhos.get(id)?.quiz ?? fichas.get(id)?.quiz; if (!quiz) throw Error(`${id}: sem quiz`); return quiz.perguntas.filter((p) => !q || p.id === x).map((p) => ({ t: fichas.get(id), p, versao: versaoPergunta(id, p) })); });
};

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [a, b, ...resto] = process.argv.slice(2);
  if (a === '--prova') {
    const itens = itensDe(resto), { prova } = JSON.parse(montarPedido(itens).contents[0].parts[0].text);
    writeFileSync(b, JSON.stringify({ ids: resto, versoes: itens.map((x) => x.versao), prova }, null, 1));
    console.log(`${prova.length} perguntas em ${b}`);
  } else if (a === '--mudadas') {
    const provas = [b, ...resto].map((x) => JSON.parse(readFileSync(x, 'utf8'))), vistas = new Set(provas.flatMap((x) => x.versoes));
    console.log(itensDe([...new Set(provas.flatMap((x) => x.ids.map((id) => id.split('-')[0])))]).filter((x) => !vistas.has(x.versao)).map((x) => x.p.id).join(' '));
  } else if (a === '--corrigir') {
    const prova = JSON.parse(readFileSync(b, 'utf8')), itens = itensDe(prova.ids), r = corrigir(JSON.parse(readFileSync(resto[0], 'utf8')), itens, 'local');
    if (itens.some((x, i) => x.versao !== prova.versoes[i])) console.log('AVISO: há pergunta editada depois da prova; gere outra para ela.');
    for (const estado of ['diverge', 'ambigua']) console.log(`${estado}: ${Object.entries(r).filter(([, x]) => x.estado === estado).map(([k]) => k).join(' ') || 'nenhuma'}`);
    console.log(`${Object.values(r).filter((x) => x.estado === 'confere').length} de ${itens.length} conferem · sem resposta ${itens.length - Object.keys(r).length}`);
  } else {
    const quizzes = lerTexto(readFileSync(a, 'utf8')), fichas = new Map(lerCatalogo().map((t) => [t.id, t])), ids = quizzes.map((q) => q.id_tecnica);
    if (!/^[a-z]$/.test(b ?? '')) throw Error('Diga a letra do seu lote.');
    const { rascunhos } = lerRascunhos();
    for (const id of ids) { const o = rascunhos.get(id); if (!fichas.has(id)) throw Error(`${id} não existe`); if (o && !o.arquivo.endsWith(`-${b}.json`)) throw Error(`${id} já está em ${o.arquivo}`); }
    for (const bloco of new Set(ids.map((id) => fichas.get(id).bloco))) {
      const arquivo = `bloco-${String(bloco).padStart(2, '0')}-${b}.json`, novos = quizzes.filter((q) => fichas.get(q.id_tecnica).bloco === bloco);
      const velhos = [...rascunhos.values()].filter((r) => r.arquivo === arquivo && !ids.includes(r.quiz.id_tecnica)).map((r) => r.quiz);
      gravarJson(new URL(`../inbox/quiz/${arquivo}`, import.meta.url), [...velhos, ...novos.map((q) => ({ ...q, substitui: true }))]);
    }
    const r = spawnSync(process.execPath, [fileURLToPath(new URL('checar-quiz-inbox.mjs', import.meta.url)), ...ids], { cwd: fileURLToPath(new URL('..', import.meta.url)), encoding: 'utf8' });
    process.stdout.write(r.stdout + r.stderr);
    const novas = new Map([...rascunhos].map(([id, r]) => [id, r.quiz.perguntas]).concat(quizzes.map((q) => [q.id_tecnica, q.perguntas]))), { tecnicas } = JSON.parse(readFileSync(new URL('../public/data/tecnicas.json', import.meta.url), 'utf8'));
    for (const linha of explicarChute([...tecnicas, ...[...fichas.values()].filter((f) => !tecnicas.some((t) => t.id === f.id))].map((t) => (novas.has(t.id) ? { ...t, perguntas: novas.get(t.id) } : t)), ids)) console.log('  ' + linha);
    process.exitCode = r.status;
  }
}
