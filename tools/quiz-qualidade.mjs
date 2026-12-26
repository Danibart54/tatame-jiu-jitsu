// Selo de entendimento do quiz. Duas perguntas objetivas:
// 1. Antichute: dois programas que não sabem jiu-jitsu, um que conta palavras e outro que pesa pedaços de
//    letras das alternativas, acertam quantas? (acaso: 25%). Um só não basta: dá para escrever em volta dele.
// 2. Raciocínio: cada pergunta pede uma decisão, causa ou consequência, e aponta onde a ficha sustenta a resposta?
// Uso: node tools/quiz-qualidade.mjs [ID ...]     (só números e códigos; nunca mostra pergunta nem resposta)
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { lerCatalogo } from './catalogo.mjs';

export const MAX_CHUTE = 3; // de 8. Pelo acaso seriam 2.
export const RACIOCINIOS = ['decidir', 'explicar', 'prever', 'diagnosticar', 'comparar'];
const MEMORIA = /^(qual (é|e) (o|a) (objetivo|princ[ií]pio|nome|pr[eé]-?requisito)|qual princ[ií]pio|o que é|como se chama|quais s[aã]o|onde ficam?)\b/i;
const palavras = (s) => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().match(/[a-z0-9]+/g) ?? [];

/** Pistas de uma alternativa: palavras, pares, começo e tamanho perto das outras. Nada do enunciado, nada de técnica. */
function pistas(alternativas, i) {
  const w = palavras(alternativas[i]), tamanhos = alternativas.map((a) => String(a).length);
  const posto = tamanhos.filter((n) => n > tamanhos[i]).length;
  return new Set([...w, ...w.slice(1).map((x, k) => w[k] + '_' + x), '^' + w[0], '#posto' + posto, '#n' + Math.min(9, w.length >> 1)]);
}
const valida = (p) => p?.alternativas?.length === 4 && Number.isInteger(p.correta) && p.correta >= 0 && p.correta < 4 && !p.origem_quiz;

/** Chaves das perguntas que o programa acerta. Cada técnica é julgada só com o que ele aprendeu nas outras. */
export function chutaveis(tecnicas, ids) {
  const conta = new Map(), total = [0, 0], porTecnica = new Map();
  for (const t of tecnicas) {
    const proprias = new Map(), n = [0, 0];
    for (const p of (t.perguntas ?? []).filter(valida)) p.alternativas.forEach((_, i) => {
      const lado = i === p.correta ? 0 : 1;
      n[lado]++;
      for (const f of pistas(p.alternativas, i)) {
        if (!proprias.has(f)) proprias.set(f, [0, 0]);
        proprias.get(f)[lado]++;
      }
    });
    for (const [f, c] of proprias) { const x = conta.get(f) ?? [0, 0]; conta.set(f, [x[0] + c[0], x[1] + c[1]]); }
    total[0] += n[0]; total[1] += n[1];
    porTecnica.set(t.id, { proprias, n });
  }
  const saida = new Map();
  for (const t of tecnicas) {
    if (ids && !ids.includes(t.id)) continue;
    const { proprias, n } = porTecnica.get(t.id);
    const certas = total[0] - n[0], erradas = total[1] - n[1];
    const peso = (f) => {
      const geral = conta.get(f) ?? [0, 0], minha = proprias.get(f) ?? [0, 0];
      const a = geral[0] - minha[0], b = geral[1] - minha[1];
      return a + b < 4 ? 0 : Math.log(((a + 1) / (certas + 2)) / ((b + 1) / (erradas + 2)));
    };
    const achadas = [];
    (t.perguntas ?? []).forEach((p, k) => {
      if (!valida(p)) return;
      const notas = p.alternativas.map((_, i) => [...pistas(p.alternativas, i)].reduce((s, f) => s + peso(f), 0));
      if (notas.indexOf(Math.max(...notas)) === p.correta) achadas.push(p.id ?? t.id + '#' + k);
    });
    saida.set(t.id, achadas);
  }
  return saida;
}

// Segundo programa: regressão sobre pedaços de 4 letras. Pega sufixos e raízes que a contagem de palavras não vê.
// Cada pedaço vira um número: a conta é a mesma, sem comparar textos o tempo todo.
const numeros = new Map(), vistos = new Map();
function pedacos(texto) {
  let r = vistos.get(texto);
  if (r) return r;
  const s = ' ' + palavras(texto).join(' ') + ' ', saida = new Set();
  for (let i = 0; i + 4 <= s.length; i++) { const p = s.slice(i, i + 4); let n = numeros.get(p); if (n === undefined) numeros.set(p, n = numeros.size); saida.add(n); }
  vistos.set(texto, r = Int32Array.from(saida));
  return r;
}
const exemplos = (t) => (t.perguntas ?? []).map((p, k) => ({ p, chave: p.id ?? t.id + '#' + k })).filter((x) => valida(x.p))
  .map(({ p, chave }) => ({ chave, certa: p.correta, f: p.alternativas.map(pedacos) }));
const nota = (w, f) => { let s = 0; for (let i = 0; i < f.length; i++) s += w[f[i]] ?? 0; return s / Math.sqrt(f.length || 1); };
function aprender(lista) {
  const w = new Float64Array(numeros.size);
  for (let volta = 0; volta < 12; volta++) for (const x of lista) {
    const z = x.f.map((f) => nota(w, f)), m = Math.max(...z), e = z.map((v) => Math.exp(v - m)), soma = e.reduce((a, b) => a + b);
    x.f.forEach((f, i) => { const g = ((i === x.certa ? 1 : 0) - e[i] / soma) * 0.3 / Math.sqrt(f.length || 1); for (let j = 0; j < f.length; j++) w[f[j]] += g; });
  }
  return w;
}
/** Como `chutaveis`, com o segundo programa. Sem `ids`, julga a base toda em 5 partes, cada uma sem ter sido vista. */
export function chutaveisLetras(tecnicas, ids) {
  const partes = ids ? ids.map((id) => tecnicas.filter((t) => t.id === id)) : [0, 1, 2, 3, 4].map((k) => tecnicas.filter((_, i) => i % 5 === k));
  const saida = new Map(), prontos = new Map(tecnicas.map((t) => [t, exemplos(t)]));
  for (const parte of partes) {
    const w = aprender(tecnicas.flatMap((t) => (parte.includes(t) ? [] : prontos.get(t))));
    for (const t of parte) saida.set(t.id, prontos.get(t).filter((x) => { const z = x.f.map((f) => nota(w, f)); return z.indexOf(Math.max(...z)) === x.certa; }).map((x) => x.chave));
  }
  return saida;
}

/** Para quem escreve: que palavras puxam a certa (+) ou afastam as erradas (-) nas perguntas chutáveis de quem passou do limite. */
export function explicarChute(tecnicas, ids) {
  const doses = chutaveis(tecnicas, ids), letras = chutaveisLetras(tecnicas, ids), linhas = [];
  for (const id of ids) {
    const facil = [doses.get(id) ?? [], letras.get(id) ?? []], t = tecnicas.find((x) => x.id === id);
    if (facil.every((l) => l.length <= MAX_CHUTE)) continue;
    const w = aprender(tecnicas.filter((x) => x.id !== id).flatMap(exemplos));
    for (const p of t.perguntas.filter((x) => facil.some((l) => l.length > MAX_CHUTE && l.includes(x.id)))) {
      const pesoDe = (palavra) => [...pedacos(palavra)].reduce((s, k) => s + (w[k] ?? 0), 0);
      const pontos = p.alternativas.map((alt) => [...new Set(palavras(alt))].filter((x) => x.length > 3).map((x) => [x, pesoDe(x)]));
      const mais = pontos[p.correta].filter((x) => x[1] > 0).sort((x, y) => y[1] - x[1]).slice(0, 3).map((x) => x[0]);
      const menos = pontos.flatMap((l, i) => (i === p.correta ? [] : l)).filter((x) => x[1] < 0).sort((x, y) => x[1] - y[1]).slice(0, 4).map((x) => x[0]);
      linhas.push(`${p.id}: + ${mais.join(', ') || 'tamanho ou começo da frase'} · - ${[...new Set(menos)].join(', ') || 'nada'}`);
    }
  }
  return linhas;
}

function sustentado(apoio, t, porId) {
  const partes = String(apoio).split('.');
  const alvo = porId.has(partes[0]) ? porId.get(partes.shift()) : t;
  const valor = partes.reduce((v, k) => v?.[k], alvo);
  return ['objetivo', 'prerequisito', 'passos', 'pontos_atencao', 'erro_comum', 'reacao_parceiro', 'posicao_partida', 'posicao_chegada'].includes(partes[0]) &&
    typeof valor === 'string' && valor.length > 0;
}

/** Problemas de raciocínio de um quiz de autoria (lista vazia = passa). */
export function errosRaciocinio(perguntas, t, porId) {
  const erros = [];
  perguntas.forEach((p, i) => {
    const n = `Q${i + 1}`;
    if (!RACIOCINIOS.includes(p.raciocinio)) erros.push(`${n}: diga o "raciocinio" (${RACIOCINIOS.join(', ')})`);
    if (MEMORIA.test(p.enunciado ?? '')) erros.push(`${n}: enunciado cobra memória; peça uma decisão, causa ou consequência`);
    if (!Array.isArray(p.apoio) || !p.apoio.length || !p.apoio.every((a) => sustentado(a, t, porId))) erros.push(`${n}: "apoio" precisa apontar um campo existente da ficha`);
  });
  const usados = perguntas.map((p) => p.raciocinio);
  if (new Set(usados).size < 4) erros.push('use ao menos 4 tipos de raciocínio no quiz');
  if (usados.filter((r) => r === 'decidir' || r === 'diagnosticar').length < 3) erros.push('ao menos 3 perguntas de decidir ou diagnosticar');
  // O simulador de luta usa uma de cada em toda técnica: sem elas, a sequência não abre.
  for (const tipo of ['continuacao', 'situacao']) if (!perguntas.some((p) => p.tipo === tipo)) erros.push(`falta uma pergunta do tipo "${tipo}" (o simulador usa)`);
  return erros;
}

export function resumo(tecnicas, catalogo = lerCatalogo()) {
  const selo = new Set(catalogo.filter((t) => t.quiz?.entendimento).map((t) => t.id));
  const achadas = chutaveis(tecnicas), letras = chutaveisLetras(tecnicas);
  // Vale o pior dos dois programas.
  const taxa = (lista) => {
    const n = lista.reduce((s, t) => s + (t.perguntas ?? []).filter(valida).length, 0);
    return n ? Math.max(...[achadas, letras].map((m) => lista.reduce((s, t) => s + m.get(t.id).length, 0) / n)) : 0;
  };
  const com = tecnicas.filter((t) => selo.has(t.id)), sem = tecnicas.filter((t) => !selo.has(t.id));
  // Exame primeiro; dentro dele, obrigatórias e depois as mais fáceis de chutar.
  const fila = sem.toSorted((a, b) => (a.bloco > 10) - (b.bloco > 10) || Number(!!b.obrigatoria) - Number(!!a.obrigatoria) ||
    achadas.get(b.id).length - achadas.get(a.id).length || a.bloco - b.bloco).map((t) => t.id);
  return { tecnicas: tecnicas.length, comSelo: com.length, chuteComSelo: taxa(com), chuteSemSelo: taxa(sem), chuteGeral: taxa(tecnicas), fila, achadas };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { tecnicas } = JSON.parse(readFileSync(new URL('../public/data/tecnicas.json', import.meta.url), 'utf8'));
  const r = resumo(tecnicas), pct = (x) => Math.round(x * 100) + '%';
  const ids = process.argv.slice(2);
  if (ids.length) for (const id of ids) console.log(`${id}: ${r.achadas.get(id)?.length ?? '?'} de 8 dão para chutar`);
  else console.log(`${r.comSelo} de ${r.tecnicas} técnicas com o selo de entendimento.\nChute sem saber jiu-jitsu (acaso: 25%): com selo ${pct(r.chuteComSelo)} · sem selo ${pct(r.chuteSemSelo)}.\nPróximas: ${r.fila.slice(0, 8).join(' ')}`);
}
