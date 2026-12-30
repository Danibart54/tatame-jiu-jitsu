// Cardápio da semana, com comida simples e repetida de propósito: menos panelas e menos decisões.
// Escolhe os alimentos por rodízio, respeita o que você evita e acerta as gramas até bater as metas do dia.
import type { Alimento, DiaCardapio, DiaSemana, Grupo, Metas, Nutrientes, Perfil, Plano, RefeicaoId, Sugestao } from '../tipos.ts';
import { alimento, calcular } from './alimentos.ts';
import { somar } from '../nucleo/estado.ts';

export const EVITAR: Record<string, string> = { carnevermelha: 'Carne vermelha', carne: 'Toda carne e peixe (vegetariano)', animal: 'Tudo de origem animal (vegano)', porco: 'Porco', peixe: 'Peixe', ovo: 'Ovo', lactose: 'Leite e derivados', gluten: 'Trigo, aveia e pão', castanha: 'Amendoim e castanhas' };
export const DIAS: [string, string][] = [['seg', 'Segunda'], ['ter', 'Terça'], ['qua', 'Quarta'], ['qui', 'Quinta'], ['sex', 'Sexta'], ['sab', 'Sábado'], ['dom', 'Domingo']];

// Cada opção: [id, o que tem nela, mínimo, máximo, passo]
type Opcao = [id: string, tem: string, minimo: number, maximo: number, passo: number];
const B = 'carne animal', GRUPOS: Record<Grupo, Opcao[]> = {
  prato: [['t410', B, 70, 220, 10], ['t326', `${B} carnevermelha`, 70, 200, 10], ['u32', `${B} peixe`, 80, 240, 20], ['t413', B, 70, 200, 10], ['t377', `${B} carnevermelha`, 70, 200, 10], ['t432', `${B} porco`, 70, 200, 10], ['t488', 'animal ovo', 100, 250, 50], ['u14', `${B} peixe`, 60, 180, 60], ['t584', '', 120, 350, 10], ['u13', '', 80, 250, 10], ['t370', `${B} carnevermelha`, 70, 200, 10], ['t346', `${B} carnevermelha`, 70, 200, 10], ['t358', `${B} carnevermelha`, 70, 200, 10], ['t368', `${B} carnevermelha`, 70, 220, 10], ['t363', `${B} carnevermelha`, 70, 200, 10], ['t371', `${B} carnevermelha`, 70, 200, 10], ['t328', `${B} carnevermelha`, 70, 200, 10], ['u73', `${B} carnevermelha`, 70, 200, 10], ['t417', `${B} carnevermelha`, 80, 240, 80], ['t356', `${B} carnevermelha`, 80, 200, 10], ['t384', `${B} carnevermelha`, 60, 160, 10], ['t408', B, 70, 220, 10], ['t403', B, 70, 220, 10], ['t398', B, 70, 220, 10], ['t425', B, 70, 220, 10], ['t420', B, 80, 200, 40], ['t435', `${B} porco`, 70, 200, 10], ['t429', `${B} porco`, 70, 200, 10], ['t315', `${B} peixe`, 80, 220, 10], ['t301', `${B} peixe`, 80, 260, 20], ['t313', `${B} peixe`, 80, 220, 10], ['t318', `${B} peixe`, 80, 220, 10], ['t284', `${B} peixe`, 80, 260, 10], ['t280', `${B} peixe`, 80, 220, 10], ['u41', 'animal ovo', 100, 250, 50], ['u55', '', 80, 300, 10]],
  // Sem carne, uma proteína só por prato não chega na meta: entra uma segunda.
  extra: [['t461', 'animal lactose', 30, 90, 15], ['t584', '', 60, 240, 20], ['u13', '', 50, 150, 10]],
  manha: [['t490', 'animal ovo', 50, 200, 50], ['t448', 'animal lactose', 170, 340, 170], ['t461', 'animal lactose', 30, 90, 15], ['u10', 'animal lactose', 50, 200, 25], ['t584', '', 60, 240, 60], ['u7', 'castanha', 16, 48, 8], ['u41', 'animal ovo', 50, 200, 50], ['t486', 'animal ovo', 60, 240, 30], ['t484', 'animal ovo lactose', 80, 240, 20], ['t463', 'animal lactose', 20, 80, 10], ['t469', 'animal lactose', 30, 120, 10], ['t449', 'animal lactose', 170, 340, 170], ['u84', 'animal lactose', 200, 400, 50], ['t439', `${B} porco`, 30, 90, 15], ['u4', 'animal lactose', 15, 45, 15]],
  tarde: [['u6', 'animal lactose', 100, 340, 10], ['t408', B, 40, 120, 20], ['u4', 'animal lactose', 15, 45, 15], ['t488', 'animal ovo', 50, 150, 50], ['u14', `${B} peixe`, 60, 120, 60], ['u21', '', 40, 120, 20], ['t584', '', 60, 240, 60], ['t448', 'animal lactose', 170, 340, 10], ['t461', 'animal lactose', 30, 90, 15], ['u10', 'animal lactose', 50, 200, 25], ['u41', 'animal ovo', 50, 150, 50], ['t319', `${B} peixe`, 60, 120, 20], ['t425', B, 40, 120, 20], ['u55', '', 60, 200, 20], ['u7', 'castanha', 16, 48, 8]],
  carbo: [['t3', '', 50, 500, 10], ['t88', '', 80, 600, 10], ['t1', '', 50, 500, 10], ['u8', 'gluten', 60, 450, 10], ['t91', '', 80, 700, 10], ['t129', '', 60, 350, 10], ['u59', '', 50, 500, 10], ['u61', 'gluten', 60, 450, 10], ['u31', '', 80, 600, 10], ['u87', '', 80, 600, 10], ['u33', 'lactose', 80, 500, 10], ['t86', '', 80, 600, 10], ['t102', '', 80, 600, 10], ['t62', '', 80, 600, 10], ['u12', '', 60, 450, 10], ['u67', 'gluten', 60, 500, 10], ['u69', '', 60, 500, 10], ['t45', '', 60, 400, 10]],
  pao: [['t53', 'gluten', 25, 200, 25], ['t52', 'gluten', 25, 200, 25], ['t533', '', 60, 420, 15], ['t7', 'gluten', 20, 100, 10], ['t91', '', 80, 300, 10], ['u62', 'gluten', 30, 180, 30], ['u63', 'gluten', 25, 200, 25], ['t48', 'gluten', 25, 175, 25], ['u64', 'gluten', 25, 200, 25], ['u45', 'gluten', 22, 176, 22], ['r6', '', 30, 240, 10], ['t88', '', 80, 400, 10], ['t140', 'lactose ovo', 25, 175, 25], ['u16', 'gluten castanha', 20, 100, 10]],
  feijao: [['t561', '', 100, 140, 20], ['t567', '', 100, 140, 20], ['t577', '', 100, 160, 20], ['t563', '', 100, 140, 20], ['u60', '', 100, 140, 20], ['t569', '', 100, 140, 20], ['u13', '', 80, 140, 20], ['t560', '', 80, 160, 20]],
  legume: [['t100', '', 100, 100, 10], ['t109', '', 100, 100, 10], ['t72', '', 100, 100, 10], ['t64', '', 100, 100, 10], ['t116', '', 80, 80, 10], ['t546', '', 100, 100, 10], ['t118', '', 100, 100, 10], ['t95', '', 100, 100, 10], ['t97', '', 80, 80, 10], ['t112', '', 100, 100, 10], ['t162', '', 100, 100, 10], ['t120', '', 80, 80, 10], ['t68', '', 100, 100, 10], ['u53', '', 80, 80, 10], ['u54', '', 90, 90, 10]],
  folha: [['t78', '', 40, 40, 10], ['t152', '', 40, 40, 10], ['t75', '', 40, 40, 10], ['t157', '', 80, 80, 10], ['t142', '', 80, 80, 10], ['t110', '', 50, 50, 10], ['t149', '', 50, 50, 10], ['t111', '', 40, 40, 10], ['t74', '', 40, 40, 10], ['t139', '', 50, 50, 10]],
  fruta: [['t182', '', 75, 150, 75], ['t226', '', 155, 155, 5], ['t222', '', 150, 150, 10], ['t214', '', 180, 180, 10], ['t239', '', 150, 150, 10], ['t235', '', 200, 200, 10], ['t164', '', 150, 150, 10], ['u30', '', 150, 150, 10], ['t256', '', 120, 120, 10], ['t242', '', 150, 150, 10], ['t207', '', 150, 150, 10], ['t200', '', 170, 170, 10], ['t236', '', 200, 200, 10], ['t251', '', 150, 150, 10], ['t225', '', 170, 170, 10], ['t179', '', 85, 170, 85], ['t172', '', 120, 120, 10], ['u15', '', 100, 100, 10]],
  gordura: [['t260', '', 0, 24, 2], ['t272', '', 0, 24, 2], ['t261', 'lactose', 0, 28, 2]],
  lanchinho: [['t588', 'castanha', 0, 40, 5], ['t589', 'castanha', 0, 24, 4], ['t163', '', 0, 150, 15], ['t587', 'castanha', 0, 40, 5], ['t597', 'castanha', 0, 40, 5], ['t558', 'castanha', 0, 40, 5], ['u26', 'castanha', 0, 40, 5], ['u22', '', 0, 24, 4], ['t594', '', 0, 24, 4]],
};
export const NOME_GRUPO: Record<Grupo, string> = { prato: 'Proteína', extra: 'Proteína extra', manha: 'Proteína', tarde: 'Proteína', carbo: 'Carboidrato', pao: 'Carboidrato', feijao: 'Leguminosa', legume: 'Legume', folha: 'Salada', fruta: 'Fruta', gordura: 'Gordura para cozinhar e temperar', lanchinho: 'Gordura boa' };
const MOLDES: Record<RefeicaoId, Grupo[]> = {
  cafe: ['manha', 'pao', 'fruta'], lanche1: ['fruta', 'lanchinho'], almoco: ['prato', 'carbo', 'feijao', 'legume', 'folha', 'gordura'], lanche2: ['tarde', 'pao', 'fruta'], jantar: ['prato', 'carbo', 'feijao', 'legume', 'folha', 'gordura'], ceia: ['tarde', 'fruta', 'lanchinho'],
};
const moldeDe = (refeicao: RefeicaoId, evitar: string[]): Grupo[] => (['almoco', 'jantar'].includes(refeicao) && evitar.some((x) => ['carne', 'animal'].includes(x)) ? ['prato', 'extra', ...MOLDES[refeicao].slice(1)] : MOLDES[refeicao]);
const POR_DIA: Record<3 | 4 | 5, RefeicaoId[]> = { 3: ['cafe', 'almoco', 'jantar'], 4: ['cafe', 'almoco', 'lanche2', 'jantar'], 5: ['cafe', 'almoco', 'lanche2', 'jantar', 'ceia'] };
/** Parte do dia que cabe em cada refeição, no máximo. */
const PARTE: Record<RefeicaoId, number> = { cafe: 0.28, lanche1: 0.15, almoco: 0.38, lanche2: 0.22, jantar: 0.38, ceia: 0.15 };
const DESLOCA: Record<RefeicaoId, number> = { cafe: 0, lanche1: 3, almoco: 0, lanche2: 2, jantar: 1, ceia: 3 };

export function opcoes(grupo: Grupo, evitar: string[] = []): Opcao[] {
  const tem = (o: Opcao) => o[1].split(' ').some((x) => evitar.includes(x));
  // `evitar` traz tipos de comida (EVITAR) e também o alimento que a pessoa tirou do cardápio, pelo id.
  return GRUPOS[grupo].filter((o) => !tem(o) && !evitar.includes(o[0]) && alimento(o[0]));
}
// Quantas opções entram no rodízio da semana. As outras existem para você trocar: variar tudo todo dia dá trabalho e enche a geladeira.
const RODIZIO: Partial<Record<Grupo, number>> = { prato: 5, manha: 2, tarde: 3, carbo: 3, pao: 2, feijao: 2, folha: 3, legume: 4, fruta: 5 };
/** Quem pediu para cozinhar menos (rever o plano) repete mais. */
const POUCAS: Partial<Record<Grupo, number>> = { prato: 2, manha: 1, tarde: 2, carbo: 1, pao: 1, feijao: 1, folha: 2, legume: 2, fruta: 3 };
/** Proteínas que costumam custar menos no Brasil. É costume, não tabela de preço. */
const SIMPLES = new Set(['t410', 't413', 't326', 't432', 't408', 't398', 't318', 't319', 't417', 't420', 't429', 't488', 't490', 'u41', 't448']);
type Jeito = Pick<Perfil, 'jeito' | 'variacao'>;
const PADRAO: Jeito = { jeito: [], variacao: 0 };
/** Troca de dois em dois dias o que vai na panela; salada e fruta mudam todo dia. */
function escolher(grupo: Grupo, evitar: string[], dia: number, refeicao: RefeicaoId, { jeito, variacao }: Jeito): Opcao | null {
  // Quem come carne não ganha tofu no rodízio por acaso; ele continua na lista de trocas.
  const todas = opcoes(grupo, evitar), carnes = grupo === 'prato' ? todas.filter((o) => o[1].startsWith(B)) : [];
  let base = carnes.length ? carnes : todas;
  // Um carboidrato só para a semana inteira precisa caber no prato: batata cozida e cará pedem quilos para fechar o dia.
  if (jeito.includes('poucas') && grupo === 'carbo') base = base.filter((o) => alimento(o[0])!.g[0] >= 90);
  // No lanche ficam todas: só ovo em três refeições não fecha a proteína.
  if (jeito.includes('conta') && ['prato', 'manha'].includes(grupo)) { const b = base.filter((o) => SIMPLES.has(o[0])); if (b.length) base = b; }
  // Cada variação começa onde a outra parou, dando a volta na lista.
  const n = Math.min(base.length, (jeito.includes('poucas') ? POUCAS : RODIZIO)[grupo] ?? base.length), inicio = RODIZIO[grupo] ? variacao * n : 0;
  const l = Array.from({ length: n }, (_, i) => base[(inicio + i) % base.length]), lento = ['prato', 'carbo', 'feijao'].includes(grupo);
  return l.length ? l[((lento ? Math.floor(dia / 2) : dia) + DESLOCA[refeicao]) % l.length] : null;
}
const COZINHA: Partial<Record<Grupo, string>> = {
  prato: 'Tempere com sal, alho e limão e faça na grelha, na frigideira ou na air fryer.', carbo: 'Cozinhe uma panela para dois ou três dias.', pao: '', feijao: 'Congele em potes de uma concha.',
};

const arred = (x: number, [, , min, max, passo]: Opcao) => Math.min(max, Math.max(min, Math.round(x / passo) * passo));
/**
 * Monta um dia. metas = { kcal, p, c, g }; trocas = { "seg.almoco.prato": "t377" }.
 * Devolve { refeicoes: [{ id, itens }], total, falta }. As gramas são de comida pronta, exceto aveia, azeite e o que se come cru.
 */
export function montarDia({ metas, dia = 0, refeicoesDia = 4, evitar = [], trocas = {}, como = PADRAO }: { metas: Metas; dia?: number; refeicoesDia?: 3 | 4 | 5; evitar?: string[]; trocas?: Record<string, string>; como?: Jeito }): DiaCardapio {
  const vagas: { chave: string; refeicao: RefeicaoId; grupo: Grupo; o: Opcao; a: Alimento; gramas: number }[] = [];
  for (const refeicao of POR_DIA[refeicoesDia]) for (const grupo of moldeDe(refeicao, evitar)) {
    const chave = `${DIAS[dia][0]}.${refeicao}.${grupo}`, l = opcoes(grupo, evitar);
    let o = l.find((x) => x[0] === trocas[chave]) ?? escolher(grupo, evitar, dia, refeicao, como);
    if (o && como.jeito.includes('volume') && ['legume', 'folha'].includes(grupo)) o = [o[0], o[1], o[2] * 2, o[3] * 2, o[4]];
    if (grupo === 'extra' && vagas.some((v) => v.refeicao === refeicao && v.a.id === o?.[0])) o = l.find((x) => x[0] !== o?.[0]) ?? null;
    if (o) vagas.push({ chave, refeicao, grupo, o, a: alimento(o[0])!, gramas: arred((o[2] + Math.min(o[3], o[2] * 2)) / 2, o) });
  }
  const conta = (campo: number) => vagas.reduce((s, v) => s + v.a.g[campo] * v.gramas / 100, 0);
  // Um nutriente por vez, algumas voltas: mexer no arroz muda um pouco a proteína, e a volta seguinte corrige.
  const acertar = (grupos: Grupo[], campo: number, alvo: number) => {
    const l = vagas.filter((v) => grupos.includes(v.grupo) && v.a.g[campo] > 0);
    for (let volta = 0; volta < 4; volta++) {
      const livres = l.filter((v) => (alvo > conta(campo) ? v.gramas < v.o[3] : v.gramas > v.o[2])), falta = alvo - conta(campo);
      const peso = livres.reduce((s, v) => s + v.a.g[campo] * v.gramas / 100 + 1, 0);
      if (!livres.length || Math.abs(falta) < 1) break;
      for (const v of livres) v.gramas = Math.min(v.o[3], Math.max(v.o[2], v.gramas + falta * ((v.a.g[campo] * v.gramas / 100 + 1) / peso) / v.a.g[campo] * 100));
    }
  };
  for (let i = 0; i < 12; i++) {
    acertar(['prato', 'extra', 'manha', 'tarde'], 1, metas.p);
    acertar(['gordura', 'lanchinho'], 3, metas.g);
    acertar(['carbo', 'pao'], 2, metas.c);
  }
  for (const v of vagas) v.gramas = arred(v.gramas, v.o);
  // A sobra do arredondamento (e o que os limites não deixaram fechar) sai nas calorias, pelo carboidrato e depois pela gordura.
  for (const grupos of [['carbo'], ['pao'], ['lanchinho', 'gordura'], ['fruta'], ['extra', 'manha', 'prato']] as Grupo[][]) for (let i = 0; i < 60; i++) {
    const falta = metas.kcal - conta(0);
    // Proteína só diminui, e só quando nada mais resolve (ovo e queijo trazem gordura junto).
    if (grupos.includes('prato') && falta > -metas.kcal * 0.03) break;
    const v = vagas.filter((x) => grupos.includes(x.grupo) && (falta > 0 ? x.gramas + x.o[4] <= x.o[3] : x.gramas - x.o[4] >= x.o[2])).sort((a, b) => (falta > 0 ? a.gramas / a.o[3] - b.gramas / b.o[3] : b.gramas / b.o[3] - a.gramas / a.o[3]))[0];
    if (!v || Math.abs(falta) < v.a.g[0] * v.o[4] / 100 * 0.6) break;
    v.gramas += Math.sign(falta) * v.o[4];
  }
  const refeicoes = POR_DIA[refeicoesDia].map((id) => ({
    id, itens: vagas.filter((v) => v.refeicao === id && v.gramas > 0).map((v) => ({ chave: v.chave, grupo: v.grupo, alimentoId: v.a.id, nome: v.a.n, gramas: v.gramas, ...calcular(v.a, v.gramas) })),
  }));
  const total = somar(refeicoes.flatMap((r) => r.itens));
  return { refeicoes, total, falta: { kcal: Math.round(metas.kcal - total.kcal), p: Math.round(metas.p - total.p) } };
}

/** Quais dias da semana são de treino: espalhados, a não ser que você marque. */
export function diasDeTreino(n: number): number[] {
  const por: Record<number, number[]> = { 0: [], 1: [2], 2: [1, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5] };
  return por[Math.min(6, Math.round(n))].concat(n >= 7 ? [6] : []);
}
/**
 * O jeito de montar que fecha o dia. Com o cardápio mexido (rever o plano), uma combinação pode não alcançar as metas:
 * aí o dia tenta as variações seguintes e fica com a que chega mais perto. O cardápio original não passa por aqui.
 */
function jeitoQueFecha(metas: Metas, dia: number, pf: Perfil, trocas: Record<string, string>): Jeito {
  if (!pf.jeito.length && !pf.variacao && pf.evitar.every((x) => EVITAR[x])) return pf;
  let melhor: Jeito = pf, menor = Infinity;
  for (let i = 0; i < 6; i++) {
    const como = { jeito: pf.jeito, variacao: pf.variacao + i }, { total } = montarDia({ metas, dia, refeicoesDia: pf.refeicoesDia, evitar: pf.evitar, trocas, como });
    const erro = Math.max(0, Math.abs(total.kcal / metas.kcal - 1) - 0.05) + Math.max(0, 0.86 - total.p / metas.p);
    if (erro < menor) { menor = erro; melhor = como; }
    if (!erro) break;
  }
  return melhor;
}
export function montarSemana(plano: Plano, perfil: Perfil, trocas: Record<string, string> = {}): DiaSemana[] {
  const treinos = diasDeTreino(perfil.treinosSemana);
  return DIAS.map(([id, nome], dia) => { const treino = treinos.includes(dia), metas = treino ? plano.treino : plano.descanso; return { id, nome, treino, ...montarDia({ metas, dia, refeicoesDia: perfil.refeicoesDia, evitar: perfil.evitar, trocas, como: jeitoQueFecha(metas, dia, perfil, trocas) }) }; });
}

// Comida pronta → comida do mercado. A razão sai da própria tabela: energia nos grãos, proteína nas carnes.
const CRU: Record<string, [string | null, number, string]> = { t3: ['t4', 0, 'Arroz branco'], t1: ['t2', 0, 'Arroz integral'], t561: ['t562', 0, 'Feijão carioca'], t567: ['t568', 0, 'Feijão preto'], t577: ['t578', 0, 'Lentilha'], u13: ['t575', 0, 'Grão-de-bico'], u8: ['t40', 0, 'Macarrão'], t533: ['t43', 0, 'Flocão ou fubá de milho'], t410: ['t409', 1, 'Peito de frango'], t408: ['t409', 1, 'Peito de frango'], t413: ['t414', 1, 'Sobrecoxa sem pele'], t326: ['t327', 1, 'Carne moída (acém)'], t377: ['t376', 1, 'Patinho em bife'], t432: ['t433', 1, 'Lombo de porco'], t488: [null, 0, 'Ovos'], t490: [null, 0, 'Ovos'], u32: [null, 1.3, 'Filé de tilápia'], t88: [null, 1, 'Batata-doce'], t91: [null, 1, 'Batata'], t129: [null, 1, 'Mandioca'], t100: [null, 1.1, 'Brócolis'], t109: [null, 1.1, 'Cenoura'], t72: [null, 1.1, 'Abobrinha'], t64: [null, 1.1, 'Abóbora'], t116: [null, 1.1, 'Couve'], t546: [null, 1.1, 'Legumes variados'] };
const SECAO: [RegExp, string][] = [[/^(prato|extra)$/, 'Carnes, peixes e ovos'], [/^(manha|tarde)$/, 'Carnes, peixes e ovos'], [/^(carbo|pao|feijao)$/, 'Grãos, pães e raízes'], [/^(legume|folha|fruta)$/, 'Hortifrúti'], [/./, 'Outros']];
/** Lista de compras da semana: [{ secao, itens: [{ nome, texto }] }]. */
export function listaDeCompras(semana: DiaSemana[]) {
  const soma = new Map<string, { nome: string; secao: string; gramas: number }>();
  for (const d of semana) for (const r of d.refeicoes) for (const i of r.itens) {
    const c = CRU[i.alimentoId], cru = c?.[0] ? alimento(c[0]) : undefined, a = alimento(i.alimentoId)!;
    const fator = cru ? a.g[c[1]] / cru.g[c[1]] : c?.[1] > 1 ? c[1] : 1, nome = c?.[2] ?? a.n;
    const laticinio = /leite|suplement/i.test(a.cat ?? ''), secao = laticinio ? 'Frios e laticínios' : SECAO.find(([re]) => re.test(i.grupo))![1], k = soma.get(nome) ?? { nome, secao, gramas: 0 };
    k.gramas += i.gramas * fator;
    soma.set(nome, k);
  }
  const texto = ({ nome, gramas }: { nome: string; gramas: number }) => (nome === 'Ovos' ? `${Math.ceil(gramas / 50)} unidades` : gramas >= 1000 ? `${(Math.ceil(gramas / 100) / 10).toLocaleString('pt-BR')} kg` : `${Math.ceil(gramas / 10) * 10} g`);
  return ['Carnes, peixes e ovos', 'Frios e laticínios', 'Grãos, pães e raízes', 'Hortifrúti', 'Outros'].map((secao) => ({ secao, itens: [...soma.values()].filter((x) => x.secao === secao).sort((a, b) => b.gramas - a.gramas).map((x) => ({ nome: x.nome, texto: texto(x) })) })).filter((s) => s.itens.length);
}
export const dicaDe = (grupo: Grupo) => COZINHA[grupo] ?? '';

/** O que ainda cabe hoje: uma refeição do cardápio, do tamanho dela e sem passar do que falta. */
export function sugerir({ metas, comido, refeicao, dia, perfil, trocas }: { metas: Metas; comido: Nutrientes; refeicao: RefeicaoId; dia: number; perfil: Perfil; trocas: Record<string, string> }): Sugestao {
  const molde = POR_DIA[perfil.refeicoesDia].includes(refeicao) ? refeicao : 'lanche2', vagas = moldeDe(molde, perfil.evitar), como = jeitoQueFecha(metas, dia, perfil, trocas);
  const alvo = { kcal: Math.max(150, Math.min(metas.kcal - comido.kcal, metas.kcal * PARTE[molde])), p: Math.max(10, Math.min(metas.p - comido.p, metas.p * PARTE[molde])) };
  const itens = vagas.flatMap((grupo) => {
    const o = opcoes(grupo, perfil.evitar).find((x) => x[0] === trocas[`${DIAS[dia][0]}.${molde}.${grupo}`]) ?? escolher(grupo, perfil.evitar, dia, molde, como);
    return o ? [{ grupo, o, a: alimento(o[0])!, gramas: o[2] }] : [];
  }).filter((v) => !(alvo.kcal < 350 && ['feijao', 'gordura', 'lanchinho'].includes(v.grupo)));
  const kcal = () => itens.reduce((s, v) => s + v.a.g[0] * v.gramas / 100, 0), prot = () => itens.reduce((s, v) => s + v.a.g[1] * v.gramas / 100, 0);
  const crescer = (grupos: Grupo[], pode: (v: typeof itens[number]) => boolean) => { for (let i = 0; i < 80; i++) { const v = itens.find((x) => grupos.includes(x.grupo) && x.gramas + x.o[4] <= x.o[3]); if (!v || !pode(v)) break; v.gramas += v.o[4]; } };
  const cabe = (v: typeof itens[number]) => kcal() + v.a.g[0] * v.o[4] / 100 <= alvo.kcal;
  crescer(['prato', 'extra', 'manha', 'tarde'], (v) => prot() < Math.min(alvo.p, 50) && cabe(v));
  crescer(['carbo', 'pao'], cabe);
  return { refeicao: molde, itens: itens.filter((v) => v.gramas > 0).map((v) => ({ alimentoId: v.a.id, nome: v.a.n, gramas: v.gramas, ...calcular(v.a, v.gramas) })) };
}
