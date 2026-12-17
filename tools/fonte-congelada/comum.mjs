// Formato compacto de autoria das técnicas. O gerador (tools/gerar-dados.mjs)
// transforma isto em public/data/tecnicas.json, com perguntas geradas.

export const POS = {
  SOLO: 'Exercício individual',
  EP: 'Em pé',
  EPA: 'Em pé – agarrado pelo agressor',
  GFb: 'Guarda fechada – por baixo',
  GFc: 'Guarda fechada – por cima',
  GAb: 'Guarda aberta – por baixo',
  GAc: 'Guarda aberta – por cima',
  GBb: 'Guarda borboleta – por baixo',
  MGb: 'Meia guarda – por baixo',
  MGc: 'Meia guarda – por cima',
  CKb: '100 kg – por baixo',
  CKc: '100 kg – por cima',
  KSb: 'Kesa-gatame – por baixo',
  JBb: 'Joelho na barriga – por baixo',
  JBc: 'Joelho na barriga – por cima',
  NSb: 'Norte-sul – por baixo',
  NSc: 'Norte-sul – por cima',
  MTb: 'Montada – por baixo',
  MTc: 'Montada – por cima',
  CTd: 'Costas – defendendo',
  CTa: 'Costas – atacando',
  QAb: '4 apoios – por baixo',
  QAc: '4 apoios – por cima',
  FIN: 'Finalização',
  // Fase de evolução
  GSb: 'Guarda sentada – por baixo',
  GBc: 'Guarda borboleta – por cima',
  DLRb: 'De La Riva – por baixo',
  DLRc: 'De La Riva – por cima',
  RDLRb: 'Reverse De La Riva – por baixo',
  RDLRc: 'Reverse De La Riva – por cima',
  Xb: 'Guarda X – por baixo',
  SLXb: 'Single-leg X – por baixo',
  LAb: 'Guarda laço – por baixo',
  LAc: 'Guarda laço – por cima',
  WGb: 'Worm guard – por baixo',
  F50: '50/50',
  DHb: 'Meia guarda profunda – por baixo',
  DHc: 'Meia guarda profunda – por cima',
  LKb: 'Lockdown (meia guarda travada) – por baixo',
  KGb: 'K-guard – por baixo',
  INV: 'Guarda invertida (de cabeça para baixo)',
  HQc: 'Headquarters – por cima',
  LDc: 'Leg drag – por cima',
  AGa: 'Ashi garami – atacando',
  AGd: 'Ashi garami – defendendo',
  SDa: 'Saddle (inside sankaku) – atacando',
  SDd: 'Saddle (inside sankaku) – defendendo',
  CRc: 'Crucifixo – por cima',
  CRb: 'Crucifixo – por baixo',
  TRK: 'Truck',
  CRAB: 'Crab ride',
  SMc: 'Montada em S',
  FHc: 'Gravata de frente (front headlock) – por cima',
};

const lista = (s) => (s ? s.split(';').map((x) => x.trim()).filter(Boolean) : []);
const ids = (s) => (s ? s.split(/[,\s]+/).filter(Boolean) : []);

// Vídeo: "ID" (pt), "ID@es", "ID@en"; sufixo "!" = vídeo de revisão que cobre
// várias técnicas (não é específico desta).
function videos(s) {
  return ids(s).map((v) => {
    // O "!" pode vir antes ou depois do idioma ("ID!@es" ou "ID@es!").
    let [youtube_id, idioma = 'pt'] = v.split('@');
    const revisao = youtube_id.endsWith('!') || idioma.endsWith('!');
    youtube_id = youtube_id.replace(/!$/, '');
    idioma = idioma.replace(/!$/, '');
    return revisao ? { youtube_id, idioma, revisao: true } : { youtube_id, idioma };
  });
}

/**
 * T(id, nivel, nome, partida, chegada, objetivoTipo, objetivo, prerequisito,
 *   passos, pontos, erro, principios, reacao, continuacao, conexoes, videos, extra)
 * principios: "chave1,chave2" (a primeira é a principal)
 */
export function T(id, nivel, nome, de, para, ot, o, pr, p, a, e, pc, r, c, cx, v, extra = {}) {
  return {
    id, nivel, nome,
    posicao_partida: de, posicao_chegada: para,
    objetivo_tipo: ot, objetivo: o, prerequisito: pr,
    passos: lista(p), pontos_atencao: lista(a), erro_comum: e,
    principios: ids(pc), reacao_parceiro: r || '', continuacao: c || null,
    conexoes: ids(cx), videos: videos(v), ...extra,
  };
}
