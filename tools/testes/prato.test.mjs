import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const guarda = new Map();
globalThis.localStorage = { getItem: (k) => guarda.get(k) ?? null, setItem: (k, v) => { guarda.set(k, String(v)); }, removeItem: (k) => { guarda.delete(k); } };
// As contas são TypeScript puro: o Node lê direto, sem montar nada.
const R = new URL('../../public/prato/', import.meta.url), J = new URL('../../prato/src/', import.meta.url);
const E = await import(new URL('nucleo/estado.ts', J)), A = await import(new URL('regras/alimentos.ts', J)), T = await import(new URL('regras/conversa.ts', J)), C = await import(new URL('regras/corpo.ts', J)), P = await import(new URL('regras/plano.ts', J)), K = await import(new URL('regras/cardapio.ts', J)), M = await import(new URL('regras/melhorar.ts', J)), { FONTES } = await import(new URL('regras/fontes.ts', J));
const CA = await import(new URL('regras/cardio.ts', J)), RV = await import(new URL('regras/rever.ts', J)), AG = await import(new URL('regras/agenda.ts', J));
const { montar } = await import('../prato/montar-alimentos.mjs'), { marcaDoCodigo } = await import('../prato/marca.mjs'), { atualizarReact } = await import('../versionar.mjs'), W = await import('../../nuvem/prato/worker.mjs'), { somarDias } = await import('../../public/js/nucleo/datas.js');
const publicado = readFileSync(new URL('data/alimentos.json', R), 'utf8'), base = JSON.parse(publicado).alimentos, H = '2026-12-29';
A.definirBase(base);
const perfil = { sexo: 'h', nascimento: '1995-05-10', altura: 178, objetivo: 'perder', ritmo: 'normal', rotina: 'sentado', treinosSemana: 3, minutosTreino: 60, metaPeso: 78, condicoes: [], evitar: [], refeicoesDia: 4, gastoMedido: 0, metaCardio: 0, jeito: [], variacao: 0, diasTreino: [], horaTreino: '', horasDia: {}, dispensadas: [] };
const plano = (o = {}, x = {}) => P.montarPlano({ ...perfil, ...o }, { peso: 85, gordura: 22, data: H, ...x });
const comida = (frase, hora = 13) => T.entender(frase, { hora }), nomes = (r) => r.itens.map((i) => `${i.alimento ? i.nome : `?${i.texto}`} ${i.gramas ?? ''}`.trim());

test('a tabela publicada sai das fontes, sem alimento sem energia nem número absurdo', () => {
  assert.equal(montar(), publicado.replaceAll('\r', ''));
  assert.ok(base.length > 600);
  assert.equal(new Set(base.map((x) => x.id)).size, base.length);
  for (const x of base) {
    assert.ok(x.g.every((v) => Number.isFinite(v) && v >= 0) && x.g[0] <= 900 && x.g[1] + x.g[2] + x.g[3] <= 102, x.n);
    // Energia e nutrientes contam a mesma história (álcool e fibra explicam a folga).
    const conta = x.g[1] * 4 + x.g[2] * 4 + x.g[3] * 9;
    if (x.g[0] > 60 && !/destilado|cerveja|vinho|cachaça|caipirinha|fermento em pó|farelo de aveia/i.test(x.n)) assert.ok(conta > x.g[0] * 0.7 && conta < x.g[0] * 1.45, `${x.n}: ${x.g[0]} e ${Math.round(conta)}`);
  }
});

test('o chat entende frases comuns', () => {
  const r = comida('almocei 150g de arroz, 1 concha de feijão, 1 filé de frango grelhado e salada', 9);
  assert.equal(r.refeicao, 'almoco');
  assert.deepEqual(nomes(r), ['Arroz branco cozido 150', 'Feijão carioca cozido 140', 'Peito de frango grelhado 100', 'Alface 40']);
  assert.deepEqual(r.itens.map((i) => i.estimada), [false, false, false, true]);
  assert.deepEqual(nomes(comida('2 ovos mexidos com pão francês e café com leite')), ['Ovo mexido 100', 'Pão francês 50', 'Café sem açúcar 50', 'Leite integral 200']);
  assert.deepEqual(nomes(comida('omelete com 3 ovos')), ['Ovo mexido 150']);
  assert.deepEqual(nomes(comida('baião de dois')), ['Baião de dois 150']);
  assert.deepEqual(nomes(comida('arroz 200g; 1/2 mamão')), ['Arroz branco cozido 200', 'Mamão papaia 155']);
  assert.deepEqual(nomes(comida('2 pães de forma')), ['Pão de forma integral 50']);
  assert.equal(comida('0,5 kg de melancia').itens[0].gramas, 500);
  assert.equal(comida('pão', 7).refeicao, 'cafe');
});
test('o que não está na tabela volta como dúvida, nunca vira outro alimento calado', () => {
  const r = comida('biriba frita e 5g de creatina');
  assert.ok(r.itens.every((i) => i.alimento === null));
});
test('pratos que faltavam: cada um acha o alimento dele, e o acebolado são dois', () => {
  for (const [frase, esperado] of [['purê de batata', 'Purê de batata'], ['1 pedaço de lasanha', 'Lasanha à bolonhesa'], ['2 fatias de pizza de calabresa', 'Pizza de calabresa'], ['1 fatia de pizza', 'Pizza de queijo'], ['frango à parmegiana', 'Frango à parmegiana'], ['pão torrado', 'Pão de forma torrado'], ['2 salsichas', 'Salsicha cozida'], ['1 sanduíche natural', 'Sanduíche de frango com salada'], ['batata cozida', 'Batata cozida'], ['ovo frito', 'Ovo frito'], ['6 nuggets', 'Nuggets de frango']]) assert.equal(comida(frase).itens[0].nome, esperado, frase);
  assert.deepEqual(nomes(comida('1 bife acebolado com arroz')).map((x) => x.replace(/ [\d.]+$/, '')), ['Bife de patinho grelhado', 'Cebola refogada', 'Arroz branco cozido']);
});
test('o que se come no Brasil está na tabela, e o que não está vira pergunta', () => {
  const pratos = 'arroz parboilizado; risoto; arroz à grega; feijão branco; tutu de feijão; pirão; crepioca; pão sírio; pão na chapa; misto quente; bauru; x-salada; x-tudo; cachorro quente; escondidinho; panqueca de carne; torta de frango; quiche; bife à parmegiana; frango xadrez; moqueca; bobó de camarão; canja; caldo verde; galinhada; macarrão alho e óleo; vinagrete; salada de frutas; vitamina de banana; mingau de aveia; brigadeiro; pudim; bolo de cenoura; esfiha; pizza de frango com catupiry; batata recheada; sushi; temaki; hot roll; poke; sashimi; bacon; pernil; cupim; fraldinha; coração de galinha; ovo de codorna; gorgonzola; kefir; shitake; tâmara; coca zero; energético; cappuccino; gelatina; donut; doritos; costelinha de porco; linguiça calabresa; carne assada; hambúrguer caseiro; queijo coalho; proteína de soja; açaí com granola'.split('; ');
  assert.deepEqual(pratos.filter((x) => (A.buscar(x, 1)[0]?.certeza ?? 0) < 0.9), []);
  for (const x of ['caldo de mocotó', 'barra de proteína', 'maltodextrina']) assert.equal(comida(`comi 100 g de ${x}`).itens[0].alimento, null, `${x} não pode virar outra comida`);
});
test('receitas só usam ingrediente da tabela e rendem um peso possível', () => {
  const { receitas } = JSON.parse(readFileSync(new URL('../../data/prato/receitas.json', import.meta.url), 'utf8'));
  assert.equal(new Set(receitas.map((r) => r.id)).size, receitas.length);
  for (const r of receitas) { const peso = Object.values(r.ingredientes).reduce((a, b) => a + b, 0); assert.ok(r.rende <= peso * 1.02 && r.rende >= peso * 0.78, `${r.n}: ${peso} g viram ${r.rende}`); assert.ok(r.d > 0 && r.a.length, r.n); }
});
// O que faz uma refeição ser refeição, seja qual for a conta.
const semSentido = (r) => {
  const de = (...g) => r.itens.filter((i) => g.includes(i.grupo)).reduce((s, i) => s + i.gramas, 0), pao = r.itens.find((i) => i.grupo === 'pao' && /Pão|tapioca/.test(i.nome)), e = [];
  if (pao && pao.gramas > (/tofu/.test(r.modelo) ? 180 : 120)) e.push(`${pao.gramas} g de ${pao.nome}`);
  if (pao && de('manha', 'tarde', 'queijo', 'lanchinho', 'prato') < pao.gramas * (r.modelo === 'pao-pasta' ? 0.25 : 0.3)) e.push('pão quase puro');
  if (['almoco', 'jantar'].includes(r.id) && r.modelo !== 'cuscuz' && r.modelo !== 'sanduiche' && (!de('prato') || !de('legume') || !de('folha'))) e.push('prato sem proteína ou sem salada');
  if (r.itens.some((i) => i.grupo === 'carbo' && i.gramas > 420)) e.push('monte de carboidrato');
  if (r.itens.length < 2 || new Set(r.itens.map((i) => i.alimentoId)).size !== r.itens.length) e.push('comida repetida ou sozinha');
  if (/[{}[\]]|undefined| {2}/.test(r.nome) || !r.como) e.push(`nome ${r.nome}`);
  for (const i of r.itens) { const u = { t53: 50, u41: 50, t490: 50, t488: 50, t417: 80, r7: 70, r19: 130, r18: 155 }[i.alimentoId]; if (u && i.gramas % u) e.push(`${i.nome} pela metade: ${i.gramas} g`); }
  return e.map((x) => `${r.nome}: ${x}`);
};
test('toda refeição faz sentido inteira, em qualquer objetivo, tamanho de pessoa e restrição', () => {
  const ruins = [];
  for (const corpo of [{ peso: 55, gordura: 26 }, { peso: 85, gordura: 22 }, { peso: 105, gordura: 18 }]) for (const evitar of [[], ['carnevermelha'], ['carne'], ['animal'], ['lactose', 'gluten'], ['peixe', 'porco', 'ovo', 'castanha']]) for (const refeicoesDia of [3, 4, 5]) for (const objetivo of ['perder', 'ganhar']) for (const variacao of [0, 1, 2]) {
    const pf = { ...perfil, metaPeso: 0, evitar, refeicoesDia, objetivo, variacao }, p = plano(pf, corpo);
    for (const d of K.montarSemana(p, pf)) {
      ruins.push(...d.refeicoes.flatMap(semSentido).map((x) => `${corpo.peso} kg [${evitar}] ${refeicoesDia}x ${d.id} ${x}`));
      const m = d.refeicoes.map((r) => r.modelo); if (m[0] === m[2] || (m[4] && (m[4] === m[0] || m[4] === m[2]))) ruins.push(`[${evitar}] ${d.id}: ${m} repete no mesmo dia`);
    }
  }
  assert.deepEqual([ruins.length, ruins.slice(0, 12)], [0, []]);
});
test('trocar a refeição inteira ou um item dela mantém o sentido e o dia fechando', () => {
  const pf = { ...perfil, metaPeso: 0 }, p = plano(pf), ruins = [], ids = new Set();
  for (const r of ['cafe', 'almoco', 'lanche2', 'jantar']) { assert.ok(K.refeicoesPara(r).length >= 6, r); for (const m of K.refeicoesPara(r)) {
    const t = { [`seg.${r}.refeicao`]: m.id }, ver = (trocas, nome) => { const d = K.montarSemana(p, pf, trocas)[0], x = d.refeicoes.find((y) => y.id === r), alvo = d.treino ? p.treino : p.descanso; if (x.modelo !== m.id) ruins.push(`${nome}: não trocou`); ruins.push(...semSentido(x)); if (Math.abs(d.total.kcal - alvo.kcal) > alvo.kcal * 0.06 || d.total.p < alvo.p * 0.85) ruins.push(`${r} ${nome}: ${Math.round(d.total.kcal)}/${alvo.kcal} kcal ${Math.round(d.total.p)}/${alvo.p} g`); return x; };
    for (const i of ver(t, m.titulo).itens) for (const id of i.opcoes) { ids.add(id); assert.ok(A.alimento(id), id); const y = ver({ ...t, [i.chave]: id }, `${m.id} com ${A.alimento(id).n}`); if (!y.itens.some((k) => k.alimentoId === id) && !['fruta', 'queijo', 'bebida', 'gordura', 'lanchinho', 'whey', 'extra'].includes(i.grupo)) ruins.push(`${m.id}: ${A.alimento(id).n} não entrou`); }
  } }
  assert.deepEqual([ruins.length, ruins.slice(0, 12)], [0, []]);
  assert.ok(ids.size >= 110, `só ${ids.size} comidas no cardápio`);
  assert.ok(K.refeicoesPara('cafe', ['animal']).length >= 3 && K.refeicoesPara('almoco', ['animal']).length >= 2 && !K.refeicoesPara('cafe', ['gluten']).some((m) => /sandui|mingau|panqueca/.test(m.id)));
  assert.ok(K.podeTirar('t410', []) && !K.podeTirar('t3', ['t1', 'u59', 'u12', 'u8', 'u61', 'u69', 'carne']), 'tirar comida não deixa a pessoa sem refeição');
});
test('rever o plano: qualquer jeito de montar continua fechando as metas', () => {
  const ruins = [];
  for (const jeito of [[], ['volume'], ['poucas'], ['conta'], ['volume', 'poucas', 'conta']]) for (let variacao = 0; variacao < 8; variacao++) for (const refeicoesDia of [3, 4, 5]) for (const objetivo of ['perder', 'ganhar']) for (const evitar of [[], ['lactose', 'gluten'], ['carne']]) {
    const pf = { ...perfil, metaPeso: 0, objetivo, refeicoesDia, evitar, jeito, variacao }, p = plano(pf);
    for (const d of K.montarSemana(p, pf)) { const m = d.treino ? p.treino : p.descanso; if (Math.abs(d.total.kcal - m.kcal) > m.kcal * 0.08 || d.total.p < m.p * (evitar.includes('carne') ? 0.62 : 0.8)) ruins.push(`${jeito} v${variacao} ${refeicoesDia}x ${objetivo} [${evitar}] ${d.id}: ${Math.round(d.total.kcal)}/${m.kcal} kcal, ${Math.round(d.total.p)}/${m.p} g`); }
  }
  assert.deepEqual([ruins.length, ruins.slice(0, 12)], [0, []]);
  // Quem tira muita coisa da lista também recebe dias que fecham.
  const tirados = { ...perfil, metaPeso: 0, evitar: ['t410', 't326', 'u32', 't413', 't377', 't3', 't88', 't490', 't448', 'u6'] };
  for (const d of K.montarSemana(plano(tirados), tirados)) { const m = d.treino ? plano(tirados).treino : plano(tirados).descanso; assert.ok(Math.abs(d.total.kcal - m.kcal) < m.kcal * 0.08 && d.total.p > m.p * 0.8, `${d.id}: ${d.total.kcal} de ${m.kcal}`); }
  const nomesDa = (o) => new Set(K.montarSemana(plano(perfil), { ...perfil, ...o }).flatMap((d) => d.refeicoes.flatMap((r) => r.itens.filter((i) => i.grupo === 'prato').map((i) => i.nome))));
  assert.ok(nomesDa({ jeito: ['poucas'] }).size <= 2 && nomesDa({}).size >= 4, 'cozinhar menos repete mais');
  const outras = nomesDa({ variacao: 1 }); assert.ok([...outras].filter((n) => !nomesDa({}).has(n)).length >= outras.size * 0.6, 'variar troca a maior parte das carnes');
  assert.ok(!nomesDa({ evitar: ['t410'] }).has('Peito de frango grelhado'), 'o que saiu do cardápio não volta sozinho');
  const pesoDe = (o, g) => K.montarSemana(plano(perfil), { ...perfil, ...o })[0].refeicoes.flatMap((r) => r.itens).filter((i) => i.grupo === g).reduce((s, i) => s + i.gramas, 0);
  assert.equal(pesoDe({ jeito: ['volume'] }, 'folha'), 2 * pesoDe({}, 'folha'));
});
test('rever o plano: a proposta responde ao que incomodou e respeita as travas', () => {
  const sit = (o = {}, x = {}) => { const pf = { ...perfil, metaPeso: 0, ...o }; return { perfil: pf, plano: plano(pf, x.corpo), gasto: { falta: { dias: 4, pesagens: 2 } }, ritmo: null, ...x }; }, ids = (pts, ...a) => RV.propor(pts, sit(...a)).map((x) => x.id);
  assert.deepEqual(ids([]), []);
  assert.deepEqual(ids(['fome']), ['volume', 'refeicoes-5', 'ritmo-leve']);
  assert.deepEqual(ids(['rapido'], { ritmo: 'leve' }), ['manter']);
  assert.deepEqual(ids(['rapido'], { objetivo: 'manter' }), [], 'sem corte, não há o que afrouxar');
  assert.deepEqual(ids(['parado']), ['dados'], 'sem registro, primeiro anotar');
  assert.deepEqual(ids(['parado'], {}, { gasto: { kcal: 2200, dias: 14 } }), ['gasto']);
  assert.deepEqual(ids(['parado'], {}, { corpo: { gordura: null } }), ['fita']);
  assert.deepEqual(ids(['trabalho', 'caro']), ['poucas', 'refeicoes-3', 'conta'], 'a mesma proposta aparece uma vez só');
  assert.deepEqual(ids(['refeicoes'], { refeicoesDia: 3 }), []);
  for (const k of Object.keys(RV.PONTOS)) for (const objetivo of ['perder', 'manter', 'ganhar']) for (const ritmo of ['leve', 'normal', 'firme']) for (const x of RV.propor([k], sit({ objetivo, ritmo }, { gasto: { kcal: 2000, dias: 20 } }))) {
    assert.ok(x.titulo && x.motivo && (x.mudar || x.href), k);
    if (!x.mudar) continue;
    const pf = { ...perfil, metaPeso: 0, objetivo, ritmo, ...x.mudar }, limpo = E.limpar({ perfil: pf }).perfil, p = plano(pf);
    for (const c of Object.keys(x.mudar)) assert.deepEqual(limpo[c], x.mudar[c], `${x.id}: o perfil aceita a mudança`);
    assert.ok(p.mudanca >= -511 && p.media.kcal >= p.estimado.repouso - 10, `${x.id} furou a trava`);
  }
  const e = E.limpar({ revisoes: { a: { data: H, pontos: ['fome', 'xx'], texto: 'x'.repeat(900), mudancas: ['ok', 3], editadoEm: '1' }, b: { data: 'nao' } } });
  assert.deepEqual([Object.keys(e.revisoes), e.revisoes.a.pontos, e.revisoes.a.texto.length, e.revisoes.a.mudancas], [['a'], ['fome'], 400, ['ok']]);
});
test('peso, água, resumo e desfazer não viram comida', () => {
  assert.deepEqual(comida('peso 82,4'), { tipo: 'peso', kg: 82.4 });
  assert.deepEqual(comida('bebi 500ml de água'), { tipo: 'agua', ml: 500 });
  assert.deepEqual(comida('tomei 2 copos de água'), { tipo: 'agua', ml: 500 });
  assert.equal(comida('água de coco').tipo, 'comida');
  for (const [f, t] of [['quanto falta hoje?', 'resumo'], ['o que comer no jantar?', 'sugestao'], ['apaga o último', 'desfazer'], ['posso treinar em jejum?', 'pergunta'], ['', 'nada'], ['<script>', 'comida']]) assert.equal(comida(f).tipo, t, f);
});
test('a IA só dá nome e gramas: o nutriente sai da tabela', () => {
  const [a, b] = T.daIa([{ nome: 'arroz branco cozido', gramas: 100, kcal: 9999 }, { nome: 'xyzw', gramas: 50 }]);
  assert.equal(a.kcal, 128);
  assert.equal(b.alimento, null);
  assert.deepEqual(T.daIa('lixo'), []);
});

test('contas do corpo batem com as fórmulas publicadas', () => {
  assert.equal(C.repouso({ sexo: 'h', peso: 80, altura: 180, anos: 30 }), 1780);
  assert.equal(C.repouso({ sexo: 'm', peso: 60, altura: 165, anos: 30 }), 1320.25);
  assert.equal(C.repouso({ sexo: 'h', peso: 80, altura: 180, anos: 30, gordura: 25 }), 370 + 21.6 * 60);
  assert.equal(C.idade('1995-12-30', H), 30);
  const g = C.gorduraFita({ sexo: 'h', altura: 178, cintura: 90, pescoco: 39 });
  assert.ok(g > 18 && g < 21, g);
  assert.equal(C.gorduraFita({ sexo: 'm', altura: 165, cintura: 75, pescoco: 32 }), null, 'mulher precisa do quadril');
  assert.equal(C.gorduraFita({ sexo: 'h', altura: 178, cintura: 38, pescoco: 39 }), null);
});
test('o gasto total fica perto da equação oficial de 2023, e o treino não infla a dieta', () => {
  // Homens de 19 anos ou mais: pouco ativo e ativo leve (National Academies, 2023). Gordura comum, porque a equação não a conhece. As duas contas são médias: até 12% de diferença é aceitável.
  const oficial = { inativo: (i, a, p) => 753.07 - 10.83 * i + 6.5 * a + 14.1 * p, leve: (i, a, p) => 581.47 - 10.83 * i + 8.3 * a + 14.94 * p };
  for (const [peso, altura, gordura] of [[70, 172, 18], [80, 178, 20], [93, 180, 22], [100, 185, 25]]) for (const [rotina, treinosSemana, minutosTreino, ref] of [['sentado', 3, 60, 'inativo'], ['misto', 3, 90, 'leve']]) {
    const g = C.gastoDiario({ sexo: 'h', peso, altura, anos: 30, gordura, rotina, treinosSemana, minutosTreino }).media, o = oficial[ref](30, altura, peso);
    assert.ok(Math.abs(g / o - 1) < 0.12, `${peso} kg, ${rotina}: ${Math.round(g)} contra ${Math.round(o)}`);
  }
  // O caso do dono: 93 kg com 18% contam 76 kg de massa magra, e não 93.
  const p = plano({ objetivo: 'perder', metaPeso: 0, altura: 180, rotina: 'misto', treinosSemana: 5, minutosTreino: 90 }, { peso: 93, gordura: 18 });
  assert.ok(Math.abs(p.magra - 76.3) < 0.1 && Math.abs(p.estimado.repouso - 2017) < 2);
  assert.ok(p.media.kcal > 2500 && p.media.kcal < 2900, p.media.kcal);
  assert.ok(p.estimado.treino < 450, 'uma aula de 90 minutos');
});
test('gordura estimada pela pessoa vale até haver medida, e o plano avisa', () => {
  const pf = { sexo: 'h', altura: 180 }, chute = { data: H, gordura: 18, metodo: 'estimativa' };
  assert.equal(C.serieGordura([chute], pf)[0].metodo, 'estimativa');
  assert.equal(C.serieGordura([{ data: '2026-11-01', cintura: 92, pescoco: 40 }, chute], pf)[0].metodo, 'fita', 'a medida antiga vence o palpite novo');
  assert.match(P.montarPlano(perfil, { peso: 93, gordura: 18, estimativa: true, data: H }).avisos.join(), /estimativa sua/);
});
test('cardio: o gasto segue o Compêndio, e a frase comum vira sessão', () => {
  assert.equal(CA.gastoCardio(93, 30, 7.5), 302, 'meia hora de trote, além do repouso');
  for (const { niveis } of Object.values(CA.ATIVIDADES)) { const m = niveis.map((n) => n[2]); assert.deepEqual(m, [...m].sort((a, b) => a - b)); assert.ok(m.every((x) => x >= 3 && x <= 12.5)); }
  const l = (t) => { const r = T.entender(t); return r.tipo === 'cardio' ? [r.atividade, r.nivel, r.minutos] : r.tipo; };
  assert.deepEqual(l('corri 30 min'), ['corrida', 'moderado', 30]);
  assert.deepEqual(l('caminhada leve de 1h30'), ['caminhada', 'leve', 90]);
  assert.deepEqual(l('pedalei 1 hora e 15 minutos forte'), ['bicicleta', 'forte', 75]);
  assert.deepEqual(l('fiz meia hora de elíptico'), ['eliptico', 'moderado', 30]);
  assert.deepEqual(l('nadei'), ['natacao', 'leve', 0], 'sem tempo, o app pergunta');
  assert.equal(l('almocei 150 g de arroz e 1 bife'), 'comida');
  assert.equal(l('bebi 500 ml de água'), 'agua');
  assert.equal(l('posso correr 30 min em jejum?'), 'pergunta');
  assert.equal(CA.vale({ atividade: 'corrida', nivel: 'leve', minutos: 30 }), 60);
  assert.equal(CA.vale({ atividade: 'caminhada', nivel: 'forte', minutos: 30 }), 30);
  assert.deepEqual(CA.dividir(90), { vezes: 2, minutos: 45 });
});
test('cardio não conta em dobro nem fura as travas da dieta', () => {
  for (const objetivo of ['perder', 'manter', 'ganhar']) for (const ritmo of ['leve', 'normal', 'firme']) for (const [peso, gordura] of [[55, 22], [70, 14], [93, 18], [120, 35]]) for (const gastoMedido of [0, 2600]) for (const kcal of [0, 80, 300, 700, 1500]) {
    const p = plano({ objetivo, ritmo, gastoMedido, metaPeso: 0 }, { peso, gordura }), v = CA.devolver(p, kcal, peso), q = JSON.stringify({ objetivo, ritmo, peso, gastoMedido, kcal, v });
    assert.ok(v >= 0 && v <= kcal + 5, q);
    if (!p.medido) assert.ok(-(p.mudanca + v - kcal * C.FICA) <= Math.max(506, -p.mudanca + 6), `corte grande demais: ${q}`);
    if (p.media.kcal >= p.piso) assert.ok(p.media.kcal + v - kcal >= p.piso - 6, `abaixo do piso: ${q}`);
    if (objetivo === 'manter' && !p.medido && p.media.kcal - p.piso > kcal) assert.ok(Math.abs(v - kcal * C.FICA) <= 5, `manter devolve o que fica: ${q}`);
  }
});
test('cardio sobrevive a arquivo estragado e junta aparelhos', () => {
  const e = E.limpar({ perfil: { metaCardio: 9e9 }, cardios: { a: { data: H, atividade: 'corrida', nivel: 'xx', minutos: 30, kcal: 300, editadoEm: '1' }, b: { data: H, atividade: 'voar', minutos: 30 }, c: { data: 'x', atividade: 'remo', minutos: 5 }, d: { data: H, atividade: 'remo', minutos: 0 } } });
  assert.deepEqual(Object.keys(e.cardios), ['a']);
  assert.equal(e.cardios.a.nivel, 'moderado');
  assert.equal(e.perfil.metaCardio, 1000);
  assert.ok(E.mesclar(e, { cardios: { a: { excluido: true, editadoEm: '2' } } }).cardios.a.excluido);
});
test('ritmo e gasto medido acham o valor verdadeiro e pedem dados quando falta', () => {
  const pesos = Array.from({ length: 27 }, (_, i) => ({ data: somarDias(H, i - 27), peso: 85 - i * 0.5 / 7 })), kcal = Object.fromEntries(pesos.map((p) => [p.data, 2000]));
  assert.ok(Math.abs(C.ritmoPeso(pesos, H).semana + 0.5) < 0.01);
  assert.ok(Math.abs(C.gastoMedido({ kcalPorDia: kcal, pesos, data: H, repouso: 1800 }).kcal - 2550) < 12);
  assert.ok(C.gastoMedido({ kcalPorDia: {}, pesos: pesos.slice(0, 2), data: H, repouso: 1800 }).falta);
});

test('o plano respeita as travas em qualquer corpo adulto', () => {
  for (const sexo of ['h', 'm']) for (const altura of [150, 165, 180, 195]) for (const [peso, gordura] of [[48, 19], [65, 19], [85, 12], [85, 25], [110, 14], [110, 38], [150, 45]]) for (const objetivo of ['perder', 'manter', 'ganhar']) for (const ritmo of ['leve', 'firme']) for (const treinosSemana of [0, 3, 7]) {
    const p = plano({ sexo, altura, objetivo, ritmo, treinosSemana, metaPeso: 0 }, { peso, gordura }), q = JSON.stringify({ sexo, altura, peso, gordura, objetivo, treinosSemana });
    assert.ok(p.mudanca >= -511, `corte de ${p.mudanca}: ${q}`);
    assert.ok(p.media.kcal >= p.estimado.repouso - 10 && p.descanso.kcal >= p.estimado.repouso - 10, `abaixo do repouso: ${q}`);
    assert.ok(p.porSemana > -peso * 0.0075, `rápido demais: ${q}`);
    assert.ok(p.media.p / peso <= 2.1 && p.media.p >= 50, `proteína: ${q}`);
    assert.ok(p.media.g * 9 / p.media.kcal >= 0.2 && p.media.g * 9 / p.media.kcal <= 0.36, `gordura: ${q}`);
    const semana = (p.treino.kcal * treinosSemana + p.descanso.kcal * (7 - treinosSemana)) / 7;
    assert.ok(Math.abs(semana - p.media.kcal) < 80, `média ${semana}: ${q}`);
  }
});
test('quem precisa de profissional não recebe dieta', () => {
  assert.ok(plano({ nascimento: '2010-01-01' }).impedido);
  for (const c of Object.keys(P.CONDICOES)) assert.ok(plano({ condicoes: [c] }).impedido, c);
  assert.ok(plano({}, { gordura: 4 }).impedido, 'gordura perigosamente baixa');
  assert.equal(plano({ altura: 0 }), null);
});
test('emagrecer para quando já não faz sentido', () => {
  assert.equal(plano({ metaPeso: 86 }).objetivo, 'manter');
  assert.equal(plano({}, { gordura: 9 }).objetivo, 'manter');
  assert.match(plano({ metaPeso: 55 }).avisos.join(), /custaria músculo. Use pelo menos 74 kg/);
  assert.ok(plano({ gastoMedido: 1000 }).gasto >= plano().estimado.media * 0.79, 'anotação incompleta não derruba a meta');
});

test('o cardápio fecha as metas e obedece ao que a pessoa evita', () => {
  const marca = (id) => A.alimento(id);
  for (const evitar of [[], ['carnevermelha'], ['carne'], ['animal'], ['lactose', 'gluten'], ['peixe', 'porco', 'ovo', 'castanha']]) for (const refeicoesDia of [3, 4, 5]) for (const objetivo of ['perder', 'ganhar']) {
    const pf = { ...perfil, evitar, refeicoesDia, objetivo, metaPeso: 0 }, p = plano(pf), s = K.montarSemana(p, pf);
    assert.equal(s.filter((d) => d.treino).length, 3);
    for (const d of s) {
      const m = d.treino ? p.treino : p.descanso;
      assert.ok(Math.abs(d.total.kcal - m.kcal) < m.kcal * 0.06, `${evitar} ${refeicoesDia} ${d.id}: ${d.total.kcal} de ${m.kcal}`);
      assert.ok(d.total.p > m.p * (evitar.includes('animal') || evitar.includes('carne') ? 0.62 : 0.85), `${evitar} ${d.id}: proteína ${d.total.p} de ${m.p}`);
      for (const i of d.refeicoes.flatMap((r) => r.itens)) {
        const cat = marca(i.alimentoId).cat ?? '';
        if (evitar.includes('carne') || evitar.includes('animal')) assert.ok(!/carnes|pescados/i.test(cat), i.nome);
        if (evitar.includes('animal')) assert.ok(!/ovos|leite/i.test(cat) && !/whey/i.test(i.nome), i.nome);
        if (evitar.includes('lactose')) assert.ok(!/leite/i.test(cat) && !/whey/i.test(i.nome), i.nome);
        if (evitar.includes('gluten')) assert.ok(!/pão|macarrão(?! de arroz)|aveia/i.test(i.nome), i.nome);
      }
    }
    assert.ok(K.listaDeCompras(s).every((x) => x.itens.every((i) => !/NaN|undefined|^0 /.test(i.texto))));
  }
});
test('trocar um item muda só ele e o dia continua fechando; troca proibida é ignorada', () => {
  const p = plano(), s = K.montarSemana(p, perfil, { 'seg.almoco.prato': 't377' });
  assert.ok(s[0].refeicoes[1].itens.some((i) => i.alimentoId === 't377'));
  assert.ok(Math.abs(s[0].total.kcal - p.treino.kcal) < 80);
  assert.ok(!K.montarSemana(p, { ...perfil, evitar: ['carnevermelha'] }, { 'seg.almoco.prato': 't377' })[0].refeicoes[1].itens.some((i) => i.alimentoId === 't377'));
});
test('a sugestão cabe no que falta', () => {
  const metas = plano().descanso, s = K.sugerir({ metas, comido: { kcal: metas.kcal - 400, p: 100 }, refeicao: 'jantar', dia: 0, perfil, trocas: {} });
  assert.ok(E.somar(s.itens).kcal <= 480, String(E.somar(s.itens).kcal));
});

test('o estado sobrevive a arquivo estragado e junta aparelhos sem ressuscitar o apagado', () => {
  for (const x of [null, 1, 'x', [], { comidas: 'x', perfil: 3 }, { comidas: { a: null, b: { data: 'ontem' } }, medidas: { m: { data: H, peso: 'NaN' } }, perfil: { condicoes: 'x', altura: '<b>' } }]) assert.doesNotThrow(() => E.limpar(x));
  const i = (editadoEm, o) => ({ data: H, refeicao: 'almoco', nome: 'Arroz', gramas: 100, kcal: 128, p: 2, c: 28, g: 0, fibra: 1, editadoEm, ...o });
  const a = { comidas: { x: i('1'), y: i('3', { gramas: 50 }) } }, b = { comidas: { x: { excluido: true, editadoEm: '2' }, y: i('2'), z: i('1') } };
  for (const r of [E.mesclar(a, b), E.mesclar(b, a)]) {
    assert.deepEqual(E.lista('comidas', r).map((x) => x.id).sort(), ['y', 'z']);
    assert.equal(r.comidas.y.gramas, 50);
  }
  assert.ok(!('__proto__x' in E.limpar(JSON.parse('{"comidas":{"__proto__":{"data":"2026-12-29"}}}')).comidas));
});
test('backup vai e volta; arquivo de outro app é recusado', () => {
  E.iniciar();
  E.guardar('comidas', { data: H, refeicao: 'cafe', nome: 'Pão', gramas: 50, kcal: 150, p: 4, c: 29, g: 1, fibra: 1, alimentoId: 't53' });
  E.medir(H, { peso: 80 }); E.medir(H, { cintura: 85 });
  assert.deepEqual(E.medidas(), [{ data: H, peso: 80, cintura: 85 }]);
  const t = E.exportar();
  E.importar(t);
  assert.equal(E.comidasDoDia(H).length, 1);
  assert.throws(() => E.importar('{"estado":{}}'), /não é um backup/);
});

test('a análise não conclui com pouco registro e avisa o que é urgente primeiro', () => {
  const vazio = E.limpar({ perfil }), p = plano();
  assert.equal(M.analisar(vazio, p, H).pontos[0].id, 'anotar');
  const e = E.limpar({ perfil });
  for (let d = 1; d <= 27; d++) {
    const data = somarDias(H, -d);
    e.medidas[`m${d}`] = { data, peso: 85 + d * 0.2, editadoEm: '1' };
    e.comidas[`a${d}`] = { data, refeicao: 'almoco', alimentoId: 't480', nome: 'Refrigerante', gramas: 3000, kcal: 1100, p: 0, c: 260, g: 0, fibra: 0, editadoEm: '1' };
  }
  const r = M.analisar(e, p, H);
  assert.deepEqual(r.pontos.slice(0, 2).map((x) => x.id), ['rapido', 'pouco']);
  assert.ok(M.ehUltra('t480') && !M.ehUltra('t3') && M.ehFrutaOuVerdura('t182') && !M.ehFrutaOuVerdura('t93'));
});
test('toda fonte tem endereço e diz o que o app usa; o plano só cita fonte que existe', () => {
  for (const f of FONTES) assert.ok(/^https:\/\//.test(f.url) && f.usa && f.titulo && f.onde, f.id);
  for (const m of readFileSync(new URL('telas/Plano.tsx', J), 'utf8').matchAll(/<F id="(\w+)"/g)) assert.ok(FONTES.some((f) => f.id === m[1]), m[1]);
});

test('a IA recebe os nomes da tabela, e todo nome volta para o próprio alimento', async () => {
  const { NOMES } = await import('../../nuvem/prato/nomes.mjs'), { buscar, definirBase } = await import('../../prato/src/regras/alimentos.ts'), json = montar(), l = JSON.parse(json).alimentos;
  definirBase(l);
  assert.equal(NOMES, l.map((a) => a.n).join('; '), 'rode node tools/prato/montar-alimentos.mjs');
  assert.deepEqual(l.filter((a) => { const [b] = buscar(a.n, 1); return b?.alimento.id !== a.id || b.certeza !== 1; }).map((a) => a.n), []);
  for (const rota of ['comida', 'texto']) { let pedido; await W.pensar({ run: async (_, p) => { pedido = p; return { response: '{"itens":[]}' }; } }, rota, []); assert.ok(pedido.messages[0].content.includes(NOMES), rota); }
});
test('servidor: só sai o que tem a forma certa', () => {
  assert.deepEqual(W.acharJson('claro! ```json\n{"a":1}\n```'), { a: 1 });
  assert.throws(() => W.acharJson('não sei'));
  const c = W.CONFERE.comida({ itens: [{ nome: 'arroz', gramas: '150', certeza: 'certeza' }, { nome: '' }, null, { nome: 'x', gramas: 99999 }] });
  assert.deepEqual(c.itens, [{ nome: 'arroz', gramas: 150, certeza: 'baixa' }, { nome: 'x', gramas: 3000, certeza: 'baixa' }]);
  assert.deepEqual(W.CONFERE.corpo({ faixa: [17, 18] }).faixa, [15, 20], 'faixa estreita demais é aberta');
  assert.equal(W.CONFERE.corpo({ faixa: [90, 99] }).faixa, null);
  assert.throws(() => W.montarPartes('comida', { foto: 'https://x.test/a.jpg' }), /Foto inválida/);
  assert.throws(() => W.montarPartes('corpo', { fotos: [] }));
  assert.deepEqual(W.produtoDe({ code: '7891000100103', product_name: 'Leite', brands: ['Marca'], nutriments: { 'energy-kj_100g': 251, proteins_100g: 3 } }), { codigo: '7891000100103', nome: 'Leite (Marca)', kcal: 60, p: 3, c: 0, g: 0, fibra: 0, porcao: null });
  assert.equal(W.produtoDe({ code: '7891000100103', product_name: 'Sem tabela', nutriments: {} }), null);
});
test('servidor: modelo fora do ar passa para o próximo e a cota acabada diz isso', async () => {
  const usados = [], ia = { run: async (m) => { usados.push(m); if (usados.length === 1) throw Error('model deprecated'); return { choices: [{ message: { content: '{"itens":[{"nome":"pão","gramas":50}]}' } }] }; } };
  assert.equal((await W.pensar(ia, 'comida', [])).itens[0].nome, 'pão');
  assert.deepEqual(usados, W.MODELOS.slice(0, 2));
  let n = 0;
  await assert.rejects(W.pensar({ run: async () => { n++; throw Error('you have used up your daily free allocation of 10,000 neurons'); } }, 'comida', []), /cota grátis/);
  assert.equal(n, 1);
});
test('servidor: sem login ou de outro site, nada passa', async () => {
  const f = W.default.fetch, q = (caminho, h = {}) => new Request(`https://prato-ia.test${caminho}`, { headers: h });
  assert.equal((await f(q('/'), {})).status, 200);
  assert.equal((await f(q('/produto/7891000100103'), {})).status, 403);
  assert.equal((await f(q('/produto/7891000100103', { Origin: 'https://outro.site' }), {})).status, 403);
  assert.equal((await f(q('/produto/7891000100103', { Origin: 'https://jiu-jitsu-machine.web.app' }), {})).status, 401);
});

test('service worker em dia, e o do Tatame não toca no Prato', () => {
  const sw = readFileSync(new URL('sw.js', R), 'utf8').replaceAll('\r', '');
  assert.equal(atualizarReact(sw, 'prato'), sw, 'rode node tools/versionar.mjs');
  const raiz = readFileSync(new URL('../sw.js', R), 'utf8');
  assert.ok(raiz.includes("k.startsWith('tatame-')") && !/'prato\//.test(raiz));
});
test('o app só fala com o servidor da política, e a política existe nas três formas do endereço', () => {
  const { headers } = JSON.parse(readFileSync(new URL('../../firebase.json', import.meta.url), 'utf8')).hosting, ia = readFileSync(new URL('nucleo/ia.ts', J), 'utf8'), servidor = /SERVIDOR = '([^']+)'/.exec(ia)[1];
  for (const s of ['/prato', '/prato/', '/prato/index.html']) {
    const csp = headers.find((h) => h.source === s).headers.find((h) => h.key === 'Content-Security-Policy').value;
    assert.ok(csp.includes(servidor) && csp.startsWith("default-src 'none'"));
  }
  const css = readFileSync(new URL('estilo.css', J), 'utf8');
  assert.ok(!/orange|#f[79]a?8?[0-9a-f]*b?6b/i.test(css), 'sem laranja');
  for (const n of readdirSync(J, { recursive: true }).filter((f) => /\.tsx?$/.test(f))) { const c = readFileSync(new URL(n, J), 'utf8'); assert.ok(!/localStorage\.setItem\('tatame/.test(c), 'o Tatame é só lido'); assert.ok(!/dangerouslySetInnerHTML|\.innerHTML/.test(c), `${n}: texto só entra pelo React`); }
});
test('o recado em Progresso leva ao Prato, com endereço que existe', () => {
  const href = /RecadoPrato = [\s\S]*?href="([^"]+)"/.exec(readFileSync(new URL('../../app/src/telas/progresso.tsx', import.meta.url), 'utf8'))[1];
  assert.equal(href, 'prato/#/hoje');
  assert.ok(readFileSync(new URL('index.html', R), 'utf8').includes('<title>Prato</title>'));
});
test('nada usa IMC: músculo aumenta a comida, e sem gordura medida o plano não corta', () => {
  const pasta = (u) => readdirSync(u, { recursive: true }).filter((f) => /\.(tsx?|mjs)$/.test(f)).map((f) => [f, readFileSync(new URL(f, u), 'utf8')]);
  for (const [f, t] of [...pasta(J), ...pasta(new URL('../../nuvem/prato/', import.meta.url))]) for (const l of t.split('\n')) assert.ok(!/\bimc\b|\bbmi\b/i.test(l) || /Nada aqui usa IMC|Nunca calcule, cite ou use IMC|não usamos IMC|usa IMC/.test(l) , `${f}: ${l.slice(0, 80)}`);
  // Mesmo peso e altura: o musculoso gasta e come mais, com a mesma idade.
  const forte = plano({ objetivo: 'manter' }, { peso: 95, gordura: 12 }), gordo = plano({ objetivo: 'manter' }, { peso: 95, gordura: 32 });
  assert.ok(forte.gasto > gordo.gasto + 300 && forte.media.p > gordo.media.p, `${forte.gasto} e ${gordo.gasto}`);
  const sem = plano({}, { gordura: null });
  assert.ok(sem.faltaFita && sem.objetivo === 'manter' && sem.mudanca > -10 && /cintura e pescoço/.test(sem.avisos.join()));
  assert.deepEqual(C.serieMagra([{ data: H, valor: 20 }, { data: '2026-01-01', valor: 20 }], [{ data: '2026-12-27', peso: 80 }]), [{ data: H, valor: 64 }]);
});
test('o que está no site foi montado deste código', () => {
  assert.equal(JSON.parse(readFileSync(new URL('../montagem.json', J), 'utf8')).codigo, marcaDoCodigo(), 'rode npm run build em prato/');
  const css = readFileSync(new URL('index.css', R), 'utf8'), html = readFileSync(new URL('index.html', R), 'utf8');
  assert.ok(!/fraunces|dm-sans|css\/app\.css/i.test(css + html), 'a identidade é própria: nada do CSS do Tatame');
  assert.ok(!/<script(?![^>]*src=)/.test(html), 'sem script solto na página: a política do site bloqueia');
});
test('as cores do Prato têm contraste nos dois temas', () => {
  const css = readFileSync(new URL('estilo.css', J), 'utf8'), blocos = [...css.matchAll(/:root[^{]*\{([^}]*--fundo[^}]*)\}/g)].map((m) => Object.fromEntries([...m[1].matchAll(/(--[\w-]+):\s*(#[0-9A-Fa-f]{6})/g)].map((x) => [x[1], x[2]])));
  assert.equal(blocos.length, 3);
  assert.deepEqual(blocos[1], blocos[2], 'o escuro automático e o escolhido são iguais');
  const luz = (h) => { const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const razao = (a, b) => { const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const PARES = [['tinta', 'fundo', 4.5], ['tinta', 'carta', 4.5], ['tinta', 'carta-2', 4.5], ['tinta', 'folha-suave', 4.5], ['tinta-2', 'fundo', 4.5], ['tinta-2', 'carta', 4.5], ['tinta-2', 'folha-suave', 4.5], ['tinta-2', 'carta-2', 4.5], ['sobre-folha', 'folha', 4.5], ['folha-tinta', 'fundo', 4.5], ['folha-tinta', 'carta', 4.5], ['folha-tinta', 'folha-suave', 4.5], ['alerta-tinta', 'alerta', 4.5], ['erro', 'fundo', 4.5], ['erro', 'carta', 4.5], ['louca-tinta', 'louca', 4.5], ['borda', 'carta', 3], ['folha', 'carta', 3], ['m-p', 'carta', 3], ['m-c', 'carta', 3], ['m-g', 'carta', 3]];
  for (const [i, t] of [blocos[0], { ...blocos[0], ...blocos[1] }].entries()) for (const [a, b, min] of PARES) assert.ok(razao(t[`--${a}`], t[`--${b}`]) >= min, `${i ? 'escuro' : 'claro'}: ${a} sobre ${b} = ${razao(t[`--${a}`], t[`--${b}`]).toFixed(2)}`);
});

test('a conversa separa ações e não registra negações, planos, perguntas ou preparos ambíguos', () => {
  for (const s of ['não corri 30 min','amanhã vou comer uma banana','não bebi água']) assert.equal(comida(s).tipo,'rever');
  assert.equal(comida('bebi 500ml de água?').tipo,'pergunta');
  assert.equal(comida('corri 30 min e comi banana').tipo,'varios');
  for (const s of ['100g de frango cru','100g de arroz cozido','tapioca sem manteiga','100 ml de arroz']) assert.equal(comida(s).itens[0].alimento,null,s);
  assert.equal(comida('leite integral 200ml').itens[0].gramas,206);
  assert.equal(comida('10 ml de azeite').itens[0].kcal,81);
  assert.equal(E.somar(comida('150 g de arroz, 100 g de feijão e 120 g de peito de frango grelhado').itens).kcal,459);
});

test('repetição depende de horário, porção, refeição e quantidade de itens vivos', () => {
  const e = E.inicial(), item = {data:H, refeicao:'cafe', nome:'Pão', gramas:50, kcal:150};
  e.comidas.a = {...item,editadoEm:new Date().toISOString()};
  assert.ok(E.duplicado([item],e));
  assert.ok(!E.duplicado([item,item],e));
  assert.ok(!E.duplicado([{...item,gramas:100}],e));
  assert.ok(!E.duplicado([item],e,Date.now()+121000));
  e.comidas.a.excluido=true;
  assert.ok(!E.duplicado([item],e));
});

test('os dois dias respeitam o piso e o cardio adicional preserva a referência', () => {
  const p=plano({treinosSemana:5,minutosTreino:90,gastoMedido:2100},{peso:80,gordura:16});
  assert.ok(p.treino.kcal >= p.pisoTreino && p.descanso.kcal >= p.pisoDescanso);
  assert.ok(p.treino.kcal >= 30*80*0.84+4.3*80*1.5);
  assert.ok(p.treino.kcal+CA.devolver(p,450,80,'treino')-450 >= p.pisoTreino);
});

test('as metas históricas sobrevivem à troca de perfil e ao sincronismo',async()=>{
  const ctx=await import(new URL('nucleo/contexto.ts',J)), data='2020-01-01';
  const alvo={gasto:2350,kcal:2310,p:145,c:275,g:70,agua:3000,cardio:100,fibra:30,tipo:'treino',peso:81,objetivo:'manter'};
  E.guardar('metas',alvo,data);
  E.definirPerfil({objetivo:'ganhar'});
  assert.equal(ctx.metasDoDia(data).kcal,2310);
  assert.equal(E.mesclar(E.inicial(),E.obter()).metas[data].gasto,2350);
  assert.equal(ctx.tipoDoDia(data).tipo,'treino');
  assert.equal(E.mesclar(E.inicial(),E.obter()).metas[data].peso,81);
});

test('dados, conversa e fotos usam espaços distintos na troca de conta',async()=>{
  const {sufixo}=await import(new URL('nucleo/privacidade.ts',J));
  assert.equal(sufixo('a','a'),'');
  assert.equal(new Set(['a','b','','visitante'].map(u=>sufixo(u,'a'))).size,4);
});

const NUT=await import(new URL('regras/nutricao.ts',J));
test('calibração usa os mesmos dias de comida e peso e recusa dados escassos ou mudanças abruptas',()=>{
  const dias=Array.from({length:28},(_,i)=>somarDias(H,i-28));
  const pesos=[14,18,22,27].map(i=>({data:dias[i],peso:80}));
  const medir=(d,p=pesos)=>C.gastoMedido({kcalPorDia:Object.fromEntries(d.map(x=>[x,x<dias[14]?3300:2300])),pesos:p,data:H,repouso:1600});
  assert.equal(medir(dias).kcal,2300);
  assert.equal(medir(dias).dias,14);
  assert.ok(medir(dias.slice(0,14)).falta);
  assert.ok(medir(dias,[...pesos.slice(1),pesos[1]]).falta);
  assert.ok(medir(dias,pesos.map((p,i)=>({...p,peso:80-i*2}))).aviso);
  assert.equal(P.limitarGasto(2500,3300),3000);
  assert.equal(P.limitarGasto(2500,1500),2000);
});

test('receitas conservam nutrientes após preparo, limpeza e sincronização',()=>{
  const ingredientes=[A.item(A.alimento('t4'),100),A.item(A.alimento('t410'),200)];
  const r=NUT.receita('Arroz com frango',ingredientes,450,3);
  assert.equal(r.porcao,150);
  assert.equal(Math.round(r.kcal*4.5),676);
  const e=E.mesclar({alimentos:{minha:{...r,kcal:0,editadoEm:'1'}}},E.inicial());
  assert.deepEqual(e.alimentos.minha.preparo,r.preparo);
  A.montar(E.lista('alimentos',e));
  assert.equal(A.item(A.alimento('minha'),150).kcal,225);
  assert.equal(T.emGramas(A.alimento('minha'),2,'porção').gramas,300);
  A.montar([]);
  for(const [g,n] of [[0,1],[500,0],[10,2],[450,1.5]]) assert.equal(NUT.receita('Teste',ingredientes,g,n),null);
});

test('auditoria detecta medida inválida, energia incoerente e porção divergente',()=>{
  const a=A.alimento('t3'), i=A.item(a,150);
  assert.equal(NUT.conferirItem(i),undefined);
  assert.ok(NUT.conferirItem({...i,kcal:25}));
  assert.ok(NUT.auditar({...a,m:{fatia:-10}}).length);
  assert.ok(NUT.auditar({...a,g:[800,1,1,1,0]}).length);
});

test('os dias marcados valem no cardápio, na média da semana e nos pisos', () => {
  for (const diasTreino of [[1], [1, 3, 5], [0, 1, 2, 3, 4], [5, 6], [0, 1, 2, 3, 4, 5, 6]]) for (const extra of [0, 2]) for (const objetivo of ['perder', 'ganhar']) {
    const pf = { ...perfil, metaPeso: 0, objetivo, diasTreino, treinosSemana: diasTreino.length + extra, minutosTreino: 90, horaTreino: '19:30' }, p = plano(pf), s = K.montarSemana(p, pf), n = diasTreino.length;
    assert.deepEqual(s.flatMap((d, i) => (d.treino ? [i] : [])), diasTreino);
    assert.ok(Math.abs((p.treino.kcal * n + p.descanso.kcal * (7 - n)) / 7 - p.media.kcal) < 8, `${diasTreino}: a média da semana mudou`);
    assert.ok(p.treino.kcal >= p.pisoTreino && p.descanso.kcal >= p.pisoDescanso && p.treino.kcal >= p.descanso.kcal);
    for (const d of s) { const m = d.treino ? p.treino : p.descanso; assert.ok(Math.abs(d.total.kcal - m.kcal) < m.kcal * 0.06, `${diasTreino} ${d.id}: ${d.total.kcal} de ${m.kcal}`); assert.equal(d.refeicoes.some((r) => r.treino), d.treino, 'só dia de treino tem refeição em volta da aula'); }
  }
  assert.deepEqual(AG.diasDaSemana(perfil), [0, 2, 4], 'sem marcar, continua espalhado');
});
test('a refeição antes e a depois saem do horário, e a de depois cresce sem mudar o dia', () => {
  const q = ['cafe', 'almoco', 'lanche2', 'jantar'], v = (h, r = q) => { const x = AG.emVolta(h, r); return x && [x.antes, x.depois, x.longe]; };
  assert.deepEqual([v('06:30'), v('07:00'), v('12:00'), v('16:00'), v('19:00'), v('21:30'), v('')], [[null, 'cafe', false], [null, 'cafe', false], ['cafe', 'almoco', false], ['almoco', 'lanche2', false], ['lanche2', 'jantar', false], ['jantar', null, false], null]);
  assert.deepEqual(v('19:00', ['cafe', 'almoco', 'jantar']), [null, 'jantar', true], 'seis horas sem comer não é refeição antes do treino');
  const p = plano(), kcal = (hora) => K.montarDia({ metas: p.treino, dia: 0, hora }), sem = kcal(''), com = kcal('19:00'), jantar = (d) => E.somar(d.refeicoes[3].itens).kcal;
  assert.ok(jantar(com) > jantar(sem) && Math.abs(com.total.kcal - sem.total.kcal) < p.treino.kcal * 0.04);
  assert.deepEqual([AG.horaCurta('19:30'), AG.horaCurta('07:00'), AG.listaDeDias([0, 2, 4])], ['19h30', '7h', 'segunda, quarta e sexta']);
});
test('a refeição da pessoa entra inteira, em porções, e o resto do dia se ajusta', () => {
  const it = (id, g) => A.item(A.alimento(id), g), rec = NUT.receita('Marmita de carne', [it('t326', 500), it('t3', 800), it('t561', 600)], 1800, 4), alim = [{ id: 'rec1', editadoEm: '1', ...rec }], prontas = [{ id: 'pr1', editadoEm: '1', nome: 'Meu café', itens: [it('t53', 50), it('u41', 100), it('t182', 75)] }, { id: 'vazia', editadoEm: '1', nome: 'Vazia', itens: [] }];
  A.montar(alim); K.definirMinhas(prontas, [...alim, { id: 'rotulo', editadoEm: '1', nome: 'Barra', porcao: 30, kcal: 400, p: 30, c: 40, g: 10, fibra: 2 }]);
  try {
    assert.deepEqual(K.minhasRefeicoes().map((m) => m.id), ['m:pr1', 'm:rec1'], 'vazia e alimento sem preparo não são refeição');
    for (const objetivo of ['perder', 'ganhar']) for (const refeicoesDia of [3, 4, 5]) {
      const pf = { ...perfil, metaPeso: 0, objetivo, refeicoesDia, horaTreino: '19:00' }, p = plano(pf), s = K.montarSemana(p, pf, { 'seg.cafe.refeicao': 'm:pr1', 'seg.almoco.refeicao': 'm:rec1' }), [cafe, almoco] = s[0].refeicoes;
      assert.deepEqual([cafe.nome, almoco.nome], ['Meu café', 'Marmita de carne']);
      const v = cafe.itens[0].gramas / 50;
      assert.ok([0.5, 1, 1.5].includes(v) && cafe.itens[1].gramas === Math.round(100 * v), 'a proporção da pessoa não muda');
      assert.ok([450, 900].includes(almoco.itens[0].gramas), 'receita anda em porções inteiras, até duas');
      assert.ok(Math.abs(s[0].total.kcal - p.treino.kcal) < p.treino.kcal * 0.07, `${objetivo} ${refeicoesDia}x: ${s[0].total.kcal} de ${p.treino.kcal}`);
      assert.ok(cafe.itens.every((i) => i.opcoes.length === 0) && new Set(cafe.itens.map((i) => i.chave)).size === 3);
      assert.ok(s.slice(1).every((d) => d.refeicoes.every((r) => !r.modelo.startsWith('m:'))), 'só onde a pessoa pôs');
      const l = K.listaDeCompras(s, alim).flatMap((x) => x.itens);
      assert.ok(!l.some((i) => /Marmita|NaN|undefined/.test(i.nome + i.texto)) && l.some((i) => i.nome === 'Carne moída (acém)'), 'a receita vira ingrediente na lista');
      const r = K.redistribuir(p.treino, cafe.itens.map((i) => ({ ...i, refeicao: 'cafe' })), 0, pf, { 'seg.almoco.refeicao': 'm:rec1' }, '19:00');
      assert.equal(r.refeicoes[0].nome, 'Marmita de carne');
    }
    // Apagou a refeição? O dia volta ao cardápio, sem quebrar.
    K.definirMinhas([], []);
    assert.ok(!K.montarSemana(plano(), perfil, { 'seg.cafe.refeicao': 'm:pr1' })[0].refeicoes[0].modelo.startsWith('m:'));
  } finally { K.definirMinhas([], []); A.montar([]); }
});
const PP = await import(new URL('regras/preparo.ts', J)), EC = await import(new URL('regras/emcasa.ts', J)), FO = await import(new URL('regras/fora.ts', J)), MO = await import(new URL('regras/refeicoes.ts', J));
test('dia de cozinhar: os potes somam as panelas, e o quarto dia vai para o congelador', () => {
  for (const evitar of [[], ['carne'], ['lactose', 'gluten']]) for (const objetivo of ['perder', 'ganhar']) {
    const pf = { ...perfil, metaPeso: 0, evitar, objetivo }, s = K.montarSemana(plano(pf), pf), l = PP.planejarPreparo(s);
    assert.deepEqual(l.map((x) => [x.quando, x.dias]), [['Domingo', 'Segunda a quarta'], ['Quarta à noite', 'Quinta a domingo']]);
    for (const x of l) {
      for (const p of x.panelas) { const nos = x.potes.flatMap((o) => o.itens).filter((i) => i.alimentoId === p.alimentoId).reduce((a, i) => a + i.gramas, 0); assert.ok(p.gramas >= nos && p.gramas - nos < 10, p.nome); assert.ok(!p.cru || (p.cru.gramas > 0 && Number.isFinite(p.cru.gramas))); }
      assert.ok(x.potes.every((o) => ['almoco', 'jantar'].includes(o.refeicao) && o.congelar === (o.dia === 'Domingo')));
      assert.ok(!x.panelas.some((p) => /ovo|atum|alface|rúcula|azeite/i.test(p.nome)), 'o que se faz na hora não vai para o pote');
    }
  }
});
const MA = await import(new URL('regras/marmita.ts', J));
test('ordem no fogão: uma mão por vez, cada lugar no seu limite, e juntar panelas não muda a carne', () => {
  let juntou = 0;
  for (const evitar of [[], ['carne'], ['lactose', 'gluten'], ['carne', 'ovo', 'lactose']]) for (const objetivo of ['perder', 'ganhar']) for (const variacao of [0, 1, 2, 3]) {
    const pf = { ...perfil, metaPeso: 0, evitar, objetivo, variacao }, s = K.montarSemana(plano(pf), pf);
    for (const [k, x] of PP.planejarPreparo(s).entries()) {
      const c = MA.ordemDeCozinhar(x);
      assert.deepEqual(c.passos.map((p) => p.id).sort(), x.panelas.map((p) => p.alimentoId).sort(), 'nenhuma panela se perde');
      assert.ok(c.passos.every((p, i) => p.fim > p.inicio && p.como && (!i || p.inicio > c.passos[i - 1].inicio)), 'duas coisas não começam juntas');
      for (const f of Object.keys(MA.CABEM)) for (const p of c.passos.filter((y) => y.fogo === f)) assert.ok(c.passos.filter((y) => y.fogo === f && y.inicio <= p.inicio && y.fim > p.inicio).length <= MA.CABEM[f], f);
      assert.ok(c.total > 0 && c.total <= 240, 'total: ' + c.total);
      assert.equal(c.depois.length > 0, x.potes.some((p) => p.congelar));
      const j = MA.juntarPanelas(x);
      if (!j.nomes.length) { assert.deepEqual(j.trocas, {}); continue; }
      juntou++;
      const y = PP.planejarPreparo(K.montarSemana(plano(pf), pf, j.trocas))[k], carnes = (z) => z.potes.map((o) => o.itens.filter((i) => i.grupo === 'prato').map((i) => i.alimentoId));
      assert.deepEqual(MA.juntarPanelas(y).nomes, []);
      assert.deepEqual(carnes(y), carnes(x));
      assert.ok(y.panelas.length < x.panelas.length);
    }
  }
  assert.ok(juntou > 5);
  assert.deepEqual(MA.ordemDeCozinhar({ id: 'domingo', quando: '', dias: '', panelas: [], potes: [] }), { antes: [], passos: [], total: 0, depois: [] });
});
test('o que tenho em casa: só sugere o que dá, e diz a única coisa que falta', () => {
  const t = (ids, r, evitar = []) => EC.ideiasDeCasa(ids, r, { evitar }), nomes = (l) => l.filter((i) => !i.falta).map((i) => i.modelo.id);
  assert.deepEqual([t([], 'cafe'), nomes(t(['t53', 'u41'], 'cafe'))], [[], ['pao-ovo']]);
  assert.ok(nomes(t(['t3', 't561', 't410', 't78', 't100'], 'almoco')).includes('pf'));
  assert.ok(!nomes(t(['t3', 't410', 't78', 't100'], 'almoco')).includes('estrogonofe'), 'estrogonofe pede creme de leite');
  assert.ok(!t(['t53', 'u41', 't461'], 'cafe', ['ovo']).some((i) => i.escolhas.some(([, id]) => ['u41', 't490', 't488', 'r7'].includes(id))));
  for (const [, l] of EC.DESPENSA) for (const id of l) assert.ok(A.alimento(id), id);
  for (const r of ['cafe', 'almoco', 'lanche2', 'jantar']) for (const i of t(EC.DESPENSA.flatMap(([, l]) => l), r)) assert.ok(!i.falta || i.falta.length > 2, i.modelo.id);
  const pf = { ...perfil, horaTreino: '' }, metas = plano().treino, i = t(['t3', 't561', 't410', 't78', 't100'], 'almoco')[0];
  const s = K.sugerir({ metas, comido: { kcal: metas.kcal - 200, p: 60 }, refeicao: 'almoco', dia: 0, perfil: pf, inteira: true, trocas: { 'seg.almoco.refeicao': i.modelo.id, ...Object.fromEntries(i.escolhas.map(([g, id]) => [`seg.almoco.${g}`, id])) } });
  assert.ok(s.refeicao === 'almoco' && s.itens.some((x) => x.alimentoId === 't410'), 'a pessoa escolheu o prato: não vira ceia');
});
test('comer fora: respeita o que a pessoa não come e põe na frente o que cabe', () => {
  for (const l of FO.LUGARES) {
    for (const x of l.pedidos) for (const [id, g] of x.itens) assert.ok(A.alimento(id) && g > 0, `${x.nome}: ${id}`);
    const o = FO.pedirEm(l.id, { kcal: 600, p: 40 }, []), passa = o.findIndex((x) => !x.cabe);
    assert.ok(o.length >= 3 && (passa < 0 || o.slice(passa).every((x) => !x.cabe)), l.nome);
  }
  const proibido = { carne: /carnes|pescados/i, gluten: /pão(?! de queijo)|macarr|pizza|sandu|coxinha|lasanha|x-/i };
  for (const [e, re] of Object.entries(proibido)) for (const l of FO.LUGARES) for (const o of FO.pedirEm(l.id, { kcal: 900, p: 40 }, [e])) for (const i of o.itens) assert.ok(!re.test(e === 'carne' ? A.alimento(i.alimentoId).cat ?? '' : i.nome), `${e}: ${o.nome} tem ${i.nome}`);
  // Prato pronto precisa dizer o que leva: sem isso, passaria por cima de quem não come aquilo.
  const prontos = new Set(FO.LUGARES.flatMap((l) => l.pedidos.flatMap((p) => p.itens.map(([id]) => id)))), livres = new Set(['t3', 't561', 't94', 't109', 't100', 't546', 'r35', 'u13', 'r34', 't131', 't215', 't471', 't182', 't93', 'r37']);
  for (const id of prontos) assert.ok(livres.has(id) || FO.temFora(id).length, `${A.alimento(id).n} não diz o que tem`);
});
const AP = await import(new URL('regras/aprender.ts', J));
test('cardápio que aprende: propõe o que se repete e o que nunca é comido, só com base e só quando faz sentido', () => {
  const dia = (n) => new Date(Date.parse(H + 'T12:00:00Z') - n * 864e5).toISOString().slice(0, 10), semana = K.montarSemana(plano(), perfil), item = (id, gramas, x) => { const a = A.alimento(id); return { alimentoId: id, nome: a.n, gramas, kcal: Math.round(a.g[0] * gramas / 100), p: a.g[1], c: a.g[2], g: a.g[3], fibra: 0, origem: 'conversa', ...x }; };
  let k = 0; const c = (n, refeicao, l, x) => l.map(([id, g]) => ({ id: `c${k++}`, data: dia(n), refeicao, ...item(id, g), ...x }));
  const roda = (comidas, pf = perfil, prontas = []) => AP.aprender({ hoje: H, comidas, semana, perfil: pf, prontas, nomeRefeicao: E.nomeRefeicao });
  // Café com tapioca e banana todo dia, almoço de arroz e carne; nada no lanche da tarde.
  const base = (dias, x) => Array.from({ length: dias }, (_, i) => [...c(i + 1, 'cafe', [['u15', 100], ['t182', 75 + i]], x), ...c(i + 1, 'almoco', [['t3', 150], ['t377', 120]], x)]).flat();
  assert.deepEqual(roda([]), []);
  assert.deepEqual(roda(base(AP.MINIMO - 1)), [], 'pouco registro não vira conselho');
  const l = roda(base(20)), por = l.find((x) => x.tipo === 'por'), menos = l.find((x) => x.tipo === 'menos'), tirar = l.filter((x) => x.tipo === 'tirar');
  assert.ok(l.length <= 3 && por && menos, JSON.stringify(l.map((x) => x.id)));
  assert.ok(por.dias.length <= 3 && por.itens.length === 2 && por.itens.every((i) => i.gramas > 0 && i.kcal > 0 && !Number.isNaN(i.p)));
  assert.equal(menos.refeicoesDia, 3);
  assert.equal(l.filter((x) => x.tipo === 'por').length, 1);
  assert.ok(!roda(Array.from({ length: 20 }, (_, i) => [...c(i + 1, 'cafe', [['t182', 75]]), ...c(i + 1, 'jantar', [['t3', 150]])]).flat()).some((x) => x.refeicao === 'jantar'), 'jantar só de arroz não vira refeição');
  for (const x of tirar) assert.ok(!/frango|arroz|contrafil|bovin/i.test(A.alimento(x.alimentoId).n) || x.alimentoId !== 't3');
  assert.ok(!roda(base(20, { origem: 'cardapio' })).some((x) => x.tipo === 'por'), 'comer o que o cardápio mandou não é hábito novo');
  assert.deepEqual(roda(base(20), { ...perfil, dispensadas: l.map((x) => x.id) }).filter((x) => l.some((y) => y.id === x.id)), [], 'dispensada não volta');
  assert.deepEqual(E.limpar({ perfil: { ...perfil, dispensadas: [l[0].id, 3, '<b>', 'x'.repeat(400)] } }).perfil.dispensadas, [l[0].id]);
  // Tudo o que ele manda tirar pode mesmo sair, e a pronta cabe no cardápio.
  for (const x of tirar) assert.ok(K.podeTirar(x.alimentoId, perfil.evitar));
  K.definirMinhas([{ id: 'pp', nome: 'Café de sempre', itens: por.itens, editadoEm: '' }], []);
  const s = K.montarSemana(plano(), perfil, { [`${por.dias[0]}.${por.refeicao}.refeicao`]: 'm:pp' }), d = s.find((x) => x.id === por.dias[0]);
  assert.equal(d.refeicoes.find((r) => r.id === por.refeicao).nome, 'Café de sempre');
  K.definirMinhas([], []);
});
const CK = await import(new URL('regras/checkin.ts', J));
test('hora diferente por dia muda só a refeição em volta da aula daquele dia', () => {
  const pf = { ...perfil, diasTreino: [0, 5], treinosSemana: 2, horaTreino: '19:00', horasDia: { 5: '10:00' } }, s = K.montarSemana(plano(pf), pf), v = (d) => s[d].refeicoes.filter((r) => r.treino).map((r) => [r.id, r.treino]);
  assert.deepEqual([v(0), v(5), v(2)], [[['lanche2', 'antes'], ['jantar', 'depois']], [['cafe', 'antes'], ['almoco', 'depois']], []]);
  assert.equal(AG.horasEmTexto(pf), 'às 19h (sábado, 10h)');
  assert.deepEqual([AG.horaDoDia(pf, 5), AG.horaDoDia(pf, 0), AG.horaDoDia({ ...pf, horasDia: undefined }, 5), AG.horaDoDia({ treinosSemana: 1 }, 5)], ['10:00', '19:00', '19:00', '']);
  assert.deepEqual(E.limpar({ perfil: { ...pf, horasDia: { 5: '10:00', 9: '10:00', 2: '99:99', x: '10:00', __proto__: { 1: '08:00' } } } }).perfil.horasDia, { 5: '10:00' });
});
test('a lista de compras sabe o que já tem em casa', () => {
  const s = K.montarSemana(plano(), perfil), l = K.listaDeCompras(s).flatMap((x) => x.itens), tem = EC.marqueiEmCasa(['t410', 'u41']), nomes = l.filter((i) => i.ids.some((id) => tem.has(id))).map((i) => i.nome);
  assert.ok(nomes.includes('Peito de frango') && nomes.includes('Ovos') && !nomes.includes('Arroz branco') && l.every((i) => i.ids.length));
  assert.ok(!EC.marqueiEmCasa([]).size, 'azeite não some da lista sem a pessoa marcar');
});
test('check-in: compara com a medida anterior e só sugere mexer quando precisa', () => {
  const d = (n) => { const x = new Date(Date.parse(H + 'T12:00:00Z') - n * 864e5); return x.toISOString().slice(0, 10); }, m = (n, peso, cintura) => ({ data: d(n), peso, ...(cintura ? { cintura, pescoco: 39 } : {}) });
  const r = (l, objetivo = 'perder') => CK.resultado({ medidas: l, hoje: H, objetivo, sexo: 'h', altura: 178 });
  assert.equal(r([m(0, 85, 92)]).titulo, 'Ponto de partida guardado');
  assert.deepEqual([r([m(14, 85, 92), m(0, 84.2, 90.5)]).titulo, r([m(14, 85, 92), m(0, 85, 90)]).titulo, r([m(14, 85, 92), m(0, 85.1, 92)]).ponto, r([m(14, 85, 92), m(0, 82, 90)]).ponto], ['No caminho', 'Trocando gordura por músculo', 'parado', 'rapido']);
  assert.deepEqual([r([m(14, 80, 85), m(0, 80.4, 85)], 'ganhar').titulo, r([m(14, 80, 85), m(0, 82, 87)], 'ganhar').ponto, r([m(14, 80, 85), m(0, 80.1, 85)], 'manter').titulo], ['No caminho', 'muita', 'Estável, como planejado']);
  const x = r([m(14, 85, 92), m(0, 84.2, 90.5)]);
  assert.ok(x.linhas.some(([n, v]) => n === 'Massa magra' && !/NaN/.test(v)) && x.linhas.length === 4);
  assert.deepEqual([CK.horaDoCheckin([], H), CK.horaDoCheckin([m(13, 85, 92)], H), CK.horaDoCheckin([m(14, 85, 92)], H), CK.horaDoCheckin([m(1, 85)], H)], [false, false, true, false]);
  assert.ok(Object.keys(RV.PONTOS).includes('parado') && ['rapido', 'muita'].every((k) => RV.PONTOS[k]));
});
test('os dias de costume saem dos registros, e agenda estragada não entra', () => {
  const datas = [], D = (i) => new Date(Date.UTC(2026, 11, 28 - i)).toISOString().slice(0, 10); // 28/12/2026 é segunda
  for (let s = 1; s <= 6; s++) { datas.push(D(7 * s), D(7 * s)); if (s <= 3) datas.push(D(7 * s - 2)); if (s <= 2) datas.push(D(7 * s - 4)); }
  assert.deepEqual(AG.diasDeCostume(datas, '2026-12-31'), [0, 2], 'segunda sempre, quarta em metade, sexta pouco');
  const lim = (o) => { const x = E.limpar({ perfil: { ...perfil, ...o } }).perfil; return [x.diasTreino, x.horaTreino]; };
  assert.deepEqual([lim({ diasTreino: [9, 3, 1, 1, '2'], horaTreino: '25:00' }), lim({ diasTreino: 'x', horaTreino: 7 }), lim({ diasTreino: [6], horaTreino: '19:30' })], [[[1, 3], ''], [[], ''], [[6], '19:30']]);
  const c = E.limpar({ compras: { atual: { marcados: ['Ovos', 3, 'x'.repeat(200)], editadoEm: '1' }, b: { marcados: 'não' } } }).compras;
  assert.deepEqual([c.atual.marcados.map((x) => x.length), c.b.marcados], [[4, 80], []]);
});
test('depois do primeiro registro, os pratos que faltam continuam os mesmos do cardápio', () => {
  for (const evitar of [[], ['lactose', 'gluten'], ['carne']]) for (let dia = 0; dia < 7; dia++) {
    const pf = { ...perfil, evitar, diasTreino: [0, 1, 2, 3, 4], horaTreino: '19:00', treinosSemana: 5 }, p = plano(pf), s = K.montarSemana(p, pf)[dia], cafe = s.refeicoes[0].itens.map((i) => ({ ...i, refeicao: 'cafe' }));
    const r = K.redistribuir(s.treino ? p.treino : p.descanso, cafe, dia, pf, {}, s.treino ? '19:00' : '');
    assert.deepEqual(r.refeicoes.map((x) => [x.id, x.modelo, x.treino]), s.refeicoes.slice(1).map((x) => [x.id, x.modelo, x.treino]), `${evitar} dia ${dia}`);
  }
});

test('o saldo é repartido entre refeições futuras sem pular nenhuma nem alterar o plano',()=>{
  const m=plano().treino;
  const sim=k=>K.redistribuir(m,[{refeicao:'almoco',kcal:k,p:80,g:30,c:150,fibra:10}],1,perfil,{});
  const r=sim(m.kcal*0.55), extra=sim(m.kcal*0.55+300), alto=sim(m.kcal+100);
  const total=x=>E.somar(x.refeicoes.flatMap(y=>y.itens)).kcal;
  assert.ok(total(extra)<total(r));
  for(const x of [r,extra,alto]) {
    assert.deepEqual(x.refeicoes.map(y=>y.id),['lanche2','jantar']);
    assert.equal(x.saldo-total(x),x.diferenca);
    assert.ok(total(x)>0);
  }
  assert.equal(K.redistribuir(m,[{...A.item(A.alimento('t3'),100),refeicao:'jantar'}],1,perfil,{}).refeicoes.length,0);
  assert.deepEqual(m,plano().treino);
});

test('equivalências preservam energia e respeitam exclusões',()=>{
  const arroz=A.item(A.alimento('t3'),150), trocas=NUT.alternativas(arroz,[]);
  for(const id of ['t91','t129','u8']) assert.ok(trocas.some(i=>i.alimentoId===id && Math.abs(i.kcal-arroz.kcal)<=1));
  assert.ok(NUT.alternativas(arroz,['gluten','t129']).every(i=>!['u8','u61','t129'].includes(i.alimentoId)));
  assert.deepEqual(NUT.alternativas(A.item(A.alimento('t410'),150),['animal']).map(i=>i.alimentoId),['t584']);
});

test('ingredientes pequenos só são arredondados depois de somar a receita',()=>{
  const a=A.alimento('t3'), itens=Array.from({length:20},()=>NUT.ingrediente(a,1));
  assert.equal(Math.round(NUT.receita('Arroz',itens,20,1).kcal),a.g[0]);
});
