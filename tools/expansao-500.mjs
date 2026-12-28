// Mapa da base rumo às 500 técnicas. Só lê: confere a lista e mostra o andamento.
// node tools/expansao-500.mjs [--lista ONDA]
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const ler = (f) => JSON.parse(readFileSync(join(raiz, f), 'utf8'));
const chave = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
// “Nome (apelido)” responde pelos três: o texto inteiro, o nome e o apelido.
const nomesDe = (s) => [s, s.replace(/\s*\([^)]*\)/g, ''), ...[...s.matchAll(/\(([^)]*)\)/g)].map((m) => m[1])].map(chave).filter(Boolean);
const MAX_BLOCO = 40;

export function conferir(plano, { fichas, guias, apelidos = {}, redirecionados = [] }) {
  const erros = [], { candidatas, blocos } = plano;
  const naBase = new Set(fichas.map((t) => t.id)), guia = new Map(guias.map((g) => [g.id, g]));
  const antigos = new Set(redirecionados.map((r) => r.id_antigo));
  const abertos = new Set(blocos.map((b) => b.id));
  // Quem já entrou na base continua na lista e não conta duas vezes.
  const faltam = candidatas.filter((c) => !naBase.has(c.id));
  if (naBase.size + faltam.length !== plano.meta) erros.push(`a soma dá ${naBase.size + faltam.length}, e a meta é ${plano.meta}`);

  const ids = new Set(), nomes = new Map();
  for (const t of fichas) for (const n of [...nomesDe(t.nome), ...(apelidos[t.id] ?? []).map(chave)]) nomes.set(n, t.id);
  for (const c of candidatas) {
    if (ids.has(c.id)) erros.push(`${c.id}: repetida na lista`);
    ids.add(c.id);
    if (!/^[A-Z]{2}\d{2}$/.test(c.id)) erros.push(`${c.id}: id fora do formato`);
    if (antigos.has(c.id)) erros.push(`${c.id}: id aposentado`);
    if (!abertos.has(c.bloco) || c.bloco <= 10) erros.push(`${c.id}: bloco ${c.bloco} não é da expansão`);
    if (![1, 2, 3, 4].includes(c.onda)) erros.push(`${c.id}: sem onda`);
    if (c.origem === 'guia' && !naBase.has(c.id) && guia.get(c.id)?.nome !== c.nome) erros.push(`${c.id}: não bate com o guia`);
    if (c.origem === 'nova' && guia.has(c.id)) erros.push(`${c.id}: id já usado por um guia`);
    const n = chave(c.nome), dono = nomes.get(n) ?? nomes.get(chave(c.nome.replace(/\s*\([^)]*\)/g, '')));
    if (dono && dono !== c.id) erros.push(`${c.id}: mesmo nome de ${dono}`);
    nomes.set(n, c.id);
  }
  const ficam = new Set();
  for (const f of plano.ficam_como_guia) {
    if (!guia.has(f.id) || !f.motivo) erros.push(`${f.id}: guia que fica precisa existir e ter motivo`);
    if (ids.has(f.id) || ficam.has(f.id)) erros.push(`${f.id}: aparece duas vezes`);
    ficam.add(f.id);
  }
  for (const id of guia.keys()) if (!ids.has(id) && !ficam.has(id)) erros.push(`${id}: guia sem destino`);
  for (const b of blocos) {
    const n = candidatas.filter((c) => c.bloco === b.id).length;
    if (!n || n > MAX_BLOCO) erros.push(`bloco ${b.id}: ${n} técnicas (de 1 a ${MAX_BLOCO})`);
  }
  return erros;
}

export function fontes() {
  const pasta = join(raiz, 'data/tecnicas');
  return {
    fichas: readdirSync(pasta).filter((f) => /^bloco-\d+\.json$/.test(f)).flatMap((f) => ler('data/tecnicas/' + f)),
    guias: ler('data/guias.json'), apelidos: ler('data/glossario.json').tecnicas, redirecionados: ler('data/ids_redirecionados.json'),
  };
}
export const plano = () => ler('inbox/expansao-500/candidatas.json');

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const p = plano(), f = fontes(), erros = conferir(p, f), base = new Set(f.fichas.map((t) => t.id));
  const rascunho = (id) => existsSync(join(raiz, `inbox/expansao-500/fichas/${id}.json`));
  console.log(`Base: ${base.size} de ${p.meta} · faltam ${p.meta - base.size}`);
  for (const b of p.blocos) {
    const l = p.candidatas.filter((c) => c.bloco === b.id);
    console.log(`${b.id} ${b.nome}: ${l.length} na lista · ${l.filter((c) => rascunho(c.id)).length} em rascunho · ${l.filter((c) => base.has(c.id)).length} na base`);
  }
  for (const o of [1, 2, 3, 4]) console.log(`Onda ${o}: ${p.candidatas.filter((c) => c.onda === o).length}`);
  const i = process.argv.indexOf('--lista');
  if (i > 0) for (const c of p.candidatas.filter((x) => x.onda === Number(process.argv[i + 1]))) console.log(`${c.id} · bloco ${c.bloco} · ${c.nome}`);
  for (const e of erros) console.error('ERRO ' + e);
  process.exitCode = erros.length ? 1 : 0;
}
