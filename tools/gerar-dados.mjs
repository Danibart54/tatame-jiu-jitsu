import { validarAcervo } from '../public/js/jogos/boneco.js';
import { validarConsertos } from '../public/js/jogos/conserta.js';
import { validarPesos, opcoesProntas } from '../public/js/jogos/leitura.js';
import { compactar } from '../public/js/jogos/acervo.js';
import { assinatura as assinaturaBonecos, gerarAtlas, posesMontadas, sequencias as sequenciasBonecos } from './boneco/montar.mjs';
// Gera public/data/tecnicas.json, trilhas.json, lutas.json e novidades.json a partir de data/ (a única fonte, ADR 005).
// Uso: node tools/gerar-dados.mjs            -> valida e escreve public/data/
//      node tools/gerar-dados.mjs --verificar -> só valida, não escreve nada
// tools/fonte-congelada/ é só histórico: este gerador não lê nada de lá.
import { lerAnalises, perguntaGeral, erroEvidencia, revisoesVideo, errosRevisoes, lerQuizAutomatico, aplicarQuizAutomatico, suspensas } from './videos/evidencia.mjs';
import { writeFileSync, mkdirSync, readFileSync, readdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const saida = join(raiz, 'public', 'data');
const analises = lerAnalises();
const quizAuto = lerQuizAutomatico();
// Catálogo da versão anterior. Um vínculo novo passa primeiro pela curadoria.
const conhecidos = JSON.parse(readFileSync(join(raiz, 'data/videos/catalogo.json'), 'utf8'));

// Bloco sem técnica ainda não aparece no app: a expansão abre um de cada vez.
const TODOS_BLOCOS = [
  { id: 1, nome: 'Fundamentos', meta: 15, fase: 'exame' },
  { id: 2, nome: 'Defesa pessoal', meta: 15, fase: 'exame' },
  { id: 3, nome: 'Saídas de baixo', meta: 25, fase: 'exame' },
  { id: 4, nome: 'Raspagens', meta: 25, fase: 'exame' },
  { id: 5, nome: 'Ataques na guarda', meta: 25, fase: 'exame' },
  { id: 6, nome: 'Passagem', meta: 25, fase: 'exame' },
  { id: 7, nome: 'Ataques laterais', meta: 20, fase: 'exame' },
  { id: 8, nome: 'Montada', meta: 15, fase: 'exame' },
  { id: 9, nome: 'Pegada pelas costas', meta: 15, fase: 'exame' },
  { id: 10, nome: 'Quedas', meta: 20, fase: 'exame' },
  { id: 11, nome: 'Guardas modernas', meta: 12, fase: 'evolucao' },
  { id: 12, nome: 'Raspagens avançadas', meta: 12, fase: 'evolucao' },
  { id: 13, nome: 'Passagens avançadas', meta: 12, fase: 'evolucao' },
  { id: 14, nome: 'Chaves de perna', meta: 12, fase: 'evolucao' },
  { id: 15, nome: 'Costas e controle avançado', meta: 10, fase: 'evolucao' },
  { id: 16, nome: 'Finalizações avançadas', meta: 12, fase: 'evolucao' },
  { id: 17, nome: 'No-Gi: luta em pé e controle', meta: 10, fase: 'nogi' },
  { id: 18, nome: 'No-Gi: guarda, passagem e finalizações', meta: 10, fase: 'nogi' },
  // Expansão para 500 (inbox/expansao-500). A meta é o tamanho da lista de cada bloco.
  { id: 19, nome: 'Guardas e raspagens II', meta: 37, fase: 'repertorio' },
  { id: 20, nome: 'Passagens e controles II', meta: 30, fase: 'repertorio' },
  { id: 21, nome: 'Pegadas e entradas nas pernas', meta: 24, fase: 'repertorio' },
  { id: 22, nome: 'Projeções', meta: 17, fase: 'repertorio' },
  { id: 23, nome: 'Defesa de quedas', meta: 19, fase: 'repertorio' },
  { id: 24, nome: 'Saídas de posição II', meta: 25, fase: 'repertorio' },
  { id: 25, nome: 'Defesa de finalizações', meta: 29, fase: 'repertorio' },
  { id: 26, nome: 'Finalizações II', meta: 19, fase: 'repertorio' },
];

const TODAS_FASES = [
  { id: 'exame', nome: 'Exame de faixa', descricao: 'As 200 técnicas do roteiro do exame.' },
  { id: 'evolucao', nome: 'Evolução', descricao: 'Técnicas além do exame, ligadas à base: guardas modernas, chaves de perna e finalizações avançadas.' },
  { id: 'nogi', nome: 'Sem kimono (No-Gi)', descricao: 'Controle sem pegada na roupa: luta de braços, quedas de wrestling, guilhotinas e passagens sem kimono.' },
  { id: 'repertorio', nome: 'Repertório', descricao: 'Mais defesas, saídas, quedas e ataques, ligados ao que você já estudou no exame.' },
];
const NIVEIS_FASE = { exame: [1, 3], evolucao: [4, 5], nogi: [1, 3], repertorio: [1, 5] };

// Modalidade: 'gi' (depende da roupa), 'nogi' (pensada para o sem kimono) ou 'ambos'.
export const MODALIDADES = [
  { id: 'gi', nome: 'Kimono', descricao: 'Depende de pegada na roupa (gola, manga, lapela, calça ou faixa).' },
  { id: 'nogi', nome: 'Sem kimono', descricao: 'Pensada para o treino sem kimono, ou permitida só sem kimono em competição.' },
  { id: 'ambos', nome: 'Kimono e sem kimono', descricao: 'Funciona com e sem kimono.' },
];

export const PRINCIPIOS = [
  { id: 'base', nome: 'Base', descricao: 'Centro de gravidade baixo e apoios bem distribuídos.' },
  { id: 'postura', nome: 'Postura', descricao: 'Coluna alinhada, cabeça alta e cotovelos fechados.' },
  { id: 'alavanca', nome: 'Alavanca', descricao: 'Usar estrutura e ângulo em vez de força.' },
  { id: 'quadril', nome: 'Controle de quadril', descricao: 'Quem controla o quadril controla a posição.' },
  { id: 'espaco', nome: 'Espaço e moldura (frames)', descricao: 'Criar ou negar espaço com antebraços, joelhos e pés.' },
  { id: 'pegadas', nome: 'Pegadas', descricao: 'Saber qual pegada vem primeiro e por quê.' },
  { id: 'angulo', nome: 'Ângulo', descricao: 'Sair da linha central antes de atacar ou defender.' },
  { id: 'kuzushi', nome: 'Desequilíbrio (kuzushi)', descricao: 'Tirar a base antes de raspar ou derrubar.' },
  { id: 'timing', nome: 'Timing / ação-reação', descricao: 'Usar a reação do parceiro a seu favor.' },
  { id: 'posicao', nome: 'Posição antes da finalização', descricao: 'Estabilizar antes de atacar.' },
  { id: 'protecao', nome: 'Proteção (pescoço e braços)', descricao: 'Pescoço e braços protegidos antes de escapar.' },
];

const OBJETIVOS = { sair: 'Sair', inverter: 'Inverter', passar: 'Passar', finalizar: 'Finalizar', controlar: 'Controlar', proteger: 'Proteger', derrubar: 'Derrubar' };

const SEGURANCA = {
  finalizar: 'Aplique a pressão devagar e solte no primeiro tapinha. Em dúvida de regra ou segurança, o professor decide.',
  derrubar: 'O parceiro precisa dominar o rolamento e a queda (ukemi). Controle a projeção e não caia por cima dele.',
};

// ---------- conteúdo (data/) ----------
// Tudo vem de data/ (aprovado pelo dono). Formatos em data/README.md.
const dirData = join(raiz, 'data');
const lerJson = (arq, padrao) => (existsSync(join(dirData, arq)) ? JSON.parse(readFileSync(join(dirData, arq), 'utf8')) : padrao);
const lerPasta = (pasta) => (existsSync(join(dirData, pasta)) ? readdirSync(join(dirData, pasta)).filter((f) => f.endsWith('.json')).map((f) => ({ arquivo: f, dados: lerJson(join(pasta, f)) })) : []);
const LISTA_REDIRECIONADOS = lerJson('ids_redirecionados.json', []);
const REDIRECIONADOS = Object.fromEntries(LISTA_REDIRECIONADOS.map((r) => [r.id_antigo, r.id_atual]));
const AJUSTES = lerJson('ajustes.json', {});
const TRILHAS_FONTE = lerJson('trilhas-sequencia.json', []);
const TRILHAS_AJUSTADAS = lerJson('trilhas.json', {});
import { lerCatalogo } from './catalogo.mjs';
const QUIZ_APROVADO = new Map();
const ARQUIVOS_TECNICAS = lerCatalogo().map(({ quiz, ...dados }) => {
  if (quiz) QUIZ_APROVADO.set(dados.id, quiz);
  return { dados, arquivo: `bloco-${String(dados.bloco).padStart(2, '0')}.json (${dados.id})` };
});
export const BLOCOS = TODOS_BLOCOS.filter((b) => ARQUIVOS_TECNICAS.some((t) => t.dados.bloco === b.id));
export const FASES = TODAS_FASES.filter((f) => BLOCOS.some((b) => b.fase === f.id));
const bloco = (id) => BLOCOS.find((b) => b.id === id);
const LIGACOES = lerJson('ligacoes.json', null); // opcional (item 16 do conselho): sem o arquivo, nada muda
const ARQUIVOS_LUTAS = lerPasta('lutas'); // item 13 do conselho: lutas aprovadas
const RE_DATA = /^\d{4}-\d{2}-\d{2}$/;
const atualId = (id) => REDIRECIONADOS[id] ?? id;

const erros = [];
const avisos = [];
const exigir = (cond, msg) => { if (!cond) erros.push(msg); };

// Ordem de publicação (decide também o sorteio das alternativas do quiz de template, então não muda à toa):
// primeiro as técnicas da fonte original (origem em tools/fonte-congelada/), por bloco e id;
// depois as que entraram por data/, por id.
const ehLegado = (t) => String(t.origem ?? '').startsWith('tools/fonte-congelada/');
const porId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const ordemPublicacao = (a, b) => (ehLegado(b) - ehLegado(a)) || (ehLegado(a) ? a.bloco - b.bloco : 0) || porId(a, b);

const tecnicas = [];
for (const { arquivo, dados: n } of [...ARQUIVOS_TECNICAS].sort((a, b) => ordemPublicacao(a.dados, b.dados))) {
  // Ids nunca são reaproveitados: técnica com id antigo (unido/renomeado) não pode voltar a existir.
  if (REDIRECIONADOS[n.id]) { erros.push(`data/tecnicas/${arquivo}: id reaproveitado; ${n.id} já foi redirecionado para ${REDIRECIONADOS[n.id]}. Escolha um id novo.`); continue; }
  // Aceita ["base", ...] ou [{ id, principal }]: o principal vai para o início.
  const ps = (n.principios ?? []).map((p) => (typeof p === 'string' ? { id: p, principal: false } : p));
  const principios = [...ps.filter((p) => p.principal), ...ps.filter((p) => !p.principal)].map((p) => p.id);
  tecnicas.push({ ...n, principios, obrigatoria: !!n.obrigatoria, videos: n.videos ?? [], conexoes: n.conexoes ?? [] });
}
for (const t of tecnicas) {
  // Ajustes aprovados (nome, vídeos etc.)
  // resumo, aprovado_em e tipo_novidade são só para public/data/novidades.json (item 15) e não entram na ficha.
  const { videos_remover = [], videos_adicionar = [], motivo, origem, resumo, aprovado_em, tipo_novidade, ...campos } = AJUSTES[t.id] ?? {};
  Object.assign(t, campos);
  if (videos_remover.length || videos_adicionar.length) {
    t.videos = [...videos_adicionar, ...t.videos.filter((v) => !videos_remover.includes(v.youtube_id) && !videos_adicionar.some((a) => a.youtube_id === v.youtube_id))];
  }
  t.conexoes = [...new Set(t.conexoes.map(atualId))].filter((c) => c !== t.id);
  if (t.continuacao) t.continuacao = atualId(t.continuacao);
}
const mapa = new Map(tecnicas.map((t) => [t.id, t]));

// ---------- organização: ids, redirecionamentos e continuação (erros) ----------
// Ids nunca são reaproveitados e o progresso salvo segue ids_redirecionados.json; qualquer furo aqui perde progresso.
{
  const vistos = new Set();
  for (const r of LISTA_REDIRECIONADOS) {
    exigir(!vistos.has(r.id_antigo), `ids_redirecionados.json: ${r.id_antigo} aparece mais de uma vez`);
    vistos.add(r.id_antigo);
    exigir(r.id_antigo !== r.id_atual, `ids_redirecionados.json: ${r.id_antigo} aponta para si mesmo`);
    exigir(!REDIRECIONADOS[r.id_atual], `ids_redirecionados.json: redirecionamento em cadeia ${r.id_antigo} → ${r.id_atual} → ${REDIRECIONADOS[r.id_atual]}; aponte direto para o id final`);
    exigir(mapa.has(r.id_atual), `ids_redirecionados.json: ${r.id_antigo} → ${r.id_atual}, que não existe (redirecionamento quebrado)`);
  }
  // Id antigo usado de novo em outro arquivo de data/ (data/tecnicas já é barrado na leitura).
  for (const id of QUIZ_APROVADO.keys()) exigir(!REDIRECIONADOS[id], `quiz de ${id}: id reaproveitado (${id} foi redirecionado para ${REDIRECIONADOS[id]})`);
  for (const id of Object.keys(AJUSTES)) exigir(!REDIRECIONADOS[id], `data/ajustes.json: ${id} é id redirecionado (use ${REDIRECIONADOS[id]})`);
  if (LIGACOES) for (const id of Object.keys(LIGACOES)) exigir(!REDIRECIONADOS[id], `data/ligacoes.json: ${id} é id redirecionado (use ${REDIRECIONADOS[id]})`);
  // Continuação como está escrita em data/ (antes de trocar ids antigos).
  for (const { arquivo, dados: n } of ARQUIVOS_TECNICAS) {
    const aj = AJUSTES[n.id] ?? {};
    const c = 'continuacao' in aj ? aj.continuacao : n.continuacao;
    if (!c) continue;
    exigir(c !== n.id, `${n.id}: continuação para a própria técnica`);
    exigir(!REDIRECIONADOS[c], `${n.id}: continuação para o id redirecionado ${c} (use ${REDIRECIONADOS[c]})`);
  }
}

// ---------- fonte dos vídeos (item 27 do conselho) ----------
// Vídeo novo só entra com fonte (url). Os que vieram de tools/fonte-congelada estão marcados "legado": true.
{
  const RE_URL = /^https?:\/\/\S+$/;
  for (const { arquivo, dados: n } of ARQUIVOS_TECNICAS) {
    for (const v of n.videos ?? []) {
      if (v.legado) exigir(ehLegado(n), `data/tecnicas/${arquivo}: vídeo ${v.youtube_id} marcado "legado", mas a técnica não veio da fonte original; vídeo novo precisa de "fonte"`);
      else exigir(RE_URL.test(v.fonte ?? ''), `data/tecnicas/${arquivo}: vídeo novo ${v.youtube_id} sem "fonte" (url)`);
    }
  }
  for (const [id, a] of Object.entries(AJUSTES)) {
    for (const v of a.videos_adicionar ?? []) {
      exigir(!v.legado, `data/ajustes.json: ${id}: vídeo ${v.youtube_id} não pode ser "legado"`);
      exigir(RE_URL.test(v.fonte ?? ''), `data/ajustes.json: ${id}: vídeo novo ${v.youtube_id} sem "fonte" (url)`);
    }
  }
}

// ---------- ligações com tipo (data/ligacoes.json, item 16 do conselho) ----------
// { "<id>": [{ "id": "<outro>", "tipo": "continuacao|defesa|variacao|vizinho", "revisao_professor"?: true }] }.
// Direcional: cada ligação é escrita uma vez, do lado de quem age (continuação na técnica que vem antes; defesa no
// ataque, apontando para a resposta de quem sofre; variação na técnica principal da família; vizinho não tem sentido).
// O gerador publica em cada técnica "ligacoes" com os dois lados: o declarado e o inverso calculado
// (continuacao ↔ vem_antes, defesa ↔ ataque, variacao ↔ familia, vizinho ↔ vizinho).
// "revisao_professor" é só para a revisão e não é publicado. "conexoes" continua igual (compatibilidade).
const TIPOS_LIGACAO = ['continuacao', 'defesa', 'variacao', 'vizinho'];
const INVERSO_LIGACAO = { continuacao: 'vem_antes', defesa: 'ataque', variacao: 'familia', vizinho: 'vizinho' };
const ligacoesPublicadas = new Map(tecnicas.map((t) => [t.id, []]));
if (LIGACOES) {
  exigir(LIGACOES && typeof LIGACOES === 'object' && !Array.isArray(LIGACOES), 'data/ligacoes.json: tem de ser um objeto { "<id>": [...] }');
  for (const [id, lista] of Object.entries(LIGACOES)) {
    exigir(mapa.has(id), `data/ligacoes.json: técnica inexistente ${id}`);
    if (!Array.isArray(lista)) { erros.push(`data/ligacoes.json: ${id} tem de ser uma lista`); continue; }
    const vistas = new Set();
    for (const l of lista) {
      exigir(mapa.has(l?.id), `data/ligacoes.json: ${id} → ${l?.id}: id inexistente${REDIRECIONADOS[l?.id] ? ` (redirecionado para ${REDIRECIONADOS[l.id]})` : ''}`);
      exigir(l?.id !== id, `data/ligacoes.json: ${id} ligado a si mesmo`);
      exigir(TIPOS_LIGACAO.includes(l?.tipo), `data/ligacoes.json: ${id} → ${l?.id}: tipo inválido "${l?.tipo}" (use ${TIPOS_LIGACAO.join(', ')})`);
      exigir(!vistas.has(`${l?.id}|${l?.tipo}`), `data/ligacoes.json: ${id} → ${l?.id} (${l?.tipo}) repetida`);
      vistas.add(`${l?.id}|${l?.tipo}`);
      exigir(l?.revisao_professor === undefined || typeof l.revisao_professor === 'boolean', `data/ligacoes.json: ${id} → ${l?.id}: revisao_professor tem de ser true ou false`);
    }
  }
  // Publicação: primeiro as ligações declaradas pela técnica (na ordem do arquivo), depois as inversas.
  const validas = Object.entries(LIGACOES).filter(([id, lista]) => mapa.has(id) && Array.isArray(lista))
    .flatMap(([id, lista]) => lista.filter((l) => mapa.has(l?.id) && l.id !== id && TIPOS_LIGACAO.includes(l.tipo)).map((l) => ({ de: id, para: l.id, tipo: l.tipo })));
  const publicar = (id, l) => {
    const lista = ligacoesPublicadas.get(id);
    if (!lista.some((x) => x.id === l.id && x.tipo === l.tipo)) lista.push(l);
  };
  for (const { de, para, tipo } of validas) publicar(de, { id: para, tipo });
  for (const { de, para, tipo } of validas) publicar(para, { id: de, tipo: INVERSO_LIGACAO[tipo] });
}

// Todo id de vídeo do YouTube tem 11 caracteres [A-Za-z0-9_-] (pega sujeira como "ID!").
const localFicha = (t) => `data/tecnicas/bloco-${String(t.bloco).padStart(2, '0')}.json (${t.id})`;
for (const t of tecnicas) {
  // O limite vale para a lista oficial depois de aplicar data/ajustes.json.
  exigir(t.videos.length <= 2, `${localFicha(t)}: máximo de 2 vídeos após ajustes, encontrados ${t.videos.length}`);
  const vistos = new Set();
  for (const { youtube_id } of t.videos) {
    exigir(typeof youtube_id === 'string' && /^[\w-]{11}$/.test(youtube_id), `${localFicha(t)}: youtube_id inválido "${youtube_id}"`);
    exigir(!vistos.has(youtube_id), `${localFicha(t)}: vídeo repetido ${youtube_id}`);
    vistos.add(youtube_id);
  }
}

// Conexões simétricas: conexões declaradas + continuação + vizinhos nas trilhas.
const conexoes = new Map(tecnicas.map((t) => [t.id, new Set()]));
const ligar = (a, b) => {
  if (a === b) return;
  exigir(mapa.has(a), `id inexistente: ${a}`);
  exigir(mapa.has(b), `id inexistente: ${b} (ligado a ${a})`);
  if (!mapa.has(a) || !mapa.has(b)) return;
  conexoes.get(a).add(b);
  conexoes.get(b).add(a);
};
for (const t of tecnicas) {
  t.conexoes.forEach((c) => ligar(t.id, c));
  if (t.continuacao) ligar(t.id, t.continuacao);
}
// Trilhas: ordem aprovada em data/trilhas.json substitui a da fonte; ids unidos são trocados.
const ajustarTrilha = (tr) => ({ ...tr, ids: [...new Set((TRILHAS_AJUSTADAS[tr.id] ?? tr.ids).map(atualId))] });
// data/trilhas-sequencia.json traz a fase de cada trilha; a saída mantém o formato de antes (fase no fim).
const trilhasSeqFonte = TRILHAS_FONTE.map(({ fase, ...tr }) => {
  exigir(FASES.some((f) => f.id === fase), `data/trilhas-sequencia.json: ${tr.id} com fase inválida ${fase}`);
  return { ...ajustarTrilha(tr), tipo: 'sequencia', fase };
});
for (const id of Object.keys(TRILHAS_AJUSTADAS)) exigir(trilhasSeqFonte.some((t) => t.id === id), `data/trilhas.json: trilha inexistente ${id}`);
exigir(new Set(trilhasSeqFonte.map((t) => t.id)).size === trilhasSeqFonte.length, 'data/trilhas-sequencia.json: id de trilha repetido');
for (const tr of trilhasSeqFonte) {
  for (let i = 1; i < tr.ids.length; i++) ligar(tr.ids[i - 1], tr.ids[i]);
}

// ---------- organização (avisos) ----------
// Saem num bloco separado, com contagem. Não bloqueiam a geração.
const avisosOrg = [];
{
  // Possível duplicata: mesmo vídeo + mesma partida + mesma chegada (o padrão de F08/P01).
  // Vídeos de revisão ("revisao": true) cobrem várias técnicas de propósito e ficam de fora.
  const grupos = new Map();
  for (const t of tecnicas) {
    for (const v of t.videos) {
      if (v.revisao) continue;
      const k = `${v.youtube_id}|${t.posicao_partida}|${t.posicao_chegada}`;
      if (!grupos.has(k)) grupos.set(k, new Set());
      grupos.get(k).add(t.id);
    }
  }
  const pares = new Set();
  for (const [k, ids] of grupos) {
    if (ids.size < 2) continue;
    const chave = [...ids].sort().join(', ');
    if (pares.has(chave)) continue;
    pares.add(chave);
    const [video, de, para] = k.split('|');
    avisosOrg.push(`possível duplicata: ${chave} (mesmo vídeo ${video}, ${de} → ${para})`);
  }
  // Trilha por sequência com salto de 2 níveis ou mais entre técnicas vizinhas da mesma fase
  // (a passagem do exame, níveis 1-3, para a evolução, 4-5, é ponte proposital e não conta).
  const faseDe = (t) => bloco(t.bloco)?.fase;
  for (const tr of trilhasSeqFonte) {
    for (let i = 1; i < tr.ids.length; i++) {
      const a = mapa.get(tr.ids[i - 1]), b = mapa.get(tr.ids[i]);
      if (a && b && faseDe(a) === faseDe(b) && Math.abs(b.nivel - a.nivel) >= 2) avisosOrg.push(`trilha ${tr.id}: salto de nível ${a.id} (${a.nivel}) → ${b.id} (${b.nivel})`);
    }
  }
  // Textos idênticos entre técnicas diferentes nos campos que viram resposta do quiz de template
  // (objetivo, pré-requisito, erro comum): sinal de duplicata ou de texto copiado, e a pergunta não distingue as duas.
  // Passos e pontos curtos repetidos ("Estabilizar", "Girar o quadril") são normais e ficam de fora.
  const normTxt = (x) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[.\s]+$/, '').replace(/\s+/g, ' ').trim();
  const textos = new Map();
  for (const t of tecnicas) {
    const campos = [['objetivo', t.objetivo], ['prerequisito', t.prerequisito], ['erro_comum', t.erro_comum]];
    for (const [campo, x] of campos) {
      const k = normTxt(x);
      if (!textos.has(k)) textos.set(k, { texto: x, onde: new Map() });
      const onde = textos.get(k).onde;
      if (!onde.has(t.id)) onde.set(t.id, campo);
    }
  }
  for (const { texto, onde } of textos.values()) {
    if (onde.size < 2) continue;
    avisosOrg.push(`texto idêntico em ${[...onde].map(([id, campo]) => `${id}.${campo}`).join(', ')}: “${texto}”`);
  }
  if (LIGACOES) {
    const pares = new Map();
    for (const [id, lista] of Object.entries(LIGACOES)) {
      for (const l of Array.isArray(lista) ? lista : []) {
        if (!mapa.has(id) || !mapa.has(l?.id)) continue;
        // O tipo deveria classificar uma conexão que já existe.
        if (!conexoes.get(id).has(l.id)) avisosOrg.push(`ligação ${id} → ${l.id} (${l.tipo}) não está entre as conexões`);
        // O formato é direcional: cada par aparece uma vez só, do lado de quem age.
        const par = [id, l.id].sort().join('–');
        if (pares.has(par) && pares.get(par) !== id) avisosOrg.push(`ligação ${par} declarada dos dois lados (${l.tipo} em ${id}); deixe só do lado de quem age`);
        else pares.set(par, id);
      }
    }
  }
}

// ---------- geração de perguntas ----------
function rng(seedStr) {
  let h = 2166136261;
  for (const ch of seedStr) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h += 0x6d2b79f5;
    let x = Math.imul(h ^ (h >>> 15), 1 | h);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
const embaralhar = (arr, r) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const palavras = (s) => new Set(s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').match(/[a-z0-9]{3,}/g) ?? []);
function parecido(a, b) {
  const A = palavras(a), B = palavras(b);
  if (!A.size || !B.size) return a.trim().toLowerCase() === b.trim().toLowerCase();
  let inter = 0;
  for (const w of A) if (B.has(w)) inter++;
  return inter / Math.min(A.size, B.size) >= 0.5;
}

/** Escolhe 3 alternativas erradas, primeiro do mesmo bloco, depois das conexões/trilha, depois de todos. */
function distratores(t, extrair, correta, evitar, r) {
  const fontes = [
    tecnicas.filter((o) => o.bloco === t.bloco && o.id !== t.id),
    [...conexoes.get(t.id)].map((id) => mapa.get(id)),
    tecnicas.filter((o) => o.id !== t.id),
  ];
  const escolhidas = [];
  for (const fonte of fontes) {
    for (const o of embaralhar(fonte, r)) {
      if (escolhidas.length === 3) break;
      if (evitar.has(o.id)) continue;
      const txt = extrair(o);
      if (!txt) continue;
      if (parecido(txt, correta) || parecido(txt, t.nome)) continue;
      if (escolhidas.some((e) => parecido(e, txt))) continue;
      escolhidas.push(txt);
    }
  }
  return escolhidas;
}

function montarPergunta(tipo, enunciado, correta, erradas, explicacao, r) {
  if (erradas.length < 3) {
    erros.push(`sem alternativas suficientes: ${tipo} / ${enunciado}`);
    return null;
  }
  const alternativas = embaralhar([correta, ...erradas.slice(0, 3)], r);
  return { tipo, enunciado, alternativas, correta: alternativas.indexOf(correta), explicacao };
}

const pnome = (id) => PRINCIPIOS.find((p) => p.id === id)?.nome;
const semPonto = (s) => s.replace(/[.\s]+$/, '');

function perguntaDeAplicacao(t, q = t.situacao_quiz, id = t.id + '-aplicacao-1') {
  if (q) {
    exigir(q.enunciado?.trim() && q.alternativas?.length === 4 && new Set(q.alternativas).size === 4 &&
      q.explicacoes?.length === 4 && [...q.alternativas, ...q.explicacoes].every(x => typeof x === 'string' && x.trim()) &&
      Number.isInteger(q.correta) && q.correta >= 0 && q.correta < 4, id + ': situação inválida');
    return {id, tipo:'situacao', enunciado:q.enunciado, alternativas:q.alternativas, correta:q.correta,
      explicacoes:q.explicacoes, explicacao:q.explicacoes?.[q.correta]};
  }
  // Todas as alternativas usam os mesmos movimentos. Só muda a ordem.
  const [a,b,c] = t.passos.map(semPonto);
  const ordem = passos => passos.join(' → ');
  const certa = ordem([a,b,c]);
  const outras = embaralhar([[b,a,c],[a,c,b],[c,b,a],[b,c,a],[c,a,b]], rng('opcoes-'+id)).map(ordem);
  exigir(new Set([a,b,c]).size === 3 && c, id + ': confira os três primeiros passos');
  const pergunta = montarPergunta('situacao', 'Na sequência ensinada para “' + t.nome +
    '”, em que ordem entram os três primeiros movimentos?', certa, outras,
    'A sequência começa assim: ' + certa + '. Atenção ao ajuste: ' + semPonto(t.pontos_atencao[0]) + '.', rng(id));
  return {id, ...pergunta};
}

function gerarPerguntas(t) {
  const r = rng(t.id);

  const lista = [];

  lista.push(perguntaDeAplicacao(t));

  function daFicha(tipo, enunciado, certa, dica) {
    const opcoes = t.alternativas_quiz?.[tipo];
    if (!Array.isArray(opcoes) || opcoes.length !== 3 || !opcoes.every(o => typeof o === 'string' && o.trim()) ||
        new Set([certa,...opcoes].map(o=>o.trim().toLowerCase())).size !== 4) {
      erros.push(t.id + ': confira as alternativas de ' + tipo);
      return;
    }
    const pergunta = montarPergunta(tipo, enunciado, certa, opcoes, dica, rng(tipo+t.id));
    lista.push(pergunta);
  }
  daFicha('prerequisito', `Qual preparação corresponde à entrada ensinada em “${t.nome}”?`,
    t.prerequisito, `Na entrada, observe este ponto: ${semPonto(t.pontos_atencao[0])}. O primeiro movimento é: ${semPonto(t.passos[0])}.`);

  const principal = t.principios[0];
  const outros = embaralhar(PRINCIPIOS.filter((p) => !t.principios.includes(p.id)), r).slice(0, 3).map((p) => p.nome);
  lista.push(montarPergunta('principio', `Qual princípio fundamental está mais em jogo em “${t.nome}”?`, pnome(principal), outros,
    `${pnome(principal)}: ${PRINCIPIOS.find((p) => p.id === principal).descricao}`, r));

  // Conserva a ordem das outras questões e a chave histórica do erro.

  const passos = t.passos.filter(p => p !== t.erro_comum);
  const distancia = p => Math.abs(p.length - t.erro_comum.length);
  const opcoes = passos.sort((a,b) => distancia(a) - distancia(b)).slice(0,3);
  const erro = montarPergunta('erro', `Ao treinar “${t.nome}”, qual ação você precisa corrigir?`, t.erro_comum,
    opcoes, `Ajuste para praticar: ${semPonto(t.pontos_atencao[0])}. Confira também: ${semPonto(t.pontos_atencao[1])}.`, rng('erro-'+t.id));
  if (erro) erro.explicacoes = erro.alternativas.map((p,i) => i === erro.correta ? erro.explicacao :
    `Essa ação faz parte do passo ${t.passos.indexOf(p)+1} da sequência. O erro a corrigir é: ${semPonto(t.erro_comum)}.`);
  lista.push(erro);

  const cont = mapa.get(t.continuacao);
  if (cont) {
    const evitar = new Set([t.id, cont.id, ...conexoes.get(t.id)]);
    const enunciado = t.reacao_parceiro
      ? `Em “${t.nome}”, o parceiro reage assim: “${semPonto(t.reacao_parceiro)}”. O que vem depois?`
      : `Depois de “${t.nome}”, qual é a continuação natural?`;
    lista.push(montarPergunta('continuacao', enunciado, cont.nome,
      distratores(t, (o) => o.nome, cont.nome, evitar, r),
      `A continuação natural é ${cont.nome}, que parte de: ${cont.posicao_partida.toLowerCase()}.`, r));
  }

  if (t.decisao_quiz) lista.push(perguntaDeAplicacao(t, t.decisao_quiz, t.id + '-decisao-1'));
  else daFicha('detalhe', `Qual ajuste faz parte da execução apresentada em “${t.nome}”?`,
    t.pontos_atencao[0], `Confira também: ${semPonto(t.pontos_atencao[1])}. Evite este erro: ${semPonto(t.erro_comum)}.`);

  for (const p of lista.filter(Boolean)) {
    if (t.enunciados_quiz?.[p.tipo]) p.enunciado = t.enunciados_quiz[p.tipo];
    if (p.explicacoes) continue;
    p.explicacoes = p.alternativas.map((opcao, i) => {
      if (i === p.correta) return p.explicacao;
      if (p.tipo === 'principio') {
        const outro = PRINCIPIOS.find(x => x.nome === opcao);
        return `${opcao} se refere a: ${outro.descricao} Nesta execução, observe principalmente: ${semPonto(t.pontos_atencao[0])}.`;
      }
      if (p.tipo === 'situacao') {
        const ordem = opcao.split(' → ');
        const indices = ordem.map(x => t.passos.findIndex(passo => semPonto(passo) === x));
        const j = indices.findIndex((passo,k) => passo !== k);
        return `Essa opção segue os passos ${indices.map(k=>k+1).join(' → ')}. No passo ${j+1}, faça “${semPonto(t.passos[j])}” antes de “${ordem[j]}”.`;
      }
      if (p.tipo === 'continuacao') {
        const outra = tecnicas.find(x=>x.nome===opcao);
        return `“${opcao}” parte de ${outra.posicao_partida.toLowerCase()}. A transição prevista nesta sequência começa com: ${semPonto(cont.passos[0])}.`;
      }
      return `“${semPonto(opcao)}” não corresponde à variação estudada. ${p.explicacao}`;
    });
  }
  return lista.filter(Boolean);
}

// ---------- lutas (data/lutas/, item 13 do conselho) ----------
// Uma luta aprovada por arquivo; o nome do arquivo (sem .json) é o id da luta. Publica public/data/lutas.json sem
// fontes, origem nem notas de análise, e dá a cada técnica citada num momento o campo "lutas: [{ luta, momento }]".
// Momento só com tecnica_proposta (sem tecnica_id) sai só como texto: sem ligação e fora do índice das técnicas.
// tempo_a_confirmar: true quando não há inicio_seg ou quando o trecho é só a janela aproximada de um capítulo.
const RE_URL_LUTA = /^https?:\/\/\S+$/;
const lutasPublicadas = [];
const lutasPorTecnica = new Map();
for (const { arquivo, dados: l } of [...ARQUIVOS_LUTAS].sort((a, b) => (a.arquivo < b.arquivo ? -1 : 1))) {
  const id = arquivo.replace(/\.json$/, '');
  const onde = `data/lutas/${arquivo}`;
  exigir(/^\d{4}-[a-z0-9-]+$/.test(id), `${onde}: nome do arquivo tem de ser <ano>-<slug>.json, em minúsculas`);
  exigir(!l.id_proposto || l.id_proposto === id, `${onde}: id_proposto "${l.id_proposto}" diferente do nome do arquivo`);
  exigir(Array.isArray(l.fontes) && l.fontes.length > 0 && l.fontes.every((f) => RE_URL_LUTA.test(f)), `${onde}: luta sem "fontes" (lista de urls)`);
  exigir(RE_DATA.test(l.aprovado_em ?? ''), `${onde}: sem "aprovado_em" (AAAA-MM-DD)`);
  exigir(!!l.origem, `${onde}: sem "origem"`);
  exigir(typeof l.evento === 'string' && l.evento.length >= 3, `${onde}: sem "evento"`);
  exigir(Number.isInteger(l.ano), `${onde}: "ano" inválido`);
  exigir(Array.isArray(l.atletas) && l.atletas.length === 2 && l.atletas.every((a) => a?.nome), `${onde}: "atletas" tem de ter 2 atletas com nome`);
  exigir(l.resultado?.vencedor && l.resultado?.metodo, `${onde}: "resultado" sem vencedor ou método`);
  exigir(/^[\w-]{11}$/.test(l.video?.youtube_id ?? ''), `${onde}: youtube_id inválido "${l.video?.youtube_id}"`);
  exigir(Array.isArray(l.momentos) && l.momentos.length > 0, `${onde}: sem momentos`);
  /** id da técnica como vai para o app: redirecionado vira o atual (com aviso); inexistente é erro. */
  const idTecnica = (tid, contexto) => {
    if (REDIRECIONADOS[tid]) {
      avisos.push(`${onde}: ${contexto}: ${tid} foi redirecionado; publicado como ${REDIRECIONADOS[tid]}`);
      return REDIRECIONADOS[tid];
    }
    exigir(mapa.has(tid), `${onde}: ${contexto}: técnica inexistente ${tid}`);
    return tid;
  };
  const ordens = new Set();
  const momentos = (Array.isArray(l.momentos) ? l.momentos : []).map((m, i) => {
    const ctx = `momento ${m.ordem ?? i + 1}`;
    exigir(Number.isInteger(m.ordem) && m.ordem >= 1 && !ordens.has(m.ordem), `${onde}: ${ctx}: "ordem" ausente ou repetida`);
    ordens.add(m.ordem);
    exigir(typeof m.descricao === 'string' && m.descricao.length >= 10, `${onde}: ${ctx}: sem descrição`);
    exigir(!m.principio || PRINCIPIOS.some((p) => p.id === m.principio), `${onde}: ${ctx}: princípio desconhecido ${m.principio}`);
    const temInicio = m.inicio_seg != null, temFim = m.fim_seg != null;
    if (temInicio) exigir(Number.isInteger(m.inicio_seg) && m.inicio_seg >= 0, `${onde}: ${ctx}: inicio_seg inválido`);
    if (temFim) exigir(temInicio && Number.isInteger(m.fim_seg) && m.fim_seg > m.inicio_seg, `${onde}: ${ctx}: inicio_seg tem de ser menor que fim_seg`);
    if (temFim && l.video?.duracao_seg) exigir(m.fim_seg <= l.video.duracao_seg, `${onde}: ${ctx}: fim_seg depois do fim do vídeo (${l.video.duracao_seg} s)`);
    exigir(temInicio || m.tempo_a_confirmar === true, `${onde}: ${ctx}: sem inicio_seg e sem "tempo_a_confirmar": true (nunca inventar tempo)`);
    const tempoAConfirmar = !temInicio || m.tempo_a_confirmar === true || m.tempo_tipo === 'janela_capitulo_automatico';
    let tecnica_id = null;
    if (m.tecnica_id) tecnica_id = idTecnica(m.tecnica_id, ctx);
    else exigir(!!m.tecnica_proposta, `${onde}: ${ctx}: sem tecnica_id e sem tecnica_proposta`);
    if (tecnica_id && mapa.has(tecnica_id)) {
      if (!lutasPorTecnica.has(tecnica_id)) lutasPorTecnica.set(tecnica_id, []);
      lutasPorTecnica.get(tecnica_id).push({ luta: id, momento: m.ordem });
    }
    return {
      ordem: m.ordem,
      ...(temInicio ? { inicio_seg: m.inicio_seg } : {}),
      ...(temFim ? { fim_seg: m.fim_seg } : {}),
      tempo_a_confirmar: tempoAConfirmar,
      tecnica_id,
      ...(!tecnica_id ? { tecnica_proposta: m.tecnica_proposta } : {}),
      principio: m.principio ?? null,
      descricao: m.descricao,
    };
  });
  const cadeias = (l.cadeias ?? []).map((c, i) => ({
    descricao: c.descricao,
    ids: [...new Set((c.ids ?? []).map((tid) => idTecnica(tid, `cadeia ${i + 1}`)))],
  }));
  lutasPublicadas.push({
    id,
    evento: l.evento,
    ano: l.ano,
    ...(l.modalidade ? { modalidade: l.modalidade } : {}),
    atletas: (l.atletas ?? []).map((a) => ({ nome: a.nome, ...(a.equipe ? { equipe: a.equipe } : {}), ...(a.papel ? { papel: a.papel } : {}) })),
    resultado: { vencedor: l.resultado?.vencedor, metodo: l.resultado?.metodo, ...(l.resultado?.observacao ? { observacao: l.resultado.observacao } : {}) },
    video: { youtube_id: l.video?.youtube_id },
    momentos,
    cadeias,
    licoes: l.licoes ?? [],
  });
}

// ---------- saída ----------
/** Quiz aprovado da ficha: substitui as perguntas geradas por template. */
function perguntasAprovadas(q) {
  return q.perguntas.map((p) => {
    exigir(p.alternativas?.length === 4 && p.explicacoes?.length === 4 && p.correta >= 0 && p.correta < 4, `${q.id_tecnica}: pergunta ${p.id} fora do formato`);
    return { id: p.id, tipo: p.tipo, enunciado: p.enunciado, alternativas: p.alternativas, correta: p.correta, explicacao: p.explicacoes[p.correta], explicacoes: p.explicacoes,
      ...('youtube_id' in p ? { youtube_id: p.youtube_id } : {}),
      ...('timestamp_seg' in p ? { timestamp_seg: p.timestamp_seg } : {}),
    };
  });
}

const provaCega = lerJson('videos/prova-cega.json', {});
let foraDaProva = 0;
const aulas = lerJson('videos/aulas.json', {});
const extras = lerJson('videos/alternativas.json', {});
const valido = v => /^[a-zA-Z0-9_-]{11}$/.test(v.youtube_id) && Number.isSafeInteger(v.inicio_seg) &&
  Number.isSafeInteger(v.fim_seg) && v.inicio_seg>=0 && v.inicio_seg<v.fim_seg && v.fim_seg-v.inicio_seg<=30;
const janela = x => ({id:'aula-'+x.inicio_seg,curado:true,inicio_seg:x.inicio_seg,fim_seg:x.fim_seg});
function videoPublicado({youtube_id, idioma, ...outros}, id) {
  const {fonte,legado,conferido,...resto}=outros;
  const a=analises[youtube_id];
  const recortes=a?.status==='aprovado' ? a.trechos.filter(x=>x.tecnica_id===id && valido({...x,youtube_id}) &&
    !erroEvidencia({youtube_id,timestamp_seg:x.inicio_seg},id,analises)).map(janela) : [];
  return {youtube_id, idioma, ...resto, ...(recortes.length ? {recortes} : {})};
}
const saidaTecnicas = tecnicas.map((t) => {
  const quiz = QUIZ_APROVADO.get(t.id);
  let perguntas = quiz ? perguntasAprovadas(quiz) : gerarPerguntas(t);
  // A sessão principal pode manter uma pergunta contestada: `mantida` na pergunta, com o motivo.
  const fora = suspensas(t.id, perguntas, provaCega, new Set(quiz?.perguntas.filter((p) => p.mantida).map((p) => p.id)));
  foraDaProva += fora.size;
  perguntas = perguntas.filter((p) => !fora.has(p.id));
  const registro = {
    id: t.id,
    nome: t.nome,
    bloco: t.bloco,
    nivel: t.nivel,
    modalidade: t.modalidade,
    obrigatoria: t.obrigatoria,
    posicao_partida: t.posicao_partida,
    posicao_chegada: t.posicao_chegada,
    objetivo_tipo: t.objetivo_tipo,
    objetivo: t.objetivo,
    prerequisito: t.prerequisito,
    passos: t.passos,
    pontos_atencao: t.pontos_atencao,
    erro_comum: t.erro_comum,
    principios: t.principios.map((id, i) => ({ id, principal: i === 0 })),
    reacao_parceiro: t.reacao_parceiro,
    continuacao: t.continuacao,
    conexoes: [...conexoes.get(t.id)].sort(),
    ...(LIGACOES ? {
      ligacoes: ligacoesPublicadas.get(t.id),
      // O plano pessoal só sugere relações diretas, sem pendência em qualquer sentido.
      sugestoesJogo: ligacoesPublicadas.get(t.id)
        .filter(({ id, tipo }) => ['continuacao', 'defesa', 'variacao'].includes(tipo) &&
          !LIGACOES[t.id]?.some?.(l => l?.id === id && l.revisao_professor) &&
          !LIGACOES[id]?.some?.(l => l?.id === t.id && l.revisao_professor))
        .map(l => l.id),
    } : {}),
    // fonte e legado são rastreio de data/ e não vão para o app (ADR 005).
    videos: t.videos.map(v => videoPublicado(v,t.id)),
    ...(lutasPorTecnica.has(t.id) ? { lutas: lutasPorTecnica.get(t.id) } : {}),
    seguranca: t.seguranca ?? SEGURANCA[t.objetivo_tipo] ?? null,
    ...(quiz?.ancora_memoria ? { ancora_memoria: quiz.ancora_memoria } : {}),
    ...(quiz?.dica_drill ? { dica_drill: quiz.dica_drill } : {}),
    perguntas,
  };

  // validação da ficha
  exigir(OBJETIVOS[t.objetivo_tipo], `${t.id}: objetivo_tipo inválido ${t.objetivo_tipo}`);
  const fase = bloco(t.bloco).fase;
  exigir(t.nivel >= NIVEIS_FASE[fase][0] && t.nivel <= NIVEIS_FASE[fase][1], `${t.id}: nível ${t.nivel} fora da fase ${fase}`);
  exigir(MODALIDADES.some((m) => m.id === t.modalidade), `${t.id}: modalidade inválida`);
  if (fase !== 'exame') exigir(registro.conexoes.some((c) => bloco(mapa.get(c).bloco).fase === 'exame'), `${t.id}: sem ligação com a base do exame`);
  exigir(t.passos.length >= 3 && t.passos.length <= 5, `${t.id}: ${t.passos.length} passos`);
  exigir(t.pontos_atencao.length >= 2 && t.pontos_atencao.length <= 4, `${t.id}: ${t.pontos_atencao.length} pontos`);
  exigir(t.principios.length >= 1 && t.principios.length <= 3, `${t.id}: princípios`);
  t.principios.forEach((p) => exigir(pnome(p), `${t.id}: princípio desconhecido ${p}`));
  exigir(t.videos.length >= 1, `${t.id}: sem vídeo`);
  exigir(registro.conexoes.length >= 1, `${t.id}: sem conexão`);
  for (const {youtube_id} of t.videos) {
    if (conhecidos[youtube_id]?.tecnicas.some(x => x.id === t.id)) continue;
    const aprovado = analises[youtube_id]?.trechos?.some(x => x &&
      !erroEvidencia({youtube_id, timestamp_seg:x.inicio_seg}, t.id, analises));
    // Decisão do dono, 28/12/2026: na expansão, o vídeo entra com canal e título conferidos, e a curadoria marca o trecho depois.
    const c = bloco(t.bloco)?.fase === 'repertorio' && t.videos.find((v) => v.youtube_id === youtube_id).conferido;
    exigir(aprovado || (c && RE_DATA.test(c.em ?? '') && [c.titulo, c.canal].every((x) => typeof x === 'string' && x.trim())),
      localFicha(t) + ': vídeo novo sem trecho aprovado nem canal e título conferidos: ' + youtube_id);
  }
  for (const [i, p] of perguntas.entries()) {
    const onde = `${localFicha(t)}: pergunta ${p.id ?? i + 1}`;
    if ('youtube_id' in p) {
      exigir(t.videos.some(v => v.youtube_id === p.youtube_id), `${onde}: vídeo ${p.youtube_id} fora da ficha após ajustes`);
    }
    const erro = erroEvidencia(p, t.id, analises);
    if (erro) erros.push(`${onde}: ${erro}`);
    // Nunca aceitar intervalos derivados vindos diretamente de um rascunho.
    delete p.revisoes_video;
    const revisoes = revisoesVideo(p, t, analises, i);
    if (revisoes.length) p.revisoes_video = revisoes;
  }
  erros.push(...errosRevisoes(t, perguntas, analises));
  aplicarQuizAutomatico(t,perguntas,analises,quizAuto);
  if (extras[t.id]?.length) {
    const ativos = new Set(t.videos.map(v=>v.youtube_id));
    registro.fontesExtras = extras[t.id].map(v=>{
      if(v.substitui) exigir(ativos.delete(v.substitui),t.id+' substituição sem origem');
      exigir(valido(v) && !ativos.has(v.youtube_id) && ativos.size<2,t.id+' alternativa inválida');
      ativos.add(v.youtube_id);
      return {youtube_id:v.youtube_id, idioma:v.idioma, ...(v.substitui ? {substitui:v.substitui} : {}), recortes:[janela(v)]};
    });
  }
  const gerais = perguntas.filter(perguntaGeral);
  exigir(gerais.length >= 5, `${localFicha(t)}: precisa de 5 perguntas independentes de vídeo, encontradas ${gerais.length}`);
  exigir(!t.continuacao || mapa.has(t.continuacao), `${t.id}: continuação inexistente ${t.continuacao}`);
  for (const s of [...t.passos, ...t.pontos_atencao, t.erro_comum, t.prerequisito, t.objetivo]) {
    if (s.length < 8) avisos.push(`${t.id}: texto curto “${s}”`);
  }
  return registro;
});

// ---------- novidades ("Mudou no tatame", item 15 do conselho) ----------
// [{ data, tecnica_id, tipo, resumo }], da mais recente para a mais antiga, só os últimos 60 dias (contando o dia da mais recente).
// Os 60 dias contam a partir da novidade mais recente (e não do relógio), para o gerador ser reprodutível;
// o app ainda pode filtrar pela data de hoje.
// Fontes: técnicas com aprovado_em (nova, ou tipo_novidade "variacao"), ajustes (ajuste, ou tipo_novidade),
// redirecionamentos (uniao, na técnica que fica) e quiz aprovado (ajuste; não repete técnica nova do mesmo dia).
// Sem "resumo", o padrão vem do motivo (sem o prefixo "agente n.n:", sem parênteses, até o primeiro ";").
const TIPOS_NOVIDADE = ['ajuste', 'variacao', 'nova', 'uniao'];
const JANELA_NOVIDADES_DIAS = 60;
const MAX_RESUMO = 160;
function resumoPadrao(motivo) {
  const s = String(motivo ?? '').replace(/^[^:]{1,40}\s\d+(\.\d+)*:\s*/, '').replace(/\s*\([^)]*\)/g, '').split(';')[0].trim();
  return s ? s[0].toUpperCase() + s.slice(1).replace(/[.\s]+$/, '') + '.' : '';
}
const novidades = [];
{
  const nova = (onde, data, tecnica_id, tipo, resumo) => {
    exigir(RE_DATA.test(data ?? ''), `${onde}: data de aprovação ausente ou inválida (AAAA-MM-DD)`);
    exigir(TIPOS_NOVIDADE.includes(tipo), `${onde}: tipo_novidade inválido "${tipo}" (use ${TIPOS_NOVIDADE.join(', ')})`);
    exigir(!!resumo, `${onde}: sem "resumo" nem "motivo" para a novidade`);
    exigir(!resumo || resumo.length <= MAX_RESUMO, `${onde}: resumo com ${resumo?.length} caracteres (máximo ${MAX_RESUMO})`);
    if (mapa.has(tecnica_id)) novidades.push({ data, tecnica_id, tipo, resumo });
  };
  for (const { arquivo, dados: n } of ARQUIVOS_TECNICAS) {
    if (n.aprovado_em && mapa.has(n.id)) nova(`data/tecnicas/${arquivo}`, n.aprovado_em, n.id, n.tipo_novidade ?? 'nova', n.resumo ?? `Técnica nova na base: ${mapa.get(n.id).nome}.`);
  }
  for (const [id, a] of Object.entries(AJUSTES)) nova(`data/ajustes.json: ${id}`, a.aprovado_em, id, a.tipo_novidade ?? 'ajuste', a.resumo ?? resumoPadrao(a.motivo));
  for (const r of LISTA_REDIRECIONADOS) nova(`ids_redirecionados.json: ${r.id_antigo}`, r.data, r.id_atual, 'uniao', r.resumo ?? resumoPadrao(r.motivo));
  const novasNoDia = new Set(novidades.filter((x) => x.tipo === 'nova').map((x) => `${x.data}|${x.tecnica_id}`));
  for (const [id, q] of QUIZ_APROVADO) {
    if (!q.aprovado_em || novasNoDia.has(`${q.aprovado_em}|${id}`)) continue;
    nova(`quiz de ${id}`, q.aprovado_em, id, 'ajuste', q.resumo ?? 'Quiz novo, com a explicação de cada alternativa.');
  }
}
const ORDEM_TIPO_NOVIDADE = { nova: 0, variacao: 1, uniao: 2, ajuste: 3 };
novidades.sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : 0) || ORDEM_TIPO_NOVIDADE[a.tipo] - ORDEM_TIPO_NOVIDADE[b.tipo] || porId({ id: a.tecnica_id }, { id: b.tecnica_id }));
const limiteNovidades = novidades.length ? new Date(Date.parse(novidades[0].data) - JANELA_NOVIDADES_DIAS * 864e5).toISOString().slice(0, 10) : '';
const novidadesPublicadas = novidades.filter((x) => x.data > limiteNovidades);

// A meta por bloco é referência (a base cresce e técnicas podem ser unidas): diferença vira aviso.
const nExame = saidaTecnicas.filter((t) => bloco(t.bloco).fase === 'exame').length;
if (nExame !== 200) avisos.push(`exame com ${nExame} técnicas (roteiro original: 200; diferença vem de data/)`);
for (const b of BLOCOS) {
  const n = saidaTecnicas.filter((t) => t.bloco === b.id).length;
  if (n !== b.meta) avisos.push(`bloco ${b.nome}: ${n} (meta original ${b.meta})`);
}
for (const id of [...QUIZ_APROVADO.keys(), ...Object.keys(AJUSTES)]) exigir(mapa.has(id), `data/: técnica inexistente ${id}`);
for (const [antigo, novo] of Object.entries(REDIRECIONADOS)) exigir(mapa.has(novo) && !mapa.has(antigo), `redirecionamento ${antigo} → ${novo} inválido`);
exigir(new Set(saidaTecnicas.map((t) => t.id)).size === saidaTecnicas.length, 'ids repetidos');
const obrig = saidaTecnicas.filter((t) => t.obrigatoria).map((t) => t.nome);
exigir(obrig.length === 6, `obrigatórias: ${obrig.join(', ')}`);

// Trilhas
const trilhas = {
  sequencia: trilhasSeqFonte,
  principio: PRINCIPIOS.map((p) => ({
    id: `pri-${p.id}`, tipo: 'principio', nome: p.nome, descricao: p.descricao,
    ids: saidaTecnicas
      .filter((t) => t.principios.some((x) => x.id === p.id))
      .sort((a, b) => a.nivel - b.nivel || a.bloco - b.bloco || a.id.localeCompare(b.id))
      .map((t) => t.id),
  })),
  bloco: BLOCOS.map((b) => ({
    id: `blo-${b.id}`, tipo: 'bloco', fase: b.fase, nome: `${b.id}. ${b.nome}`,
    descricao: b.fase === 'exame' ? `Todas as técnicas do bloco ${b.nome} do exame, do básico ao avançado.` : `Fase de ${b.fase === 'repertorio' ? 'repertório' : 'evolução'}: ${b.nome}, cada técnica ligada à base do exame.`,
    ids: saidaTecnicas.filter((t) => t.bloco === b.id).sort((a, c) => a.nivel - c.nivel || a.id.localeCompare(c.id)).map((t) => t.id),
  })),
};

// Mantemos ids na ordem histórica para os índices já salvos. A ordem de estudo
// é uma partição em percursos. Só extensões nas pontas, sem ciclos ou repetições.
function percursosDaTrilha(ids) {
  const grupos = new Map(ids.map(id => [id, [id]]));
  const pares = [];
  const ordem = ['continuacao', 'defesa', 'variacao', 'vizinho'];
  for (const de of ids) {
    const t = mapa.get(de);
    for (const { id: para, tipo } of ligacoesPublicadas.get(de)) {
      if (!grupos.has(para) || !conexoes.get(de).has(para) || !ordem.includes(tipo)) continue;
      if (LIGACOES?.[de]?.some?.(l => l?.id === para && l.revisao_professor) ||
          LIGACOES?.[para]?.some?.(l => l?.id === de && l.revisao_professor)) continue;
      const salto = mapa.get(para).nivel - t.nivel;
      if (salto < 0 || salto > 1) continue;
      pares.push({ de, para, prioridade: ordem.indexOf(tipo), salto });
    }
  }
  pares.sort((a,b) => a.prioridade - b.prioridade || a.salto - b.salto);
  for (const { de, para } of pares) {
    const a = grupos.get(de), b = grupos.get(para);
    if (a === b || a.at(-1) !== de || b[0] !== para || a.length + b.length > 6) continue;
    const percurso = [...a, ...b];
    const modalidades = new Set(percurso.map(id => mapa.get(id).modalidade));
    if (modalidades.has('gi') && modalidades.has('nogi')) continue;
    for (const id of percurso) grupos.set(id, percurso);
  }
  const percursos = [...new Set(grupos.values())];
  return percursos.filter(p => p.length > 1).concat(percursos.filter(p => p.length === 1));
}
for (const tr of [...trilhas.principio, ...trilhas.bloco]) {
  tr.percursos = percursosDaTrilha(tr.ids);
}

// ---------- posições (item 17): data/posicoes.json → public/data/posicoes.json ----------
// Catálogo fechado de posições. Todo texto de posição da base precisa cair em exatamente uma posição.
let posicoesPublicadas = null;
const arqPosicoes = join(dirData, 'posicoes.json');
if (existsSync(arqPosicoes)) {
  const cat = JSON.parse(readFileSync(arqPosicoes, 'utf8'));
  const porIdPos = new Map(cat.posicoes.map((p) => [p.id, p]));
  exigir(porIdPos.size === cat.posicoes.length, 'posicoes.json: ids de posição repetidos');
  for (const p of cat.posicoes) {
    if (p.par) exigir(porIdPos.get(p.par)?.par === p.id, `posicoes.json: par de ${p.id} (${p.par}) não é recíproco`);
    exigir(['em-pe', 'guarda', 'passagem', 'controle', 'costas', 'finalizacao', 'individual'].includes(p.faixa_mapa), `posicoes.json: faixa_mapa inválida em ${p.id}`);
  }
  for (const [texto, id] of Object.entries(cat.textos)) exigir(porIdPos.has(id), `posicoes.json: texto "${texto}" aponta para posição inexistente ${id}`);
  for (const t of saidaTecnicas) {
    for (const texto of [t.posicao_partida, t.posicao_chegada]) exigir(cat.textos[texto], `${t.id}: posição "${texto}" fora do catálogo data/posicoes.json`);
  }
  posicoesPublicadas = {
    posicoes: cat.posicoes.map(({ id, nome, lado, par, faixa_mapa, especial }) => ({ id, nome, lado, par: par ?? null, faixa_mapa, ...(especial ? { especial: true } : {}) })),
    textos: cat.textos,
  };
}

// Apelidos usados no tatame e em aulas estrangeiras. Servem só à busca e à ficha; nunca mudam o nome.
const glossario = lerJson('glossario.json', { posicoes: [], tecnicas: {} });
const apelido = s => typeof s === 'string' && s === s.trim() && s.length >= 2 && s.length <= 60;
const listaApelidos = l => Array.isArray(l) && l.length && l.every(apelido) && new Set(l.map(s => s.toLowerCase())).size === l.length;
for (const [id, l] of Object.entries(glossario.tecnicas)) {
  const t = saidaTecnicas.find(t => t.id === id);
  if (!t || !listaApelidos(l)) erros.push(`Glossário: apelidos inválidos em ${id}`);
  else t.apelidos = l;
}
for (const p of glossario.posicoes) if (!apelido(p.nome) || !listaApelidos(p.sinonimos)) erros.push(`Glossário: posição inválida ${p.nome}`);

// Guias de leitura não participam de sorteios, revisões e cálculos do exame.
const guias = lerJson('guias.json', []);
const codigos = new Set([...saidaTecnicas.map(t => t.id), ...Object.keys(REDIRECIONADOS)]);
const nomesGuias = new Set(saidaTecnicas.map(t => t.nome.toLowerCase()));
const textoGuia = s => typeof s === 'string' && s.trim().length >= 3 && s.length <= 320;
for (const g of guias) {
  if (!/^[A-Z]{2}\d{2}$/.test(g.id) || codigos.has(g.id) ||
      ![g.nome, g.posicao_partida, g.posicao_chegada, g.cuidado, g.grupo].every(textoGuia) ||
      nomesGuias.has(g.nome.toLowerCase()) || !Array.isArray(g.passos) || g.passos.length !== 3 ||
      !g.passos.every(textoGuia) || new Set(g.passos).size !== 3 ||
      Object.keys(g).some(k => !['id','nome','grupo','posicao_partida','posicao_chegada','passos','cuidado','tecnica_id','defende','revisao_professor'].includes(k))) {
    erros.push('Guia inválido ou duplicado ' + g.id);
  }
  // Técnica da base mais próxima do guia (opcional). Só entra quando a relação é clara.
  if ('tecnica_id' in g && !saidaTecnicas.some(t => t.id === g.tecnica_id)) erros.push(`Guia ${g.id}: tecnica_id inexistente ${g.tecnica_id}`);
  // Ataques que o guia ensina a defender (opcional). O app usa quando não há técnica de defesa ligada.
  if ('defende' in g && (!Array.isArray(g.defende) || !g.defende.length || new Set(g.defende).size !== g.defende.length ||
      !g.defende.every(id => saidaTecnicas.some(t => t.id === id)))) erros.push(`Guia ${g.id}: defende inválido`);
  if ('revisao_professor' in g && g.revisao_professor !== true) erros.push(`Guia ${g.id}: revisao_professor só aceita true`);
  const aula=aulas[g.id];
  if(aula) {
    exigir(aula.videos.length>0 && aula.videos.length<=2 && aula.videos.every(valido) &&
      new Set(aula.videos.map(v=>v.youtube_id)).size===aula.videos.length, g.id+' vídeos inválidos');
    exigir(aula.perguntas.length===5+aula.videos.length &&
      aula.perguntas.filter(perguntaGeral).length===5 && aula.videos.every(v=>aula.perguntas.some(p=>
        p.youtube_id===v.youtube_id && p.timestamp_seg===v.inicio_seg)),g.id+' quiz sem trecho');
    for (const p of aula.perguntas) exigir(textoGuia(p.enunciado) && Number.isInteger(p.correta) &&
      p.correta>=0 && p.correta<4 && [p.alternativas,p.explicacoes].every(arr=>
        arr.length===4 && arr.every(textoGuia) && new Set(arr).size===4),g.id+' pergunta inválida');
    g.aula=aula;
  }
  codigos.add(g.id);
  nomesGuias.add(String(g.nome).toLowerCase());
}

if (avisos.length) console.warn(`Avisos (${avisos.length}):\n  ` + avisos.join('\n  '));
if (avisosOrg.length) console.warn(`Organização – avisos (${avisosOrg.length}):\n  ` + avisosOrg.join('\n  '));
// A oficina guarda poses experimentais. Publicar só o subconjunto usado por
// sequências conferidas, sem metadados do editor, fotos ou fontes privadas.
const bonecos={poses:{},sequencias:[],consertos:[],pesos:[]}, porBloco=BLOCOS.map(({id})=>({bloco:id,poses:{},sequencias:[]})), comBoneco=[];
let atlas={posicoes:{},poses:{}};
try {
  // As poses montadas saem das receitas (posicoes.json e movimentos.json) por tools/boneco/montar.mjs.
  const acervo=lerJson('boneco/acervo.json',bonecos),montadas=lerJson('boneco/montadas.json',null);
  if(montadas){
    if(montadas.assinatura!==assinaturaBonecos())throw Error('Boneco · as receitas mudaram: rode node tools/boneco/montar.mjs');
    const poses=posesMontadas(montadas);
    Object.assign(acervo.poses,poses);
    acervo.sequencias.push(...sequenciasBonecos());
    atlas=gerarAtlas(poses,posicoesPublicadas?.posicoes??[]);
  }
  const banco=validarAcervo(acervo,saidaTecnicas,posicoesPublicadas?.posicoes??[]);
  // Os jogos usam só as sequências conferidas em duas fontes (bonecos.json). As fichas leem o arquivo do seu bloco.
  // Exercício individual fica só na ficha: os jogos perguntam sobre os dois corpos.
  const publicar=pose=>{
    const {posicao,vista,ordem,voce,parceiro}=banco.poses[pose];
    const corpo=({quadril,angulos,pe,frente})=>({quadril,pe,...(frente?{frente}:{}),angulos:Object.fromEntries(
      ['rumo','giro','tronco','cabeca','braco_e','braco_d','perna_e','perna_d'].map(k=>[k,angulos[k]]))});
    bonecos.poses[pose]={posicao,vista,ordem,voce:corpo(voce),parceiro:corpo(parceiro)};
  };
  const focos=lerJson('boneco/focos.json',{});
  for(const s of banco.sequencias.filter(x=>x.estado==='validado')){
    const doBloco=porBloco.find(b=>b.bloco===saidaTecnicas.find(t=>t.id===s.tecnica_id).bloco);
    const nosJogos=s.origem!=='ficha'&&![...s.quadros,...s.erro.quadros].some(q=>banco.poses[q.pose].sozinho);
    const extrair=seq=>seq.quadros.map(({pose,passo,destaque})=>{
      if(nosJogos)publicar(pose);
      doBloco.poses[pose]=compactar(banco.poses[pose]);
      return {pose,passo,...(destaque?{destaque}:{})};
    });
    const sequencia={tecnica_id:s.tecnica_id,...(s.camera?{camera:s.camera}:{}),quadros:extrair(s),erro:{fim:s.erro.fim,quadros:extrair(s.erro)}};
    comBoneco.push(s.tecnica_id);
    const detalhes=focos[s.tecnica_id];
    if(detalhes && detalhes.length!==s.quadros.length+s.erro.quadros.length)throw Error('Detalhes incompletos em '+s.tecnica_id);
    doBloco.sequencias.push({...sequencia,...(s.origem==='ficha'?{origem:'ficha'}:{}),...(detalhes?{detalhes}:{})});
    if(nosJogos)bonecos.sequencias.push(sequencia);
  }
  // Técnica de volta a rascunho leva junto os exercícios dela.
  const consertos=lerJson('boneco/consertos.json',[]);
  validarConsertos(consertos,banco,saidaTecnicas);
  bonecos.consertos=consertos.filter(x=>bonecos.sequencias.some(s=>s.tecnica_id===x.tecnica_id));
  for(const b of porBloco)for(const s of b.sequencias)if(bonecos.consertos.some(x=>x.tecnica_id===s.tecnica_id))s.conserta=true;
  bonecos.pesos=validarPesos(lerJson('boneco/pesos.json',[]),banco,saidaTecnicas)
    .filter(x=>bonecos.sequencias.some(s=>s.tecnica_id===x.tecnica_id)).map(({fontes,...x})=>x);
  bonecos.antes=opcoesProntas(bonecos);
} catch(e){erros.push(e.message);}
if (erros.length) {
  console.error(`ERROS (${erros.length}):\n  ` + erros.join('\n  '));
  process.exit(1);
}

// versao = hash do conteúdo: gerar duas vezes sem mudança dá o mesmo arquivo.
const conteudo = { tecnicasComBoneco: comBoneco, blocos: BLOCOS.map(({ id, nome, fase }) => ({ id, nome, fase })), fases: FASES, modalidades: MODALIDADES, principios: PRINCIPIOS, redirecionados: REDIRECIONADOS, tecnicas: saidaTecnicas,
  sinonimosPosicoes: glossario.posicoes,
  // A marca de revisão é interna, como nas ligações: não vai para o app.
  guias: guias.map(({ revisao_professor, ...g }) => g) };
const versao = createHash('sha1').update(JSON.stringify([conteudo, trilhas])).digest('hex').slice(0, 10);
if (process.argv.includes('--verificar')) {
  console.log(`OK (só verificação, nada foi escrito): ${saidaTecnicas.length} técnicas, ${lutasPublicadas.length} lutas, ${novidadesPublicadas.length} novidades, versão ${versao}.`);
  process.exit(0);
}
mkdirSync(saida, { recursive: true });
writeFileSync(join(saida, 'tecnicas.json'), JSON.stringify({ versao, ...conteudo }));
// Catálogo compacto para o navegador. A versão completa continua disponível
// para auditoria, curadoria e clientes anteriores. Não há segunda fonte de autoria.
const pacotes = Array.from({ length: Math.ceil(BLOCOS.length / 3) }, () => ({}));
const fichas = saidaTecnicas.map(({ perguntas, ...t }) => {
  const pacote = Math.floor(BLOCOS.indexOf(bloco(t.bloco)) / 3);
  pacotes[pacote][t.id] = perguntas;
  return { ...t, pacote };
});
writeFileSync(join(saida, 'bonecos.json'), JSON.stringify(bonecos));
for (const { bloco, ...b } of porBloco) writeFileSync(join(saida, `bonecos-${String(bloco).padStart(2, '0')}.json`), JSON.stringify(b));
writeFileSync(join(saida, 'atlas.json'), JSON.stringify(atlas));
writeFileSync(join(saida, 'biblioteca.json'), JSON.stringify({ versao, ...conteudo, tecnicas: fichas }));
pacotes.forEach((perguntas, i) => writeFileSync(join(saida, 'quiz-' + i + '.json'), JSON.stringify({ versao, perguntas })));
writeFileSync(join(saida, 'trilhas.json'), JSON.stringify(trilhas));
writeFileSync(join(saida, 'lutas.json'), JSON.stringify(lutasPublicadas));
writeFileSync(join(saida, 'novidades.json'), JSON.stringify(novidadesPublicadas));
if (posicoesPublicadas) writeFileSync(join(saida, 'posicoes.json'), JSON.stringify(posicoesPublicadas));

const nPerg = saidaTecnicas.reduce((s, t) => s + t.perguntas.length, 0);
const nVideos = new Set(saidaTecnicas.flatMap((t) => t.videos.map((v) => v.youtube_id))).size;
const nRev = saidaTecnicas.filter((t) => t.videos.every((v) => v.revisao)).length;
console.log(`OK: ${saidaTecnicas.length} técnicas, ${nPerg} perguntas, ${nVideos} vídeos distintos (${nRev} técnicas só com vídeo de revisão), ${Object.values(trilhas).flat().length} trilhas, ${lutasPublicadas.length} lutas (${lutasPorTecnica.size} técnicas citadas), ${novidadesPublicadas.length} novidades.${foraDaProva ? ` ${foraDaProva} perguntas fora do app pela prova cega: revisar.` : ''}`);
