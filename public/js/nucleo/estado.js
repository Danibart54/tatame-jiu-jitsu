import { abrirChaves, juntarChaves } from './chaves.js';
import { LIMITE_NUVEM } from './pacote.js';
import { melhorDomino, normalizarDomino } from '../jogos/domino.js';
import { acompanhar, normalizarCaderno } from '../regras/caderno.js';
import { juntarAlem, normalizarAlem } from '../regras/alem.js';
import { normalizarSimulados } from '../regras/simulado.js';
import { marcosDominio } from '../regras/faixas.js';
import { marcosJogo } from '../regras/conquistas-jogo.js';
import { FAIXAS, POSICOES_FINAL, normalizarRolas } from '../regras/rolas.js';
export { FAIXAS, POSICOES_FINAL };
// Progresso do aluno: estado, regras (revisão espaçada, sequências, metas,
// conquistas) e estatísticas derivadas. Tudo salvo localmente.
import { base, guiasDefesa, tecnica, nomeBloco, tecnicasDaFase } from './dados.js';
import { limparArquivo, limparEstado } from './limpar.js';
import { CONFIRMAR, descansa, DESCANSO, feita as passouNoQuiz, REFAZER } from '../regras/descanso.js';
import { hoje, somarDias, inicioSemana, paraChave, diferencaDias, rodizioDiario } from './datas.js';

// v1 → v2 (ADR 006): análises de anos encerrados viram resumo em `analisesArquivadas`; o detalhe vai para o arquivo anual.
export const VERSAO_ESTADO = 2;
export const TAMANHOS_SEQUENCIA = [3, 5, 7];
export const SEQUENCIAS_PARA_SUBIR = 5; // sequências completas em cada nível para subir
export const APROVACAO = 4; // acertos em 5
export const META_EXAME = 0.85;

function estadoInicial() {
  return {
    versao: VERSAO_ESTADO,
    criadoEm: new Date().toISOString(),
    atualizadoEm: null,
    // metaMobilidade só conta a partir de mobilidadeDesde, para não mudar semanas antigas.
    config: { metaTreinos: 3, metaEstudos: 4, metaMobilidade: 1, mobilidadeDesde: inicioSemana(hoje()), tema: 'auto', foco: 'todas' },
    mobilidade: { nivel: 1, sessoes: [] },
    pausas: {}, // segunda-feira da semana → { motivo, ativa, editadoEm }; vale a edição mais recente
    excluidos: {}, // id → data da exclusão (para a sincronização não ressuscitar o que foi apagado)
    progresso: {},
    analises: [],
    sequencia: { nivel: 0, progresso: 0, completasNoNivel: 0, totalCompletas: 0 },
    treinos: [],
    simulacoes: [],
    planos: {},
    pesos: [],
    conquistas: {},
    videosCustom: {},
    trilhaAtual: null,
    // "Cena a cena" (antes, "Cadeia do parceiro"): partidas unidas pelo id entre aparelhos; recorde e elos fracos são derivados delas.
    cadeia: { partidas: [] },
    // Área Jogar: lutas de baralho (unidas pelo id), baralho escolhido (vale a edição mais recente) e o princípio de cada dia.
    jogos: { partidas: [], baralho: { ids: [], editadoEm: null }, principios: {}, consertos: {}, leitura: {}, simulados: [], domino: null },
    // Caderno da aula: [{ id, data, texto, tecnicaIds, treinoId?, criadoEm, editadoEm }].
    caderno: [],
    passaporte: [],
    // Além do tatame: como o corpo está e o hábito por dia, o hábito escolhido e os planos "se acontecer, eu faço".
    alem: { dias: {}, habito: null, planos: { lista: [], em: '' } },
    // Perfil declarado pelo aluno (Progresso → Ajustes); vale o editado por último.
    perfil: { faixa: '', estilo: '', guardas: [], editadoEm: null },
    // Técnicas que finalizaram/passaram o aluno e ainda não têm defesa ligada na base: id → vezes.
    defesasFaltando: {},
    // Vídeos que não tocaram embutidos: youtube_id → { data, vezes, tecnicaId, codigo, okEm? } (datas ISO).
    videosFalhos: {},
    // Trechos marcados pelo dono no player: youtube_id → [{ id, inicio_seg, fim_seg, tecnicaId, nota, editadoEm }].
    trechos: {},
    // "Mudou no tatame" já visto: "<tecnica_id>|<data>" → true.
    novidadesVistas: {},
    // v2: resumo das análises de anos encerrados: ano → resumo (ver fecharAnos). O detalhe fica no arquivo anual.
    analisesArquivadas: { anos: {}, tecnicas: {} },
  };
}

let estado = estadoInicial();
let armazenamento = null;
const ouvintes = new Set();

export const obter = () => estado;
export const aoConquistar = (fn) => ouvintes.add(fn);

export function iniciar(arm) {
  armazenamento = arm;
  const salvo = arm.carregar();
  // Antes de mudar o formato, guarda uma cópia do que estava salvo (só neste aparelho, fora da sincronização).
  if (salvo && typeof salvo === 'object' && (salvo.versao ?? 1) < VERSAO_ESTADO) {
    const chave = `tatame.progresso.backup.v${salvo.versao ?? 1}`;
    if (!arm.lerLocal?.(chave)) arm.gravarLocal?.(chave, { em: new Date().toISOString(), estado: salvo });
  }
  // A cópia de antes da migração fica 60 dias (depois disso o backup exportado e a nuvem bastam).
  const copiaV1 = arm.lerLocal?.('tatame.progresso.backup.v1');
  if (copiaV1?.em && Date.now() - new Date(copiaV1.em).getTime() > 60 * 86400000) arm.gravarLocal?.('tatame.progresso.backup.v1', null);
  estado = migrar(salvo) ?? estadoInicial();
}

/**
 * Migrações do formato salvo, uma por versão (v → v + 1). Rodam ao carregar, ao mesclar e ao importar.
 * Nunca apagam listas: só acrescentam campos ou mudam a forma.
 */
const MIGRACOES = {
  // v1 → v2: nasce o resumo das análises arquivadas (vazio). O fechamento dos anos é feito depois,
  // por fecharAnosEncerrados(), só quando o detalhe já está guardado neste aparelho.
  1: (e) => ({ ...e, versao: 2, analisesArquivadas: e.analisesArquivadas ?? { anos: {}, tecnicas: {} } }),
};

export function migrar(salvo) {
  if (!salvo || typeof salvo !== 'object' || Array.isArray(salvo)) return null;
  let e = salvo;
  // Número de versão estragado conta como o primeiro formato: as migrações só acrescentam.
  const versao = Number.isInteger(e.versao) && e.versao > 0 ? e.versao : 1;
  if (versao !== e.versao) e = { ...e, versao };
  for (let v = versao; v < VERSAO_ESTADO; v++) e = MIGRACOES[v](e);
  // Campos ausentes recebem o padrão.
  const ini = estadoInicial();
  salvo = limparEstado(e, ini);
  return {
    ...ini, ...salvo,
    progresso: comDescanso(salvo.progresso, salvo.analises),
    config: { ...ini.config, ...salvo.config },
    sequencia: { ...ini.sequencia, ...salvo.sequencia },
    mobilidade: { ...ini.mobilidade, ...salvo.mobilidade },
    pausas: normalizarPausas(salvo.pausas),
    cadeia: { ...ini.cadeia, ...salvo.cadeia, partidas: salvo.cadeia?.partidas ?? [] },
    jogos: normalizarJogos(salvo.jogos),
    passaporte: normalizarMarcos(salvo.passaporte),
    caderno: normalizarCaderno(salvo.caderno),
    alem: normalizarAlem(salvo.alem),
    excluidos: { ...salvo.excluidos },
    perfil: { ...ini.perfil, ...salvo.perfil, guardas: Array.isArray(salvo.perfil?.guardas) ? salvo.perfil.guardas : [] },
    defesasFaltando: { ...salvo.defesasFaltando },
    videosFalhos: { ...salvo.videosFalhos },
    trechos: normalizarTrechos(salvo.trechos),
    novidadesVistas: { ...salvo.novidadesVistas },
    analisesArquivadas: normalizarArquivadas(salvo.analisesArquivadas),
    analises: Array.isArray(salvo.analises) ? salvo.analises : [],
    simulacoes: Array.isArray(salvo.simulacoes) ? salvo.simulacoes.filter(simulacaoValida) : [],
    treinos: (salvo.treinos ?? []).map(normalizarTreino),
  };
}

/**
 * Quem passou na última vez descansa 30 dias. Traz para a regra de 01/01/2027 o que foi agendado em 1, 3 e 7 dias,
 * aqui ou em um aparelho com versão antiga. Repetir não muda nada, então os aparelhos não brigam.
 */
function comDescanso(progresso, analises) {
  const ultima = new Map();
  for (const a of Array.isArray(analises) ? analises : []) {
    const b = ultima.get(a.tecnicaId);
    if (!b || a.data > b.data || (a.data === b.data && (a.ts ?? 0) >= (b.ts ?? 0))) ultima.set(a.tecnicaId, a);
  }
  const r = {};
  for (const [id, p] of Object.entries(progresso ?? {})) {
    const a = ultima.get(id), passou = a && a.data === p.ultima ? a.aprovada === true : p.revisao?.etapa >= CONFIRMAR;
    if (p.dominada || !p.revisao || !passou || !/^\d{4}-\d\d-\d\d$/.test(p.ultima ?? '')) { r[id] = p; continue; }
    const volta = somarDias(p.ultima, DESCANSO);
    r[id] = p.revisao.etapa === CONFIRMAR && p.revisao.proxima === volta ? p : { ...p, revisao: { etapa: CONFIRMAR, proxima: volta } };
  }
  return r;
}

/** Trechos salvos: só listas por vídeo, cada item com id e início numérico (o resto é descartado sem erro). */
function normalizarTrechos(t) {
  const r = {};
  if (!t || typeof t !== 'object') return r;
  for (const [yid, lista] of Object.entries(t)) {
    const ok = (Array.isArray(lista) ? lista : []).filter((x) => x && x.id && Number.isFinite(x.inicio_seg));
    if (ok.length) r[yid] = ok;
  }
  return r;
}

/** Junta os trechos de dois aparelhos: união pelo id dentro de cada vídeo; vence o editado por último. */
function juntarTrechos(a = {}, b = {}, excluidos = {}) {
  const r = {};
  for (const yid of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const m = new Map();
    for (const x of [...(a[yid] ?? []), ...(b[yid] ?? [])]) {
      const y = m.get(x.id);
      if (!y || (x.editadoEm ?? '') >= (y.editadoEm ?? '')) m.set(x.id, x);
    }
    const lista = [...m.values()].filter((x) => !excluidos[x.id]).sort((x, y) => x.inicio_seg - y.inicio_seg);
    if (lista.length) r[yid] = lista;
  }
  return r;
}

/**
 * Treinos antigos tinham uma posição (tecnicaId) e um tipo (tipo).
 * Agora são listas: várias posições do dia (tecnicaIds) e vários tipos (tipos: aula, rola, drill).
 */
export function normalizarTreino(t) {
  const { tecnicaId, tipo, placar, rolas, ...resto } = t;
  const r = normalizarRolas(rolas);
  const p = normalizarPlacar(placar);
  return {
    ...resto,
    tecnicaIds: t.tecnicaIds ?? (tecnicaId ? [tecnicaId] : []),
    tipos: t.tipos ?? (tipo ? [tipo] : ['aula']),
    funcionouRola: t.funcionouRola ?? '',
    ...(p ? { placar: p } : {}),
    ...(r ? { rolas: r } : {}),
  };
}

// ---------- placar do rola ----------
/** Onde o rola começou. */
export const INICIOS_ROLA = { baixo: 'por baixo', cima: 'por cima', pe: 'em pé' };
/** Resultados do placar, na voz de quem fez (eu) e de quem sofreu (sofri). */
export const RESULTADOS_ROLA = {
  raspagem: { eu: 'Raspei', sofri: 'Fui raspado' },
  passagem: { eu: 'Passei', sofri: 'Passaram' },
  costas: { eu: 'Peguei as costas', sofri: 'Pegaram minhas costas' },
  montada: { eu: 'Montei', sofri: 'Me montaram' },
  finalizacao: { eu: 'Finalizei', sofri: 'Me finalizaram' },
  queda: { eu: 'Derrubei', sofri: 'Me derrubaram' },
};


// A posição é a informada por quem treinou. Uma mesma chave pode sair de vários lugares.
export function finalizacoes(treinos = estado.treinos) {
  const contar = (lado) => {
    const golpes = new Map(), posicoes = new Map();
    let total = 0;
    for (const t of treinos) {
      for (const x of t.placar?.[lado] ?? []) {
        if (x.resultado !== 'finalizacao') continue;
        total++;
        const id = tecnica(x.tecnicaId)?.id ?? '';
        golpes.set(id, (golpes.get(id) ?? 0) + 1);
        if (x.posicao) posicoes.set(x.posicao, (posicoes.get(x.posicao) ?? 0) + 1);
      }
    }
    const ordenar = (m) => [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    return { total, golpes: ordenar(golpes), posicoes: ordenar(posicoes) };
  };
  return { eu: contar('eu'), sofri: contar('sofri') };
}

/** Placar limpo: { inicio, eu: [{ resultado, tecnicaId? }], sofri: [...] } ou null quando está vazio. */
export function normalizarPlacar(p) {
  if (!p || typeof p !== 'object') return null;
  const lado = (l) => (Array.isArray(l) ? l : [])
    .filter((x) => x && Object.hasOwn(RESULTADOS_ROLA, x.resultado))
    .map(({ resultado, tecnicaId, posicao }) => ({
      resultado, ...(tecnicaId ? { tecnicaId } : {}),
      ...(resultado === 'finalizacao' && POSICOES_FINAL.includes(posicao) ? { posicao } : {}),
    }));
  const placar = { inicio: INICIOS_ROLA[p.inicio] ? p.inicio : '', eu: lado(p.eu), sofri: lado(p.sofri) };
  return placar.inicio || placar.eu.length || placar.sofri.length ? placar : null;
}

/** Defesas ligadas a uma técnica (ligações do tipo "defesa", publicadas na base). */
export function defesasDe(id) {
  const t = tecnica(id);
  return [...new Set((t?.ligacoes ?? []).filter((l) => l.tipo === 'defesa').map((l) => tecnica(l.id)?.id).filter(Boolean))];
}

/** Um golpe por linha, com as defesas já ligadas a ele na biblioteca. */
export function treinarDefesas(treinos = estado.treinos, data = hoje()) {
  const desde = somarDias(data,-29);
  const recentes = treinos.filter(t=>t.data >= desde && t.data <= data);
  const ultima = new Map();
  for (const t of recentes) for (const x of t.placar?.sofri ?? []) {
    const id = tecnica(x.tecnicaId)?.id;
    if (id && x.resultado === 'finalizacao' && t.data > (ultima.get(id) ?? '')) ultima.set(id,t.data);
  }
  return finalizacoes(recentes).sofri.golpes
    .filter(([id])=>id)
    .map(([id,vezes])=>({ id, vezes, defesas:defesasDe(id), ultima:ultima.get(id) }))
    .filter(g=>g.defesas.length)
    .sort((a,b)=>b.vezes-a.vezes || b.ultima.localeCompare(a.ultima))
    .slice(0,3);
}

/** Ids (com repetição) que entraram em `novo` e não estavam em `velho` (para não contar de novo ao editar). */
function tecnicasNovas(novo = [], velho = []) {
  const resto = new Map();
  for (const x of velho) if (x.tecnicaId) resto.set(x.tecnicaId, (resto.get(x.tecnicaId) ?? 0) + 1);
  const novas = [];
  for (const x of novo) {
    if (!x.tecnicaId) continue;
    if (resto.get(x.tecnicaId)) resto.set(x.tecnicaId, resto.get(x.tecnicaId) - 1);
    else novas.push(x.tecnicaId);
  }
  return novas;
}

const ouvintesSalvar = new Set();
/** Avisado a cada mudança feita neste aparelho (para atualizar o topo, por exemplo). */
export const aoSalvar = (fn) => ouvintesSalvar.add(fn);

function salvar() {
  estado.atualizadoEm = new Date().toISOString();
  armazenamento?.salvar(estado);
  verificarConquistas();
  ouvintesSalvar.forEach((fn) => fn());
}

// ---------- sincronização entre aparelhos ----------
const ouvintesMudanca = new Set();
/** Há algo registrado neste aparelho? */
export const temRegistros = () => idsRegistros(estado).length > 0;
/** Avisado quando o estado é trocado por dados vindos de outro aparelho. */
export const aoMudarDeFora = (fn) => ouvintesMudanca.add(fn);

/** Ids dos registros de um estado (análises, treinos, mobilidade, cadeia). */
const idsRegistros = (e) => [...e.analises, ...e.treinos, ...e.mobilidade.sessoes, ...e.cadeia.partidas, ...e.simulacoes, ...(e.jogos?.partidas ?? []), ...(e.caderno ?? []), ...(e.passaporte ?? [])].map((x) => x?.id).filter(Boolean);

/**
 * Importar um backup é "voltar àquele ponto" (decisão do dono, item 20): o lado com `importadoEm` mais
 * novo vence inteiro, sem mesclar, quando o outro lado é da mesma história (já teve algum registro que o
 * vencedor conhece, como registro ou como apagado) ou está vazio. Um aparelho que nunca sincronizou,
 * com registros que ninguém conhece, ainda é juntado normalmente (nada dele se perde no 1º login).
 */
export function venceImportacao(vence, perde) {
  const ids = idsRegistros(perde);
  if (!ids.length) return true;
  const conhecidos = new Set([...idsRegistros(vence), ...Object.keys(vence.excluidos ?? {})]);
  const arquivados = prefixos(Object.values(vence.analisesArquivadas?.anos ?? {}).map((r) => r.ids ?? '').join(''));
  return ids.some((id) => conhecidos.has(id) || arquivados.has(prefixoId(id)));
}

/**
 * Junta o progresso de dois aparelhos sem perder registros:
 * listas (análises, treinos, pesos, mobilidade) são unidas pelo id; o que foi
 * apagado em um lado é apagado no outro; nas demais partes vale o lado salvo por último.
 * Exceção: depois de importar um backup, o lado importado vence inteiro (ver venceImportacao).
 */
export function mesclar(local, remoto) {
  // Um aparelho com app mais antigo não pode reescrever dados de um formato mais novo.
  for (const lado of [local, remoto]) {
    if ((lado?.versao ?? 0) > VERSAO_ESTADO) {
      throw Object.assign(new Error('o progresso foi salvo por uma versão mais nova do app. Recarregue esta página para atualizar.'), { code: 'versao-nova' });
    }
  }
  const a = migrar(local) ?? estadoInicial();
  const b = migrar(remoto) ?? estadoInicial();
  const ia = a.importadoEm ?? '', ib = b.importadoEm ?? '';
  if (ia !== ib) {
    const [imp, outro] = ia > ib ? [a, b] : [b, a];
    if (venceImportacao(imp, outro)) return remapear(imp);
  }
  const [novo, velho] = (b.atualizadoEm ?? '') > (a.atualizadoEm ?? '') ? [b, a] : [a, b];
  const excluidos = { ...velho.excluidos, ...novo.excluidos };
  const unir = (x, y, chave, escolher = (n) => n) => {
    const m = new Map();
    for (const item of x) m.set(item[chave], item);
    for (const item of y) m.set(item[chave], m.has(item[chave]) ? escolher(item, m.get(item[chave])) : item);
    return [...m.values()].filter((item) => !excluidos[item[chave]]);
  };
  const progresso = { ...velho.progresso };
  for (const [id, p] of Object.entries(novo.progresso)) {
    const q = progresso[id];
    progresso[id] = !q || p.tentativas >= q.tentativas ? p : q;
  }
  const planos = { ...velho.planos };
  for (const [d, p] of Object.entries(novo.planos)) planos[d] = { ...planos[d], ...p };
  const conquistas = { ...novo.conquistas };
  for (const [id, d] of Object.entries(velho.conquistas)) if (!conquistas[id] || d < conquistas[id]) conquistas[id] = d;
  const maisNovo = (n, v) => ((v.editadoEm ?? '') > (n.editadoEm ?? '') ? v : n);
  // Contador por chave: vence o maior (nunca diminui ao juntar).
  const defesasFaltando = { ...velho.defesasFaltando };
  for (const [id, n] of Object.entries(novo.defesasFaltando)) defesasFaltando[id] = Math.max(n, defesasFaltando[id] ?? 0);
  const videosFalhos = { ...velho.videosFalhos };
  for (const [id, f] of Object.entries(novo.videosFalhos)) videosFalhos[id] = juntarFalha(videosFalhos[id], f);
  const analisesArquivadas = juntarArquivadas(velho.analisesArquivadas, novo.analisesArquivadas);
  const importadoEm = [ia, ib].sort().pop();
  return remapear({
    // Campos que só existem de um lado (criados por outra versão do app) não se perdem.
    ...velho,
    ...novo,
    config: juntarConfig(velho.config, novo.config),
    atualizadoEm: novo.atualizadoEm,
    excluidos,
    progresso,
    planos,
    conquistas,
    perfil: (velho.perfil.editadoEm ?? '') > (novo.perfil.editadoEm ?? '') ? velho.perfil : novo.perfil,
    defesasFaltando,
    videosFalhos,
    trechos: juntarTrechos(velho.trechos, novo.trechos, excluidos),
    novidadesVistas: { ...velho.novidadesVistas, ...novo.novidadesVistas },
    ...(importadoEm ? { importadoEm } : {}),
    analisesArquivadas,
    analises: semJaArquivadas(unir(velho.analises, novo.analises, 'id'), analisesArquivadas).sort((x, y) => (x.ts ?? 0) - (y.ts ?? 0)),
    simulacoes: unir(velho.simulacoes, novo.simulacoes, 'id').sort((x, y) => x.ts - y.ts || x.id.localeCompare(y.id)),
    treinos: unir(velho.treinos, novo.treinos, 'id', maisNovo),
    passaporte: normalizarMarcos(unir(velho.passaporte, novo.passaporte, "id")),
    caderno: normalizarCaderno(unir(velho.caderno, novo.caderno, 'id', maisNovo)),
    alem: juntarAlem(velho.alem, novo.alem),
    pesos: unir(velho.pesos, novo.pesos, 'data').sort((x, y) => x.data.localeCompare(y.data)),
    pausas: juntarPausas(velho.pausas, novo.pausas),
    jogos: {
      partidas: unir(velho.jogos.partidas, novo.jogos.partidas, 'id').sort((x, y) => x.ts - y.ts || x.id.localeCompare(y.id)),
      baralho: maisNovo(novo.jogos.baralho, velho.jogos.baralho),
      principios: juntarPrincipios(velho.jogos.principios, novo.jogos.principios),
      consertos: juntarConsertos(velho.jogos.consertos, novo.jogos.consertos),
      leitura: juntarConsertos(velho.jogos.leitura, novo.jogos.leitura),
      simulados: normalizarSimulados(unir(velho.jogos.simulados, novo.jogos.simulados, 'id')),
      domino: melhorDomino(velho.jogos.domino, novo.jogos.domino),
    },
    videosCustom: { ...velho.videosCustom, ...novo.videosCustom },
    sequencia: velho.sequencia.totalCompletas > novo.sequencia.totalCompletas ? velho.sequencia : novo.sequencia,
    mobilidade: { ...novo.mobilidade, sessoes: unir(velho.mobilidade.sessoes, novo.mobilidade.sessoes, 'id').sort((x, y) => x.data.localeCompare(y.data)) },
    cadeia: { ...velho.cadeia, ...novo.cadeia, partidas: unir(velho.cadeia.partidas, novo.cadeia.partidas, 'id').sort((x, y) => (x.ts ?? 0) - (y.ts ?? 0)) },
  });
}

/** Vale a configuração do lado salvo por último, menos o plano "Meu jogo", o exame e o ciclo: neles vale a edição mais recente. */
const CONFIG_COM_DATA = ['jogoPessoal', 'exame', 'ciclo'];
function juntarConfig(velho, novo) {
  const r = { ...velho, ...novo };
  for (const k of CONFIG_COM_DATA) if ((velho[k + 'Em'] ?? '') > (novo[k + 'Em'] ?? '')) {
    r[k] = velho[k];
    r[k + 'Em'] = velho[k + 'Em'];
  }
  return r;
}

/** Só registros completos: um campo estragado não derruba a tela de jogos. */
function normalizarJogos(j) {
  const objeto = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
  const textos = (l) => (Array.isArray(l) ? l.filter((x) => typeof x === 'string') : []);
  const b = objeto(j?.baralho);
  return {
    partidas: (Array.isArray(j?.partidas) ? j.partidas : []).filter((p) => typeof p?.id === 'string' && p.id && Number.isFinite(p.ts) &&
      typeof p.rival === 'string' && typeof p.venceu === 'boolean' && Array.isArray(p.pontos)).map((p) => ({ ...p, erros: textos(p.erros) })),
    baralho: { ids: [...new Set(textos(b.ids))], editadoEm: typeof b.editadoEm === 'string' ? b.editadoEm : null },
    principios: Object.fromEntries(Object.entries(objeto(j?.principios)).filter(([d, x]) => /^\d{4}-\d{2}-\d{2}$/.test(d) && [0, 1, 2].includes(x?.acertos) && typeof x.em === 'string')),
    consertos: Object.fromEntries(Object.entries(objeto(j?.consertos)).filter(([, x]) => ['viu', 'tentou', 'direto'].includes(x?.resultado) && typeof x.em === 'string')),
    leitura: Object.fromEntries(Object.entries(objeto(j?.leitura)).filter(([, x]) => ['acertou', 'errou'].includes(x?.resultado) && typeof x.em === 'string')),
    simulados: normalizarSimulados(j?.simulados),
    domino: normalizarDomino(j?.domino),
  };
}

/** O princípio do dia vale na primeira resposta, em qualquer aparelho. */
function juntarPrincipios(a, b) {
  const r = { ...a };
  for (const [d, x] of Object.entries(b)) if (!r[d] || x.em < r[d].em) r[d] = x;
  return r;
}

/** De cada exercício do boneco vale o resultado mais recente. */
function juntarConsertos(a, b) {
  const r = { ...a };
  for (const [id, x] of Object.entries(b)) if (!r[id] || x.em > r[id].em) r[id] = x;
  return r;
}

/** Em cada semana vale a edição mais recente da pausa. */
function juntarPausas(velho, novo) {
  const r = { ...velho };
  for (const [seg, p] of Object.entries(novo)) if (!r[seg] || (p.editadoEm ?? '') >= (r[seg].editadoEm ?? '')) r[seg] = p;
  return r;
}

/** Junta dois registros de falha do mesmo vídeo: maior contador, datas mais recentes. */
function juntarFalha(a, b) {
  if (!a) return b;
  if (!b) return a;
  const recente = (b.data ?? '') >= (a.data ?? '') ? b : a;
  const okEm = [a.okEm, b.okEm].filter(Boolean).sort().pop();
  return { ...recente, vezes: Math.max(a.vezes ?? 0, b.vezes ?? 0), data: [a.data, b.data].filter(Boolean).sort().pop(), ...(okEm ? { okEm } : {}) };
}

// ---------- arquivo anual das análises (formato v2, ADR 006) ----------
// As análises de um ano encerrado saem da lista `analises` (que vai inteira para a nuvem a cada mudança)
// e viram um resumo compacto em `analisesArquivadas`, com só o que as telas e as regras usam:
//   anos[ano].dias[data] = [técnicas do dia separadas por vírgula, acertos, perguntas]
//        → meta de cada dia, sequência de dias, semanas cumpridas, gráficos de acerto;
//   anos[ano].tecnicas[id] = [análises, aprovadas]  → conquista de posições aprovadas, contagens por técnica;
//   anos[ano].ids = prefixos de 8 caracteres de cada análise, emendados num texto só
//        → um aparelho atrasado não traz de volta (nem conta duas vezes) uma análise já arquivada;
//   tecnicas[id] = { ts, erradas, vistas }  (de todos os anos juntos) → a revisão começa pelas erradas
//        da última análise e prefere perguntas ainda não vistas. As perguntas da própria técnica ficam sem
//        o id dela e emendadas: ["F01-Q1", "F01-Q3"] vira ["-Q13"] (juntarChaves); leia com abrirChaves.
// O detalhe vai para o arquivo deste aparelho (armazenamento.guardarArquivo) e para a nuvem em
// usuarios/{uid}/arquivo/{ano}; o backup exportado leva os dois.
/** O ano Y fecha em 1º de abril de Y+1: os gráficos (12 semanas) e o calendário recente seguem com o detalhe. */
export const FECHAMENTO = '04-01';
const TAM_PREFIXO = 8;
const prefixoId = (id) => String(id ?? '').slice(0, TAM_PREFIXO).padEnd(TAM_PREFIXO, '_');
const prefixos = (texto = '') => new Set(texto.match(new RegExp(`[^]{${TAM_PREFIXO}}`, 'g')) ?? []);
const arquivoVazio = () => ({ anos: {}, tecnicas: {} });
const anoVazio = () => ({ fechadoEm: null, total: 0, ids: '', dias: {}, tecnicas: {} });
const listaDia = (x) => (x?.[0] ? String(x[0]).split(',') : []);

// Dia e técnica do resumo são listas curtas ([textos, n, n] e [n, n]); outra coisa ali travaria a abertura do app.
const contas = (x) => Object.fromEntries(Object.entries(x && typeof x === 'object' ? x : {}).filter(([, l]) => Array.isArray(l)));
function normalizarArquivadas(x) {
  const r = arquivoVazio();
  if (!x || typeof x !== 'object') return r;
  for (const [ano, v] of Object.entries(x.anos ?? {})) {
    if (!/^\d{4}$/.test(ano) || !v || typeof v !== 'object') continue;
    r.anos[ano] = { ...anoVazio(), ...v, ids: typeof v.ids === 'string' ? v.ids : '', dias: contas(v.dias), tecnicas: contas(v.tecnicas) };
  }
  for (const [id, t] of Object.entries(x.tecnicas ?? {})) {
    if (t && typeof t === 'object') r.tecnicas[id] = juntarTecnica(id, null, t);
  }
  return r;
}

/** Junta o que se sabe de uma técnica em dois resumos: erradas da análise mais recente, vistas somadas. */
function juntarTecnica(id, p, q) {
  const recente = !p || (q?.ts ?? 0) >= (p.ts ?? 0) ? q ?? p : p;
  return { ts: recente?.ts ?? 0, erradas: juntarChaves(id, recente?.erradas), vistas: juntarChaves(id, [...abrirChaves(id, p?.vistas), ...abrirChaves(id, q?.vistas)]) };
}

/** Soma análises de um ano ao resumo (puro). Análise cujo id já está no resumo é ignorada. */
export function somarAoResumo(arq, ano, analises) {
  const r = { anos: { ...arq.anos }, tecnicas: { ...arq.tecnicas } };
  const y = { ...(r.anos[ano] ?? anoVazio()), dias: { ...r.anos[ano]?.dias }, tecnicas: { ...r.anos[ano]?.tecnicas } };
  const ja = prefixos(y.ids);
  let novosIds = '';
  for (const a of [...analises].sort((x1, x2) => (x1.ts ?? 0) - (x2.ts ?? 0))) {
    const pid = prefixoId(a.id);
    if (ja.has(pid)) continue;
    ja.add(pid);
    novosIds += pid;
    y.total += 1;
    const [t, ac, q] = y.dias[a.data] ? [listaDia(y.dias[a.data]), y.dias[a.data][1], y.dias[a.data][2]] : [[], 0, 0];
    if (!t.includes(a.tecnicaId)) t.push(a.tecnicaId);
    y.dias[a.data] = [t.join(','), ac + (a.acertos ?? 0), q + (a.total ?? 0)];
    const [n, ap] = y.tecnicas[a.tecnicaId] ?? [0, 0];
    y.tecnicas[a.tecnicaId] = [n + 1, ap + (a.aprovada ? 1 : 0)];
    r.tecnicas[a.tecnicaId] = juntarTecnica(a.tecnicaId, r.tecnicas[a.tecnicaId], { ts: a.ts ?? 0, erradas: a.erradas ?? [], vistas: a.perguntas ?? [] });
  }
  y.ids += novosIds;
  r.anos[ano] = y;
  return r;
}

/** O ano já fechou na data? */
export const anoFechado = (ano, data = hoje()) => /^\d{4}$/.test(ano) && data >= `${Number(ano) + 1}-${FECHAMENTO}`;

/**
 * Fecha os anos encerrados (puro): devolve o estado sem as análises desses anos, com o resumo
 * atualizado, e o detalhe por ano. Análises de um ano já arquivado (vindas de um aparelho atrasado)
 * também entram no resumo, sem contar duas vezes.
 */
export function fecharAnos(e, data = hoje()) {
  let arq = e.analisesArquivadas ?? arquivoVazio();
  const detalhes = {};
  const ficam = [];
  for (const a of e.analises) {
    const ano = String(a.data ?? '').slice(0, 4);
    if (arq.anos[ano] || anoFechado(ano, data)) (detalhes[ano] ??= []).push(a);
    else ficam.push(a);
  }
  if (!Object.keys(detalhes).length) return { estado: e, detalhes };
  const agoraIso = new Date().toISOString();
  for (const [ano, lista] of Object.entries(detalhes)) {
    const fechadoEm = arq.anos[ano]?.fechadoEm ?? agoraIso;
    arq = somarAoResumo(arq, ano, lista);
    arq.anos[ano].fechadoEm = fechadoEm;
  }
  return { estado: { ...e, analises: ficam, analisesArquivadas: arq }, detalhes };
}

/**
 * Fecha os anos encerrados no estado deste aparelho. O detalhe é guardado primeiro aqui
 * (e marcado para ir à nuvem); se não couber, nada muda. Devolve os anos fechados.
 */
export function fecharAnosEncerrados(data = hoje()) {
  const { estado: novo, detalhes } = fecharAnos(estado, data);
  const anos = Object.keys(detalhes);
  if (!anos.length || !armazenamento?.guardarArquivo?.(detalhes)) return [];
  estado = novo;
  salvar();
  return anos;
}

/** Anos que já estão no arquivo anual. */
export const anosArquivados = () => Object.keys(estado.analisesArquivadas?.anos ?? {}).sort();

/** Junta os resumos de dois aparelhos: o mesmo ano fica com o resumo que tem mais análises; técnicas somam. */
function juntarArquivadas(a, b) {
  const r = { anos: { ...a.anos }, tecnicas: { ...a.tecnicas } };
  for (const [ano, v] of Object.entries(b.anos)) if (!r.anos[ano] || (v.total ?? 0) > (r.anos[ano].total ?? 0)) r.anos[ano] = v;
  for (const [id, t] of Object.entries(b.tecnicas)) r.tecnicas[id] = juntarTecnica(id, r.tecnicas[id], t);
  return r;
}

/** Tira da lista as análises que já estão no resumo do ano delas. */
function semJaArquivadas(analises, arq) {
  const ids = {};
  return analises.filter((a) => {
    const ano = String(a.data ?? '').slice(0, 4);
    if (!arq.anos[ano]) return true;
    ids[ano] ??= prefixos(arq.anos[ano].ids);
    return !ids[ano].has(prefixoId(a.id));
  });
}

/** Técnicas analisadas num dia de ano arquivado. */
const diaArquivado = (data) => listaDia(estado.analisesArquivadas?.anos?.[String(data).slice(0, 4)]?.dias?.[data]);
const anosDoArquivo = () => Object.values(estado.analisesArquivadas?.anos ?? {});

// ---------- tamanho do progresso (item 21) ----------
// Limite do documento na nuvem (firestore.rules recusa `estado` com 900.000 caracteres ou mais).
export { LIMITE_NUVEM };
export const AVISO_TAMANHO = 0.7;
/** Tamanho do progresso (bytes do JSON em UTF-8; KB = 1.000 bytes, como o limite). `texto`: o que vai de fato para a nuvem (empacotar). */
export function medirTamanho(e = estado, texto = JSON.stringify(e)) {
  const bytes = new TextEncoder().encode(texto).length;
  const fracao = bytes / LIMITE_NUVEM;
  return { bytes, kb: Math.ceil(bytes / 1000), limiteKb: LIMITE_NUVEM / 1000, fracao, aviso: fracao > AVISO_TAMANHO };
}

// ---------- ids de técnica unidos ou renomeados ----------
// Vem da base (data/ids_redirecionados.json → tecnicas.json "redirecionados"): id antigo → id atual.
let redirecionamentos = {};
const atual = (id) => redirecionamentos[id] ?? id;

/** Junta o progresso de duas técnicas que viraram uma só. */
function somarProgresso(p, q) {
  if (!p) return q;
  if (!q) return p;
  return {
    ...q,
    tentativas: p.tentativas + q.tentativas,
    aprovacoes: p.aprovacoes + q.aprovacoes,
    acertos: p.acertos + q.acertos,
    perguntas: p.perguntas + q.perguntas,
    ultima: [p.ultima, q.ultima].filter(Boolean).sort().pop() ?? null,
    dominada: !!(p.dominada || q.dominada),
    dominadaEm: [p.dominadaEm, q.dominadaEm].filter(Boolean).sort()[0],
    revisao: p.dominada || q.dominada ? null : q.revisao ?? p.revisao,
  };
}

/** Troca ids antigos pelos atuais em todo o progresso do aluno, sem perder nada. */
function remapear(e) {
  if (!Object.keys(redirecionamentos).length) return e;
  const progresso = {};
  for (const [id, p] of Object.entries(e.progresso)) progresso[atual(id)] = somarProgresso(progresso[atual(id)], p);
  const planos = {};
  for (const [d, p] of Object.entries(e.planos)) planos[d] = p.tecnicaId ? { ...p, tecnicaId: atual(p.tecnicaId) } : p;
  const videosCustom = {};
  for (const [id, v] of Object.entries(e.videosCustom ?? {})) videosCustom[atual(id)] = v;
  const defesasFaltando = {};
  for (const [id, n] of Object.entries(e.defesasFaltando ?? {})) defesasFaltando[atual(id)] = (defesasFaltando[atual(id)] ?? 0) + n;
  const videosFalhos = {};
  for (const [yid, f] of Object.entries(e.videosFalhos ?? {})) videosFalhos[yid] = f.tecnicaId && redirecionamentos[f.tecnicaId] ? { ...f, tecnicaId: atual(f.tecnicaId) } : f;
  const trechos = {};
  for (const [yid, lista] of Object.entries(e.trechos ?? {})) trechos[yid] = lista.map((x) => (x.tecnicaId && redirecionamentos[x.tecnicaId] ? { ...x, tecnicaId: atual(x.tecnicaId) } : x));
  const arqE = e.analisesArquivadas ?? { anos: {}, tecnicas: {} };
  const analisesArquivadas = { anos: {}, tecnicas: {} };
  for (const [ano, r] of Object.entries(arqE.anos ?? {})) {
    const tecnicas = {};
    for (const [id, [n, ap]] of Object.entries(r.tecnicas ?? {})) {
      const [n0, ap0] = tecnicas[atual(id)] ?? [0, 0];
      tecnicas[atual(id)] = [n0 + n, ap0 + ap];
    }
    const dias = {};
    for (const [d, x] of Object.entries(r.dias ?? {})) dias[d] = [[...new Set(listaDia(x).map(atual))].join(','), x[1], x[2]];
    analisesArquivadas.anos[ano] = { ...r, tecnicas, dias };
  }
  for (const [id, t] of Object.entries(arqE.tecnicas ?? {})) {
    // Abre com o id antigo antes de trocar: a pergunta 1 da ficha unida não é a pergunta 1 da ficha que ficou.
    const aberta = { ts: t.ts, erradas: abrirChaves(id, t.erradas), vistas: abrirChaves(id, t.vistas) };
    analisesArquivadas.tecnicas[atual(id)] = juntarTecnica(atual(id), analisesArquivadas.tecnicas[atual(id)], aberta);
  }
  const placarAtual = (p) => {
    const lado = (l) => (l ?? []).map((x) => (x.tecnicaId ? { ...x, tecnicaId: atual(x.tecnicaId) } : x));
    return { ...p, eu: lado(p.eu), sofri: lado(p.sofri) };
  };
  return {
    ...e,
    progresso,
    planos,
    videosCustom,
    defesasFaltando,
    videosFalhos,
    trechos,
    analisesArquivadas,
    analises: e.analises.map((a) => (redirecionamentos[a.tecnicaId] ? { ...a, tecnicaId: atual(a.tecnicaId) } : a)),
    jogos: { ...e.jogos, baralho: { ...e.jogos.baralho, ids: [...new Set(e.jogos.baralho.ids.map(atual))] }, partidas: e.jogos.partidas.map((p) => ({ ...p, erros: p.erros.map(atual) })) },
    simulacoes: e.simulacoes.map(s => ({ ...s, tecnicaId: atual(s.tecnicaId),
      ...(Array.isArray(s.errosIds) ? { errosIds: s.errosIds.filter(x=>typeof x==='string').map(atual) } : {}) })),
    caderno: (e.caderno ?? []).map((n) => ({ ...n, tecnicaIds: [...new Set(n.tecnicaIds.map(atual))] })),
    treinos: e.treinos.map((t) => ({
      ...t,
      tecnicaIds: [...new Set((t.tecnicaIds ?? []).map(atual))],
      naoFuncionouIds: [...new Set((t.naoFuncionouIds ?? []).map(atual))],
      ...(t.plano?.tecnicaId ? { plano: { ...t.plano, tecnicaId: atual(t.plano.tecnicaId) } } : {}),
      ...(t.placar ? { placar: placarAtual(t.placar) } : {}),
      ...(t.rolas ? { rolas: normalizarRolas(t.rolas, atual) } : {}),
    })),
    cadeia: e.cadeia ? {
      ...e.cadeia,
      partidas: (e.cadeia.partidas ?? []).map((pt) => ({ ...pt, inicio: atual(pt.inicio), elos: (pt.elos ?? []).map((l) => ({ ...l, de: atual(l.de), certa: atual(l.certa), escolhida: atual(l.escolhida) })) })),
    } : e.cadeia,
  };
}

// Em perfis anteriores à faixa de estudo, preserve os graus antes de uma
// possível reprovação. Só retrodate com todas as datas de domínio conhecidas.
function reconhecerFaixas() {
  const datas = base.tecnicas.map(t => estado.progresso[t.id]).filter(p => p?.dominada === true)
    .map(p => p.dominadaEm).filter(d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && d <= hoje()).sort();
  for (const marco of marcosDominio(estado, base.tecnicas)) {
    if (marco.teste() && !estado.conquistas[marco.id]) {
      estado.conquistas[marco.id] = datas.length === marco.atual ? datas[marco.meta - 1] : hoje();
    }
  }
}

/** Chamado depois de carregar a base: aplica os redirecionamentos ao progresso salvo. */
export function aplicarRedirecionamentos(mapa = {}) {
  redirecionamentos = mapa;
  const antes = JSON.stringify(estado);
  estado = remapear(estado);
  reconhecerFaixas();
  if (JSON.stringify(estado) !== antes) salvar();
}

/** Recebe o progresso de outro aparelho: mescla, salva aqui e avisa a tela. */
export function receberDeFora(remoto) {
  let antes;
  try {
    // Compara na mesma forma: um número guardado como texto não é novidade de outro aparelho.
    antes = JSON.stringify(mesclar(estado, estado));
    estado = mesclar(estado, remoto);
    reconhecerFaixas();
  } catch (e) {
    if (e.code === 'versao-nova') return false; // a sincronização mostra o aviso
    throw e;
  }
  if (JSON.stringify(estado) === antes) return false;
  armazenamento?.salvarLocal?.(estado);
  ouvintesMudanca.forEach((fn) => fn());
  return true;
}

const novoId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

// ---------- progresso por técnica ----------
export function progresso(id) {
  return estado.progresso[id] ?? { tentativas: 0, aprovacoes: 0, acertos: 0, perguntas: 0, revisao: null, dominada: false };
}
function editarProgresso(id, fn) {
  const p = { ...progresso(id) };
  fn(p);
  estado.progresso[id] = p;
}
export const estudada = (id) => progresso(id).tentativas > 0;
export const dominada = (id) => progresso(id).dominada;
/** Passou no quiz: conta como feita em Estudar e no exame. */
export const feita = (id) => passouNoQuiz(progresso(id));
/** O quiz está nos 30 dias de descanso? Devolve o dia em que volta, ou null. */
export const descansaAte = (id, data = hoje()) => (descansa(progresso(id), data) ? somarDias(progresso(id).ultima, DESCANSO) : null);

function agendarRevisao(id, data = hoje()) {
  editarProgresso(id, (p) => {
    p.revisao = { etapa: REFAZER, proxima: somarDias(data, 1) };
    p.dominada = false;
    p.dominadaEm = null;
  });
}

/** Revisões vencidas (até a data). Mais antigas primeiro. */
export function revisoesPendentes(data = hoje()) {
  return Object.entries(estado.progresso)
    .filter(([, p]) => p.revisao && p.revisao.proxima <= data)
    .sort((a, b) => a[1].revisao.proxima.localeCompare(b[1].revisao.proxima))
    .map(([id]) => id);
}

export const tamanhoSequencia = () => TAMANHOS_SEQUENCIA[estado.sequencia.nivel];

/**
 * Meta de análises do dia: o tamanho da sequência atual (3, 5 ou 7).
 * Vale qualquer análise: quiz pré-aula, aleatório, trilha, revisão ou posição escolhida.
 */
export const metaAnalisesDoDia = (data = hoje()) => {
  const p = estado.planos[data];
  return p?.metaAnalises ?? p?.metaQuiz ?? tamanhoSequencia();
};
/** Posições diferentes analisadas no dia (refazer a mesma não conta de novo). */
export const analisesFeitasNoDia = (data = hoje()) =>
  new Set([...estado.analises.filter((a) => a.data === data).map((a) => a.tecnicaId), ...diaArquivado(data)]).size;

// ---------- montagem do quiz (revisão volta no que você errou) ----------
function misturar(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Chave de uma pergunta: o id dela (perguntas novas) ou "<técnica>#<índice>" (perguntas de template). */
export const chavePergunta = (t, i) => t.perguntas[i]?.id ?? `${t.id}#${i}`;

/** Chaves das perguntas erradas na última análise desta técnica (análises antigas não guardavam: lista vazia). */
export function erradasDaUltima(tecnicaId) {
  for (let i = estado.analises.length - 1; i >= 0; i--) {
    const a = estado.analises[i];
    if (a.tecnicaId === tecnicaId) return a.erradas ?? [];
  }
  // Nenhuma análise no ano aberto: vale a última dos anos arquivados.
  return abrirChaves(tecnicaId, estado.analisesArquivadas?.tecnicas?.[tecnicaId]?.erradas);
}

/** É a confirmação, 30 dias depois de passar? */
export function ehRevisaoFinal(tecnicaId, data = hoje()) {
  const r = progresso(tecnicaId).revisao;
  return !!(r && r.proxima <= data && r.etapa >= CONFIRMAR);
}

/**
 * Técnica vizinha para misturar na confirmação de 30 dias: primeiro a `tecnica_relacionada`
 * das perguntas, depois a continuação e, por fim, as conexões. Só técnicas com perguntas.
 */
export function tecnicaVizinha(t, ordenar = misturar) {
  const comPerguntas = (id) => { const x = tecnica(id); return x && x.id !== t.id && x.perguntas?.length ? x : null; };
  const relacionadas = ordenar([...new Set(t.perguntas.map((p) => p.tecnica_relacionada).filter(Boolean))]).map(comPerguntas).filter(Boolean);
  if (relacionadas.length) return relacionadas[0];
  const cont = comPerguntas(t.continuacao);
  if (cont) return cont;
  return ordenar(t.conexoes ?? []).map(comPerguntas).find(Boolean) ?? null;
}

/** Uma revisão da vizinha ou sem vídeo usa apenas perguntas independentes de imagens. */
const perguntaGeral = (p) => !p.youtube_id && !['video', 'momento_video'].includes(p.tipo) && p.timestamp_seg == null;

/**
 * Prioriza erros anteriores, depois uma pergunta do vídeo ativo, inéditas e demais.
 * Omitir youtubeId usa o primeiro vídeo disponível. null indica que nenhum está ativo.
 * Na revisão de 7 dias, uma das cinco perguntas vem da vizinha e conta para aprovar.
 */
export function montarQuiz(t, { data = hoje(), total = 5, semVideo = false, youtubeId, prioridade, diaPreAula } = {}) {
  const ordenar = diaPreAula ? lista => rodizioDiario(lista, diaPreAula) : misturar;
  const ativo = youtubeId === undefined
    ? videosDaTecnica(t).find(v => !videoFalhando(v.youtube_id))?.youtube_id
    : youtubeId;
  const oficial = !semVideo && ativo && !videoFalhando(ativo) && t.videos?.some(v => v.youtube_id === ativo);
  const erradas = new Set(erradasDaUltima(t.id));
  const vistas = new Set([
    ...estado.analises.filter((a) => a.tecnicaId === t.id).flatMap((a) => a.perguntas ?? []),
    ...abrirChaves(t.id, estado.analisesArquivadas?.tecnicas?.[t.id]?.vistas),
  ]);
  // O índice na ficha original faz parte do histórico das perguntas sem id.
  const disponiveis = t.perguntas.map((p, i) => ({ ...p, chave: chavePergunta(t, i) }))
    .filter(p => oficial ? !p.youtube_id || p.youtube_id === ativo : perguntaGeral(p));
  // Uma versão de vídeo e sua questão de origem contam como uma decisão.
  const substituidas = new Set(disponiveis.map(p => p.origem_quiz).filter(Boolean));
  const itens = disponiveis.filter(p => p.origem_quiz ? !erradas.has(p.origem_quiz) :
    !substituidas.has(p.chave) || erradas.has(p.chave));
  const erros = ordenar(itens.filter(p => erradas.has(p.chave)));
  const demais = [
    ...ordenar(itens.filter(p => !erradas.has(p.chave) && !vistas.has(p.chave))),
    ...ordenar(itens.filter(p => !erradas.has(p.chave) && vistas.has(p.chave))),
  ];
  if (prioridade) demais.sort((a, b) => prioridade(b) - prioridade(a));
  // Garante espaço para uma específica sem monopolizar o quiz com as já vistas.
  if (!erros.some(p => p.youtube_id)) {
    const indice = demais.findIndex(p => p.youtube_id);
    if (indice > 0) demais.unshift(...demais.splice(indice, 1));
  }
  const ordem = [...erros, ...demais];
  const viz = ehRevisaoFinal(t.id, data) ? tecnicaVizinha(t, ordenar) : null;
  if (viz) {
    const gerais = viz.perguntas.map((p, i) => ({ ...p, chave: chavePergunta(viz, i) })).filter(perguntaGeral);
    const ligadas = gerais.filter(p => p.tecnica_relacionada === t.id);
    const pergunta = ordenar(ligadas.length ? ligadas : gerais)[0];
    if (pergunta) return [...ordem.slice(0, total - 1), { ...pergunta, vizinha: viz.id }];
  }
  return ordem.slice(0, total);
}

/** A primeira análise do dia desta posição? (só ela soma na sequência 3 → 5 → 7) */
export const primeiraDoDia = (tecnicaId, data = hoje()) => !estado.analises.some((a) => a.data === data && a.tecnicaId === tecnicaId);

/**
 * Registra uma análise (5 perguntas). Regras:
 * - aprovada com 4/5;
 * - reprovada → volta amanhã para refazer (e perde o "dominada");
 * - aprovada → está feita, e o quiz descansa 30 dias; passar de novo depois disso → dominada;
 * - só a 1ª tentativa do dia em cada posição soma na sequência de análises (3 → 5 → 7);
 *   "Refazer" a mesma posição no mesmo dia é treino e não soma.
 * `perguntas` e `erradas` (chaves) ficam guardadas para a próxima tentativa começar pelas erradas.
 */
export function registrarAnalise({ tecnicaId, acertos, total, modo, perguntas, erradas }) {
  const data = hoje();
  const aprovada = acertos >= APROVACAO;
  const eventos = [];
  const antes = progresso(tecnicaId);
  const eraRevisao = !!(antes.revisao && antes.revisao.proxima <= data);
  const contaSequencia = primeiraDoDia(tecnicaId, data);

  estado.analises.push({
    id: novoId(), data, ts: Date.now(), tecnicaId, acertos, total, aprovada, modo, revisao: eraRevisao,
    ...(perguntas ? { perguntas } : {}),
    ...(erradas ? { erradas } : {}),
    ...(contaSequencia ? {} : { treino: true }),
  });

  editarProgresso(tecnicaId, (p) => {
    p.tentativas += 1;
    p.acertos += acertos;
    p.perguntas += total;
    p.ultima = data;
    if (aprovada) p.aprovacoes += 1;
  });

  if (!aprovada) {
    agendarRevisao(tecnicaId, data);
    eventos.push({ tipo: 'revisao', texto: antes.dominada ? 'Bom achar isso agora: esta posição volta para refazer amanhã.' : 'Esta posição volta amanhã, para refazer.' });
  } else if (!antes.dominada && eraRevisao && antes.revisao.etapa >= CONFIRMAR) {
    editarProgresso(tecnicaId, (p) => { p.revisao = null; p.dominada = true; p.dominadaEm = data; });
    eventos.push({ tipo: 'dominada', texto: `Posição dominada: ${tecnica(tecnicaId)?.nome}!` });
  } else {
    if (!antes.dominada) editarProgresso(tecnicaId, (p) => { p.revisao = { etapa: CONFIRMAR, proxima: somarDias(data, DESCANSO) }; });
    eventos.push({ tipo: 'revisao', texto: `Feita! O quiz desta posição descansa por ${DESCANSO} dias.` });
  }

  if (aprovada && contaSequencia) {
    const s = estado.sequencia;
    s.progresso += 1;
    if (s.progresso >= tamanhoSequencia()) {
      s.progresso = 0;
      s.completasNoNivel += 1;
      s.totalCompletas += 1;
      eventos.push({ tipo: 'sequencia', texto: `Sequência de ${TAMANHOS_SEQUENCIA[s.nivel]} análises completa!` });
      if (s.completasNoNivel >= SEQUENCIAS_PARA_SUBIR && s.nivel < TAMANHOS_SEQUENCIA.length - 1) {
        s.nivel += 1;
        s.completasNoNivel = 0;
        eventos.push({ tipo: 'nivel', texto: `Nível de sequência subiu: agora são ${TAMANHOS_SEQUENCIA[s.nivel]} análises.` });
      }
    }
  }

  // A meta do dia fica fixa na primeira análise (subir de nível no meio não muda a de hoje).
  const plano = estado.planos[data] ?? {};
  const meta = metaAnalisesDoDia(data);
  estado.planos[data] = { ...plano, metaAnalises: meta, metaCumprida: analisesFeitasNoDia(data) >= meta };
  salvar();
  return { aprovada, eventos, contaSequencia };
}

// ---------- treinos ----------
/**
 * "Testou a técnica?" depois do treino. Fica em plano.testou e preenche os campos que já existiam
 * (plano.tentou e plano.funcionou), para o calendário e as conquistas lerem do mesmo jeito.
 */
export const TESTOU = {
  saiu: { tentou: 'sim', funcionou: 'sim' },
  quase: { tentou: 'sim', funcionou: 'parcial' },
  nao: { tentou: 'nao', funcionou: '' },
};

/** O treino pede para rever: o quiz volta amanhã, se não estiver nos 30 dias de descanso. Na pausa, quem cobra são as missões. */
function revisarAmanha(id, data) {
  const p = progresso(id);
  if (descansa(p, data) || (p.revisao && !p.dominada && p.revisao.proxima <= somarDias(data, 1))) return;
  agendarRevisao(id, data);
}

export function salvarTreino(dados) {
  const agora = new Date().toISOString();
  const anterior = dados.id ? estado.treinos.find((t) => t.id === dados.id) : null;
  // criadoEm é fixado no primeiro registro e nunca muda ao editar (é o que vale para a sequência de dias).
  const criadoEm = anterior ? anterior.criadoEm ?? null : agora;
  const treino = normalizarTreino({ ...dados, id: dados.id ?? novoId(), criadoEm, editadoEm: agora });
  if ('duracaoMin' in treino) treino.duracaoMin = Number(treino.duracaoMin) || 0; // o formulário entrega texto
  if (treino.plano?.testou && TESTOU[treino.plano.testou]) treino.plano = { ...treino.plano, ...TESTOU[treino.plano.testou] };
  const i = estado.treinos.findIndex((t) => t.id === treino.id);
  if (i >= 0) estado.treinos[i] = treino; else estado.treinos.push(treino);
  // O que não funcionou entra na fila de revisão do quiz, se ele não estiver descansando.
  // Só o que entrou agora: corrigir a data ou um texto não reinicia a revisão do que já estava marcado.
  const paraRevisar = new Set((treino.naoFuncionouIds ?? []).filter((id) => !anterior?.naoFuncionouIds?.includes(id)));
  if (treino.plano?.tecnicaId && treino.plano.funcionou === 'nao' && anterior?.plano?.funcionou !== 'nao') paraRevisar.add(treino.plano.tecnicaId);
  paraRevisar.forEach((id) => { if (!descansa(progresso(id), treino.data)) agendarRevisao(id, treino.data); });
  // "Quase" agenda a revisão para amanhã (só quando a resposta muda para "Quase", não a cada edição).
  if (treino.plano?.tecnicaId && treino.plano.testou === 'quase' && anterior?.plano?.testou !== 'quase') revisarAmanha(treino.plano.tecnicaId, treino.data);
  // "Fizeram comigo" com técnica: revisa a defesa ligada a ela (não o ataque).
  // Sem técnica nem guia de defesa na base, conta em defesasFaltando. Só o que entrou agora (editar não conta de novo).
  for (const id of tecnicasNovas(treino.placar?.sofri, anterior?.placar?.sofri)) {
    const defesas = defesasDe(id);
    if (defesas.length) defesas.forEach((d) => revisarAmanha(d, treino.data));
    else if (!guiasDefesa(id).length) { const k = tecnica(id)?.id ?? id; estado.defesasFaltando[k] = (estado.defesasFaltando[k] ?? 0) + 1; }
  }
  salvar();
  return treino;
}

// Índice de acompanhamento. A regra oficial de domínio é passar de novo depois dos 30 dias de descanso.
export function mapaConhecimento(data = hoje()) {
  const pratica = new Map();
  for (const t of estado.treinos) {
    if (t.data > data) continue;
    // Até uma observação por técnica e treino. O relato explícito do plano tem prioridade.
    const resultados = new Map();
    for (const x of t.placar?.eu ?? []) if (x.tecnicaId) resultados.set(x.tecnicaId, 1);
    for (const id of t.naoFuncionouIds ?? []) resultados.set(id, 0);
    const plano = t.plano;
    if (plano?.tecnicaId && plano.tentou !== 'nao') {
      const resultado = TESTOU[plano.testou]?.funcionou ?? plano.funcionou;
      if (['sim', 'parcial', 'nao'].includes(resultado)) {
        resultados.set(plano.tecnicaId, resultado === 'sim' ? 1 : resultado === 'parcial' ? 0.5 : 0);
      }
    }
    for (const [id, pontos] of resultados) {
      const r = pratica.get(id) ?? { treinos: 0, pontos: 0 };
      r.treinos++;
      r.pontos += pontos;
      pratica.set(id, r);
    }
  }
  return base.tecnicas.map((t) => {
    const p = progresso(t.id);
    const { treinos, pontos } = pratica.get(t.id) ?? { treinos: 0, pontos: 0 };
    const confirmada = !!p.dominada, quizFeito = confirmada ? 25 : p.revisao?.etapa >= CONFIRMAR ? 10 : 0;
    const intervalo = typeof p.ultima === 'string' ? diferencaDias(p.ultima, data) : NaN;
    const dias = Number.isFinite(intervalo) ? Math.max(0, intervalo) : null;
    const recente = dias === null ? 0 : Math.min(10, Math.max(0, 10 - (dias - 7) / 3));
    const avaliar = () => {
      const estudo = 50 * p.acertos / p.perguntas + quizFeito + recente;
      // Sem relato de execução, não contar ausência como falha.
      return Math.round(treinos ? estudo + 15 * pontos / treinos : estudo * 100 / 85);
    };
    const indice = p.perguntas > 0 ? avaliar() : null;
    const nota = Number.isFinite(indice) ? Math.max(0, Math.min(100, indice)) : null;
    const faixa = nota === null ? 'novo' : nota >= 85 ? 'forte' : nota >= 60 ? 'curso' : 'reforcar';
    return {
      tecnica: t, nota, faixa, confirmada, treinos, pontos, dias, acertos: p.acertos, perguntas: p.perguntas,
      revisar: !!p.revisao && p.revisao.proxima <= data,
    };
  });
}

// ---------- perfil e "Meu jogo" ----------
export const ESTILOS = { guardeiro: 'Guardeiro', passador: 'Passador', quedista: 'Quedista', misto: 'Misto' };
export const JOGO_PRELIMINAR = 8; // treinos com placar para o cartão deixar de ser preliminar

export function definirPerfil(mudancas) {
  estado.perfil = { ...estado.perfil, ...mudancas, editadoEm: new Date().toISOString() };
  salvar();
}

/** Posições de guarda (por baixo) que existem na base, sem o " – por baixo". */
export function guardasDaBase() {
  const nomes = new Set();
  for (const t of base.tecnicas) {
    const m = /^(.*) – por baixo$/.exec(t.posicao_partida ?? '');
    if (m && /guarda|de la riva|single-leg x|worm|lockdown/i.test(m[1])) nomes.add(m[1]);
  }
  return [...nomes];
}

/** Classifica o jogo pelos rolas: começo (peso 2) + o que deu certo. Sem maioria clara = misto. */
export function classificarJogo({ inicio, eu }) {
  const pontos = {
    guardeiro: 2 * inicio.baixo + eu.raspagem,
    passador: 2 * inicio.cima + eu.passagem,
    quedista: 2 * inicio.pe + eu.queda,
  };
  const ordem = Object.entries(pontos).sort((a, b) => b[1] - a[1]);
  const total = ordem.reduce((s, [, v]) => s + v, 0);
  if (!total) return null;
  return ordem[0][1] / total >= 0.5 && ordem[0][1] > ordem[1][1] ? ordem[0][0] : 'misto';
}

/**
 * Cartão "Meu jogo": cruza o perfil declarado com o placar dos rolas.
 * Com menos de JOGO_PRELIMINAR treinos com placar, é preliminar e vale o estilo declarado (se houver).
 */
export function meuJogo() {
  const comPlacar = estado.treinos.filter((t) => t.placar);
  const zerar = () => Object.fromEntries(Object.keys(RESULTADOS_ROLA).map((k) => [k, 0]));
  const inicio = { baixo: 0, cima: 0, pe: 0 };
  const eu = zerar(), sofri = zerar();
  const deuCerto = new Map(), sofridas = new Map();
  for (const t of comPlacar) {
    if (t.placar.inicio) inicio[t.placar.inicio]++;
    for (const x of t.placar.eu) { eu[x.resultado]++; if (x.tecnicaId && tecnica(x.tecnicaId)) deuCerto.set(tecnica(x.tecnicaId).id, (deuCerto.get(tecnica(x.tecnicaId).id) ?? 0) + 1); }
    for (const x of t.placar.sofri) { sofri[x.resultado]++; if (x.tecnicaId && tecnica(x.tecnicaId)) sofridas.set(tecnica(x.tecnicaId).id, (sofridas.get(tecnica(x.tecnicaId).id) ?? 0) + 1); }
  }
  const n = comPlacar.length;
  const preliminar = n < JOGO_PRELIMINAR;
  const calculado = classificarJogo({ inicio, eu });
  const declarado = estado.perfil.estilo || null;
  const tipo = preliminar ? declarado ?? calculado : calculado ?? declarado;
  const origem = !tipo ? null : preliminar && declarado ? 'declarado' : 'placar';

  // Entram no seu jogo: continuações e técnicas da mesma família do que deu certo e das guardas preferidas.
  const guardas = new Set(estado.perfil.guardas ?? []);
  const fontes = new Map([...deuCerto].map(([id, v]) => [id, v * 2]));
  for (const t of base.tecnicas) if (guardas.has((t.posicao_partida ?? '').replace(/ – por baixo$/, '')) && / – por baixo$/.test(t.posicao_partida)) fontes.set(t.id, (fontes.get(t.id) ?? 0) + 1);
  const cand = new Map();
  for (const [id, peso] of fontes) {
    for (const l of tecnica(id)?.ligacoes ?? []) {
      if (l.tipo !== 'continuacao' && l.tipo !== 'familia') continue;
      const alvo = tecnica(l.id);
      if (!alvo || deuCerto.has(alvo.id) || sofridas.has(alvo.id) || dominada(alvo.id)) continue;
      const c = cand.get(alvo.id) ?? { id: alvo.id, pontos: 0, de: id, tipo: l.tipo };
      c.pontos += peso;
      cand.set(alvo.id, c);
    }
  }
  const entram = [...cand.values()].sort((a, b) => b.pontos - a.pontos || tecnica(a.id).nivel - tecnica(b.id).nivel || a.id.localeCompare(b.id)).slice(0, 5);
  // Complicam seu jogo: o que mais aparece em "Fizeram comigo", com a defesa ligada.
  const complicam = [...sofridas].map(([id, vezes]) => ({ id, vezes, defesas: defesasDe(id) }))
    .sort((a, b) => b.vezes - a.vezes || a.id.localeCompare(b.id)).slice(0, 5);
  return { n, preliminar, inicio, eu, sofri, tipo, calculado, declarado, origem, entram, complicam };
}
// ---------- além do tatame ----------
/** Respostas do corpo ou hábito do dia; `habito: null` desmarca. */
export function marcarDiaAlem(data, campos) {
  const dia = { ...estado.alem.dias[data], ...campos, em: new Date().toISOString() };
  estado.alem = normalizarAlem({ ...estado.alem, dias: { ...estado.alem.dias, [data]: dia } });
  salvar();
}
export function escolherHabito(id) {
  estado.alem = normalizarAlem({ ...estado.alem, habito: { id, em: new Date().toISOString() } });
  salvar();
}
export function salvarPlanos(lista) {
  estado.alem = normalizarAlem({ ...estado.alem, planos: { lista, em: new Date().toISOString() } });
  salvar();
}

function normalizarMarcos(lista) {
  if (!Array.isArray(lista)) return [];
  return lista.filter(x => x && typeof x.id === 'string' && /^[a-z0-9-]{1,60}$/.test(x.id)
    && typeof x.data === 'string' && /^20\d\d-\d\d-\d\d$/.test(x.data)
    && Number.isFinite(Date.parse(x.data)) && new Date(x.data).toISOString().startsWith(x.data)
    && ['Graduação','Medalha','Campeonato','Certificado'].includes(x.tipo)
    && typeof x.nome === 'string' && x.nome.trim() && x.nome.length<=100)
    .map(({id,data,tipo,nome})=>({id,data,tipo,nome:nome.trim()}))
    .sort((a,b)=>b.data.localeCompare(a.data)||a.id.localeCompare(b.id));
}
export function adicionarMarcos(lista) {
  const novos = normalizarMarcos(lista.map(x=>({...x,id:novoId()})));
  if(novos.length!==lista.length)return false;
  for(const x of novos)if(!estado.passaporte.some(m=>m.data===x.data&&m.tipo===x.tipo&&m.nome===x.nome))estado.passaporte.push(x);
  estado.passaporte=normalizarMarcos(estado.passaporte);
  salvar();
  return true;
}
export function removerMarco(id) {
  if(!estado.passaporte.some(x=>x.id===id))return;
  estado.passaporte=estado.passaporte.filter(x=>x.id!==id);
  estado.excluidos[id]=new Date().toISOString();
  salvar();
}

// ---------- caderno da aula ----------
/** Cria ou edita uma anotação. */
export function salvarNota({ id, data, texto, tecnicaIds = [], treinoId }) {
  const agora = new Date().toISOString(), antes = estado.caderno.find((n) => n.id === id);
  const nota = { id: antes?.id ?? novoId(), data, texto, tecnicaIds, treinoId: treinoId ?? antes?.treinoId, criadoEm: antes?.criadoEm ?? agora, editadoEm: agora };
  estado.caderno = normalizarCaderno([...estado.caderno.filter((n) => n.id !== nota.id), nota]);
  salvar();
}
export function excluirNota(id) {
  estado.caderno = estado.caderno.filter((n) => n.id !== id);
  estado.excluidos[id] = new Date().toISOString();
  salvar();
}
/** Marca (ou desmarca) a dúvida do treino como já perguntada ao professor. */
export function marcarDuvida(treinoId, perguntada) {
  const t = estado.treinos.find((x) => x.id === treinoId);
  if (!t) return;
  t.duvidaPerguntada = perguntada ? String(t.duvidas ?? '').trim() : '';
  t.editadoEm = new Date().toISOString();
  salvar();
}
export const notaDoTreino = (treinoId) => (treinoId ? estado.caderno.find((n) => n.treinoId === treinoId) : undefined);
/** O campo do caderno no registro de treino. `antes`: técnicas do treino antes desta edição. */
export function anotarTreino(treino, texto, antes = []) {
  const nota = notaDoTreino(treino.id), limpo = String(texto ?? '').trim();
  if (!limpo) { if (nota) excluirNota(nota.id); return; }
  const tecnicaIds = nota ? acompanhar(nota.tecnicaIds, antes, treino.tecnicaIds) : treino.tecnicaIds;
  if (nota && nota.texto === limpo && nota.data === treino.data && String(nota.tecnicaIds) === String(tecnicaIds)) return;
  salvarNota({ id: nota?.id, data: treino.data, texto: limpo, tecnicaIds, treinoId: treino.id });
}

export function excluirTreino(id) {
  estado.treinos = estado.treinos.filter((t) => t.id !== id);
  estado.excluidos[id] = new Date().toISOString();
  salvar();
}
export const treinosDoDia = (data) => estado.treinos.filter((t) => t.data === data);
export const analisesDoDia = (data) => estado.analises.filter((a) => a.data === data);

// ---------- plano do dia ----------
export const plano = (data = hoje()) => estado.planos[data] ?? null;
export function definirPlano(data, mudancas) {
  estado.planos[data] = { ...(estado.planos[data] ?? {}), ...mudancas };
  salvar();
}

// ---------- configurações e extras ----------
export function definirConfig(mudancas) {
  // "Meu jogo" e o exame levam a própria data: um aparelho desatualizado não os sobrescreve ao sincronizar.
  const data = Object.fromEntries(CONFIG_COM_DATA.filter((k) => k in mudancas).map((k) => [k + 'Em', new Date().toISOString()]));
  estado.config = { ...estado.config, ...mudancas, ...data };
  salvar();
}
// ---------- vídeos que não tocam ----------
/** Erros do player que significam vídeo fora do ar (100) ou embed bloqueado (101/150). Outros podem ser rede. */
export const ERROS_EMBED = [100, 101, 150];

/** Guarda que o vídeo não tocou embutido (vai na sincronização e no backup). */
export function registrarFalhaVideo(youtubeId, tecnicaId, codigo) {
  const f = estado.videosFalhos[youtubeId];
  estado.videosFalhos[youtubeId] = { ...f, data: new Date().toISOString(), vezes: (f?.vezes ?? 0) + 1, tecnicaId, ...(codigo != null ? { codigo } : {}) };
  salvar();
}
/** O vídeo tocou depois de ter falhado: deixa de contar como quebrado (sem apagar o histórico). */
export function registrarVideoTocou(youtubeId) {
  const f = estado.videosFalhos[youtubeId];
  if (!f || (f.okEm && f.okEm >= f.data)) return;
  estado.videosFalhos[youtubeId] = { ...f, okEm: new Date().toISOString() };
  salvar();
}
export function videoFalhando(youtubeId) {
  const f = estado.videosFalhos[youtubeId];
  return !!f && !(f.okEm && f.okEm >= f.data);
}
/** Vídeos da técnica na ordem do player (o escolhido pelo aluno primeiro). */
export function videosDaTecnica(t) {
  const custom = estado.videosCustom[t.id];
  const fontes = [...(t.videos ?? [])];
  for (const v of t.fontesExtras ?? []) {
    const i = fontes.findIndex(x => x.youtube_id === v.substitui);
    if (i >= 0) fontes[i] = v;
    else if (fontes.length < 2) fontes.unshift(v);
  }
  return custom ? [{ youtube_id: custom, idioma: 'pt', custom: true }, ...fontes] : fontes;
}
/** Nenhum vídeo da técnica toca (ou ela não tem vídeo). */
export const tecnicaSemVideo = (t) => videosDaTecnica(t).every((v) => videoFalhando(v.youtube_id));

export function trocarVideo(tecnicaId, youtubeId) {
  if (youtubeId) estado.videosCustom[tecnicaId] = youtubeId; else delete estado.videosCustom[tecnicaId];
  salvar();
}
// ---------- trechos marcados pelo dono (item 11) ----------
/** Trechos de um vídeo para uma técnica (o mais recente primeiro). */
export function trechosDoVideo(youtubeId, tecnicaId) {
  return (estado.trechos[youtubeId] ?? []).filter((x) => !tecnicaId || x.tecnicaId === tecnicaId)
    .sort((a, b) => (b.editadoEm ?? '').localeCompare(a.editadoEm ?? ''));
}

export const ETAPAS_VIDEO = ['Entrada', 'Controle', 'Ajuste', 'Execução', 'Transição', 'Defesa'];

export function trechoPrincipal(youtubeId, tecnicaId) {
  return trechosDoVideo(youtubeId, tecnicaId).find(x => !x.favorito) ?? null;
}

/** O trecho marcado da técnica, num dos vídeos dela: { youtube_id, inicio_seg, fim_seg, ... } ou null. */
export function trechoDaTecnica(t) {
  if (!t) return null;
  for (const v of videosDaTecnica(t)) {
    const x = trechoPrincipal(v.youtube_id, t.id);
    if (x) return { ...x, youtube_id: v.youtube_id };
  }
  return null;
}

/**
 * Marca (ou corrige) o trecho de um vídeo para uma técnica. Sem id ou novo, a marcação comum
 * atualiza o trecho principal. Favoritos são independentes. Devolve o trecho salvo.
 */
export function marcarTrecho({ youtubeId, tecnicaId, inicio_seg, fim_seg = null, nota, etapa, favorito, id, novo = false }) {
  const ini = Math.max(0, Math.floor(Number(inicio_seg)));
  const fim = fim_seg == null || fim_seg === '' ? null : Math.ceil(Number(fim_seg));
  if (!youtubeId || !Number.isFinite(ini)) throw new Error('Marque onde o trecho começa.');
  if (fim != null && !(Number.isFinite(fim) && fim > ini)) throw new Error('O fim precisa vir depois do começo.');
  const lista = estado.trechos[youtubeId] ?? [];
  const existente = id != null ? lista.find(x => x.id === id && x.tecnicaId === tecnicaId)
    : novo || favorito ? null : trechoPrincipal(youtubeId, tecnicaId);
  if (id != null && !existente) throw new Error('Marcação não encontrada neste vídeo e técnica.');
  if (etapa === undefined) etapa = existente?.etapa;
  if (etapa && !ETAPAS_VIDEO.includes(etapa)) throw new Error('Etapa inválida.');
  if (favorito === undefined) favorito = existente?.favorito;
  if (favorito != null && typeof favorito !== 'boolean') throw new Error('Favorito inválido.');
  if (nota === undefined) nota = existente?.nota;
  // Duas edições no mesmo milissegundo também precisam de ordem ao sincronizar.
  const agora = Date.now();
  const anterior = Date.parse(trechosDoVideo(youtubeId, tecnicaId)[0]?.editadoEm);
  const editadoEm = new Date(anterior >= agora && anterior < agora + 1000 ? anterior + 1 : agora).toISOString();
  const trecho = { id: existente?.id ?? novoId(), inicio_seg: ini, fim_seg: fim, tecnicaId,
    ...(etapa ? { etapa } : {}), ...(favorito ? { favorito } : {}),
    nota: String(nota ?? '').trim().slice(0, 200), editadoEm };
  estado.trechos = { ...estado.trechos, [youtubeId]: [...lista.filter((x) => x.id !== trecho.id), trecho].sort((a, b) => a.inicio_seg - b.inicio_seg) };
  salvar();
  return trecho;
}

/** Apaga um trecho (fica em `excluidos` para a sincronização não trazê-lo de volta). */
export function excluirTrecho(youtubeId, id) {
  const lista = (estado.trechos[youtubeId] ?? []).filter((x) => x.id !== id);
  const trechos = { ...estado.trechos };
  if (lista.length) trechos[youtubeId] = lista; else delete trechos[youtubeId];
  estado.trechos = trechos;
  estado.excluidos[id] = new Date().toISOString();
  salvar();
}

/** Quantos trechos estão marcados. */
export const totalTrechos = () => Object.values(estado.trechos).reduce((n, l) => n + l.length, 0);

/** JSON dos trechos para a base, que é pública: a nota do aluno fica de fora. */
export function exportarTrechos() {
  const trechos = Object.entries(estado.trechos).flatMap(([youtube_id, lista]) => lista.map((x) => ({
    youtube_id, tecnica_id: x.tecnicaId ?? null, inicio_seg: x.inicio_seg, fim_seg: x.fim_seg ?? null,
    ...(x.etapa ? { etapa: x.etapa } : {}),
    ...(x.favorito ? { favorito: true } : {}), marcado_por: 'dono', em: x.editadoEm,
  })));
  return JSON.stringify({ app: 'tatame', tipo: 'trechos', exportadoEm: new Date().toISOString(), trechos }, null, 2);
}

/**
 * Usa o tempo da pergunta ou a marcação do aluno. Respeita o vínculo com o vídeo
 * mesmo sem tempo específico. Pergunta de técnica vizinha usa a vizinha.
 */
export function trechoDaPergunta(p, t, youtubeId) {
  const alvo = (p?.vizinha && tecnica(p.vizinha)) || t;
  if (!alvo) return null;
  if (p?.timestamp_seg != null && Number.isFinite(Number(p.timestamp_seg))) {
    const yid = p.youtube_id ?? alvo.videos?.[0]?.youtube_id;
    if (yid) return { youtube_id: yid, inicio_seg: Math.max(0, Math.floor(Number(p.timestamp_seg))), fim_seg: null, tecnicaId: alvo.id };
  }
  if (p?.youtube_id) {
    const video = alvo.videos?.find(v => v.youtube_id === p.youtube_id);
    if (!video) return null;
    const trecho = trechoPrincipal(p.youtube_id, alvo.id) ?? video;
    return { youtube_id: p.youtube_id, inicio_seg: trecho.inicio_seg ?? 0, fim_seg: trecho.fim_seg ?? null, tecnicaId: alvo.id };
  }
  if (!p?.vizinha && youtubeId !== undefined) {
    const trecho = youtubeId && trechoPrincipal(youtubeId, alvo.id);
    return trecho ? { ...trecho, youtube_id: youtubeId } : null;
  }
  return trechoDaTecnica(alvo);
}

/**
 * A revisão do erro só chama de confirmado o intervalo derivado pelo gerador.
 * Marcações pessoais e aulas completas continuam disponíveis com rótulos distintos.
 */
export function revisaoQuiz(p, t, youtubeId) {
  const alvo = p.vizinha ? tecnica(p.vizinha) : t;
  if (!alvo) return null;
  const ativo = p.vizinha ? undefined : youtubeId;
  const valido = id => typeof id === 'string' && /^[\w-]{11}$/.test(id) && !videoFalhando(id);
  const opcoes = videosDaTecnica(alvo).filter(v => valido(v.youtube_id));
  const oficial = id => alvo.videos.some(v => v.youtube_id === id) && valido(id);
  const cortes = (p.revisoes_video ?? []).filter(c => c.tecnica_id === alvo.id && oficial(c.youtube_id) &&
    (!p.youtube_id || (p.youtube_id === c.youtube_id && p.timestamp_seg === c.inicio_seg)) &&
    Number.isSafeInteger(c.inicio_seg) && Number.isSafeInteger(c.fim_seg) &&
    c.inicio_seg >= 0 && c.fim_seg > c.inicio_seg && c.fim_seg - c.inicio_seg <= 30);
  const aprovado = cortes.find(c => c.youtube_id === ativo) ?? cortes[0];
  if (aprovado) return { ...aprovado, origem: 'aprovado', tecnicaId: alvo.id,
    outraAula: !!ativo && aprovado.youtube_id !== ativo };

  // Questões específicas nunca remetem a outra demonstração se a fonte falhar.
  const id = p.youtube_id ?? opcoes.find(v => v.youtube_id === ativo)?.youtube_id ?? opcoes[0]?.youtube_id;
  if (!opcoes.some(v => v.youtube_id === id) || (p.youtube_id && !oficial(id))) return null;
  const pessoal = trechoPrincipal(id, alvo.id);
  return { youtube_id:id, tecnicaId:alvo.id, inicio_seg:pessoal?.inicio_seg ?? 0,
    fim_seg:pessoal?.fim_seg ?? null, origem:pessoal ? 'pessoal' : 'aula' };
}

// ---------- "Mudou no tatame" (item 15) ----------
export const JANELA_NOVIDADES = 60; // dias
export const chaveNovidade = (n) => `${n.tecnica_id}|${n.data}`;

/**
 * Novidades para mostrar hoje: dos últimos 60 dias até hoje (nada do futuro), ainda não vistas,
 * de técnicas que existem. Uma por chave "<técnica>|<data>". Primeiro as técnicas que o aluno já
 * estudou, depois as mais recentes. Só leitura: não mexe no progresso (dominada continua dominada).
 */
export function novidadesParaHoje({ data = hoje(), lista = base.novidades ?? [], max = 2 } = {}) {
  const desde = somarDias(data, -JANELA_NOVIDADES);
  const vistas = estado.novidadesVistas ?? {};
  const porChave = new Map();
  for (const n of Array.isArray(lista) ? lista : []) {
    if (!n?.tecnica_id || !n.data || n.data > data || n.data < desde) continue;
    const t = tecnica(n.tecnica_id);
    if (!t) continue;
    const chave = chaveNovidade(n);
    if (vistas[chave] || porChave.has(chave)) continue;
    porChave.set(chave, { ...n, tecnica_id: t.id, chave, estudada: estudada(t.id), dominada: dominada(t.id) });
  }
  return [...porChave.values()]
    .sort((a, b) => Number(b.estudada) - Number(a.estudada) || b.data.localeCompare(a.data))
    .slice(0, max);
}

/** "ok, visto": guarda as chaves para o cartão não mostrar de novo. */
export function marcarNovidadesVistas(chaves) {
  if (!chaves?.length) return;
  estado.novidadesVistas = { ...estado.novidadesVistas };
  for (const c of chaves) estado.novidadesVistas[c] = true;
  salvar();
}

export function adicionarPeso(data, kg) {
  estado.pesos = estado.pesos.filter((p) => p.data !== data).concat({ data, kg }).sort((a, b) => a.data.localeCompare(b.data));
  salvar();
}
export function definirTrilhaAtual(id, indice) {
  estado.trilhaAtual = id ? { id, indice } : null;
  salvar();
}

// ---------- metas semanais ----------
export function resumoSemana(seg = inicioSemana(hoje())) {
  const fim = somarDias(seg, 6);
  const dentro = (d) => d >= seg && d <= fim;
  const treinos = estado.treinos.filter((t) => dentro(t.data)).length;
  const estudos = new Set([...estado.analises.map((a) => a.data), ...diasArquivados()].filter(dentro)).size;
  const mobilidade = estado.mobilidade.sessoes.filter((s) => dentro(s.data)).length;
  const { metaTreinos, metaEstudos, mobilidadeDesde } = estado.config;
  // A meta de mobilidade só vale a partir da semana em que a rotina entrou no app.
  const metaMobilidade = seg >= (mobilidadeDesde ?? seg) ? estado.config.metaMobilidade : 0;
  return {
    seg, treinos, estudos, mobilidade, metaTreinos, metaEstudos, metaMobilidade,
    pausa: pausaDaSemana(seg),
    cumprida: treinos >= metaTreinos && estudos >= metaEstudos && mobilidade >= metaMobilidade,
  };
}

// ---------- pausa da semana ----------
/** Lesão, viagem ou descanso: a semana pausada não soma nem zera a sequência de semanas. Não mexe na sequência de dias. */
export const MOTIVOS_PAUSA = { lesao: 'Lesão', viagem: 'Viagem', descanso: 'Descanso' };
function normalizarPausas(p) {
  return Object.fromEntries(Object.entries(p && typeof p === 'object' ? p : {}).filter(([seg, x]) =>
    /^\d{4}-\d{2}-\d{2}$/.test(seg) && MOTIVOS_PAUSA[x?.motivo] && typeof x.ativa === 'boolean'));
}
export const pausaDaSemana = (seg = inicioSemana(hoje())) => (estado.pausas?.[seg]?.ativa ? estado.pausas[seg].motivo : null);
/** Só a semana atual e a anterior podem mudar. motivo null retira a pausa. */
export function pausarSemana(motivo, seg = inicioSemana(hoje())) {
  const atual = inicioSemana(hoje());
  if (![atual, somarDias(atual, -7)].includes(seg) || (motivo && !MOTIVOS_PAUSA[motivo])) return false;
  estado.pausas[seg] = { motivo: motivo ?? estado.pausas[seg]?.motivo ?? 'descanso', ativa: !!motivo, editadoEm: new Date().toISOString() };
  salvar();
  return true;
}

/** Datas com análise nos anos arquivados. */
const diasArquivados = () => anosDoArquivo().flatMap((r) => Object.keys(r.dias ?? {}));

function primeiraSemana() {
  const datas = [...estado.treinos.map((t) => t.data), ...estado.analises.map((a) => a.data), ...diasArquivados(), ...estado.mobilidade.sessoes.map((s) => s.data)];
  return datas.length ? inicioSemana(datas.sort()[0]) : inicioSemana(hoje());
}

/** Sequência de semanas cumpridas seguidas (a semana atual só conta quando já está cumprida). */
export function sequenciaSemanas() {
  let seg = inicioSemana(hoje());
  let n = 0;
  if (resumoSemana(seg).cumprida) n++;
  seg = somarDias(seg, -7);
  const limite = primeiraSemana();
  for (; seg >= limite; seg = somarDias(seg, -7)) {
    const s = resumoSemana(seg);
    if (s.cumprida) n++;
    else if (!s.pausa) break; // semana pausada é pulada
  }
  return n;
}
export function semanasCumpridas() {
  let n = 0;
  for (let seg = primeiraSemana(); seg <= inicioSemana(hoje()); seg = somarDias(seg, 7)) if (resumoSemana(seg).cumprida) n++;
  return n;
}

// ---------- sequência de dias (ofensiva) ----------
/**
 * Um dia conta para a sequência quando você registrou uma aula/treino
 * ou bateu a meta de análises do dia (quiz, aleatório, trilha, revisão ou escolhidas).
 * Dias antigos sem meta guardada usam a meta mínima (3).
 */
/**
 * Treino só conta para a sequência de dias se foi registrado no próprio dia
 * (registrar depois não recupera a sequência; não há escudo).
 * Treinos antigos, de antes desta regra, não têm `criadoEm` e continuam valendo.
 */
export function contaNaSequencia(t) {
  return !t.criadoEm || paraChave(new Date(t.criadoEm)) === t.data;
}

function mapasDoDia() {
  const treinos = new Set(estado.treinos.filter(contaNaSequencia).map((t) => t.data));
  const posicoes = new Map();
  for (const a of estado.analises) {
    if (!posicoes.has(a.data)) posicoes.set(a.data, new Set());
    posicoes.get(a.data).add(a.tecnicaId);
  }
  for (const r of anosDoArquivo()) {
    for (const [d, x] of Object.entries(r.dias ?? {})) {
      if (!posicoes.has(d)) posicoes.set(d, new Set());
      for (const id of listaDia(x)) posicoes.get(d).add(id);
    }
  }
  const h = hoje();
  const meta = (d) => estado.planos[d]?.metaAnalises ?? estado.planos[d]?.metaQuiz ?? (d === h ? tamanhoSequencia() : TAMANHOS_SEQUENCIA[0]);
  const cumprido = (d) => treinos.has(d) || (posicoes.get(d)?.size ?? 0) >= meta(d);
  return { treinos, posicoes, cumprido };
}

export function diaCumprido(data = hoje()) {
  return mapasDoDia().cumprido(data);
}

/**
 * atual: dias seguidos até hoje. Se hoje ainda não foi cumprido, a sequência
 * de ontem continua valendo (em risco) até o fim do dia, como no Duolingo.
 * recorde: maior sequência já feita.
 */
export function sequenciaDias() {
  const { treinos, posicoes, cumprido } = mapasDoDia();
  const h = hoje();
  const hojeFeito = cumprido(h);
  let atual = 0;
  let d = hojeFeito ? h : somarDias(h, -1);
  while (cumprido(d)) { atual++; d = somarDias(d, -1); }

  const datas = [...treinos, ...posicoes.keys()].sort();
  let recorde = 0, corrida = 0, anterior = null;
  for (const dia of new Set(datas)) {
    if (!cumprido(dia)) { corrida = 0; anterior = null; continue; }
    corrida = anterior && somarDias(anterior, 1) === dia ? corrida + 1 : 1;
    anterior = dia;
    recorde = Math.max(recorde, corrida);
  }
  // Últimos 7 dias (do mais antigo para hoje), para os pontinhos da tela Hoje.
  const semana = Array.from({ length: 7 }, (_, i) => { const dia = somarDias(h, i - 6); return { data: dia, feito: cumprido(dia) }; });
  return { atual, recorde: Math.max(recorde, atual), hojeFeito, emRisco: !hojeFeito && atual > 0, semana };
}

// ---------- mobilidade ----------
export const nivelMobilidade = () => estado.mobilidade.nivel;
export const sessoesMobilidade = () => estado.mobilidade.sessoes;
export const mobilidadeDoDia = (data) => estado.mobilidade.sessoes.filter((s) => s.data === data);

/**
 * Registra uma sessão de mobilidade. dificuldade: 'facil' | 'ok' | 'dificil'.
 * Devolve a sugestão: 'subir' (4+ sessões no nível e as 2 últimas sem "difícil"),
 * 'descer' (2 últimas "difícil") ou null.
 */
export function registrarMobilidade({ data = hoje(), nivel = estado.mobilidade.nivel, dificuldade, minutos, feitos = 0, total = 0 }) {
  estado.mobilidade.sessoes.push({ id: novoId(), data, nivel, dificuldade, minutos, feitos, total });
  salvar();
  return sugestaoMobilidade();
}
export function sugestaoMobilidade(sessoesParaSubir = 4, maxNivel = 4) {
  const { nivel, sessoes } = estado.mobilidade;
  const noNivel = sessoes.filter((s) => s.nivel === nivel);
  const ultimas = noNivel.slice(-2);
  if (ultimas.length === 2 && ultimas.every((s) => s.dificuldade === 'dificil') && nivel > 1) return 'descer';
  if (nivel < maxNivel && noNivel.length >= sessoesParaSubir && ultimas.every((s) => s.dificuldade !== 'dificil')) return 'subir';
  return null;
}
export function definirNivelMobilidade(nivel) {
  estado.mobilidade.nivel = nivel;
  salvar();
}

// ---------- "Cena a cena" (antes, "Cadeia do parceiro") ----------
// As regras estão em jogos/cena.js; aqui só ficam as partidas, fora de `analises`: não contam para a meta do dia
// nem para as sequências, e a cena errada não agenda revisão.
// A cena acertada só depois da dica (`quase`) não soma nem quebra a sequência.
const maiorSequencia = (elos) => elos.reduce(([maior, agora], l) => { const n = l.acertou ? agora + !l.quase : 0; return [Math.max(maior, n), n]; }, [0, 0])[0];

/**
 * Guarda uma partida: elos = [{ de, certa, escolhida, acertou, quase? }], com a primeira escolha de cada cena.
 * acertos = maior sequência certa: antes o erro encerrava a partida, então o recorde vale igual nas duas versões.
 */
export function registrarCadeia({ inicio, elos }) {
  const partida = { id: novoId(), data: hoje(), ts: Date.now(), inicio, elos, acertos: maiorSequencia(elos) };
  estado.cadeia.partidas.push(partida);
  salvar();
  return partida;
}

/** Recorde de elos certos seguidos numa partida. */
export const recordeCadeia = () => Math.max(0, ...estado.cadeia.partidas.map((p) => p.acertos ?? 0));

/** Onde travou: técnicas em que a última escolha foi errada (a mais recente primeiro). */
export function elosFracos() {
  const ultimo = new Map();
  for (const p of estado.cadeia.partidas) for (const l of p.elos ?? []) ultimo.set(l.de, { ...l, ts: p.ts, data: p.data });
  return [...ultimo.values()].filter((l) => !l.acertou && tecnica(l.de)).sort((a, b) => (b.ts ?? 0) - (a.ts ?? 0));
}

// ---------- kimono e sem kimono ----------
/** Treinos e técnicas separados por modalidade, para ver o progresso de kimono e sem kimono juntos. */
export function resumoModalidades(desde = null) {
  const treinos = {};
  for (const k of ['gi', 'nogi']) {
    const ts = estado.treinos.filter((t) => (t.kimono ?? 'gi') === k && (!desde || t.data >= desde));
    treinos[k] = { n: ts.length, horas: ts.reduce((s, t) => s + (Number(t.duracaoMin) || 0), 0) / 60 };
  }
  const tecnicas = {};
  for (const m of ['gi', 'nogi', 'ambos']) {
    const ts = base.tecnicas.filter((t) => t.modalidade === m);
    let acertos = 0, perguntas = 0;
    for (const t of ts) { const p = progresso(t.id); acertos += p.acertos; perguntas += p.perguntas; }
    tecnicas[m] = { total: ts.length, estudadas: ts.filter((t) => estudada(t.id)).length, dominadas: ts.filter((t) => dominada(t.id)).length, acerto: perguntas ? acertos / perguntas : null };
  }
  return { treinos, tecnicas };
}

// ---------- domínio e prontidão ----------
export function dominioPorBloco() {
  return base.blocos.map((b) => {
    const ts = base.tecnicas.filter((t) => t.bloco === b.id);
    let acertos = 0, perguntas = 0, estudadas = 0, feitas = 0, dominadas = 0;
    for (const t of ts) {
      const p = progresso(t.id);
      acertos += p.acertos; perguntas += p.perguntas;
      if (p.tentativas) estudadas++;
      if (passouNoQuiz(p)) feitas++;
      if (p.dominada) dominadas++;
    }
    return { bloco: b, total: ts.length, estudadas, feitas, dominadas, acerto: perguntas ? acertos / perguntas : null };
  });
}

export function prontidaoExame() {
  // Só as técnicas do roteiro do exame contam aqui; a fase de evolução tem resumo próprio.
  const doExame = tecnicasDaFase('exame');
  let acertos = 0, perguntas = 0;
  for (const t of doExame) { const p = progresso(t.id); acertos += p.acertos; perguntas += p.perguntas; }
  const acerto = perguntas ? acertos / perguntas : 0;
  const obrigatorias = doExame.filter((t) => t.obrigatoria);
  // Feita = passou no quiz. É o que conta no exame (pedido do dono, 01/01/2027).
  const faltam = obrigatorias.filter((t) => !feita(t.id));
  const estudadas = doExame.filter((t) => estudada(t.id)).length, feitas = doExame.filter((t) => feita(t.id)).length;
  return { acerto, perguntas, obrigatorias, faltam, estudadas, feitas, total: doExame.length, pronto: acerto >= META_EXAME && faltam.length === 0 && perguntas > 0 };
}

/** Resumo da fase de evolução (técnicas além do exame). */
export function resumoEvolucao() {
  const ts = tecnicasDaFase('evolucao');
  return {
    total: ts.length,
    estudadas: ts.filter((t) => estudada(t.id)).length,
    feitas: ts.filter((t) => feita(t.id)).length,
    dominadas: ts.filter((t) => dominada(t.id)).length,
  };
}

/** Séries semanais para os gráficos (últimas n semanas). */
export function seriesSemanais(n = 12) {
  const atual = inicioSemana(hoje());
  const semanas = Array.from({ length: n }, (_, i) => somarDias(atual, -7 * (n - 1 - i)));
  const dominadasDatas = Object.values(estado.progresso).filter((p) => p.dominada && p.dominadaEm).map((p) => p.dominadaEm);
  return semanas.map((seg) => {
    const fim = somarDias(seg, 6);
    const dentro = (d) => d >= seg && d <= fim;
    const an = estado.analises.filter((a) => dentro(a.data));
    const arq = anosDoArquivo().flatMap((r) => Object.entries(r.dias ?? {})).filter(([d]) => dentro(d)).map(([, x]) => x);
    const ac = an.reduce((s, a) => s + a.acertos, 0) + arq.reduce((s, x) => s + (x[1] ?? 0), 0);
    const tot = an.reduce((s, a) => s + a.total, 0) + arq.reduce((s, x) => s + (x[2] ?? 0), 0);
    const tr = estado.treinos.filter((t) => dentro(t.data));
    return {
      seg,
      acerto: tot ? ac / tot : null,
      dominadas: dominadasDatas.filter((d) => d <= fim).length,
      treinos: tr.length,
      horas: tr.reduce((s, t) => s + (Number(t.duracaoMin) || 0), 0) / 60,
      mobilidade: estado.mobilidade.sessoes.filter((s) => dentro(s.data)).length,
    };
  });
}

// ---------- área Jogar ----------
// Treino livre: nada aqui conta para a meta do dia, as sequências ou o domínio.
export function registrarLuta(resumo) {
  const p = { id: novoId(), data: hoje(), ts: Date.now(), ...resumo };
  estado.jogos.partidas.push(p);
  salvar();
  return p;
}
/** Exame simulado encerrado: [{ id, r }], ou com { escrita, passos } quando foi de memória. Ver simulado.js. */
export function registrarSimulado(itens, roleta = false) {
  estado.jogos.simulados = normalizarSimulados([...estado.jogos.simulados, { id: novoId(), data: hoje(), ts: Date.now(), itens, ...(roleta ? { roleta: true } : {}) }]);
  salvar();
}
/** Efeito dominó: guarda só o recorde. Devolve se foi batido. */
export function registrarDomino(resultado) {
  const antes = estado.jogos.domino;
  const novo = melhorDomino(antes, normalizarDomino({ ...resultado, em: new Date().toISOString() }));
  if (novo === antes) return false;
  estado.jogos.domino = novo;
  salvar();
  return true;
}
export function salvarBaralho(ids) {
  estado.jogos.baralho = { ids: [...new Set(ids)], editadoEm: new Date().toISOString() };
  salvar();
}
/** Só a primeira resposta do dia fica guardada. */
export function registrarPrincipio(data, acertos) {
  if (estado.jogos.principios[data]) return;
  estado.jogos.principios[data] = { acertos, em: new Date().toISOString() };
  salvar();
}

/** Sombra e Três segundos antes: só a última resposta de cada pergunta. */
export function registrarLeitura(id, acertou) {
  estado.jogos.leitura[id] = { resultado: acertou ? 'acertou' : 'errou', em: new Date().toISOString() };
  salvar();
}
export function registrarConserto(id, resultado) {
  estado.jogos.consertos[id] = { resultado, em: new Date().toISOString() };
  salvar();
}

// A simulação é treino livre e não altera notas, revisões ou domínio.
function simulacaoValida(s) {
  return typeof s?.id === 'string' && s.id && Number.isFinite(s.ts) &&
    ['pressao', 'guardeiro', 'defensivo'].includes(s.estilo) && [1, 2, 3].includes(s.nivel) &&
    [3, 4, 5].includes(s.total) && Number.isInteger(s.acertos) && s.acertos >= 0 &&
    s.acertos <= s.total && typeof s.tecnicaId === 'string';
}

export function registrarSimulacao({ estilo, nivel, acertos, total, tecnicaId, errosIds = [] }) {
  const s = { id: novoId(), data: hoje(), ts: Date.now(), estilo, nivel, acertos, total, tecnicaId };
  if (!simulacaoValida(s)) throw Error('Resultado de simulação inválido.');
  if (Array.isArray(errosIds) && errosIds.length) s.errosIds = [...new Set(errosIds.filter(x => typeof x === 'string' && tecnica(x)))].slice(0,total);
  estado.simulacoes.push(s);
  salvar();
  return s;
}

// ---------- conquistas ----------
const marcos = (lista, prefixo, nome, desc, contar) =>
  lista.map((n) => ({ id: `${prefixo}-${n}`, grupo: prefixo, nome: nome(n), descricao: desc(n), teste: () => contar() >= n }));

/** Posições diferentes já aprovadas (o que a conquista "N análises" conta). */
export const posicoesAprovadas = () => new Set([
  ...estado.analises.filter((a) => a.aprovada).map((a) => a.tecnicaId),
  ...anosDoArquivo().flatMap((r) => Object.entries(r.tecnicas ?? {}).filter(([, [, ap]]) => ap > 0).map(([id]) => id)),
]).size;

/**
 * Etapa "Levou ao tatame": técnicas do bloco marcadas como tentadas (plano.tentou = 'sim')
 * no registro de treino. Treino registrado depois do dia também vale.
 */
export const TATAME_POR_BLOCO = { 2: 1, 10: 1 };
export const metaTatameBloco = (blocoId, total = Infinity) => Math.min(total, TATAME_POR_BLOCO[blocoId] ?? 3);
export function tentadasNoBloco(blocoId) {
  const ids = new Set();
  for (const t of estado.treinos) {
    const id = t.plano?.tecnicaId;
    if (id && t.plano.tentou === 'sim' && tecnica(id)?.bloco === blocoId) ids.add(tecnica(id).id);
  }
  return ids.size;
}

/** As 3 etapas de um bloco: Estudou → Levou ao tatame → Dominou. */
export function etapasBloco(blocoId) {
  const ts = base.tecnicas.filter((t) => t.bloco === blocoId);
  const aprovadas = ts.filter((t) => progresso(t.id).aprovacoes > 0).length;
  const dominadas = ts.filter((t) => dominada(t.id)).length;
  const meta = metaTatameBloco(blocoId, ts.length);
  const tentadas = tentadasNoBloco(blocoId);
  return {
    total: ts.length, aprovadas, dominadas, tentadas, metaTatame: meta,
    estudou: ts.length > 0 && aprovadas === ts.length,
    tatame: tentadas >= meta,
    dominou: ts.length > 0 && dominadas === ts.length,
  };
}

export function definicoesConquistas() {
  return [
    ...marcosJogo(estado, hoje()),
    ...marcosDominio(estado, base.tecnicas),
    ...marcos([10, 50, 100, 250], 'treinos', (n) => `${n} treinos`, (n) => `Registrou ${n} treinos.`, () => estado.treinos.length),
    // Conta posições diferentes aprovadas (quem já ganhou pela regra antiga mantém a conquista).
    ...marcos([10, 50, 100], 'analises', (n) => `${n} análises`, (n) => `Aprovou ${n} posições diferentes.`, posicoesAprovadas),
    ...marcos([5, 25, 50], 'mobilidade', (n) => `${n} sessões de mobilidade`, (n) => `Fez ${n} sessões da rotina de mobilidade.`, () => estado.mobilidade.sessoes.length),
    ...marcos([3, 7, 30, 100, 365], 'dias', (n) => `${n} dias seguidos`, (n) => `Manteve a sequência por ${n} dias seguidos.`, () => sequenciaDias().recorde),
    ...marcos([4, 12, 26, 52], 'semanas', (n) => `${n} semanas`, (n) => `Cumpriu a meta semanal ${n} vezes.`, semanasCumpridas),
    { id: 'nivel-5', grupo: 'sequencia', nome: 'Sequência de 5', descricao: 'Subiu a sequência de análises de 3 para 5.', teste: () => estado.sequencia.nivel >= 1 },
    { id: 'nivel-7', grupo: 'sequencia', nome: 'Sequência de 7', descricao: 'Subiu a sequência de análises de 5 para 7.', teste: () => estado.sequencia.nivel >= 2 },
    // Conquista de bloco em 3 etapas. "bloco-N" (Dominou) é o id antigo: quem já tinha, mantém.
    ...base.blocos.flatMap((b) => {
      const meta = metaTatameBloco(b.id, base.tecnicas.filter((t) => t.bloco === b.id).length);
      return [
        { id: `bloco-${b.id}-estudou`, grupo: 'bloco', bloco: b.id, etapa: 1, nome: `Estudou ${b.nome}`, descricao: `Todas as técnicas de ${b.nome} aprovadas ao menos uma vez.`, teste: () => etapasBloco(b.id).estudou },
        { id: `bloco-${b.id}-tatame`, grupo: 'bloco', bloco: b.id, etapa: 2, nome: `Levou ${b.nome} ao tatame`, descricao: `Tentou no rola ${meta === 1 ? '1 técnica' : `${meta} técnicas`} de ${b.nome}.`, teste: () => etapasBloco(b.id).tatame },
        { id: `bloco-${b.id}`, grupo: 'bloco', bloco: b.id, etapa: 3, nome: `Dominou ${b.nome}`, descricao: `Todas as técnicas de ${b.nome} dominadas.`, teste: () => etapasBloco(b.id).dominou },
      ];
    }),
  ];
}

let verificando = false;
function verificarConquistas() {
  if (verificando || !base.tecnicas.length) return;
  verificando = true;
  const novas = [];
  for (const c of definicoesConquistas()) {
    if (!estado.conquistas[c.id] && c.teste()) {
      estado.conquistas[c.id] = hoje();
      novas.push(c);
    }
  }
  if (novas.length) armazenamento?.salvar(estado);
  verificando = false;
  // Perfis antigos podem receber vários graus de uma vez. Anuncie só o mais alto.
  const maior = novas.filter(c => c.grupo === 'dominio').at(-1);
  for (const c of novas) if (c.grupo !== 'dominio' || c === maior) ouvintes.forEach(fn => fn(c));
}

// ---------- backup (item 20: importar = voltar àquele ponto, com "Desfazer importação") ----------
/** Cópia do progresso de antes da última importação (só neste aparelho, fora da sincronização). */
export const CHAVE_ANTES_IMPORTAR = 'tatame.antes-importar';
export const DIAS_DESFAZER = 7;

/** Backup completo: o estado e o detalhe dos anos arquivados que este aparelho tem. */
export function exportar() {
  const arquivo = armazenamento?.carregarArquivo?.() ?? {};
  return JSON.stringify({
    app: 'tatame', versao: VERSAO_ESTADO, exportadoEm: new Date().toISOString(), estado,
    ...(Object.keys(arquivo).length ? { arquivo } : {}),
  }, null, 2);
}

/** Lê um backup sem mexer em nada: { estado, arquivo } ou erro com mensagem para o aluno. */
export function lerBackup(texto) {
  let dados;
  try { dados = JSON.parse(texto); } catch { throw new Error('Arquivo não parece um backup do Tatame.'); }
  const bruto = dados?.estado ?? dados;
  if (!bruto || typeof bruto !== 'object' || (dados.app && dados.app !== 'tatame') || !Array.isArray(bruto.treinos) || !Array.isArray(bruto.analises)) {
    throw new Error('Arquivo não parece um backup do Tatame.');
  }
  if ((bruto.versao ?? 1) > VERSAO_ESTADO) throw new Error('Este backup foi feito por uma versão mais nova do app. Recarregue a página para atualizar e tente de novo.');
  return { estado: migrar(bruto), arquivo: dados.arquivo ? limparArquivo(dados.arquivo) : null };
}

/**
 * Troca o progresso por outro, como "voltar àquele ponto": marca `importadoEm` (o lado importado vence
 * a mescla, ver venceImportacao) e deixa como apagados os registros de agora que não estão no novo,
 * para nenhum aparelho trazê-los de volta.
 */
function voltarPara(novo, arquivo) {
  const em = new Date().toISOString();
  const ficam = new Set(idsRegistros(novo));
  const excluidos = { ...novo.excluidos };
  for (const id of idsRegistros(estado)) if (!ficam.has(id)) excluidos[id] = em;
  // O detalhe dos anos arquivados que vier no backup é juntado ao deste aparelho (história não se apaga).
  if (arquivo && Object.keys(arquivo).length) armazenamento?.guardarArquivo?.(arquivo);
  estado = remapear({ ...novo, excluidos, importadoEm: em });
  salvar();
}

/** Importa um backup. Antes, guarda o progresso atual para "Desfazer importação" (7 dias). */
export function importar(texto) {
  const { estado: novo, arquivo } = lerBackup(texto), copia = armazenamento?.lerLocal?.(CHAVE_ANTES_IMPORTAR) ?? null;
  if (armazenamento?.gravarLocal && !armazenamento.gravarLocal(CHAVE_ANTES_IMPORTAR, { em: new Date().toISOString(), estado })) {
    throw new Error('Não há espaço neste aparelho para guardar a cópia do progresso atual. Nada foi mudado.');
  }
  const antes = estado;
  // Se o arquivo quebrar o app, nada muda: volta o que estava aqui, neste aparelho e na nuvem.
  try { voltarPara(novo, arquivo); } catch (e) {
    estado = antes; armazenamento?.salvar(antes); armazenamento?.gravarLocal?.(CHAVE_ANTES_IMPORTAR, copia); // o “Desfazer” anterior continua valendo
    throw new Error('Este backup está estragado e não pôde ser importado. Nada foi mudado.', { cause: e });
  }
}

/** A última importação ainda pode ser desfeita? Devolve { em } ou null (depois de 7 dias, a cópia é apagada). */
export function importacaoDesfazivel() {
  const c = armazenamento?.lerLocal?.(CHAVE_ANTES_IMPORTAR);
  if (!c?.em || !c.estado) return null;
  if (Date.now() - new Date(c.em).getTime() > DIAS_DESFAZER * 86400000) {
    armazenamento.gravarLocal?.(CHAVE_ANTES_IMPORTAR, null);
    return null;
  }
  return { em: c.em };
}

/** Volta ao progresso de antes da importação (também na nuvem, do mesmo jeito que importar). */
export function desfazerImportacao() {
  if (!importacaoDesfazivel()) throw new Error('Não há importação para desfazer (a cópia fica guardada por 7 dias).');
  const c = armazenamento.lerLocal(CHAVE_ANTES_IMPORTAR);
  voltarPara(migrar(c.estado), null);
  armazenamento.gravarLocal?.(CHAVE_ANTES_IMPORTAR, null);
}

export const rotuloBloco = (t) => nomeBloco(t.bloco);
