// Cardápio da semana. Primeiro escolhe a refeição inteira (regras/refeicoes.ts), depois o tamanho de cada parte.
// O tamanho anda em porções de verdade e o recheio acompanha o pão: nenhuma conta separa um prato em pedaços soltos.
import type { Alimento, AlimentoMeu, ComId, DiaCardapio, DiaSemana, Grupo, ItemCardapio, Metas, Nutrientes, Perfil, Plano, Porcao, Pronta, RefeicaoCardapio, RefeicaoId, Sugestao } from '../tipos.ts';
import { alimento, calcular } from './alimentos.ts';
import { REFEICOES, somar } from '../nucleo/estado.ts';
import { DO_SEU_JEITO, MODELOS, PORCAO, temNele, type Faixa, type Modelo, type Parte } from './refeicoes.ts';

import { diasDaSemana, emVolta, horaDoDia } from './agenda.ts';

export { EVITAR, NOME_GRUPO } from './refeicoes.ts';
export const DIAS: [string, string][] = [['seg', 'Segunda'], ['ter', 'Terça'], ['qua', 'Quarta'], ['qui', 'Quinta'], ['sex', 'Sexta'], ['sab', 'Sábado'], ['dom', 'Domingo']];
const POR_DIA: Record<3 | 4 | 5, [RefeicaoId, number][]> = { 3: [['cafe', 0.28], ['almoco', 0.37], ['jantar', 0.35]], 4: [['cafe', 0.23], ['almoco', 0.32], ['lanche2', 0.17], ['jantar', 0.28]], 5: [['cafe', 0.21], ['almoco', 0.29], ['lanche2', 0.16], ['jantar', 0.26], ['ceia', 0.08]] };
/** As refeições do dia e a parte de cada uma. Em volta do treino elas crescem um pouco; o total do dia não muda. Os 10% e 15% são escolha nossa. */
function partes(n: 3 | 4 | 5, hora = ''): [RefeicaoId, number, ('antes' | 'depois')?][] {
  const v = emVolta(hora, POR_DIA[n].map(([r]) => r));
  return POR_DIA[n].map(([r, peso]) => (r === v?.depois ? [r, peso * 1.15, 'depois'] : r === v?.antes ? [r, peso * 1.1, 'antes'] : [r, peso]));
}
export const refeicoesDoDia = (n: 3 | 4 | 5) => POR_DIA[n].map(([r]) => r);
const PARTE: Record<RefeicaoId, number> = { cafe: 0.28, lanche1: 0.12, almoco: 0.38, lanche2: 0.2, jantar: 0.36, ceia: 0.12 };

/** Uma refeição da pessoa: a que ela salvou pronta ou uma receita dela. Entra no cardápio só quando ela escolhe. */
export interface Minha { id: string; nome: string; itens: Porcao[]; passo: number }
let minhas: Minha[] = [];
/** `m:` separa a refeição da pessoa das do app nas trocas. */
export function definirMinhas(prontas: ComId<Pronta>[], receitas: ComId<AlimentoMeu>[]) {
  minhas = [
    ...prontas.map((p) => ({ id: `m:${p.id}`, nome: p.nome, itens: p.itens, passo: 0.5 })),
    ...receitas.filter((r) => r.preparo).map((r) => ({ id: `m:${r.id}`, nome: r.nome, passo: 1, itens: [{ alimentoId: r.id, nome: r.nome, gramas: r.porcao, kcal: r.kcal * r.porcao / 100, p: r.p * r.porcao / 100, c: r.c * r.porcao / 100, g: r.g * r.porcao / 100, fibra: r.fibra * r.porcao / 100 }] })),
  ].filter((m) => m.itens.length && m.itens.every((i) => i.gramas > 0) && somar(m.itens).kcal >= 40);
}
export const minhasRefeicoes = () => minhas;

type Jeito = Pick<Perfil, 'jeito' | 'variacao'> & { salto?: number };
const PADRAO: Jeito = { jeito: [], variacao: 0 }, semCarne = (evitar: string[]) => evitar.some((x) => x === 'carne' || x === 'animal');
// `evitar` traz tipos de comida (EVITAR) e também o alimento que a pessoa tirou do cardápio, pelo id.
const pode = (id: string, evitar: string[]) => !!alimento(id) && !evitar.includes(id) && !temNele(id).some((x) => evitar.includes(x));
const idsDe = (p: Parte, evitar: string[]) => p.ids.filter((id) => pode(id, evitar));

/** As refeições que servem para aquela hora e para o que a pessoa come. Só fica de fora a que perdeu uma parte que a define. */
export const refeicoesPara = (refeicao: RefeicaoId, evitar: string[] = []) => MODELOS.filter((m) => m.em.includes(refeicao) && m.partes.every((p) => p.faixa[1] === 0 || idsDe(p, evitar).length));
/** Tirar uma comida não pode deixar uma refeição do dia sem escolha. */
export const podeTirar = (id: string, evitar: string[]) => (['cafe', 'almoco', 'lanche2', 'jantar', 'ceia'] as const).every((r) => refeicoesPara(r, [...evitar, id]).length >= 2) && idsDe(MODELOS.find((m) => m.id === 'pf')!.partes.find((p) => p.grupo === 'prato')!, [...evitar, id]).length >= 3;

// A ordem da semana. Café e lanche mudam todo dia; almoço e jantar, de dois em dois, para cozinhar uma vez e comer duas.
const ORDEM: Record<RefeicaoId, string[]> = {
  cafe: ['pao-ovo', 'cuscuz', 'mingau', 'tapioca', 'panqueca', 'crepioca', 'iogurte', 'tofu', 'pao-pasta', 'homus'],
  lanche1: ['fruta', 'sanduiche', 'raiz-frango', 'homus'], lanche2: ['sanduiche', 'iogurte', 'vitamina', 'tapioca', 'crepioca', 'raiz-frango', 'homus', 'pao-pasta', 'tofu'], ceia: ['iogurte', 'fruta', 'vitamina', 'mingau', 'homus'],
  almoco: ['pf', 'pf', 'macarrao', 'estrogonofe', 'pf', 'raiz', 'pf', 'panqueca-carne', 'escondidinho'], jantar: ['raiz', 'pf', 'pf', 'hamburguer', 'cuscuz', 'pf', 'escondidinho', 'macarrao'],
};
const VARIA: Record<RefeicaoId, number> = { cafe: 4, lanche1: 2, almoco: 4, lanche2: 4, jantar: 4, ceia: 2 };
/** Quem pediu para cozinhar menos (rever o plano) repete mais. */
const RODIZIO: Partial<Record<Grupo, number>> = { prato: 5, manha: 1, tarde: 2, carbo: 2, pao: 2, feijao: 2, folha: 3, legume: 4, fruta: 5, queijo: 2, bebida: 1, lanchinho: 2, cereal: 1, extra: 2 };
const POUCAS: Partial<Record<Grupo, number>> = { ...RODIZIO, prato: 2, tarde: 1, carbo: 1, pao: 1, feijao: 1, folha: 2, legume: 2, fruta: 3, queijo: 1, lanchinho: 1, extra: 1 };
/** Proteínas que costumam custar menos no Brasil. É costume, não tabela de preço. */
const SIMPLES = new Set(['t410', 't413', 't326', 't432', 't408', 't398', 't318', 't319', 't417', 't420', 't429', 't488', 't490', 'u41', 't448', 'r76', 't538']);
/** Onde cada refeição começa no rodízio, para almoço e jantar não saírem iguais. */
const DESLOCA: Record<RefeicaoId, number> = { cafe: 0, lanche1: 3, almoco: 0, lanche2: 2, jantar: 2, ceia: 4 };
const principal = (r: RefeicaoId) => r === 'almoco' || r === 'jantar';

function escolherModelo(refeicao: RefeicaoId, evitar: string[], dia: number, { jeito, variacao }: Jeito, jaTem: string[]): Modelo {
  const serve = new Map(refeicoesPara(refeicao, evitar).map((m) => [m.id, m]));
  let l = ORDEM[refeicao].filter((id) => serve.has(id));
  if (jeito.includes('conta') && principal(refeicao)) l = l.filter((id) => id !== 'escondidinho');
  if (jeito.includes('poucas') && principal(refeicao)) l = l.filter((id) => id === 'pf' || id === 'raiz');
  // Sem carne, arroz com feijão e a segunda proteína é o prato que fecha o dia; os outros ficam na troca.
  if (semCarne(evitar) && principal(refeicao)) l = l.filter((id) => id === 'pf' || id === 'macarrao');
  if (!l.length) l = [...serve.keys()];
  const n = Math.min(l.length, jeito.includes('poucas') ? 2 : VARIA[refeicao]), passo = principal(refeicao) ? Math.floor(dia / 2) : dia;
  // A mesma refeição não se repete no mesmo dia, a não ser que não haja outra.
  const inicio = variacao * n + passo % n, i = l.findIndex((_, k) => !jaTem.includes(l[(inicio + k) % l.length]));
  return serve.get(l[(inicio + (principal(refeicao) ? 0 : Math.max(0, i))) % l.length])!;
}
function escolherId(p: Parte, evitar: string[], dia: number, refeicao: RefeicaoId, { jeito, variacao, salto = 0 }: Jeito): string | null {
  let ids = idsDe(p, evitar);
  // Quem come carne não ganha tofu no rodízio por acaso; ele continua na lista de trocas.
  if (p.grupo === 'prato' && !semCarne(evitar)) { const c = ids.filter((id) => temNele(id).includes('carne')); if (c.length) ids = c; }
  if (jeito.includes('conta') && ['prato', 'manha', 'tarde'].includes(p.grupo)) { const b = ids.filter((id) => SIMPLES.has(id)); if (b.length) ids = b; }
  // Edamame é raro por aqui: fica só na troca.
  if (p.grupo === 'prato' && ids.length > 1) ids = ids.filter((id) => id !== 'u55');
  if (!ids.length) return null;
  const n = Math.min(ids.length, (jeito.includes('poucas') ? POUCAS : RODIZIO)[p.grupo] ?? 1), lento = principal(refeicao) && ['prato', 'carbo', 'feijao'].includes(p.grupo);
  return ids[(variacao * n + salto + ((lento ? Math.floor(dia / 2) : dia) + DESLOCA[refeicao]) % n) % ids.length];
}

interface Vaga { chave: string; grupo: Grupo; a: Alimento; ids: string[]; faixa: Faixa; por: boolean; q: number; gramas: number; minha?: Minha }
interface Mesa { refeicao: RefeicaoId; modelo: Modelo; peso: number; vagas: Vaga[]; treino?: 'antes' | 'depois' }
function porNaMesa(refeicao: RefeicaoId, peso: number, dia: number, evitar: string[], trocas: Record<string, string>, como: Jeito, jaTem: string[] = []): Mesa {
  const base = `${DIAS[dia][0]}.${refeicao}`, minha = minhas.find((m) => m.id === trocas[`${base}.refeicao`]);
  if (minha) {
    // O prato da pessoa anda inteiro, em porções, sem mudar a proporção: até uma e meia da refeição pronta e duas da receita. Mais que isso vira cinco ovos no café.
    const s = somar(minha.itens), a: Alimento = { id: minha.id, n: minha.nome, g: [s.kcal, s.p, s.c, s.g, s.fibra] };
    return { refeicao, peso, modelo: { id: minha.id, titulo: minha.nome, nome: minha.nome, em: [refeicao], como: '', partes: [] }, vagas: [{ chave: `${base}.refeicao`, grupo: 'prato', a, ids: [], faixa: minha.passo === 1 ? [100, 100, 200, 100] : [100, 50, 150, 50], por: false, q: 100, gramas: 0, minha }] };
  }
  const pedido = refeicoesPara(refeicao, evitar).find((m) => m.id === trocas[`${base}.refeicao`]), modelo = pedido ?? escolherModelo(refeicao, evitar, dia, como, jaTem);
  // O que a pessoa pediu na troca escolhe primeiro; o resto não repete comida que já está no prato.
  const pedidos = new Map(modelo.partes.flatMap((p) => { const id = trocas[`${base}.${p.grupo}`]; return id && idsDe(p, evitar).includes(id) ? [[p.grupo, id] as const] : []; })), usados = new Set<string>();
  const vagas = modelo.partes.flatMap((p): Vaga[] => {
    if (p.grupo === 'extra' && modelo.id !== 'homus' && !semCarne(evitar)) return [];
    const chave = `${base}.${p.grupo}`, fora = [...usados, ...[...pedidos].filter(([g]) => g !== p.grupo).map(([, id]) => id)], ids = idsDe(p, [...evitar, ...fora]), pedido = pedidos.get(p.grupo), id = pedido && ids.includes(pedido) ? pedido : escolherId(p, [...evitar, ...fora], dia, refeicao, como), a = id ? alimento(id) : undefined;
    if (!a) return [];
    usados.add(a.id);
    const dobra = como.jeito.includes('volume') && ['legume', 'folha'].includes(p.grupo) ? 2 : 1, u = p.g ? dobra : PORCAO[a.id] ?? 1, f = p.g && p.grupo === 'prato' && DO_SEU_JEITO[a.id] ? DO_SEU_JEITO[a.id] : p.faixa;
    return [{ chave, grupo: p.grupo, a, ids, faixa: f.map((x) => x * u) as Faixa, por: !!p.por, q: f[0] * u, gramas: 0 }];
  });
  const extra = vagas.find((v) => v.grupo === 'extra');
  if (extra?.a.id === 'u13') { extra.faixa = [80, 0, 160, 20]; extra.q = 80; }
  return { refeicao, modelo, peso, vagas };
}
/**
 * Acha o tamanho das partes. Parte do prato comum e anda um passo por vez, aceitando só o que aproxima do dia.
 * Pesa, nesta ordem: calorias, proteína, o tamanho de cada refeição e não exagerar em nenhuma comida.
 */
function ajustar(mesas: Mesa[], alvo: { kcal: number; p: number; g?: number }) {
  const todas = mesas.flatMap((m) => m.vagas), somaPeso = mesas.reduce((s, m) => s + m.peso, 0);
  // Tudo por grama e em listas simples: esta conta roda milhares de vezes por dia montado.
  const n = todas.length, da = mesas.flatMap((m, i) => m.vagas.map(() => i)), base = mesas.flatMap((m) => m.vagas.map(() => m.vagas[0])), uma = base.map((b) => PORCAO[b.a.id] ?? 1);
  const kc = todas.map((v) => v.a.g[0] / 100), pr = todas.map((v) => v.a.g[1] / 100), go = todas.map((v) => v.a.g[3] / 100), larg = todas.map((v) => v.faixa[2] - v.faixa[1]), porMesa = new Float64Array(mesas.length);
  const custo = () => {
    let K = 0, P = 0, G = 0, c = 0; porMesa.fill(0);
    for (let i = 0; i < n; i++) {
      const v = todas[i], w = v.por ? v.q * base[i].q / uma[i] : v.q; v.gramas = w;
      K += kc[i] * w; porMesa[da[i]] += kc[i] * w; P += pr[i] * w; G += go[i] * w;
      if (larg[i]) { const x = (v.q - v.faixa[0]) / larg[i]; c += 1.6 * x * x; }
      // Proteína em pó é para quando a comida não alcança, não para todo dia.
      if (v.grupo === 'whey' && v.q) c += 5;
    }
    for (let i = 0; i < porMesa.length; i++) { const x = (porMesa[i] / alvo.kcal - mesas[i].peso / somaPeso) * 100; c += 0.06 * x * x; }
    const dk = (K / alvo.kcal - 1) * 100, dp = (P / alvo.p - 1) * 100;
    c += dk * dk + (dp < 0 ? 0.35 * dp * dp : dp > 12 ? 0.05 * (dp - 12) ** 2 : 0);
    if (alvo.g) { const dg = Math.abs(G / alvo.g - 1) * 100 - 12; if (dg > 0) c += 0.02 * dg * dg; }
    return c;
  };
  const andar = (v: Vaga, d: number) => { const q = v.q + d * v.faixa[3]; if (q < v.faixa[1] - 1e-6 || q > v.faixa[2] + 1e-6) return false; v.q = q; return true; };
  let atual = custo();
  for (let volta = 0; volta < 30; volta++) {
    let melhorou = false;
    for (const v of todas) for (const d of [4, 1, -1, -4]) { const q = v.q; if (!andar(v, d)) continue; const c = custo(); if (c < atual - 1e-6) { atual = c; melhorou = true; } else v.q = q; }
    if (melhorou) continue;
    // Preso: tenta trocar uma coisa por outra (menos pão, mais fruta).
    for (const v of todas) for (const d of [1, -1]) for (const w of todas) if (w !== v) { const a = v.q, b = w.q; if (!andar(v, d)) break; if (andar(w, -d)) { const c = custo(); if (c < atual - 1e-6) { atual = c; melhorou = true; continue; } } v.q = a; w.q = b; }
    if (!melhorou) break;
  }
  custo();
}

const CURTO: Record<string, string> = { t3: 'arroz', t1: 'arroz integral', u59: 'arroz parboilizado', t561: 'feijão', t567: 'feijão preto', t563: 'feijão-fradinho', t569: 'feijão', u60: 'feijão branco', t461: 'queijo minas', u10: 'cottage', t410: 'frango grelhado', t408: 'frango desfiado', t398: 'coxa de frango', t413: 'sobrecoxa assada', t326: 'carne moída', t377: 'bife', u32: 'tilápia', u14: 'atum', t425: 'peru', u6: 'iogurte grego', u5: 'iogurte grego', t448: 'iogurte', t449: 'iogurte', u84: 'kefir', u23: 'iogurte de soja', t182: 'banana', t179: 'banana', t226: 'mamão', t225: 'mamão', t214: 'laranja', r6: 'tapioca', t533: 'cuscuz', t52: 'pão integral', t7: 'aveia', u7: 'pasta de amendoim', t588: 'castanha', t589: 'castanha', t584: 'tofu', u8: 'macarrão', u61: 'macarrão integral', u19: 'pão', t488: 'ovo cozido', r76: 'proteína de soja', t384: 'carne-seca' };
const curto = (a: Alimento) => CURTO[a.id] ?? a.n.replace(/ cozid[oa]$| \(pó\)$/, '').toLowerCase();
function nomeDe(m: Modelo, itens: { grupo: Grupo; alimentoId: string }[]) {
  const de = (x: string) => { const i = itens.find((y) => y.grupo === x); return i ? curto(alimento(i.alimentoId)!) : ''; };
  const nome = m.nome.replace(/\[(.*?)\]/g, (_, s: string) => (de(/\{(\w+)\}/.exec(s)![1]) ? s : '')).replace(/\{(\w+)\}/g, (_, x: string) => de(x));
  return nome[0].toUpperCase() + nome.slice(1);
}
function servir({ refeicao, modelo, vagas, treino }: Mesa): RefeicaoCardapio {
  const { minha, gramas: q } = vagas[0];
  if (minha) {
    const v = q / 100, r = (x: number) => Math.round(x * v * 10) / 10, itens = minha.itens.map((i, k): ItemCardapio => ({ alimentoId: i.alimentoId, nome: i.nome, gramas: Math.round(i.gramas * v), kcal: Math.round(i.kcal * v), p: r(i.p), c: r(i.c), g: r(i.g), fibra: r(i.fibra), chave: `${vagas[0].chave}.${k}`, grupo: 'prato', opcoes: [] }));
    return { id: refeicao, modelo: modelo.id, nome: minha.nome, como: v === 1 ? 'Uma porção da sua receita.' : `${String(v).replace('.', ',')} ${v > 1 ? 'porções' : 'porção'} da sua receita.`, itens, ...(treino ? { treino } : {}) };
  }
  const itens = vagas.filter((v) => v.gramas > 0.5).map((v): ItemCardapio => { const gramas = Math.round(v.gramas); return { chave: v.chave, grupo: v.grupo, opcoes: v.ids, alimentoId: v.a.id, nome: v.a.n, gramas, ...calcular(v.a, gramas) }; });
  return { id: refeicao, modelo: modelo.id, nome: nomeDe(modelo, itens), como: modelo.como, itens, ...(treino ? { treino } : {}) };
}

/** Todas as refeições do dia, já escolhidas e ainda sem o tamanho. */
function porMesa(n: 3 | 4 | 5, dia: number, evitar: string[], trocas: Record<string, string>, como: Jeito, hora: string) {
  const mesas: Mesa[] = [];
  for (const [r, peso, treino] of partes(n, hora)) mesas.push({ ...porNaMesa(r, peso, dia, evitar, trocas, como, mesas.map((m) => m.modelo.id)), treino });
  return mesas;
}
/** Monta um dia. `hora` é a do treino, vazia no descanso. trocas = { "seg.cafe.refeicao": "cuscuz", "seg.almoco.prato": "t377" }. As gramas são de comida pronta, exceto aveia, goma e o que se come cru. */
export function montarDia({ metas, dia = 0, refeicoesDia = 4, evitar = [], trocas = {}, como = PADRAO, hora = '' }: { metas: Metas; hora?: string; dia?: number; refeicoesDia?: 3 | 4 | 5; evitar?: string[]; trocas?: Record<string, string>; como?: Jeito }): DiaCardapio {
  const mesas = porMesa(refeicoesDia, dia, evitar, trocas, como, hora);
  ajustar(mesas, metas);
  const refeicoes = mesas.map(servir), total = somar(refeicoes.flatMap((r) => r.itens));
  return { refeicoes, total, falta: { kcal: Math.round(metas.kcal - total.kcal), p: Math.round(metas.p - total.p) } };
}

/** Se uma combinação não alcança as metas (muita coisa evitada, por exemplo), o dia tenta as variações seguintes e fica com a que chega mais perto. */
function diaQueFecha(metas: Metas, dia: number, pf: Perfil, trocas: Record<string, string>, hora = ''): { como: Jeito; d: DiaCardapio } {
  let melhor: { como: Jeito; d: DiaCardapio } | null = null, menor = Infinity;
  for (let i = 0; i < 24; i++) {
    const como = { jeito: pf.jeito, variacao: pf.variacao + i, salto: Math.floor(i / 6) }, d = montarDia({ metas, dia, refeicoesDia: pf.refeicoesDia, evitar: pf.evitar, trocas, como, hora });
    const erro = Math.max(0, Math.abs(d.total.kcal / metas.kcal - 1) - 0.04) + Math.max(0, 0.9 - d.total.p / metas.p);
    if (erro < menor) { menor = erro; melhor = { como, d }; }
    if (!erro) break;
  }
  // Último ajuste dentro das faixas do modelo. Não criar refeições extras ou
  // recolocar ingredientes excluídos quando as combinações não atingirem a meta.
  const escolhido = melhor!;
  if (Math.abs(escolhido.d.falta.kcal) > metas.kcal * 0.04) {
    const mesas = porMesa(pf.refeicoesDia, dia, pf.evitar, trocas, escolhido.como, hora);
    const direcao = Math.sign(escolhido.d.falta.kcal);
    for (const ajuste of [0.04,0.08,0.14]) {
      ajustar(mesas,{...metas,kcal:metas.kcal*(1+direcao*ajuste)});
      const refeicoes = mesas.map(servir), total = somar(refeicoes.flatMap(r=>r.itens));
      const falta = {kcal:metas.kcal-total.kcal,p:Math.round(metas.p-total.p)};
      if(Math.abs(falta.kcal)<Math.abs(escolhido.d.falta.kcal) && total.p>=Math.min(escolhido.d.total.p,metas.p*0.9))
        escolhido.d={refeicoes,total,falta};
    }
  }
  return escolhido;
}
/** `real` é o dia de hoje como ele está sendo: treino que mudou de dia e cardio registrado já entram. */
export function montarSemana(plano: Plano, perfil: Perfil, trocas: Record<string, string> = {}, real?: { dia: number; treino: boolean; metas: Metas }): DiaSemana[] {
  const treinos = diasDaSemana(perfil);
  return DIAS.map(([id, nome], dia) => { const r = real?.dia === dia ? real : null, treino = r?.treino ?? treinos.includes(dia); return { id, nome, treino, ...diaQueFecha(r?.metas ?? (treino ? plano.treino : plano.descanso), dia, perfil, trocas, treino ? horaDoDia(perfil, dia) : '').d }; });
}

// Comida pronta → comida do mercado. A razão sai da própria tabela: energia nos grãos, proteína nas carnes.
const CRU: Record<string, [string | null, number, string]> = { t3: ['t4', 0, 'Arroz branco'], t1: ['t2', 0, 'Arroz integral'], t561: ['t562', 0, 'Feijão carioca'], t567: ['t568', 0, 'Feijão preto'], t577: ['t578', 0, 'Lentilha'], u13: ['t575', 0, 'Grão-de-bico'], u8: ['t40', 0, 'Macarrão'], t533: ['t43', 0, 'Flocão ou fubá de milho'], t410: ['t409', 1, 'Peito de frango'], t408: ['t409', 1, 'Peito de frango'], t413: ['t414', 1, 'Sobrecoxa sem pele'], t326: ['t327', 1, 'Carne moída (acém)'], t377: ['t376', 1, 'Patinho em bife'], t432: ['t433', 1, 'Lombo de porco'], t488: [null, 0, 'Ovos'], t490: [null, 0, 'Ovos'], u41: [null, 0, 'Ovos'], t489: [null, 0, 'Ovos'], t35: [null, 0, 'Farinha de trigo'], r6: [null, 0, 'Goma de tapioca'], u61: [null, 0.42, 'Macarrão integral'], r76: [null, 0.34, 'Proteína de soja seca'], u59: ['t4', 0, 'Arroz parboilizado'], u31: [null, 1.2, 'Batata-doce'], u87: [null, 1.2, 'Batata'], u33: [null, 1, 'Batata'], u32: [null, 1.3, 'Filé de tilápia'], t88: [null, 1, 'Batata-doce'], t91: [null, 1, 'Batata'], t129: [null, 1, 'Mandioca'], t100: [null, 1.1, 'Brócolis'], t109: [null, 1.1, 'Cenoura'], t72: [null, 1.1, 'Abobrinha'], t64: [null, 1.1, 'Abóbora'], t116: [null, 1.1, 'Couve'], t546: [null, 1.1, 'Legumes variados'] };
/** Quanto comprar ou pôr na panela para aquele peso pronto. Sem conta conhecida, null. */
export function pesoCru(id: string, gramas: number): { nome: string; gramas: number } | null {
  const c = CRU[id], a = alimento(id), cru = c?.[0] ? alimento(c[0]) : undefined;
  if (!c || !a || c[2] === 'Ovos') return null;
  return { nome: c[2], gramas: gramas * (cru ? a.g[c[1]] / cru.g[c[1]] : c[1] || 1) };
}
// Preparo de receita → o que se compra para ele, em parte do peso pronto (data/prato/receitas.json; no estrogonofe, uma receita comum).
const PREPARO: Record<string, [id: string, parte: number, grupo: Grupo][]> = {
  r7: [['t489', 0.71, 'prato'], ['r6', 0.33, 'pao']], r19: [['t489', 0.38, 'prato'], ['t182', 0.58, 'fruta'], ['t7', 0.12, 'cereal']], r18: [['t326', 0.32, 'prato'], ['t35', 0.13, 'pao'], ['u1', 0.26, 'bebida'], ['t489', 0.08, 'prato'], ['t159', 0.26, 'molho']],
  t538: [['t410', 0.55, 'prato'], ['t447', 0.2, 'bebida'], ['t159', 0.15, 'molho']], t537: [['t377', 0.5, 'prato'], ['t447', 0.2, 'bebida'], ['t159', 0.15, 'molho']],
};
const SECAO: [RegExp, string][] = [[/^(prato|extra|manha|tarde)$/, 'Carnes, peixes e ovos'], [/^(carbo|pao|feijao|cereal)$/, 'Grãos, pães e raízes'], [/^(legume|folha|fruta)$/, 'Hortifrúti'], [/./, 'Outros']];
/** Lista de compras da semana: [{ secao, itens: [{ nome, texto }] }]. */
/** Em que parte do mercado mora uma comida que não veio do cardápio. */
const grupoDe = (id: string): Grupo => { const c = alimento(id)?.cat ?? ''; return /carne|pescado|ovo/i.test(c) ? 'prato' : /cerea|legumin/i.test(c) ? 'carbo' : /verdura|fruta|hortali/i.test(c) ? 'legume' : 'molho'; };
export function listaDeCompras(semana: DiaSemana[], receitas: ComId<AlimentoMeu>[] = []) {
  const soma = new Map<string, { nome: string; secao: string; gramas: number; ids: Set<string> }>();
  type Compra = { alimentoId: string; gramas: number; grupo: Grupo; nome?: string };
  // Receita da pessoa vira ingredientes; preparo do app, também.
  const abrir = (x: Compra): Compra[] => {
    const minha = receitas.find((r) => r.id === x.alimentoId)?.preparo;
    return minha ? minha.ingredientes.flatMap((i) => abrir({ alimentoId: i.alimentoId, nome: i.nome, gramas: i.gramas * x.gramas / minha.rendimento, grupo: grupoDe(i.alimentoId) }))
      : PREPARO[x.alimentoId]?.map(([alimentoId, parte, grupo]) => ({ alimentoId, gramas: x.gramas * parte, grupo })) ?? [x];
  };
  for (const d of semana) for (const r of d.refeicoes) for (const i of r.itens.flatMap((x) => abrir(x.opcoes.length ? x : { ...x, grupo: grupoDe(x.alimentoId) }))) {
    const c = CRU[i.alimentoId], cru = c?.[0] ? alimento(c[0]) : undefined, a = alimento(i.alimentoId);
    const fator = cru && a ? a.g[c[1]] / cru.g[c[1]] : c?.[1] > 0 ? c[1] : 1, nome = c?.[2] ?? a?.n ?? i.nome ?? 'Outro item';
    const laticinio = /leite|suplement/i.test(a?.cat ?? ''), secao = laticinio ? 'Frios e laticínios' : SECAO.find(([re]) => re.test(i.grupo))![1], k = soma.get(nome) ?? { nome, secao, gramas: 0, ids: new Set<string>() };
    k.gramas += i.gramas * fator; k.ids.add(i.alimentoId);
    soma.set(nome, k);
  }
  const texto = ({ nome, gramas }: { nome: string; gramas: number }) => (nome === 'Ovos' ? `${Math.ceil(gramas / 50)} unidades` : gramas >= 1000 ? `${(Math.ceil(gramas / 100) / 10).toLocaleString('pt-BR')} kg` : `${Math.ceil(gramas / 10) * 10} g`);
  return ['Carnes, peixes e ovos', 'Frios e laticínios', 'Grãos, pães e raízes', 'Hortifrúti', 'Outros'].map((secao) => ({ secao, itens: [...soma.values()].filter((x) => x.secao === secao).sort((a, b) => b.gramas - a.gramas).map((x) => ({ nome: x.nome, gramas:x.gramas, texto: texto(x), ids: [...x.ids] })) })).filter((s) => s.itens.length);
}
/** O que ainda cabe hoje: a refeição do cardápio, inteira, do tamanho do que falta. */
export function sugerir({ metas, comido, refeicao, dia, perfil, trocas, inteira = false }: { /** A pessoa já escolheu o prato: não vira lanche. */ inteira?: boolean; metas: Metas; comido: Nutrientes; refeicao: RefeicaoId; dia: number; perfil: Perfil; trocas: Record<string, string> }): Sugestao {
  const naMesa = POR_DIA[perfil.refeicoesDia].some(([r]) => r === refeicao), falta = metas.kcal - comido.kcal;
  // Sobrou pouco: um prato inteiro não cabe, então vira lanche.
  const molde: RefeicaoId = inteira ? refeicao : falta < 380 ? 'ceia' : naMesa || principal(refeicao) ? refeicao : 'lanche2';
  const alvo = { kcal: Math.max(150, Math.min(falta, metas.kcal * PARTE[molde])), p: Math.max(10, Math.min(metas.p - comido.p, metas.p * PARTE[molde])) };
  const { como } = naMesa ? diaQueFecha(metas, dia, perfil, trocas) : { como: perfil }, mesa = porNaMesa(molde, 1, dia, perfil.evitar, trocas, como);
  ajustar([mesa], alvo);
  const { nome, itens } = servir(mesa);
  return { refeicao: refeicao === 'ceia' || molde !== 'ceia' ? molde : refeicao, nome, itens: itens.map(({ chave: _c, grupo: _g, opcoes: _o, ...i }) => i) };
}

// Recalcula as próximas refeições sem mudar o plano, excluir refeições ou compensar em outro dia.
export function redistribuir(metas:Metas, consumidos:(Nutrientes & {refeicao:RefeicaoId})[], dia:number, perfil:Perfil, trocas:Record<string,string>, hora='') {
  const feitas = new Set(consumidos.map(i=>i.refeicao));
  const previstas = partes(perfil.refeicoesDia, hora);
  const ordem = REFEICOES.map(([r])=>r);
  const ultima = Math.max(-1,...ordem.map((r,i)=>feitas.has(r)?i:-1));
  const faltam = previstas.filter(([r])=>ordem.indexOf(r)>ultima);
  const comido = somar(consumidos), saldo = metas.kcal-comido.kcal;
  const parte = faltam.reduce((s,[,peso])=>s+peso,0);
  const normal = metas.kcal*parte;
  if (!faltam.length) return {saldo, normal, refeicoes:[], diferenca:saldo};
  // Limite de ajuste das sugestões, não é uma prescrição de ingestão.
  const limitar = (v:number,base:number)=>Math.max(base*0.8,Math.min(v,base*1.2));
  // Os mesmos pratos do cardápio do dia: o que muda é só o tamanho.
  const { como } = diaQueFecha(metas,dia,perfil,trocas,hora);
  const mesas = porMesa(perfil.refeicoesDia,dia,perfil.evitar,trocas,como,hora).filter(m=>faltam.some(([r])=>r===m.refeicao));
  ajustar(mesas,{kcal:limitar(saldo,normal),p:limitar(metas.p-comido.p,metas.p*parte),g:limitar(metas.g-comido.g,metas.g*parte)});
  const refeicoes=mesas.map(servir);
  return {saldo,normal,refeicoes,diferenca:saldo-somar(refeicoes.flatMap(r=>r.itens)).kcal};
}
