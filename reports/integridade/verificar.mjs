// Verificação de integridade da base publicada (somente leitura).
// Uso:
//   node reports/integridade/verificar.mjs            -> checa schema, grafo, trilhas, perguntas e obrigatórias
//   node reports/integridade/verificar.mjs --json     -> mesma coisa, saída em JSON
//   node reports/integridade/verificar.mjs --videos   -> também consulta o oEmbed do YouTube (sequencial, com pausa)
// Sai com código 1 se houver erro bloqueante.
import { criarContexto, resumoContexto } from '../../tools/videos/pedagogia-contexto.mjs';
import { lerAnalises, perguntaGeral, erroEvidencia } from '../../tools/videos/evidencia.mjs';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ler = (p) => JSON.parse(readFileSync(join(raiz, p), 'utf8'));
const args = new Set(process.argv.slice(2));

const OBRIGATORIAS = ['D05', 'S01', 'S02', 'S04', 'S08', 'S09'];
const FASE_NIVEIS = { exame: [1, 3], evolucao: [4, 5], nogi: [1, 3] };
const MODALIDADES = ['gi', 'nogi', 'ambos'];
const OBJETIVOS = ['sair', 'inverter', 'passar', 'finalizar', 'controlar', 'proteger', 'derrubar'];
const TIPOS_PERGUNTA = ['objetivo', 'prerequisito', 'principio', 'erro', 'continuacao', 'detalhe', 'video', 'situacao', 'comparacao', 'momento_video'];
const RE_ID = /^[A-Z]{1,2}\d{2}$/;
const RE_YT = /^[A-Za-z0-9_-]{11}$/;

const achados = { bloqueante: [], importante: [], melhoria: [] };
const add = (grav, arquivo, campo, msg, agente) => achados[grav].push({ arquivo, campo, msg, agente });
const AG = { org: 'organizador-base (7)', quiz: 'professor-quiz (3)', cur: 'curador-posicoes (1)', ger: 'sessão principal (gerador tools/gerar-dados.mjs)' };
const ARQ_T = 'public/data/tecnicas.json';
const ARQ_TR = 'public/data/trilhas.json';

const dados = ler(ARQ_T);
const trilhas = ler(ARQ_TR);
// Listas ausentes contam como vazias para registrar bloqueios e concluir o relatório.
const T = (dados.tecnicas ?? []).map(t => ({
  ...t,
  videos: Array.isArray(t.videos) ? t.videos.map(v => v ?? {}) : [],
  perguntas: Array.isArray(t.perguntas) ? t.perguntas.map(p => p ?? {}) : [],
}));
const stats = {};

// ---------- topo ----------
for (const k of ['versao', 'blocos', 'fases', 'modalidades', 'principios', 'tecnicas']) {
  if (!(k in dados)) add('bloqueante', ARQ_T, k, 'campo de topo ausente', AG.ger);
}
const blocos = new Map((dados.blocos ?? []).map((b) => [b.id, b]));
const principios = new Set((dados.principios ?? []).map((p) => p.id));
const fasesIds = new Set((dados.fases ?? []).map((f) => f.id));

// ---------- técnicas: schema ----------
const porId = new Map();
const nomes = new Map();
const texto = (v) => typeof v === 'string' && v.trim().length > 0;
const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
for (const t of T) {
  const c = (campo) => `${t.id}.${campo}`;
  if (!RE_ID.test(t.id ?? '')) add('importante', ARQ_T, c('id'), `id fora do padrão: ${t.id}`, AG.org);
  if (porId.has(t.id)) add('bloqueante', ARQ_T, c('id'), 'id repetido', AG.org);
  porId.set(t.id, t);
  const n = norm(t.nome ?? '');
  if (nomes.has(n)) add('importante', ARQ_T, c('nome'), `nome igual ao de ${nomes.get(n)}: “${t.nome}”`, AG.org);
  nomes.set(n, t.id);

  for (const k of ['nome', 'posicao_partida', 'posicao_chegada', 'objetivo', 'prerequisito', 'erro_comum']) {
    if (!texto(t[k])) add('bloqueante', ARQ_T, c(k), 'texto obrigatório vazio', AG.cur);
  }
  const b = blocos.get(t.bloco);
  if (!b) add('bloqueante', ARQ_T, c('bloco'), `bloco inexistente ${t.bloco}`, AG.org);
  else {
    if (!fasesIds.has(b.fase)) add('bloqueante', ARQ_T, `blocos[${b.id}].fase`, `fase inexistente ${b.fase}`, AG.ger);
    const [mn, mx] = FASE_NIVEIS[b.fase] ?? [1, 5];
    if (!Number.isInteger(t.nivel) || t.nivel < mn || t.nivel > mx) add('importante', ARQ_T, c('nivel'), `nível ${t.nivel} fora da fase ${b.fase}`, AG.org);
  }
  if (!MODALIDADES.includes(t.modalidade)) add('bloqueante', ARQ_T, c('modalidade'), `modalidade inválida ${t.modalidade}`, AG.org);
  if (typeof t.obrigatoria !== 'boolean') add('bloqueante', ARQ_T, c('obrigatoria'), 'não é booleano', AG.ger);
  if (!OBJETIVOS.includes(t.objetivo_tipo)) add('bloqueante', ARQ_T, c('objetivo_tipo'), `inválido ${t.objetivo_tipo}`, AG.cur);
  if (!Array.isArray(t.passos) || t.passos.length < 3 || t.passos.length > 5 || !t.passos.every(texto)) add('importante', ARQ_T, c('passos'), `passos: ${t.passos?.length}`, AG.cur);
  if (!Array.isArray(t.pontos_atencao) || t.pontos_atencao.length < 2 || t.pontos_atencao.length > 4 || !t.pontos_atencao.every(texto)) add('importante', ARQ_T, c('pontos_atencao'), `pontos: ${t.pontos_atencao?.length}`, AG.cur);
  for (const [k, arr] of [['passos', t.passos ?? []], ['pontos_atencao', t.pontos_atencao ?? []]]) {
    arr.forEach((s, i) => { if (texto(s) && s.trim().length < 8) add('melhoria', ARQ_T, c(`${k}[${i}]`), `texto curto “${s}”`, AG.cur); });
  }
  if (!Array.isArray(t.principios) || t.principios.length < 1 || t.principios.length > 3) add('importante', ARQ_T, c('principios'), 'deve ter de 1 a 3', AG.cur);
  else {
    if (t.principios.filter((p) => p.principal).length !== 1) add('importante', ARQ_T, c('principios'), 'deve ter exatamente 1 principal', AG.cur);
    t.principios.forEach((p) => { if (!principios.has(p.id)) add('bloqueante', ARQ_T, c('principios'), `princípio desconhecido ${p.id}`, AG.cur); });
  }
  if (typeof t.reacao_parceiro !== 'string') add('importante', ARQ_T, c('reacao_parceiro'), 'deve ser string (pode ser vazia)', AG.cur);
  if (['finalizar', 'derrubar'].includes(t.objetivo_tipo) && !texto(t.seguranca)) add('importante', ARQ_T, c('seguranca'), `objetivo ${t.objetivo_tipo} sem orientação de segurança`, AG.cur);
  // vídeos
  if (t.videos.length < 1) add('bloqueante', ARQ_T, c('videos'), 'sem vídeo', AG.cur);
  else {
    if (t.videos.length > 2) add('bloqueante', ARQ_T, c('videos'), 'máximo de 2 vídeos oficiais por técnica', AG.cur);
    const vistos = new Set();
    t.videos.forEach((v, i) => {
      if (typeof v.youtube_id !== 'string' || !RE_YT.test(v.youtube_id)) add('bloqueante', ARQ_T, c(`videos[${i}].youtube_id`), `id de vídeo inválido ${v.youtube_id}${/!$/.test(v.youtube_id ?? '') ? ' (marcador de revisão "!" ficou no id: fonte usa "ID!@idioma" e o parser de tools/fonte/comum.mjs só tira "!" no fim)' : ''}`, AG.ger);
      if (vistos.has(v.youtube_id)) add('bloqueante', ARQ_T, c(`videos[${i}]`), 'vídeo repetido na mesma técnica', AG.cur);
      vistos.add(v.youtube_id);
      if (!texto(v.idioma)) add('importante', ARQ_T, c(`videos[${i}].idioma`), 'sem idioma', AG.cur);
      if (v.inicio_seg != null && v.fim_seg != null && !(v.inicio_seg < v.fim_seg)) add('bloqueante', ARQ_T, c(`videos[${i}]`), `inicio_seg ${v.inicio_seg} >= fim_seg ${v.fim_seg}`, AG.cur);
    });
  }
}
stats.tecnicas = T.length;
stats.porFase = {};
for (const t of T) { const f = blocos.get(t.bloco)?.fase; stats.porFase[f] = (stats.porFase[f] ?? 0) + 1; }

// ---------- grafo ----------
let semConexao = 0;
for (const t of T) {
  const c = (campo) => `${t.id}.${campo}`;
  if (t.continuacao) {
    if (!porId.has(t.continuacao)) add('bloqueante', ARQ_T, c('continuacao'), `aponta para id inexistente ${t.continuacao}`, AG.org);
    else if (!t.conexoes.includes(t.continuacao)) add('importante', ARQ_T, c('continuacao'), 'continuação não está em conexoes', AG.ger);
    if (t.continuacao === t.id) add('importante', ARQ_T, c('continuacao'), 'aponta para si mesma', AG.org);
  }
  if (!Array.isArray(t.conexoes) || t.conexoes.length === 0) { semConexao++; add('bloqueante', ARQ_T, c('conexoes'), 'técnica isolada (sem conexões)', AG.org); continue; }
  if (new Set(t.conexoes).size !== t.conexoes.length) add('melhoria', ARQ_T, c('conexoes'), 'conexão repetida', AG.ger);
  for (const id of t.conexoes) {
    if (id === t.id) add('importante', ARQ_T, c('conexoes'), 'conexão consigo mesma', AG.org);
    else if (!porId.has(id)) add('bloqueante', ARQ_T, c('conexoes'), `aponta para id inexistente ${id}`, AG.org);
    else if (!porId.get(id).conexoes.includes(t.id)) add('importante', ARQ_T, c('conexoes'), `conexão não simétrica com ${id}`, AG.ger);
  }
  const fase = blocos.get(t.bloco)?.fase;
  if (fase && fase !== 'exame' && !t.conexoes.some((id) => blocos.get(porId.get(id)?.bloco)?.fase === 'exame')) add('importante', ARQ_T, c('conexoes'), 'técnica fora do exame sem ligação com a base do exame', AG.org);
}
// componentes conexos
const visit = new Set(); const comps = [];
for (const t of T) {
  if (visit.has(t.id)) continue;
  const pilha = [t.id], comp = []; visit.add(t.id);
  while (pilha.length) { const x = pilha.pop(); comp.push(x); for (const y of porId.get(x)?.conexoes ?? []) if (porId.has(y) && !visit.has(y)) { visit.add(y); pilha.push(y); } }
  comps.push(comp);
}
stats.componentesGrafo = comps.map((c) => c.length).sort((a, b) => b - a);
if (comps.length > 1) comps.sort((a, b) => b.length - a.length).slice(1).forEach((c) => add('importante', ARQ_T, 'conexoes', `ilha desligada do grafo principal: ${c.join(', ')}`, AG.org));
stats.grauMedio = +(T.reduce((s, t) => s + t.conexoes.length, 0) / T.length).toFixed(2);
stats.grauMinimo = Math.min(...T.map((t) => t.conexoes.length));
stats.tecnicasGrau1 = T.filter((t) => t.conexoes.length === 1).map((t) => t.id);

// ---------- trilhas ----------
for (const k of ['sequencia', 'principio', 'bloco']) if (!Array.isArray(trilhas[k])) add('bloqueante', ARQ_TR, k, 'lista ausente', AG.ger);
const todas = [...(trilhas.sequencia ?? []), ...(trilhas.principio ?? []), ...(trilhas.bloco ?? [])];
const idsTrilha = new Set();
for (const tr of todas) {
  const c = (campo) => `${tr.id}.${campo}`;
  if (idsTrilha.has(tr.id)) add('bloqueante', ARQ_TR, c('id'), 'id de trilha repetido', AG.org);
  idsTrilha.add(tr.id);
  for (const k of ['id', 'nome', 'tipo']) if (!texto(tr[k])) add('bloqueante', ARQ_TR, c(k), 'campo obrigatório vazio', AG.org);
  if (!Array.isArray(tr.ids) || tr.ids.length < 2) add('importante', ARQ_TR, c('ids'), `trilha com ${tr.ids?.length ?? 0} técnicas`, AG.org);
  const rep = (tr.ids ?? []).filter((id, i, a) => a.indexOf(id) !== i);
  if (rep.length) add('importante', ARQ_TR, c('ids'), `técnica repetida (ciclo): ${[...new Set(rep)].join(', ')}`, AG.org);
  (tr.ids ?? []).forEach((id) => { if (!porId.has(id)) add('bloqueante', ARQ_TR, c('ids'), `id inexistente ${id}`, AG.org); });
}
for (const tr of trilhas.sequencia ?? []) {
  for (let i = 1; i < tr.ids.length; i++) {
    const a = porId.get(tr.ids[i - 1]);
    if (a && porId.has(tr.ids[i]) && !a.conexoes.includes(tr.ids[i])) add('bloqueante', ARQ_TR, `${tr.id}.ids[${i}]`, `salto sem conexão ${tr.ids[i - 1]} → ${tr.ids[i]}`, AG.org);
  }
  const fasesTec = new Set(tr.ids.map((id) => blocos.get(porId.get(id)?.bloco)?.fase));
  if (tr.fase && !fasesTec.has(tr.fase)) add('importante', ARQ_TR, `${tr.id}.fase`, `trilha da fase ${tr.fase} sem técnica dessa fase`, AG.org);
}
for (const tr of trilhas.principio ?? []) {
  const p = tr.id.replace(/^pri-/, '');
  const esperado = T.filter((t) => t.principios.some((x) => x.id === p)).map((t) => t.id).sort();
  if (JSON.stringify([...tr.ids].sort()) !== JSON.stringify(esperado)) add('importante', ARQ_TR, `${tr.id}.ids`, 'não bate com as técnicas que têm esse princípio', AG.ger);
}
for (const k of ['principio', 'bloco']) {
  let saltos = 0, tot = 0, isoladas = 0;
  for (const tr of trilhas[k] ?? []) {
    if (!Array.isArray(tr.percursos) || tr.percursos.some(p => !Array.isArray(p) || !p.length) ||
        JSON.stringify(tr.percursos.flat().sort()) !== JSON.stringify([...tr.ids].sort())) {
      add('bloqueante', ARQ_TR, tr.id, 'percursos precisam cobrir cada técnica da trilha uma única vez', AG.org);
      continue;
    }
    for (const percurso of tr.percursos) {
      if (percurso.length === 1) isoladas++;
      for (let i = 1; i < percurso.length; i++) {
        tot++;
        const origem = porId.get(percurso[i-1]), destino = percurso[i];
        if (!origem?.conexoes.includes(destino)) saltos++;
        if (!origem?.ligacoes?.some(l => l.id === destino && ['continuacao','defesa','variacao','vizinho'].includes(l.tipo)))
          add('bloqueante', ARQ_TR, tr.id, `passo sem relação de estudo válida ${percurso[i-1]} → ${destino}`, AG.org);
      }
    }
  }
  stats[`estudosIndividuais_${k}`] = isoladas;
  stats[`saltosSemConexao_${k}`] = `${saltos}/${tot}`;
  if (saltos) add('bloqueante', ARQ_TR, k, `percursos por ${k} têm ${saltos} de ${tot} passos sem conexão`, AG.org);
}
const emSequencia = new Set((trilhas.sequencia ?? []).flatMap((t) => t.ids));
for (const b of blocos.values()) {
  const tb = (trilhas.bloco ?? []).find((x) => x.id === `blo-${b.id}`);
  const esperado = T.filter((t) => t.bloco === b.id).map((t) => t.id).sort();
  if (!tb) add('bloqueante', ARQ_TR, `blo-${b.id}`, `bloco ${b.nome} sem trilha`, AG.org);
  else if (JSON.stringify([...tb.ids].sort()) !== JSON.stringify(esperado)) add('importante', ARQ_TR, `blo-${b.id}.ids`, 'trilha do bloco não tem exatamente as técnicas do bloco', AG.ger);
  const cobertas = esperado.filter((id) => emSequencia.has(id));
  if (cobertas.length === 0) add('importante', ARQ_TR, 'sequencia', `bloco ${b.id} (${b.nome}) não aparece em nenhuma trilha por sequência`, AG.org);
}
stats.trilhas = { sequencia: trilhas.sequencia?.length, principio: trilhas.principio?.length, bloco: trilhas.bloco?.length };
stats.tecnicasForaDeSequencia = T.filter((t) => !emSequencia.has(t.id)).length;
stats.coberturaSequenciaPorBloco = Object.fromEntries([...blocos.values()].map((b) => {
  const ids = T.filter((t) => t.bloco === b.id).map((t) => t.id);
  return [b.id, `${ids.filter((id) => emSequencia.has(id)).length}/${ids.length}`];
}));

// ---------- perguntas ----------
const enunciados = new Map(); const pares = new Map();
// Pista: palavra do enunciado que reaparece só na resposta certa. Nem toda é problema (o nome da técnica se repete),
// por isso é número para acompanhar, não erro. Em 21/12/2026 caiu de 417 para menos de 200.
const COMUNS = new Set('para com sem que uma dele dela voce seu sua este esta esse essa pelo pela quando qual como mais antes depois onde entre porque ainda numa parceiro adversario tecnica posicao ficar fica fazer isso ate sobre cada outro outra mesmo mesma lado deve primeiro seus suas eles sao ser tem ter estao vai nao'.split(' '));
const raizes = (s) => new Set((s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').match(/[a-z]+/g) ?? []).filter((w) => w.length > 3 && !COMUNS.has(w)).map((w) => w.slice(0, 5)));
function temPista(p) {
  const enunciado = raizes(p.enunciado), opcoes = p.alternativas.map(raizes);
  return [...opcoes[p.correta]].some((w) => enunciado.has(w) && !opcoes.some((o, j) => j !== p.correta && o.has(w)));
}
let nPerg = 0; const porTipo = {}; let ambiguas = 0, distratoresProximos = 0, comPista = 0;
const analises = lerAnalises();
const comparar = criarContexto(T,dados.principios);
const contextos = [];
for (const t of T) {
  const c = (campo) => `${t.id}.${campo}`;
  const P = t.perguntas ?? [];
  const gerais = P.filter(perguntaGeral).length;
  if (gerais < 5) add('bloqueante', ARQ_T, c('perguntas'), `só ${gerais} perguntas gerais (mínimo 5 para o quiz sem vídeo)`, AG.quiz);
  const videos = new Set(t.videos.map(v => v.youtube_id));
  const tipos = new Set();
  P.forEach((p, i) => {
    nPerg++; porTipo[p.tipo] = (porTipo[p.tipo] ?? 0) + 1; tipos.add(p.tipo);
    const cp = c(`perguntas[${i}]`);
    if ('youtube_id' in p && !videos.has(p.youtube_id))
      add('bloqueante', ARQ_T, `${cp}.youtube_id`, `vídeo ${p.youtube_id} não pertence à técnica`, AG.quiz);
    const erro = erroEvidencia(p, t.id, analises);
    if (erro) add('bloqueante', ARQ_T, cp, erro, AG.quiz);
    if (!TIPOS_PERGUNTA.includes(p.tipo)) add('importante', ARQ_T, `${cp}.tipo`, `tipo desconhecido ${p.tipo}`, AG.quiz);
    if (!texto(p.enunciado)) add('bloqueante', ARQ_T, `${cp}.enunciado`, 'vazio', AG.quiz);
    if (!texto(p.explicacao)) add('bloqueante', ARQ_T, `${cp}.explicacao`, 'sem explicação', AG.quiz);
    if (!Array.isArray(p.alternativas) || p.alternativas.length !== 4) { add('bloqueante', ARQ_T, `${cp}.alternativas`, `${p.alternativas?.length} alternativas (precisa 4)`, AG.quiz); return; }
    if (!p.alternativas.every(texto)) add('bloqueante', ARQ_T, `${cp}.alternativas`, 'alternativa vazia', AG.quiz);
    if (new Set(p.alternativas.map(norm)).size !== 4) add('bloqueante', ARQ_T, `${cp}.alternativas`, 'alternativas repetidas', AG.quiz);
    if (!Number.isInteger(p.correta) || p.correta < 0 || p.correta > 3) { add('bloqueante', ARQ_T, `${cp}.correta`, `índice inválido ${p.correta}`, AG.quiz); return; }
    const certa = p.alternativas[p.correta];
    const contexto = comparar(t,p);
    if (!contexto) return; // A alternativa inválida já foi sinalizada acima.
    contextos.push({contexto});
    for (const erro of contexto.erros) add('bloqueante', ARQ_T, cp, erro, AG.quiz);
    // Mais de uma alternativa defensável: distrator igual a outro campo da própria ficha.
    const daFicha = [t.objetivo, t.prerequisito, t.erro_comum, ...t.pontos_atencao, ...t.passos].map(norm);
    const erradas = p.alternativas.filter((_, j) => j !== p.correta);
    if (p.tipo !== 'erro' && erradas.some((e) => daFicha.includes(norm(e)))) { ambiguas++; add('importante', ARQ_T, cp, 'um distrator é texto da própria ficha (pode ser outra resposta certa)', AG.quiz); }
    if (p.tipo === 'continuacao') {
      const conexNomes = t.conexoes.map((id) => norm(porId.get(id)?.nome ?? ''));
      if (erradas.some((e) => conexNomes.includes(norm(e)))) { ambiguas++; add('importante', ARQ_T, cp, 'distrator é uma conexão da técnica (também seria continuação válida)', AG.quiz); }
    }
    // Em permutações já verificadas, todas as opções devem conter as mesmas palavras.
    if (contexto.semelhantes.length && !(contexto.sequencia && !contexto.erros.length)) {
      // Opção errada parecida com a certa é o que se quer num bom quiz. Fica só a contagem.
      distratoresProximos++;
    }
    if (temPista(p)) comPista++;
    if (contexto.origem === 'distante') add('melhoria', ARQ_T, cp, 'as três opções incorretas reproduzem fichas de fora do bloco e das conexões', AG.quiz);
    const e = norm(p.enunciado);
    if (enunciados.has(e)) add('importante', ARQ_T, `${cp}.enunciado`, `enunciado igual ao de ${enunciados.get(e)}`, AG.quiz); else enunciados.set(e, cp);
    // continuação e princípio repetem a resposta por natureza (várias técnicas levam à mesma); não contam.
    const par = `${p.tipo}|${norm(certa)}`;
    if (!['principio', 'continuacao'].includes(p.tipo)) { if (!pares.has(par)) pares.set(par, []); pares.get(par).push(t.id); }
  });
  if (P.length && !tipos.has('continuacao') && t.continuacao) add('melhoria', ARQ_T, c('perguntas'), 'tem continuação mas não tem pergunta de continuação', AG.quiz);
}
const paresTecnicas = new Map();
for (const [par, ids] of pares) if (ids.length > 1) {
  const [tipo, resp] = par.split('|');
  add('melhoria', ARQ_T, `perguntas(${tipo})`, `mesma resposta certa em ${ids.join(', ')}: “${resp.slice(0, 70)}” (resposta genérica repetida entre técnicas)`, AG.quiz);
  for (let a = 0; a < ids.length; a++) for (let b = a + 1; b < ids.length; b++) { const k = `${ids[a]}|${ids[b]}`; paresTecnicas.set(k, (paresTecnicas.get(k) ?? 0) + 1); }
}
for (const [k, n] of paresTecnicas) if (n >= 2) add('importante', ARQ_T, k.replace('|', ' / '), `${n} perguntas com a mesma resposta certa: fichas quase iguais (possível duplicata ou ficha copiada)`, AG.org);
stats.perguntas = nPerg; stats.perguntasPorTipo = porTipo;
stats.perguntasComDistratorSuspeito = ambiguas;
stats.perguntasComOpcoesProximas = distratoresProximos;
stats.perguntasComPalavraDoEnunciadoSoNaResposta = comPista;
stats.contextoQuiz = resumoContexto(contextos);
stats.contextoQuiz.invalidas = nPerg - contextos.length;
stats.perguntasSemDistratorProximo = stats.contextoQuiz.origemDistante;
stats.tecnicasComMenosDe6 = T.filter((t) => t.perguntas.length < 6).length;
stats.perguntasVideoSemTrecho = T.filter(t => t.perguntas.some(p => !perguntaGeral(p) && p.timestamp_seg == null)).length;
stats.perguntasVideoEmVideoDeRevisao = T.filter(t => t.perguntas.some(p =>
  !perguntaGeral(p) && t.videos.some(v => v.revisao && (!p.youtube_id || p.youtube_id === v.youtube_id))
)).length;

// ---------- obrigatórias ----------
const marcadas = T.filter((t) => t.obrigatoria).map((t) => t.id).sort();
if (JSON.stringify(marcadas) !== JSON.stringify([...OBRIGATORIAS].sort())) add('bloqueante', ARQ_T, 'obrigatoria', `marcadas: ${marcadas.join(', ')}; esperadas: ${OBRIGATORIAS.join(', ')}`, AG.org);
for (const id of OBRIGATORIAS) {
  const t = porId.get(id);
  if (!t) { add('bloqueante', ARQ_T, id, 'obrigatória não existe', AG.org); continue; }
  if (!t.obrigatoria) add('bloqueante', ARQ_T, `${id}.obrigatoria`, 'não marcada', AG.org);
  if (!t.videos?.length) add('bloqueante', ARQ_T, `${id}.videos`, 'obrigatória sem vídeo', AG.cur);
  else if (t.videos.every((v) => v.revisao)) add('importante', ARQ_T, `${id}.videos`, 'obrigatória só com vídeo de revisão (genérico do bloco)', AG.cur);
  if ((t.perguntas?.length ?? 0) < 5) add('bloqueante', ARQ_T, `${id}.perguntas`, 'obrigatória sem quiz completo', AG.quiz);
}

// ---------- vídeos ----------
const usos = new Map();
for (const t of T) for (const v of t.videos) { if (!usos.has(v.youtube_id)) usos.set(v.youtube_id, new Set()); usos.get(v.youtube_id).add(t.id); }
stats.videosDistintos = usos.size;
stats.tecnicasSoComVideoDeRevisao = T.filter((t) => t.videos.every((v) => v.revisao)).map((t) => t.id);
stats.videosMaisReusados = [...usos].map(([id, s]) => [id, s.size]).sort((a, b) => b[1] - a[1]).slice(0, 10);
stats.videosSemFonteOuTrecho = T.flatMap((t) => t.videos).filter((v) => v.inicio_seg == null).length;

if (args.has('--videos')) {
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  const falhas = [];
  let i = 0;
  for (const [id, ts] of usos) {
    i++;
    let st = 0;
    for (let tent = 0; tent < 2 && (st === 0 || st === 429); tent++) {
      try { st = (await fetch(`https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${id}&format=json`)).status; } catch { st = 0; }
      if (st === 0 || st === 429) await espera(3000);
    }
    if (st !== 200) {
      const tipo = st === 401 || st === 403 ? 'embed bloqueado' : st === 404 || st === 400 ? 'removido/privado' : `erro ${st}`;
      falhas.push({ id, status: st, tipo, tecnicas: [...ts] });
      const grav = (st === 0 || st >= 500 || st === 429) ? 'importante' : 'bloqueante';
      add(grav, ARQ_T, `videos.youtube_id=${id}`, `${tipo} (HTTP ${st}); técnicas: ${[...ts].join(', ')}`, AG.cur);
    }
    if (!args.has('--json')) process.stderr.write(`\r  oEmbed ${i}/${usos.size}`);
    await espera(250);
  }
  if (!args.has('--json')) process.stderr.write('\n');
  stats.videosFalhas = falhas;
  // técnicas que ficam sem nenhum vídeo funcional
  const ruins = new Set(falhas.filter((f) => f.status !== 0 && f.status !== 429 && f.status < 500).map((f) => f.id));
  stats.tecnicasSemVideoFuncional = T.filter((t) => t.videos.every((v) => ruins.has(v.youtube_id))).map((t) => t.id);
  for (const id of stats.tecnicasSemVideoFuncional) add('bloqueante', ARQ_T, `${id}.videos`, 'nenhum vídeo da técnica toca embutido', AG.cur);
}

// ---------- saída ----------
const total = Object.fromEntries(Object.entries(achados).map(([k, v]) => [k, v.length]));
if (args.has('--json')) {
  console.log(JSON.stringify({ veredito: total.bloqueante ? 'BLOQUEADO' : 'OK', total, stats, achados }, null, 1));
} else {
  console.log(`Veredito: ${total.bloqueante ? 'BLOQUEADO' : 'OK'}  (bloqueante ${total.bloqueante}, importante ${total.importante}, melhoria ${total.melhoria})`);
  console.log('Estatísticas:', JSON.stringify(stats, null, 1));
  for (const g of ['bloqueante', 'importante', 'melhoria']) {
    if (!achados[g].length) continue;
    console.log(`\n== ${g.toUpperCase()} (${achados[g].length}) ==`);
    for (const a of achados[g]) console.log(`  [${a.arquivo} :: ${a.campo}] ${a.msg}  -> ${a.agente}`);
  }
}
process.exitCode = total.bloqueante ? 1 : 0;
