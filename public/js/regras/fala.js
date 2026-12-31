// Registro contado: "tomei armlock da guarda, raspei duas vezes" vira placar. Tudo no aparelho, sem IA.
// Separa também aula, dúvidas, o que não saiu e como o corpo ficou. Só entende o que reconhece com segurança; o resto volta em `sobras`, e nada é salvo daqui.
import { base, tecnica, textoBusca } from '../nucleo/dados.js';
import { interpretar } from '../nucleo/linguagem.js';

const limpar = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const NUMEROS = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10 };
const QUANTO = `(${Object.keys(NUMEROS).join('|')}|\\d{1,2})`;

// A fala não tem vírgula: cada verbo começa um acontecimento, menos quando completa o anterior ("quase finalizei").
const VERBOS = 'tomei|sofri|raspei|passei|montei|finalizei|derrubei|peguei|encaixei|acertei|bati|fui|joguei|projetei|comecei|treinei|perdi|tentei|quase|não|nao|me|rasparam|passaram|montaram|finalizaram|derrubaram|pegaram|machuquei|cheguei|fiz|consegui|caí|cai';
const QUEBRA = new RegExp(`(?<!\\b(?:quase|não|nao|me|que|tentei|consegui)\\s)(?<=\\s)(?=(?:${VERBOS})\\b)`, 'giu');
function frases(texto) {
  return texto.replace(/arco e flecha/gi, 'arco-e-flecha').replace(/hora e meia/gi, 'hora-e-meia').replace(/(\d)\s*[,.]\s*(\d)/g, '$1.$2')
    .split(/[.,;!?\n]+(?!\d)|\s+(?:e|depois|a[ií]|então|entao|mas|também|tambem)\s+/iu).flatMap((x) => x.trim().split(QUEBRA)).map((x) => x.trim()).filter((x) => /[\p{L}\d]/u.test(x));
}

const SOFRI = [
  ['costas', /\b(?:pegaram|pegou|tomaram|tomou|foram|foi)\b.*\bcostas\b|\b(?:perdi|dei) as (?:minhas )?costas\b/],
  ['montada', /\b(?:montaram|montou|fui montad[oa]|(?:tomei|sofri) (?:a |uma )?montada|pegaram (?:a )?montada)\b/],
  ['queda', /\b(?:me derrub\w+|derrubaram|derrubou|fui derrubad[oa]|me jog(?:ou|aram)|fui projetad[oa])\b|\b(?:tomei|sofri)\b.*\b(?:quedas?|baianas?|double leg|single leg)\b/],
  ['raspagem', /\b(?:me rasp\w+|rasparam|raspou|fui raspad[oa])\b|\b(?:tomei|sofri)\b.*\brasp\w+/],
  ['passagem', /\b(?:passaram|passou)\b(?:.*\bguarda\b)?|\bfui passad[oa]\b|\b(?:tomei|sofri)\b.*\bpassage\w+|\bperdi a guarda\b/],
  ['finalizacao', /\b(?:me finaliz\w+|finalizaram|finalizou|fui finalizad[oa]|fui peg[oa]|me estrangul\w+)\b/],
];
// "Tomei", "bati", "peguei": só valem como finalização quando vem o golpe junto.
const SOFRI_GOLPE = /\b(?:tomei|sofri|bati|cai|me peg\w+|pegaram|pegou|encaixaram|encaixou)\b/;
const EU = [
  ['costas', /\b(?:peguei|tomei|fui|cheguei|consegui)\b.*\bcostas\b/],
  ['montada', /\bmontei\b|\b(?:peguei|cheguei|consegui)\b.*\bmontada\b/],
  ['queda', /\b(?:derrubei|joguei|projetei)\b|\b(?:fiz|acertei|encaixei|consegui|dei|peguei)\b.*\b(?:quedas?|baianas?|double leg|single leg)\b/],
  ['raspagem', /\braspei\b|\b(?:fiz|acertei|encaixei|consegui)\b.*\brasp\w+/],
  ['passagem', /\bpassei\b(?! mal)|\b(?:fiz|acertei|consegui)\b.*\b(?:passage\w+|passar)\b/],
  ['finalizacao', /\bfinalizei\b/],
];
const EU_GOLPE = /\b(?:peguei|encaixei|acertei|fiz|consegui|apliquei)\b/;
const SEM_VALOR = /\b(?:nao|nunca|quase|tentei|tentaram|tentou|defendi|escapei|sai|saiu)\b/;

const POSICOES = [[/\bmeia guarda\b/, 'Meia-guarda'], [/\bguarda fechada\b/, 'Guarda fechada'], [/\bguarda aberta\b/, 'Guarda aberta'], [/\b(?:100 (?:kg|quilos)|cem quilos|lateral)\b/, '100 kg'], [/\bnorte sul\b/, 'Norte-sul'], [/\b(?:tartaruga|(?:4|quatro) apoios)\b/, 'Tartaruga'], [/\bem pe\b/, 'Em pé'], [/\bmontad[ao]\b/, 'Montada'], [/\bcostas\b/, 'Costas']];
const posicaoDe = (c, resultado) => POSICOES.find(([p, nome]) => p.test(c) && !(resultado === 'montada' && nome === 'Montada') && !(resultado === 'costas' && nome === 'Costas'))?.[1];

/** Golpe pelo vocabulário da busca. Sem a posição, "armlock" serve a mais de uma ficha: devolve as opções, não escolhe. */
function golpe(frase) {
  const ids = [...new Set(interpretar(frase).ataques.map((id) => tecnica(id)?.id).filter((id) => id && tecnica(id).objetivo_tipo === 'finalizar'))];
  if (ids.length !== 1 || /\bguarda\b/.test(limpar(frase)) || posicaoDe(limpar(frase))) return ids.length ? ids : citadas(frase, 'finalizar');
  // O mesmo golpe sai de vários lugares: sem a posição, quem treinou escolhe.
  const nome = textoBusca(tecnica(ids[0]).nome).split(' ')[0];
  return [ids[0], ...base.tecnicas.filter((t) => t.id !== ids[0] && t.objetivo_tipo === 'finalizar' && t.nivel <= 3 && textoBusca(t.nome).split(' ')[0] === nome).map((t) => t.id)];
}
const PREFIXO = /^(?:raspagem|passagem|estrangulamento|queda|entrada|chave) (?:de |do |da |com )?/i, limpas = new Map();
function termosDe(t) {
  if (!limpas.has(t.id)) limpas.set(t.id, [t.nome.replace(/\(.*?\)/g, ''), t.nome.replace(/\(.*?\)/g, '').replace(PREFIXO, ''), ...[...t.nome.matchAll(/\((.*?)\)/g)].map((m) => m[1]), ...(t.apelidos ?? [])].map(textoBusca).filter((x) => x.length > 3));
  return limpas.get(t.id);
}
function citadas(frase, objetivo) {
  const q = ` ${textoBusca(frase)} `;
  let maior = 0, ids = [];
  for (const t of base.tecnicas) {
    if (t.objetivo_tipo !== objetivo) continue;
    const n = Math.max(0, ...termosDe(t).filter((x) => q.includes(` ${x} `)).map((x) => x.length));
    if (n && n > maior) { maior = n; ids = [t.id]; } else if (n && n === maior) ids.push(t.id);
  }
  return ids;
}
const OBJETIVO = { raspagem: 'inverter', passagem: 'passar', queda: 'derrubar' };

function quantos(c) {
  const s = c.replace(/\b100 (?:kg|quilos)\b|\b50 50\b|\b(?:4|quatro) apoios\b/g, ' '), m = new RegExp(`\\b${QUANTO}\\b(?!\\s*(?:h|horas?|min\\w*|rolas?|rounds?|perna|guarda)\\b)`).exec(s);
  return Math.min(10, Math.max(1, m ? NUMEROS[m[1]] ?? Number(m[1]) : 1));
}
function acontecimento(frase, anterior) {
  const c = limpar(frase);
  if (SEM_VALOR.test(c)) return null;
  let lado = 'sofri', resultado = SOFRI.find(([, p]) => p.test(c))?.[0], ids = [];
  // "Tomei as costas dele" é meu.
  if (resultado === 'costas' && /\bcostas dele\b/.test(c)) resultado = undefined;
  if (!resultado) { resultado = EU.find(([r, p]) => p.test(c) && (r !== 'costas' || !/\bminhas costas\b/.test(c)))?.[0]; if (resultado) lado = 'eu'; }
  if (resultado === 'finalizacao' || !resultado) ids = golpe(frase);
  if (!resultado && ids.length) {
    if (SOFRI_GOLPE.test(c)) resultado = 'finalizacao';
    else if (EU_GOLPE.test(c)) { resultado = 'finalizacao'; lado = 'eu'; }
    // "tomei armlock e triângulo": o segundo golpe segue o verbo do primeiro.
    else if (anterior?.resultado === 'finalizacao' && c.split(' ').length <= 6) { resultado = 'finalizacao'; lado = anterior.lado; }
  }
  if (!resultado) return null;
  if (OBJETIVO[resultado]) ids = citadas(frase, OBJETIVO[resultado]);
  const posicao = posicaoDe(c, resultado);
  return { lado, resultado, vezes: quantos(c), ...(ids.length === 1 ? { tecnicaId: ids[0] } : ids.length ? { opcoes: ids.slice(0, 6) } : {}), ...(posicao && resultado === 'finalizacao' ? { posicao } : {}) };
}

const CORPO = 'joelho|ombro|cotovelo|punho|pulso|costela|pescoco|lombar|coluna|quadril|tornozelo|dedo|virilha|mao|pe|braco|perna|coxa|cabeca|costas';
function geral(frase, r) {
  const c = limpar(frase), antes = JSON.stringify(r);
  const min = /\b(\d{2,3})\s*min/.exec(c), hm = /\b(\d)\s*h(?:oras?)?\s*(?:e )?(\d{2})\b/.exec(c), h = new RegExp(`\\b${QUANTO}\\s*(?:h|horas?)\\b`).exec(c);
  const minutos = /\bhora e meia\b/.test(c) ? 90 : hm ? +hm[1] * 60 + +hm[2] : min ? +min[1] : h ? (NUMEROS[h[1]] ?? Number(h[1])) * 60 : 0;
  if (minutos >= 10 && minutos <= 300) r.duracaoMin = String(minutos);
  if (/\b(?:sem kimono|no gi|nogi)\b/.test(c)) r.kimono = 'nogi'; else if (/\b(?:de|com) kimono\b/.test(c)) r.kimono = 'gi';
  if (/\btreino\b|\baula\b|\bfoi\b|\brolas?\b/.test(c)) { if (/\b(?:leve|tranquil[oa])\b/.test(c)) r.intensidade = 'leve'; else if (/\b(?:forte|pesad[oa]|puxad[oa]|intens[oa]|pegad[oa])\b/.test(c)) r.intensidade = 'forte'; }
  if (/\bsem (?:dor|lesao)\b/.test(c)) r.dor = 'nao';
  else if (/\b(?:dor|dores|doendo|doeu|machuquei|lesionei|torci)\b/.test(c)) { r.dor = 'sim'; const onde = new RegExp(`\\b(?:${CORPO})(?: (?:direit[oa]|esquerd[oa]))?\\b`).exec(c)?.[0]; if (onde) r.dorLocal = onde; }
  const inicio = /\bcomec\w+\b.*\b(por baixo|por cima|em pe)\b/.exec(c)?.[1];
  if (inicio) r.inicio = { 'por baixo': 'baixo', 'por cima': 'cima', 'em pe': 'pe' }[inicio];
  return JSON.stringify(r) !== antes;
}

// ---------- o que vai para outros campos: aula, dúvida, o que não saiu e como o corpo ficou ----------
// A frase da aula e a da dúvida saem antes de tudo: "o professor passou raspagem" não é ele passando a sua guarda.
const PEDACOS = [
  ['duvidas', /(?:(?:fiquei com|tenho|tive|minha|deu) (?:uma |a |alguma )?d[úu]vidas?\b|n[ãa]o entendi\b|(?:quero|preciso|tenho que|vou) perguntar\b)/iu],
  ['caderno', /(?:(?:hoje )?\b[oa] (?:professora?|prof|mestre|sensei) (?:me |nos )?(?:ensinou|mostrou|passou|falou|explicou|corrigiu|deu|pediu|disse)\b|\bna aula (?:a gente )?(?:vimos|viu|fizemos|fez|teve)\b|\b(?:aprendi|aprendemos|vimos|treinamos)\b)/iu],
];
const VOLTA = /(?:,|\s)\s*(?:(?:e|depois|a[íi]|mas|ent[ãa]o)\s+)*(?=(?:tomei|sofri|raspei|passei|montei|finalizei|derrubei|peguei|encaixei|bati|fui|rolei|treinei|dormi|acordei|estou|t[ôo]|nos? rolas?|consegui|tentei|travei|machuquei|sa[íi] (?:cansad|esgotad|acabad|mort)[oa])(?:[\s,.]|$))|(?:,|\se)\s+(?=(?:me|n[ãa]o) (?:finaliz|rasp|peg|pass|mont|derrub|consegui)\p{L}*)/iu;
function separar(texto) {
  const achados = { duvidas: [], caderno: [] };
  let resto = texto;
  for (let volta = 0; volta < 12; volta++) {
    const l = PEDACOS.map(([campo, p]) => ({ campo, m: p.exec(resto) })).filter((x) => x.m).sort((a, b) => a.m.index - b.m.index)[0];
    if (!l) break;
    const { campo, m } = l, depois = resto.slice(m.index + m[0].length), fins = [/[.;!?\n]/u.exec(depois)?.index, VOLTA.exec(depois)?.index, ...PEDACOS.map(([, p]) => p.exec(depois)?.index)].filter((x) => x != null && x >= 0), fim = Math.min(depois.length, ...fins);
    const frase = (m[0] + depois.slice(0, fim)).replace(/[\s,]+(?:e|mas|depois|a[íi])?\s*$/iu, '').trim();
    if (depois.slice(0, fim).trim().length > 2) achados[campo].push(frase[0].toUpperCase() + frase.slice(1));
    resto = `${resto.slice(0, m.index).replace(/\s+(?:e|mas|depois)\s*$/iu, '')}. ${depois.slice(fim)}`;
  }
  return { achados, resto };
}
const NAO_SAIU = /\b(?:nao consegui|tentei|travei|fiquei pres[oa]|nao (?:deu certo|deu|saiu|funcionou|encaixou|encaixei)|errei)\b/, PRESO = /\b(?:travei|fiquei pres[oa]|nao consegui (?:sair|escapar|fugir|levantar))\b/;
/** O que a pessoa tentou e não saiu: o texto, a ficha quando só uma serve e, se ficou presa, a posição. */
function naoSaiu(frase, c, campos, anterior) {
  if (!NAO_SAIU.test(c) || /\b(?:tentaram|tentou|quase)\b/.test(c)) return false;
  // "Tentei armlock" e "não deu certo" são a mesma coisa, dita em duas partes.
  if (anterior && /^nao (?:deu certo|deu|saiu|funcionou|encaixou)$/.test(c)) return true;
  if (PRESO.test(c)) { const p = posicaoDe(c); if (p) { campos.dificuldades = [...new Set([...(campos.dificuldades ?? []), p])]; return true; } }
  (campos.naoFuncionou ??= []).push(frase);
  const ids = ['finalizar', 'inverter', 'passar', 'derrubar', 'sair'].map((o) => (o === 'finalizar' ? golpe(frase) : citadas(frase, o))).find((l) => l.length === 1);
  if (ids) campos.naoFuncionouIds = [...new Set([...(campos.naoFuncionouIds ?? []), ...ids])];
  return true;
}
function corpo(c, campos) {
  const antes = campos.sono ?? campos.energia ?? null, sono = /\bdormi\b/.test(c) ? (/\b(?:mal|pouco|pessimo|quase nada)\b/.test(c) ? 0 : /\b(?:mais ou menos|regular)\b/.test(c) ? 1 : /\b(?:bem|otimo|bastante)\b/.test(c) ? 2 : null) : null;
  if (sono != null) campos.sono = sono;
  if (/\b(?:cansad[oa]|sem energia|esgotad[oa]|acabad[oa]|exaust[oa]|mort[oa])\b/.test(c)) campos.energia = 0; else if (/\b(?:com energia|dispost[oa]|inteir[oa]|bem de energia)\b/.test(c)) campos.energia = 2;
  return (campos.sono ?? campos.energia ?? null) !== antes || sono != null;
}

/** { eventos: [{ lado, resultado, vezes, tecnicaId? | opcoes?, posicao? }], campos: { duracaoMin?, kimono?, duvidas?, caderno?, naoFuncionou?, dificuldades?, sono?, energia?, … }, sobras: [frase] } */
export function entenderTreino(texto) {
  const { achados, resto } = separar(String(texto ?? '').slice(0, MAX_FALA)), eventos = [], campos = {}, sobras = [];
  let falhou = false;
  for (const f of frases(resto)) {
    const c = limpar(f);
    if (naoSaiu(f, c, campos, falhou)) { falhou = true; continue; }
    falhou = false;
    const e = acontecimento(f, eventos.at(-1)), g = geral(f, campos), k = corpo(c, campos);
    if (e) eventos.push(e); else if (!g && !k && f.length > 2) sobras.push(f);
  }
  for (const [campo, l] of Object.entries(achados)) if (l.length) campos[campo] = l.join('. ');
  if (campos.naoFuncionou) campos.naoFuncionou = campos.naoFuncionou.join('. ');
  return { eventos, campos, sobras };
}
export const MAX_FALA = 2500;

const LIMITE = { duvidas: 140, naoFuncionou: 140, caderno: 1200 };
/** Soma o que foi entendido ao formulário, sem apagar o que já estava marcado. */
export function preencher(d, { eventos, campos }) {
  const { inicio, sono, energia, dificuldades, naoFuncionouIds, ...outros } = campos, placar = { inicio: inicio ?? d.placar?.inicio ?? '', eu: [...(d.placar?.eu ?? [])], sofri: [...(d.placar?.sofri ?? [])] };
  for (const { lado, resultado, vezes, tecnicaId, posicao } of eventos) for (let i = 0; i < vezes; i++) placar[lado].push({ resultado, ...(tecnicaId ? { tecnicaId } : {}), ...(posicao ? { posicao } : {}) });
  for (const [k, max] of Object.entries(LIMITE)) if (outros[k]) outros[k] = [String(d[k] ?? '').trim().replace(/\.$/, ''), outros[k]].filter(Boolean).join('. ').slice(0, max);
  const corpo = { ...(sono != null ? { sono } : {}), ...(energia != null ? { energia } : {}) }, rola = eventos.length || dificuldades?.length;
  return { ...d, ...outros, placar,
    ...(naoFuncionouIds ? { naoFuncionouIds: [...new Set([...(d.naoFuncionouIds ?? []), ...naoFuncionouIds])] } : {}),
    ...(dificuldades ? { rolas: { ...d.rolas, dificuldades: [...new Set([...(d.rolas?.dificuldades ?? []), ...dificuldades])] } } : {}),
    ...(Object.keys(corpo).length ? { corpo: { ...d.corpo, ...corpo } } : {}),
    ...(rola && !d.tipos.includes('rola') ? { tipos: [...d.tipos, 'rola'] } : {}) };
}
