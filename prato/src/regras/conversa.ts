// Entende o que você escreve no chat: comida, peso, água, pedido de resumo. Sem internet e sem IA.
// A regra de ouro: nunca adivinhar calado. Porção que você não disse volta com `estimada`, e alimento em dúvida volta com opções.
import { lerCardio } from './cardio.ts';
import type { Alimento, Lido, Mensagem, RefeicaoId } from '../tipos.ts';
import { buscar, densidade, item, palavras, simples } from './alimentos.ts';

const NUMEROS: Record<string, number> = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, doze: 12, meia: 0.5, meio: 0.5, metade: 0.5 };
// jeito de escrever → medida da base
const MEDIDAS: [RegExp, string][] = [
  [/^(colher(es)?( de)? sopa|colher(es)?( de)? s\b|cs\b)/, 'colher de sopa'], [/^(colher(es)?( de)? sobremesa)/, 'colher de sobremesa'], [/^(colher(es)?( de)? cha\b|cc\b)/, 'colher de chá'], [/^(colher(es)?( de)? cafe\b)/, 'colher de café'],
  [/^(colher(es)?( de)? (arroz|servir))( de servir)?/, 'colher de arroz (de servir)'], [/^colher(es)?\b/, 'colher de sopa'], [/^conchas?\b/, 'concha'], [/^escumadeiras?\b/, 'escumadeira'],
  [/^copos? americanos?/, 'copo americano'], [/^copos? de requeijao/, 'copo de requeijão'], [/^copos? grandes?/, 'copo grande'], [/^copos?\b/, 'copo'], [/^(xicaras?|chavenas?)( de cha)?/, 'xícara'], [/^canecas?\b/, 'caneca'], [/^tacas?\b/, 'taça'],
  [/^fatias?\b/, 'fatia'], [/^pedacos?\b/, 'pedaço'], [/^files?\b/, 'filé'], [/^bifes?\b/, 'bife'], [/^(unidades?|un\b|und\b)/, 'unidade'], [/^(scoops?|medidor(es)?)\b/, 'scoop'], [/^doses?\b/, 'dose'], [/^latas?\b/, 'lata'], [/^garrafas?\b/, 'garrafa'], [/^long ?necks?\b/, 'long neck'],
  [/^pratos? fundos?/, 'prato fundo'], [/^pratos? rasos?/, 'prato raso'], [/^pratos?\b/, 'prato raso'], [/^potes?\b/, 'pote'], [/^pacotes?\b/, 'pacote'], [/^punhados?\b/, 'punhado'], [/^porc(ao|oes)\b/, 'porção'], [/^tigelas?\b/, 'tigela'], [/^folhas?\b/, 'folha'], [/^gomos?\b/, 'gomo'], [/^ramos?\b/, 'ramo'], [/^pegador(es)?\b/, 'pegador'], [/^barras?\b(?! de cereal)/, 'barra'], [/^(quadradinhos?|quadrados?)\b/, 'quadradinho'], [/^fios?\b/, 'fio'], [/^bolas?\b/, 'bola'], [/^sache(s|ts?)?\b/, 'sachê'], [/^caixinhas?\b/, 'caixinha'],
];
// Quando a base não tem a medida para aquele alimento (média de alimentos parecidos; sempre marcada como estimada).
/** Abaixo disto é só parecido: o app mostra opções e pergunta, em vez de trocar por outra comida. */
const PARECIDO = 0.6;
const GENERICA: Record<string, number> = { 'colher de sopa': 20, 'colher de sobremesa': 12, 'colher de chá': 5, 'colher de café': 2.5, 'colher de arroz (de servir)': 45, concha: 130, escumadeira: 80, copo: 200, 'copo americano': 150, 'copo de requeijão': 240, 'copo grande': 300, 'xícara': 200, caneca: 300, 'taça': 150, fatia: 30, 'pedaço': 60, 'filé': 120, bife: 100, scoop: 30, dose: 30, lata: 350, garrafa: 500, 'long neck': 330, 'prato fundo': 250, 'prato raso': 200, pote: 170, punhado: 25, tigela: 300, folha: 10, fio: 5, bola: 60, 'sachê': 7, caixinha: 200 };
const PARECIDAS: Record<string, string[]> = { copo: ['copo', 'copo médio', 'copo de requeijão'], 'xícara': ['xícara', 'xícara de chá', 'xícara de café'], lata: ['lata', 'lata (350 ml)'], garrafa: ['garrafa', 'garrafa (600 ml)'], scoop: ['scoop', 'dose'], 'filé': ['filé', 'bife', 'unidade'], bife: ['bife', 'filé', 'unidade'], 'pedaço': ['pedaço', 'fatia'], 'porção': ['porção'], unidade: ['unidade', 'fatia', 'pote'] };

const REFEICAO: [RegExp, RefeicaoId][] = [[/\b(cafe da manha|desjejum|no cafe|acordei)\b/, 'cafe'], [/\b(lanche da manha|colacao)\b/, 'lanche1'], [/\b(almoco|almocei|no almoco)\b/, 'almoco'], [/\b(lanche da tarde|lanche|lanchei|pre treino|pos treino|cafe da tarde)\b/, 'lanche2'], [/\b(jantar|jantei|janta)\b/, 'jantar'], [/\b(ceia|antes de dormir)\b/, 'ceia']];
export function refeicaoDaHora(hora: number): RefeicaoId { return hora < 5 ? 'ceia' : hora < 10 ? 'cafe' : hora < 11.5 ? 'lanche1' : hora < 15 ? 'almoco' : hora < 18 ? 'lanche2' : hora < 22 ? 'jantar' : 'ceia'; }

const ENFEITE = /\b(hoje|agora|ontem|eu|tambem|depois|mais ou menos|cerca de|aproximadamente|foi|foram|tipo assim)\b/g;
const VERBO = /\b(comi|comendo|tomei|bebi|almocei|jantei|lanchei|belisquei|acordei|adiciona|adicionar|coloca|colocar|registra|registrar|anota|anotar|lanca|lancar|inclui|acrescenta|fiz|quero|vou comer|pre treino|pos treino)\b/g;
const TIRA_REFEICAO = /\b((n[oa]s?|d[oa]s?|para o|pro|o|a|meu|minha)\s+)?(cafe da manha|cafe da tarde|desjejum|lanche da manha|lanche da tarde|almoco|jantar|janta|ceia|colacao|antes de dormir|lanche)\b\s*:?/g;

const limpo = (s: string) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/(\d)[.,](\d)/g, '$1.$2').replace(/½/g, ' 1/2 ').replace(/[^a-z0-9.,;:/+%\n-]+/g, ' ').replace(/ +/g, ' ').trim();

/** "2 colheres de sopa de arroz" → { quantidade, medida, resto } */
export function lerQuantidade(frase: string): { quantidade: number | null; medida: string | null; resto: string } {
  let s = frase.trim(), quantidade: number | null = null, medida: string | null = null;
  const n = /^(\d+)\s+(\d)\/(\d)\s*|^(\d)\/(\d)\s*|^(\d+(?:\.\d+)?)\s*/.exec(s);
  if (n) {
    quantidade = n[1] ? +n[1] + +n[2] / +n[3] : n[4] ? +n[4] / +n[5] : +n[6];
    s = s.slice(n[0].length);
  } else {
    const p = /^([a-z]+)\s+(?:(?:de|da|do|e)\s+)?/.exec(s);
    if (p && NUMEROS[p[1]] != null) { quantidade = NUMEROS[p[1]]; s = s.slice(p[0].length); }
  }
  s = s.replace(/^x\s+/, '');
  const peso = quantidade != null && /^(kg|quilos?|gramas?|grs?|g|ml|mililitros?|litros?|l)\b\.?\s*/.exec(s);
  if (peso) {
    medida = /^(ml|mililitro|l)/.test(peso[1]) ? 'ml' : 'g';
    if (/^(kg|q)/.test(peso[1]) || /^l/.test(peso[1])) quantidade = quantidade! * 1000;
    s = s.slice(peso[0].length);
  } else for (const [re, nome] of MEDIDAS) {
    const m = re.exec(s);
    // "bife" ou "filé" sozinhos são o próprio alimento, não a medida.
    if (!m || (['bife', 'filé', 'barra'].includes(nome) && !/^\s+(de|do|da)\s/.test(s.slice(m[0].length)))) continue;
    medida = nome;
    s = s.slice(m[0].length);
    break;
  }
  s = s.replace(/^\s*(cheias?|rasas?|medias?|grandes?|pequen[oa]s?)\b/, '').replace(/^\s*(de|do|da|dos|das)\s+/, '').trim();
  const meia = /^e meia?\s+(?:de\s+)?/.exec(s);
  if (meia && quantidade) { quantidade += 0.5; s = s.slice(meia[0].length); }
  // "arroz 150g" também vale.
  const fim = quantidade == null ? /^(.*?)\s*[-:(]?\s*(\d+(?:\.\d+)?)\s*(kg|gramas?|grs?|g|ml|l)\b\)?$/.exec(s) : null;
  if (fim && fim[1]) { quantidade = +fim[2] * (/^(kg|l)$/.test(fim[3]) ? 1000 : 1); medida = /^(ml|l)$/.test(fim[3]) ? 'ml' : 'g'; s = fim[1].trim(); }
  return { quantidade, medida, resto: s.trim() };
}

/** Gramas de uma quantidade daquele alimento. `estimada` = você não disse ou a base não tem essa medida. */
export function emGramas(a: Alimento, quantidade: number | null | undefined, medida: string | null | undefined): { gramas: number; estimada: boolean } {
  const q = quantidade ?? 1, m = a.m ?? {};
  if (medida === 'ml') {
    const fator = densidade(a);
    if (!fator) throw Error('Informe o peso em gramas para esse alimento.');
    return { gramas: Math.round(q * fator * 10) / 10, estimada: true };
  }
  if (medida === 'g') return { gramas: q, estimada: false };
  if (medida) {
    const achou = (PARECIDAS[medida] ?? [medida]).find((k) => m[k]);
    if (achou) return { gramas: q * m[achou], estimada: false };
    if (medida === 'unidade' || medida === 'porção') return { gramas: q * (m.unidade ?? a.d ?? 100), estimada: true };
    return { gramas: q * (GENERICA[medida] ?? a.d ?? 100), estimada: true };
  }
  if (quantidade != null) {
    // "200 de arroz": número alto sem unidade é grama. "2 bananas" é unidade.
    if (q >= 20) return { gramas: q, estimada: true };
    return { gramas: q * (m.unidade ?? m.fatia ?? m.pote ?? a.d ?? 100), estimada: !(m.unidade ?? m.fatia ?? m.pote) };
  }
  return { gramas: a.d ?? m.unidade ?? 100, estimada: true };
}

/** Separa a frase em alimentos, sem quebrar nomes que têm "com" ou "e" (pão com manteiga vira dois; baião de dois, um). */
function pedacos(s: string): string[] {
  const exato = (x: string) => { const { resto } = lerQuantidade(x); return palavras(resto).length > 0 && buscar(resto, 1)[0]?.certeza === 1; };
  return s.split(/\s*(?:[;+\n]|,(?!\d)|\.\s|\.$|\be mais\b|\bmais\b)\s*/).flatMap((p) => {
    if (!p) return [];
    if (exato(p)) return [p];
    const partes = p.split(/\s+(?:e|com|acompanhad[oa] de)\s+(?!meia?\b)/);
    return partes.length > 1 ? partes : [p];
  }).map((x) => x.replace(/^(e|com|de|mais|um pouco de|um pouquinho de|pouco de)\s+/, '').trim()).filter((x) => /[a-z]/.test(x));
}

/**
 * Lê a mensagem. Tipos: comida { refeicao, itens }, peso { kg }, agua { ml }, resumo, sugestao, desfazer, ajuda, nada.
 * item = { texto, alimento?, gramas, estimada, opcoes, ...nutrientes }
 */
export function entender(mensagem: string, { hora = 12 } = {}): Mensagem {
  const s = limpo(mensagem);
  if (!s) return { tipo: 'nada' };
  if (/\b(nao|nunca|nem|amanha|pretendo|planejo|vou|iria|ontem|depois vou|quero|ainda vou)\b/.test(s) && !/\?$/.test(mensagem.trim()))
    return { tipo:'rever', aviso:'Não registrei nada. Para anotar, escreva só o que já consumiu ou fez no dia selecionado.' };
  if (!mensagem.includes('?')) {
    const partes = s.split(/(?:\s+e\s+|[,;]\s*|\n+)(?=(?:depois )?(?:comi|bebi|tomei|almocei|jantei|corri|pedalei|caminhei|nadei|pesei)\b)/).map(x=>x.trim()).filter(Boolean);
    if (partes.length > 1) {
      if (partes.length <= 6 && partes.every(x=>['comida','agua','cardio','peso'].includes(entender(x,{hora}).tipo))) return {tipo:'varios',partes};
      return { tipo:'rever', aviso:'Envie cada registro em uma mensagem. Nada foi salvo.' };
    }
  }
  if (!mensagem.includes('?') && /^(desfaz(er)?|apaga(r)?( o ultimo| a ultima)?|remove(r)? o ultimo|cancela(r)?|errei)\b/.test(s)) return { tipo: 'desfazer' };
  if (/^(ajuda|como funciona|o que voce faz|\?)/.test(s)) return { tipo: 'ajuda' };
  if (/\b(quanto (falta|ja|eu ja|comi|tenho)|resumo|como (estou|to|esta)( indo)?|quantas calorias|falta quanto|meu dia)\b/.test(s) && !/\d+ ?(g|ml)\b/.test(s)) return { tipo: 'resumo' };
  if (/\b(o que (eu )?(posso |devo |vou )?com(o|er)|sugest(ao|oes)|sugere|me indica|ideia de)\b/.test(s)) return { tipo: 'sugestao', refeicao: REFEICAO.find(([re]) => re.test(s))?.[1] ?? refeicaoDaHora(hora) };
  if (mensagem.includes('?')) return { tipo:'pergunta', texto:mensagem.trim() };
  const peso = /\b(?:peso|pesei|pesando|estou com|to com|balanca)\b[^0-9]{0,20}(\d{2,3}(?:\.\d{1,2})?)\s*(kg|quilos?)?\s*(hoje|agora)?$/.exec(s);
  if (peso && +peso[1] >= 30 && +peso[1] <= 300 && !/\b(g|gramas)\b/.test(s)) return { tipo: 'peso', kg: +peso[1] };
  const agua = /\b(?:(\d+(?:\.\d+)?|um|uma|dois|duas|tres|meio|meia)\s*(ml|litros?|l|copos?|garrafas?|garrafinhas?)?\s*(?:de|d')?\s*)?agua\b(?! de coco| com gas e)/.exec(s);
  if (agua && !/agua (de coco|e sal)/.test(s) && pedacos(s.replace(VERBO, ' ').replace(TIRA_REFEICAO, ' ').trim()).length === 1) {
    const q = agua[1] ? NUMEROS[agua[1]] ?? +agua[1] : 1, u = agua[2] ?? (q >= 50 ? 'ml' : 'copo');
    return { tipo: 'agua', ml: Math.round(q * (/^ml/.test(u) ? 1 : /^l/.test(u) ? 1000 : /^garraf/.test(u) ? 500 : 250)) };
  }
  const cardio = /\?$/.test(mensagem.trim()) ? null : lerCardio(s);
  if (cardio && /\b(comi|bebi|agua|almocei|jantei|tomei|lanchei)\b/.test(s)) return { tipo:'rever', aviso:'Separe a comida e o exercício em duas mensagens. Nada foi salvo.' };
  if (cardio) return { tipo: 'cardio', ...cardio };
  if (/\?$/.test(mensagem.trim()) || /^(como|por que|porque|qual|quais|quando|posso|devo|e bom|faz mal)\b/.test(s)) return { tipo: 'pergunta', texto: mensagem.trim() };

  const refeicao = REFEICAO.find(([re]) => re.test(s))?.[1] ?? refeicaoDaHora(hora);
  const corpo = s.replace(TIRA_REFEICAO, ' , ').replace(VERBO, ' ').replace(ENFEITE, ' ').replace(/ +/g, ' ').replace(/^[\s,:-]+|[\s,:-]+$/g, '');
  // "Omelete de 3 ovos" são os ovos, e não uma omelete mais os ovos.
  // Bife acebolado são dois alimentos: o bife e a cebola na gordura.
  const itens: Lido[] = pedacos(corpo.replace(/ (?:bem )?acebolad[oa]s?\b/g, ' e cebola refogada').replace(/\bomelete (?:com|de|feit[ao] com) (\w+) ovos?\b/g, '$1 ovos mexidos')).map((texto) => {
    const { quantidade, medida, resto } = lerQuantidade(texto);
    const achados = palavras(resto).length ? buscar(resto, 5) : [];
    const [melhor] = achados;
    // Não escolher corte, preparo ou ingredientes que o aluno não informou.
    const termo = simples(resto);
    const generico = /^(frango cru|peito de frango cru|arroz cozido|carne|suco|tapioca|frango|peixe|carne moida crua)$/.test(termo);
    const sem = /\bsem (.+)$/.exec(termo)?.[1];
    const opcoes = achados.map(x=>x.alimento).filter(a=>!sem || simples(a.n).includes('sem '+sem));
    if (generico || (sem && (!melhor || !simples(melhor.alimento.n).includes('sem '+sem))) ||
        !Number.isFinite(quantidade ?? 1) || (quantidade != null && quantidade <= 0) ||
        (medida === 'ml' && melhor && !densidade(melhor.alimento) ))
      return { texto: resto, alimento:null, opcoes: medida === 'ml' && (!melhor || !densidade(melhor.alimento)) ? [] : opcoes, quantidade: Number.isFinite(quantidade) && quantidade! > 0 ? quantidade : null, medida };
    if (!melhor || melhor.certeza < Math.max(PARECIDO,0.7)) return { texto: resto || texto, alimento: null, opcoes: achados.map((a) => a.alimento), quantidade, medida };
    const { gramas, estimada } = emGramas(melhor.alimento, quantidade, medida);
    return { texto: resto, ...item(melhor.alimento, Math.min(5000, gramas)), alimento: melhor.alimento, estimada, duvida: melhor.certeza < 0.7, opcoes: achados.slice(1).map((a) => a.alimento), quantidade, medida };
  });
  return itens.length ? { tipo: 'comida', refeicao, itens } : { tipo: 'nada' };
}
/** A IA devolve nome e gramas; o nutriente sempre sai da base, nunca dela. */
export function daIa(lista: unknown): Lido[] {
  return (Array.isArray(lista) ? lista : []).slice(0, 20).flatMap((x: { nome?: unknown; gramas?: unknown; certeza?: unknown } | null): Lido[] => {
    const nome = String(x?.nome ?? '').slice(0, 80), gramas = Math.min(3000, Math.max(0, Number(x?.gramas) || 0)), achados = buscar(nome, 5);
    if (!nome) return [];
    const [m] = achados;
    if (!m || m.certeza < PARECIDO) return [{ texto: nome, alimento: null, opcoes: achados.map((a) => a.alimento), quantidade: gramas || null, medida: gramas ? 'g' : null }];
    return [{ texto: nome, ...item(m.alimento, gramas || m.alimento.d || 100), alimento: m.alimento, estimada: true, duvida: m.certeza < 0.7 || x?.certeza === 'baixa', opcoes: achados.slice(1).map((a) => a.alimento) }];
  });
}
export { simples };
