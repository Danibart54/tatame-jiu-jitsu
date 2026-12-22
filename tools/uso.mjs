// Registro de gasto dos agentes em reports/uso/execucoes.csv.
// Uso: node tools/uso.mjs registrar --agente NOME --execucao ID [--tokens N] [--acoes N] [--itens N]
//        [--aprovados N] [--rejeitados N] [--estimado] [--data AAAA-MM-DD] [--obs "texto"]
//      node tools/uso.mjs avaliar --execucao ID --aprovados N --rejeitados N   (depois da conferência)
//      node tools/uso.mjs resumo
// Tokens reais são os que a ferramenta informa ao fim da execução. Sem esse número, use --estimado ou deixe vazio.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

export const COLUNAS = ['data', 'agente', 'acoes', 'tokens', 'itens_produzidos', 'aprovados', 'rejeitados', 'medicao', 'execucao', 'observacao'];
const arquivo = fileURLToPath(new URL('../reports/uso/execucoes.csv', import.meta.url));

export function ler(texto) {
  const linhas = [[]];
  // Campo entre aspas (com aspas dobradas) ou simples, seguido de vírgula, quebra de linha ou fim.
  for (const [, aspas, simples, fim] of texto.replace(/\r\n/g, '\n').trimEnd().matchAll(/(?:"((?:[^"]|"")*)"|([^,\n]*))(,|\n|$)/g)) {
    linhas.at(-1).push(aspas === undefined ? simples : aspas.replaceAll('""', '"'));
    if (fim === '\n') linhas.push([]);
    if (fim === '') break;
  }
  const [cabeca, ...resto] = linhas;
  return resto.map(l => Object.fromEntries(cabeca.map((c, i) => [c, l[i] ?? ''])));
}

export const escrever = lista => [COLUNAS.join(','), ...lista.map(l => COLUNAS.map(c => {
  const v = String(l[c] ?? '').replace(/\s*\n\s*/g, ' ');
  return /[",]/.test(v) ? '"' + v.replaceAll('"', '""') + '"' : v;
}).join(','))].join('\n') + '\n';

function numero(v, nome) {
  if (v === undefined || v === '') return '';
  if (!/^\d+$/.test(v)) throw Error(`--${nome} precisa ser um número inteiro.`);
  return v;
}

export function registrar(lista, o, hoje) {
  if (!o.agente || !o.execucao) throw Error('Informe --agente e --execucao (o id que a ferramenta deu à execução).');
  if (lista.some(l => l.execucao === o.execucao)) throw Error(`A execução ${o.execucao} já está registrada.`);
  const tokens = numero(o.tokens, 'tokens');
  return [...lista, { data: o.data ?? hoje, agente: o.agente, acoes: numero(o.acoes, 'acoes'), tokens,
    itens_produzidos: numero(o.itens, 'itens'), aprovados: numero(o.aprovados, 'aprovados'), rejeitados: numero(o.rejeitados, 'rejeitados'),
    medicao: tokens ? (o.estimado ? 'estimado' : 'real') : '', execucao: o.execucao, observacao: o.obs ?? '' }];
}

export function avaliar(lista, o) {
  if (!lista.some(l => l.execucao && l.execucao === o.execucao)) throw Error('Execução não encontrada.');
  return lista.map(l => l.execucao === o.execucao
    ? { ...l, aprovados: numero(o.aprovados, 'aprovados'), rejeitados: numero(o.rejeitados, 'rejeitados') } : l);
}

/** Só soma tokens reais: misturar estimativa com medida esconderia o custo verdadeiro. */
export function resumir(lista) {
  const por = new Map();
  for (const l of lista) {
    const r = por.get(l.agente) ?? { agente: l.agente, execucoes: 0, medidas: 0, tokens_reais: 0, aprovados: 0, tokens_com_avaliacao: 0 };
    r.execucoes++;
    if (l.medicao === 'real') {
      r.medidas++; r.tokens_reais += +l.tokens;
      if (l.aprovados !== '') { r.aprovados += +l.aprovados; r.tokens_com_avaliacao += +l.tokens; }
    }
    por.set(l.agente, r);
  }
  return [...por.values()].map(({ tokens_com_avaliacao, ...r }) => ({ ...r,
    tokens_por_aprovado: r.aprovados ? Math.round(tokens_com_avaliacao / r.aprovados) : '' }))
    .sort((a, b) => b.tokens_reais - a.tokens_reais);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const texto = { type: 'string' };
  try {
    const { values, positionals: [acao] } = parseArgs({ allowPositionals: true, options: { agente: texto, execucao: texto, tokens: texto,
      acoes: texto, itens: texto, aprovados: texto, rejeitados: texto, data: texto, obs: texto, estimado: { type: 'boolean' } } });
    const lista = ler(readFileSync(arquivo, 'utf8'));
    if (acao === 'registrar') writeFileSync(arquivo, escrever(registrar(lista, values, new Date().toLocaleDateString('sv'))));
    else if (acao === 'avaliar') writeFileSync(arquivo, escrever(avaliar(lista, values)));
    else if (acao === 'resumo') console.table(resumir(lista));
    else throw Error('Use registrar, avaliar ou resumo.');
  } catch (e) { console.error(e.message); process.exitCode = 1; }
}
