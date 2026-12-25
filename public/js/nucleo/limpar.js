// Porta de entrada do progresso salvo: vale ao abrir, importar e sincronizar.
// Lista que não é lista, número que é texto e código com sinais de HTML não passam. O que o aluno escreveu fica como está.
const objeto = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
// Campos que o app usa como código, data ou número, e por isso vão direto para links, atributos e contas.
const CODIGO = /(^|_)(id|ids|inicio|tipo|tipos|data|em|dia|proxima|ultima|modo|kimono|foco|tema|nivel|etapa|estilo|testou|resultado|seg)$|Id$|Ids$|Em$|Desde$|^meta[A-Z]|^duracao|^(minutos|feitos|total|tentativas|aprovacoes|acertos|perguntas|erradas|vezes|ts|peso|hora|escolhida|certa|de|chave|codigo|faixa|dor|energia|dificuldade|progresso)$/;
const LIVRE = /texto|nota|duvida|coment|observ|nome|local|parceiro|professor|frase/i;
const PERIGO = /[<>"'`&]/g;
const limparTexto = (s) => s.replace(PERIGO, '');

/** Tira sinais de HTML dos códigos, em qualquer profundidade. Lista de códigos também conta. */
function codigos(x, chave = '') {
  if (typeof x === 'string') return CODIGO.test(chave) && !LIVRE.test(chave) ? limparTexto(x) : x;
  if (Array.isArray(x)) return x.map((v) => codigos(v, chave));
  if (!objeto(x)) return x;
  return Object.fromEntries(Object.entries(x).filter(([k]) => k !== '__proto__').map(([k, v]) => [limparTexto(k), codigos(v, k)]));
}

/** Dá a `valor` a mesma forma de `modelo`: lista é lista, número é número. O que falta vem do modelo. */
export function comForma(valor, modelo) {
  if (Array.isArray(modelo)) return Array.isArray(valor) ? valor : modelo;
  if (objeto(modelo)) {
    if (!objeto(valor)) return modelo;
    const r = { ...valor };
    for (const [k, m] of Object.entries(modelo)) r[k] = comForma(valor[k], m);
    return r;
  }
  if (typeof modelo === 'number') return valor != null && valor !== '' && Number.isFinite(+valor) ? +valor : modelo;
  if (typeof modelo === 'string') return valor == null || typeof valor === 'object' ? modelo : String(valor);
  return valor === undefined ? modelo : valor;
}

const DATA = /^\d{4}-\d{2}-\d{2}$/, VIDEO = /^[\w-]{11}$/;
const itens = (l) => (Array.isArray(l) ? l.filter(objeto) : []);
const textos = (l) => (Array.isArray(l) ? l.filter((x) => typeof x === 'string') : []);
const mapa = (x, f) => Object.fromEntries(Object.entries(objeto(x) ? x : {}).map(([k, v]) => [k, f(v, k)]).filter(([, v]) => v != null));
const PROGRESSO = { tentativas: 0, aprovacoes: 0, acertos: 0, perguntas: 0, dominada: false };
const LIVRES = ['funcionou', 'naoFuncionou', 'funcionouRola', 'duvidas', 'duvidaPerguntada', 'dorLocal']; // o que o aluno escreve no treino
const numeros = (x, nomes) => ({ ...x, ...Object.fromEntries(nomes.filter((n) => n in x && x[n] != null).map((n) => [n, Number.isFinite(+x[n]) ? +x[n] : 0])) });

/** Detalhe dos anos encerrados: só ano de verdade, com lista de análises. */
export const limparArquivo = (arquivo) => Object.fromEntries(Object.entries(objeto(arquivo) ? arquivo : {}).filter(([ano, l]) => /^20\d\d$/.test(ano) && Array.isArray(l)).map(([ano, l]) => [ano, codigos(itens(l)).filter((a) => a.id && DATA.test(a.data))]));

/** Estado salvo → estado com a forma que o app espera. Nunca falha, nem com arquivo estragado. */
export function limparEstado(salvo, modelo) {
  const e = comForma(codigos(salvo), modelo), sessoes = itens(e.mobilidade.sessoes).filter((s) => DATA.test(s.data));
  return {
    ...e,
    config: { ...e.config, foco: ['todas', 'gi', 'nogi'].includes(e.config.foco) ? e.config.foco : 'todas' },
    mobilidade: { ...e.mobilidade, sessoes: sessoes.map((s) => numeros(s, ['nivel', 'minutos', 'feitos', 'total'])) },
    analises: itens(e.analises).filter((a) => DATA.test(a.data)).map((a) => ({ ...numeros(a, ['acertos', 'total', 'ts']), ...(a.perguntas ? { perguntas: textos(a.perguntas) } : {}), ...(a.erradas ? { erradas: textos(a.erradas) } : {}) })),
    treinos: itens(e.treinos).filter((t) => DATA.test(t.data)).map((t) => {
      const r = numeros(t, ['duracaoMin', 'ts']);
      for (const k of ['tecnicaIds', 'tipos', 'naoFuncionouIds', 'funcionouIds']) if (k in r) r[k] = textos(r[k]);
      for (const k of LIVRES) if (k in r && typeof r[k] !== 'string') r[k] = typeof r[k] === 'number' ? String(r[k]) : '';
      return r;
    }),
    simulacoes: itens(e.simulacoes), pesos: itens(e.pesos).filter((p) => DATA.test(p.data) && Number.isFinite(+p.kg)).map((p) => ({ ...p, kg: +p.kg })), caderno: itens(e.caderno).map((c) => ({ ...c, tecnicaIds: textos(c.tecnicaIds) })),
    cadeia: { ...e.cadeia, partidas: itens(e.cadeia.partidas).map((p) => ({ ...numeros(p, ['acertos', 'ts']), elos: itens(p.elos) })) },
    planos: mapa(e.planos, (p) => (objeto(p) ? p : null)),
    progresso: mapa(e.progresso, (p) => {
      if (!objeto(p)) return null;
      const r = objeto(p.revisao) && DATA.test(p.revisao.proxima) ? { ...p.revisao, etapa: Number.isFinite(+p.revisao.etapa) ? +p.revisao.etapa : 0 } : null;
      return { ...comForma(p, PROGRESSO), dominada: p.dominada === true, revisao: r };
    }),
    videosFalhos: mapa(e.videosFalhos, (v) => (objeto(v) ? v : null)),
    videosCustom: mapa(e.videosCustom, (v) => (VIDEO.test(v) ? v : null)),
    perfil: { ...e.perfil, guardas: textos(e.perfil.guardas) },
    conquistas: mapa(e.conquistas, (d) => (typeof d === 'string' ? d : null)),
  };
}
