// Confere rascunhos de quiz em inbox/quiz/ antes da aprovação (v2, proposta de eficiência 2026-12-17).
// Uso: node tools/checar-quiz-inbox.mjs ID1 ID2 ...
//      node tools/checar-quiz-inbox.mjs 11          (todos os rascunhos do bloco 11)
//      node tools/checar-quiz-inbox.mjs --lote      (tudo o que está em inbox/quiz/)
// ERRO = precisa corrigir (sai com código 1). AVISO = corrigir ou justificar em "observacoes" (não bloqueia).
import { lerAnalises, perguntaGeral, erroEvidencia } from './videos/evidencia.mjs';
import fs from 'node:fs';
import { lerCatalogo } from './catalogo.mjs';
import { auditarPedagogia } from './videos/pedagogia.mjs';
import { escolherIds, lerRascunhos } from './rascunhos-quiz.mjs';
import { MAX_CHUTE, chutaveis, chutaveisLetras, errosRaciocinio } from './quiz-qualidade.mjs';
const analises = lerAnalises();
const catalogo = new Map(lerCatalogo().map(t => [t.id, t]));

const base = JSON.parse(fs.readFileSync('public/data/tecnicas.json', 'utf8'));
// Ficha nova já aprovada em data/, mas que só será publicada quando tiver quiz.
const publicadas = new Set(base.tecnicas.map((t) => t.id));
base.tecnicas.push(...[...catalogo.values()].filter((t) => !publicadas.has(t.id)));
const porId = new Map(base.tecnicas.map((t) => [t.id, t]));
const doExame = (id) => (porId.get(id)?.bloco ?? 99) <= 10;
const TIPOS = new Set(['objetivo', 'prerequisito', 'principio', 'erro', 'continuacao', 'detalhe', 'video', 'situacao', 'comparacao', 'momento_video']);
const PADRAO_ID = /^(F|D|S|R|G|P|L|M|C|Q|GM|RA|PA|PE|CA|FA|NE|NC)\d{2}$/;
const FRACAS = /descans|confort|juiz|placar|vale pontos|ganha pontos|a regra (exige|proíbe)|é proibido|para ele não (ver|perceber)|impressionar|por acaso|tanto faz/i;
const ABSOLUTAS = /\b(sempre|nunca|nenhum|nenhuma|todas as|todos os)\b/i;
const palavras = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').match(/[a-z0-9]+/g) ?? [];
const parecido = (a, b) => {
  const A = new Set(palavras(a)), B = new Set(palavras(b));
  const inter = [...A].filter((x) => B.has(x)).length;
  return inter / Math.max(1, new Set([...A, ...B]).size);
};

const { rascunhos, problemas } = lerRascunhos();
for (const p of problemas) console.log('ERRO na pasta: ' + p);
let ids;
try { ids = escolherIds(process.argv.slice(2), rascunhos, (id) => catalogo.get(id)?.bloco); } catch (e) { console.error(e.message); process.exit(1); }

// Mesma triagem que o projeto exige zerada no catálogo: roda com os rascunhos no lugar das perguntas atuais.
const alertasDe = new Map();
try {
  const comRascunhos = base.tecnicas.map((t) => (ids.includes(t.id) && Array.isArray(rascunhos.get(t.id)?.quiz.perguntas) ? { ...t, perguntas: rascunhos.get(t.id).quiz.perguntas } : t));
  for (const r of auditarPedagogia(comRascunhos, base.principios)) if (r.alertas.length && ids.includes(r.tecnica_id)) alertasDe.set(r.tecnica_id, [...(alertasDe.get(r.tecnica_id) ?? []), ...r.alertas.map((a) => `${r.pergunta_id}: ${a}`)]);
} catch { /* rascunho malformado: os erros de estrutura abaixo explicam */ }

// Selo de entendimento: vale para todo quiz que entra ou é trocado (decisions/2026-12-24.md).
// Os programas do chute aprendem com TODOS os rascunhos da pasta: um lote não pode criar pista para outro.
const comNovas = base.tecnicas.map((t) => (Array.isArray(rascunhos.get(t.id)?.quiz.perguntas) ? { ...t, perguntas: rascunhos.get(t.id).quiz.perguntas.map((p) => p ?? {}) } : t));
const chutes = [chutaveis(comNovas, ids), chutaveisLetras(comNovas, ids)];

let nOk = 0, nAviso = 0, nErro = 0;
for (const id of ids) {
  const erros = [], avisos = [];
  const q = rascunhos.get(id)?.quiz;
  if (!q) { console.log(`${id}: ERRO sem rascunho em inbox/quiz/`); nErro++; continue; }

  // ---- estrutura ----
  if (!Array.isArray(q.perguntas)) erros.push('"perguntas" ausente no nível de cima (formato aninhado?)');
  const chavesId = Object.keys(q).filter((k) => PADRAO_ID.test(k));
  if (chavesId.length) erros.push(`chave com nome de técnica no nível de cima (${chavesId.join(', ')}): formato aninhado`);
  if (q.tecnica) {
    if (porId.has(id) && !catalogo.has(id)) avisos.push('bloco "tecnica" num quiz de técnica que já existe (a ficha publicada não muda por aqui)');
    else {
      const t = q.tecnica;
      if (t.id !== id) erros.push(`tecnica.id "${t.id}" diferente do arquivo`);
      const ligadas = [...(t.conexoes ?? []), t.continuacao].filter(Boolean);
      for (const c of ligadas) if (!porId.has(c)) erros.push(`tecnica liga a id inexistente ${c}`);
      if ((t.bloco ?? 0) > 10 && !ligadas.some(doExame)) erros.push(`${id} não está ligada a nenhuma técnica do exame (blocos 1-10)`);
      if ((t.bloco ?? 0) >= 1 && (t.bloco ?? 0) <= 10) erros.push(`técnica nova no bloco ${t.bloco}: técnica nova fica no bloco 11 ou maior (regra do dono)`);
      if ((t.principios ?? []).filter((p) => p.principal).length !== 1) erros.push('tecnica.principios precisa de exatamente um principal');
      for (const v of Array.isArray(t.videos) ? t.videos : []) if (!v?.fonte) erros.push(`vídeo ${v?.youtube_id} sem "fonte"`);
    }
  } else if (!porId.has(id)) erros.push('técnica nova sem bloco "tecnica"');

  // Para uma técnica já publicada, os ajustes do gerador prevalecem sobre o rascunho.
  const videos = (porId.get(id) ?? q.tecnica)?.videos;
  const idsVideo = new Set();
  if (!Array.isArray(videos) || videos.length < 1 || videos.length > 2) erros.push('a técnica precisa de 1 a 2 vídeos oficiais');
  if (Array.isArray(videos)) for (const v of videos) {
    if (typeof v?.youtube_id !== 'string' || !/^[\w-]{11}$/.test(v.youtube_id)) { erros.push('vídeo com youtube_id inválido'); continue; }
    if (idsVideo.has(v.youtube_id)) erros.push(`vídeo repetido na técnica: ${v.youtube_id}`);
    idsVideo.add(v.youtube_id);
  }

  // ---- perguntas ----
  const ps = Array.isArray(q.perguntas) ? q.perguntas.map(p => p ?? {}) : [];
  if (ps.length !== 8) erros.push(`${ps.length} perguntas (precisa de 8)`);
  const gerais = ps.filter(perguntaGeral).length;
  if (gerais < 5) erros.push(`só ${gerais} perguntas gerais (mínimo 5 para o quiz sem vídeo)`);
  const pos = [0, 0, 0, 0];
  let certaMaisLonga = 0, absolutas = 0;
  const contagemDistrator = new Map();
  ps.forEach((p, i) => {
    const n = `Q${i + 1}`;
    if (!TIPOS.has(p.tipo)) erros.push(`${n}: tipo desconhecido "${p.tipo}"`);
    if (!p.enunciado) erros.push(`${n}: sem enunciado`);
    else if (palavras(p.enunciado).length > 25) avisos.push(`${n}: enunciado com mais de 25 palavras`);
    if ('youtube_id' in p && !idsVideo.has(p.youtube_id)) erros.push(`${n}: vídeo ${p.youtube_id} não pertence à técnica`);
    const erro = erroEvidencia(p, id, analises);
    if (erro) erros.push(`${n}: ${erro}`);
    if (p.alternativas?.length !== 4) { erros.push(`${n}: ${p.alternativas?.length ?? 0} alternativas`); return; }
    if (new Set(p.alternativas.map((a) => a.trim().toLowerCase())).size !== 4) erros.push(`${n}: alternativas repetidas`);
    if (p.explicacoes?.length !== 4) erros.push(`${n}: explicacoes precisa de 4`);
    if (!(p.correta >= 0 && p.correta <= 3)) { erros.push(`${n}: correta inválida`); return; }
    pos[p.correta]++;
    if (/todas as anteriores|nenhuma das anteriores/i.test(p.alternativas.join(' '))) erros.push(`${n}: "todas/nenhuma das anteriores"`);
    const certa = p.alternativas[p.correta];
    const erradas = p.alternativas.filter((_, j) => j !== p.correta);
    const media = erradas.reduce((s, a) => s + a.length, 0) / 3;
    if (erradas.every((a) => a.length < certa.length)) certaMaisLonga++;
    if (certa.length > media * 1.6) avisos.push(`${n}: certa bem mais longa que as erradas (${certa.length} x média ${Math.round(media)} letras)`);
    erradas.forEach((a) => {
      if (FRACAS.test(a)) avisos.push(`${n}: alternativa fraca ("${a.slice(0, 50)}")`);
      if (ABSOLUTAS.test(a)) absolutas++;
      const k = a.trim().toLowerCase();
      contagemDistrator.set(k, (contagemDistrator.get(k) ?? 0) + 1);
    });
    for (let a = 0; a < 3; a++) for (let b = a + 1; b < 3; b++) if (parecido(erradas[a], erradas[b]) > 0.8) avisos.push(`${n}: duas erradas quase iguais`);
    p.explicacoes?.forEach((e, j) => { if (j !== p.correta && palavras(e ?? '').length < 6) avisos.push(`${n}: explicação da alternativa ${'ABCD'[j]} curta demais`); });
    for (const m of JSON.stringify(p).matchAll(/\b([A-Z]{1,2}\d{2})\b/g)) if (PADRAO_ID.test(m[1]) && !porId.has(m[1]) && m[1] !== id) erros.push(`${n}: id inexistente ${m[1]}`);
  });
  // A posição não importa: o app embaralha as alternativas a cada tentativa.
  // Pelo acaso, a certa seria a mais longa em ~2 de 8. Acima de 3, chutar a mais longa passa no quiz: é erro.
  if (certaMaisLonga > 3) erros.push(`a certa é a mais longa em ${certaMaisLonga} de 8 perguntas (máximo 3): iguale o tamanho das alternativas`);
  if (ps.length === 8 && certaMaisLonga === 0) avisos.push('a certa nunca é a mais longa: "evite a mais longa" vira pista; deixe ela ser a mais longa em 1 a 3 perguntas');
  if (absolutas >= 3) avisos.push(`${absolutas} alternativas erradas com palavra absoluta (sempre, nunca…)`);
  for (const [d, n] of contagemDistrator) if (n >= 3) avisos.push(`alternativa repetida em ${n} perguntas ("${d.slice(0, 40)}")`);
  if (!q.ancora_memoria || !q.dica_drill) erros.push('sem ancora_memoria ou dica_drill');

  for (const a of alertasDe.get(id) ?? []) erros.push(a);
  erros.push(...errosRaciocinio(ps, porId.get(id) ?? q.tecnica ?? {}, porId));
  for (const chute of chutes) {
  const faceis = chute.get(id) ?? [];
  if (faceis.length > MAX_CHUTE) erros.push(`${faceis.length} de ${ps.length} dão para chutar só pelas palavras das alternativas (máximo ${MAX_CHUTE}): ${faceis.map((f) => f.split('-').pop()).join(', ')}`);
  }

  const rev = ps.filter((p) => p.revisao_professor).length;
  const status = erros.length ? 'ERRO' : avisos.length ? 'AVISO' : 'ok';
  if (erros.length) nErro++; else if (avisos.length) nAviso++; else nOk++;
  const det = [...new Set([...erros.map((e) => 'erro: ' + e), ...avisos.map((a) => 'aviso: ' + a)])].join('; ');
  console.log(`${id}: ${status}${det ? ' | ' + det : ''} | certas ${pos.join('/')} | revisão ${rev}`);
}
console.log(`RESUMO: ${nOk} ok, ${nAviso} com aviso, ${nErro} com erro`);
process.exit(nErro || problemas.length ? 1 : 0);
