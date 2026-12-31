// Junta as fontes de data/prato/ e calcula as receitas pelos ingredientes em prato/public/data/alimentos.json. Depois, npm run build em prato/ leva ao site.
// Uso: node tools/prato/montar-alimentos.mjs             escreve
//      node tools/prato/montar-alimentos.mjs --conferir  só diz se está em dia
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const RAIZ = new URL('../../', import.meta.url), SAIDA = new URL('prato/public/data/alimentos.json', RAIZ), NOMES = new URL('nuvem/prato/nomes.mjs', RAIZ);
const ler = (n) => JSON.parse(readFileSync(new URL(`data/prato/${n}.json`, RAIZ), 'utf8'));
const num = (x) => Math.round(x * 10) / 10;

export function montar() {
  const taco = ler('taco'), extra = ler('complementos'), feitas = ler('receitas'), apelidos = ler('apelidos').taco;
  const conhecidos = new Set(taco.alimentos.map((x) => String(x.id)));
  for (const id of Object.keys(apelidos)) if (!conhecidos.has(id)) throw Error(`apelidos.json: a TACO não tem o alimento ${id}`);
  // Sem energia publicada não dá para contar: fica de fora, nunca vira zero.
  const daTaco = taco.alimentos.filter((x) => x.kcal != null && !apelidos[x.id]?.fora).map((x) => {
    const ap = apelidos[x.id] ?? {}, m = { ...x.medidas, ...ap.m };
    return { ...(x.sodio!=null?{sodio:x.sodio}:{}), id: `t${x.id}`, n: ap.n ?? x.nome, g: [x.kcal, x.p ?? 0, x.c ?? 0, x.g ?? 0, x.fibra ?? 0].map(num), ...(ap.a ? { a: ap.a } : {}), t: x.nome, cat: x.grupo, ...(Object.keys(m).length ? { m } : {}), ...(ap.d ? { d: ap.d } : {}) };
  });
  const doUsda = extra.alimentos.map((x) => ({ id: x.id, n: x.n, g: x.g, a: x.a, cat: x.grupo, m: x.m, d: x.d }));
  // Ingrediente pode estar cru e fora da lista de busca, mas precisa estar na tabela de origem. Água não tem nada.
  const cru = new Map([['agua', [0, 0, 0, 0, 0]], ...taco.alimentos.filter((x) => x.kcal != null).map((x) => [`t${x.id}`, [x.kcal, x.p ?? 0, x.c ?? 0, x.g ?? 0, x.fibra ?? 0]]), ...extra.alimentos.map((x) => [x.id, x.g])]);
  const receitas = feitas.receitas.map((r) => {
    const soma = [0, 0, 0, 0, 0];
    for (const [id, gramas] of Object.entries(r.ingredientes)) { const g = cru.get(id); if (!g) throw Error(`receitas.json: ${r.n} usa ${id}, que não está na tabela`); g.forEach((v, i) => { soma[i] += v * gramas / r.rende; }); }
    return { id: r.id, n: r.n, g: soma.map(num), a: r.a, cat: r.grupo, m: r.m, d: r.d };
  });
  const lista = [...doUsda, ...receitas, ...daTaco], donos = new Map();
  for (const x of lista) for (const a of x.a ?? []) {
    if (donos.has(a)) throw Error(`o jeito de falar “${a}” aponta para ${donos.get(a)} e ${x.id}`);
    donos.set(a, x.id);
  }
  return `{"fontes":${JSON.stringify([taco.fonte, extra.fonte, feitas.fonte])},"alimentos":[\n${lista.map((x) => JSON.stringify(x)).join(',\n')}\n]}\n`;
}

/** Os nomes que a IA pode escolher. Só nomes: as calorias nunca saem daqui. */
export const nomesParaIa = (json) => `// Gerado por tools/prato/montar-alimentos.mjs: os nomes da tabela, para a IA dizer o alimento do mesmo jeito. Não edite.\nexport const NOMES = ${JSON.stringify(JSON.parse(json).alimentos.map((x) => x.n).join('; '))};\n`;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const novo = montar();
  if (process.argv.includes('--conferir')) {
    const igual = novo === readFileSync(SAIDA, 'utf8').replaceAll('\r', '') && nomesParaIa(novo) === readFileSync(NOMES, 'utf8').replaceAll('\r', '');
    console.log(igual ? 'alimentos.json em dia.' : 'alimentos.json desatualizado: rode node tools/prato/montar-alimentos.mjs');
    process.exit(igual ? 0 : 1);
  }
  writeFileSync(SAIDA, novo);
  writeFileSync(NOMES, nomesParaIa(novo));
  console.log(`${JSON.parse(novo).alimentos.length} alimentos · ${Math.round(novo.length / 1024)} KB`);
}
