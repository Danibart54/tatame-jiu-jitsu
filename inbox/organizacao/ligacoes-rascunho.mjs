// Rascunho dos tipos das ligações. SÓ LEITURA da base; escreve apenas em inbox/organizacao/.
// Uso: node inbox/organizacao/ligacoes-rascunho.mjs <raiz do projeto> <pasta temporária para resultado.json>
// Saída: inbox/organizacao/ligacoes-rascunho.json. Fonte: public/data/tecnicas.json, public/data/trilhas.json, data/tecnicas/*.json.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const raiz = process.argv[2];
const pub = JSON.parse(readFileSync(join(raiz, 'public/data/tecnicas.json'), 'utf8'));
const trilhasPub = JSON.parse(readFileSync(join(raiz, 'public/data/trilhas.json'), 'utf8'));
const T = pub.tecnicas;
const M = new Map(T.map((t) => [t.id, t]));
const ORDEM = new Map(T.map((t, i) => [t.id, i]));

// ---------- origem de cada aresta publicada ----------
const declaradas = new Set();
const chave = (a, b) => [a, b].sort().join('|');
{
  // Fonte das conexões declaradas: data/tecnicas/*.json (a fonte nova, convertida de tools/fonte-congelada).
  const { readdirSync } = await import('node:fs');
  const red = Object.fromEntries(JSON.parse(readFileSync(join(raiz, 'data/ids_redirecionados.json'), 'utf8')).map((r) => [r.id_antigo, r.id_atual]));
  const dir = join(raiz, 'data/tecnicas');
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
    const t = JSON.parse(readFileSync(join(dir, f), 'utf8'));
    if (!t || !t.id || !Array.isArray(t.conexoes)) continue;
    const a = red[t.id] ?? t.id;
    for (const c of t.conexoes) { const b = red[c] ?? c; if (a !== b) declaradas.add(chave(a, b)); }
  }
}
const trilhaViz = new Set();
for (const tr of trilhasPub.sequencia) for (let i = 1; i < tr.ids.length; i++) trilhaViz.add(chave(tr.ids[i - 1], tr.ids[i]));

const arestas = new Set();
for (const t of T) for (const c of t.conexoes) arestas.add(chave(t.id, c));

// ---------- posições ----------
const base = (p) => p.split(' – ')[0].trim();
const lado = (p) => {
  if (/por cima|atacando/.test(p)) return 'cima';
  if (/por baixo|defendendo|agarrado/.test(p)) return 'baixo';
  return null;
};
const opostos = (p, q) => base(p) === base(q) && lado(p) && lado(q) && lado(p) !== lado(q);

// ---------- famílias (mesma técnica, outra entrada/posição) ----------
// O primeiro id é o principal da família. duvida = revisao_professor.
const FAMILIAS = {
  armlock: { ids: ['G02', 'L03', 'M07', 'G13', 'G18', 'G21', 'G24', 'L15', 'M13', 'C09', 'R16'] },
  triangulo: { ids: ['G05', 'G17', 'G25', 'L10', 'M12'] },
  katagatame: { ids: ['L04', 'M09', 'NC10'] },
  kimura: { ids: ['G04', 'L02', 'CA05', 'G22'] },
  americana: { ids: ['L01', 'M06'] },
  omoplata: { ids: ['G06', 'G14'] },
  gola_cruzada: { ids: ['G01', 'M05', 'L07'] },
  gola_paralela: { ids: ['G08', 'M14'] },
  ezequiel: { ids: ['G10', 'L09', 'M08'] },
  guilhotina: { ids: ['G07', 'Q12', 'NC05', 'NC06', 'NC07', 'NC09'] },
  mata_leao: { ids: ['C06', 'CA07'] },
  pe_reta: { ids: ['G11', 'PE02'] },
  mao_de_vaca: { ids: ['G09', 'FA12'], duvida: 'G09 x FA12: mesma mão de vaca com outra entrada (variação) ou duplicata a unir?' },
  gola_100kg: { ids: ['L06', 'L14'], duvida: 'L06 x L14: dois estrangulamentos de uma gola no 100 kg; variação ou duplicata?' },
  toreando: { ids: ['P03', 'NC03'] },
  corte_joelho: { ids: ['P04', 'P10', 'NC02'] },
  sprawl: { ids: ['Q11', 'F13'] },
  tesoura: { ids: ['R01', 'R07'], duvida: 'R01 x R07: a tesoura em pé é a mesma raspagem (variação) ou outra técnica?' },
  raspagem_borboleta: { ids: ['R09', 'R20'] },
  levantar_guarda_sentada: { ids: ['R24', 'NE06'] },
  virada_4: { ids: ['S04', 'S05'] },
  saida_cotovelo: { ids: ['S02', 'S11'], duvida: 'S11 (pé no quadril) é variação da saída de cotovelo ou outra saída?' },
  gravata_tras: { ids: ['D01', 'D02'] },
  gravata_lateral: { ids: ['D03', 'D04'] },
  abraco_tras: { ids: ['D06', 'D11'] },
  abraco_frente: { ids: ['D07', 'D12'] },
};
const famDe = new Map();
for (const [f, { ids }] of Object.entries(FAMILIAS)) for (const id of ids) famDe.set(id, [...(famDe.get(id) ?? []), f]);
// Marcas usadas só como alvo de defesa (não formam família).
const ALVO = {
  quadril: ['Q01', 'Q02', 'Q19', 'Q03', 'Q20', 'F15'], seoi: ['Q05'], baiana: ['Q06'], single: ['Q07'],
  barrigada: ['S01'], quebra_postura: ['G15', 'G16'], crucifixo: ['CA01', 'CA02', 'CA05'],
  lapela_costas: ['C07'], gola_costas: ['C10'], arco_flecha: ['C08'], calcanhar: ['PE06', 'PE07'],
  dlr: ['GM01', 'RA01', 'R08'], rdlr: ['GM02', 'RA02', 'RA09'], aranha: ['R18', 'G24'], laco: ['GM05', 'RA04'],
  deep_half: ['GM08', 'RA06', 'RA12'], borboleta: ['R09', 'R20', 'G17'], triangulo_empilhado: ['S18'],
};
const marcas = (id) => [...(famDe.get(id) ?? []), ...Object.entries(ALVO).filter(([, ids]) => ids.includes(id)).map(([k]) => k)];

// ---------- técnicas de defesa: a quem respondem ----------
// fam = defesa específica; partidas = fuga da posição (defesa genérica); pos = posições onde a defesa específica vale.
const G = ['Guarda fechada', 'Guarda aberta', 'Guarda borboleta'];
const DEFESAS = {
  S15: { fam: ['armlock', 'armlock_inv'], pos: ['Guarda fechada', 'Guarda aberta'] },
  S16: { fam: ['armlock'], pos: ['Montada'] },
  S17: { fam: ['triangulo'], pos: G },
  S18: { fam: ['triangulo'], pos: G },
  S19: { fam: ['kimura'], pos: ['Guarda fechada'] },
  S20: { fam: ['guilhotina'], pos: ['Guarda fechada'] },
  S21: { fam: ['mata_leao', 'lapela_costas', 'gola_costas'], pos: ['Costas'] },
  S22: { fam: ['gola_cruzada'], pos: ['Montada'] },
  S23: { fam: ['americana'] },
  S24: { fam: ['arco_flecha'] },
  S25: { fam: ['omoplata'], pos: G },
  PE10: { fam: ['pe_reta'] },
  PE11: { fam: ['calcanhar'] },
  CA10: { fam: ['crucifixo'] },
  D09: { fam: ['guilhotina'], pos: ['Em pé', 'Gravata de frente (front headlock)'] },
  D13: { fam: ['mata_leao'], pos: ['Em pé'] },
  NC08: { fam: ['guilhotina'] },
  Q11: { fam: ['baiana', 'single'] },
  Q12: { fam: ['baiana'] },
  Q13: { fam: ['seoi'] },
  Q15: { fam: ['quadril'] },
  NE08: { fam: ['single'] },
  M15: { fam: ['barrigada'] },
  P01: { fam: ['quebra_postura'] },
  P02: { fam: ['quebra_postura'] },
  P22: { fam: ['toreando'] },
  P23: { fam: ['corte_joelho'] },
  PA03: { fam: ['borboleta'] }, P12: { fam: ['borboleta'] },
  PA05: { fam: ['dlr'] }, PA06: { fam: ['rdlr'] }, PA07: { fam: ['aranha'] }, PA08: { fam: ['laco'] }, PA09: { fam: ['deep_half'] },
  R14: { fam: ['triangulo_empilhado'] },
  // fugas de posição (defesa genérica)
  F12: { partidas: ['100 kg – por cima'] }, S03: { partidas: ['100 kg – por cima'] }, S04: { partidas: ['100 kg – por cima'] },
  S05: { partidas: ['100 kg – por cima'] }, S12: { partidas: ['100 kg – por cima'] },
  S06: { partidas: ['Norte-sul – por cima'] }, S07: { partidas: ['Joelho na barriga – por cima'] },
  S08: { partidas: ['Costas – atacando'] }, S09: { partidas: ['4 apoios – por cima'] }, S10: { partidas: ['4 apoios – por cima'] },
  S13: { partidas: ['Kesa-gatame – por cima'] }, D05: { partidas: ['Kesa-gatame – por cima'] },
  S01: { partidas: ['Montada – por cima'] }, S02: { partidas: ['Montada – por cima'] }, S11: { partidas: ['Montada – por cima'] },
  S14: { partidas: ['Montada – por cima'] },
  P18: { partidas: ['Guarda aberta – por cima'] }, P19: { partidas: ['Guarda aberta – por cima'] }, P20: { partidas: ['Guarda aberta – por cima'] },
  P21: { partidas: ['Guarda aberta – por cima'] }, P24: { partidas: ['Guarda aberta – por cima'] }, NC01: { partidas: ['Guarda aberta – por cima'] },
};
FAMILIAS.armlock_inv = { ids: [] }; famDe.set('G03', ['armlock_inv']);
const posOk = (d, x) => !d.pos || d.pos.includes(base(x.posicao_partida));

/** Y responde a X? Devolve { especifica, revisao, motivo } ou null. */
function responde(y, x) {
  const d = DEFESAS[y.id];
  if (!d) return null;
  if (DEFESAS[x.id] && !d.fam?.some((f) => marcas(x.id).includes(f))) return null; // defesa x defesa: não
  const mx = marcas(x.id);
  if (d.fam?.some((f) => mx.includes(f))) {
    if (posOk(d, x)) return { especifica: true, revisao: false, motivo: `${y.id} é a defesa de ${x.id}` };
    return { especifica: true, revisao: true, motivo: `${y.id} defende a mesma chave, mas em outra posição (${x.posicao_partida})` };
  }
  if (d.partidas?.includes(x.posicao_partida)) return { especifica: false, revisao: false, motivo: `${y.id} sai da posição de onde ${x.id} parte` };
  if (opostos(x.posicao_partida, y.posicao_partida)) return { especifica: false, revisao: true, motivo: `lado oposto da mesma posição, mas ${y.id} não foi feita para ${x.id}` };
  return null;
}

// ---------- ajustes à mão (revisão do organizador) ----------
// chave "A|B" ordenada -> { de, para, tipo, revisao, nota }
const MAO = {
  // S19 defende a kimura; R13 é a raspagem de quem ataca a kimura. A raspagem responde à defesa, não o contrário.
  'R13|S19': { de: 'S19', para: 'R13', tipo: 'defesa', revisao: true, nota: 'R13 é a resposta do atacante a S19 (contra-defesa). Hoje S19 → R13 está como continuação, trocando de lado.' },
  'R15|S25': { de: 'S25', para: 'R15', tipo: 'defesa', revisao: true, nota: 'R15 (raspagem da omoplata) responde a quem defende a omoplata; hoje S25 → R15 é continuação trocando de lado.' },
  'R14|S18': { de: 'S18', para: 'R14', tipo: 'defesa', revisao: false, nota: 'R14 é a resposta de quem está no triângulo e sofre o empilhamento.' },
  'D08|D15': { de: 'D08', para: 'D15', tipo: 'vizinho', revisao: true, nota: 'D08 ↔ D15 se apontam como continuação, mas são agarres diferentes (duas golas x punho), não reação.' },
  'Q12|G07': { de: 'Q12', para: 'G07', tipo: 'continuacao', revisao: true, nota: 'Mesma guilhotina; Q12 → G07 pode ser continuação de verdade (ele derruba, você puxa a guarda com a guilhotina). Variação ou continuação?' },
  'L11|L10': { de: 'L11', para: 'L10', tipo: 'continuacao', revisao: false, nota: 'L11 é a combinação kimura → triângulo; L10 é o triângulo terminado. Continuação legítima.' },
  'G22|G04': { de: 'G22', para: 'G04', tipo: 'variacao', revisao: false, nota: 'G22 é a kimura da guarda entrando pela guilhotina defendida: variação de G04.' },
  'G07|G22': { de: 'G07', para: 'G22', tipo: 'continuacao', revisao: false, nota: 'Guilhotina defendida → kimura: continuação clássica (salto de nível 1 → 3, ver relatório 4.2).' },
  'G21|G05': { de: 'G05', para: 'G21', tipo: 'continuacao', revisao: false, nota: 'Do triângulo ao armlock quando ele defende: continuação.' },
  'G23|G06': { de: 'G23', para: 'G06', tipo: 'variacao', revisao: true, nota: 'G23 é a combinação armlock → triângulo → omoplata (relatório 3.4): combinação ou variação?' },
  'D03|D05': { de: 'D03', para: 'D05', tipo: 'continuacao', revisao: false, nota: 'Se ele leva você ao chão com a gravata, segue para D05.' },
  'G23|G02': { de: 'G02', para: 'G23', tipo: 'variacao', revisao: true, nota: 'G23 é a combinação G02 → G05 → G06 (relatório 3.4): ligar como variação de cada uma ou criar tipo combinação?' },
  'G23|G05': { de: 'G05', para: 'G23', tipo: 'variacao', revisao: true, nota: 'G23 é a combinação G02 → G05 → G06 (relatório 3.4).' },
  'G23|G06': { de: 'G06', para: 'G23', tipo: 'variacao', revisao: true, nota: 'G23 é a combinação G02 → G05 → G06; hoje G23 → G06 é continuação.' },
  'L02|L11': { de: 'L02', para: 'L11', tipo: 'continuacao', revisao: false, nota: 'Kimura defendida → triângulo (L11 é a combinação). Salto de nível 1 → 3: relatório 4.2 sugere L02 → L03 como continuação principal.' },
  'NC05|NC06': { de: 'NC05', para: 'NC06', tipo: 'variacao', revisao: true, nota: 'Guilhotina de cotovelo alto x braço dentro: mesma guilhotina com outra pegada (variação) ou troca de pegada quando ele defende (continuação)? Hoje uma aponta para a outra.' },
  'R10|P12': { de: 'R10', para: 'P12', tipo: 'vizinho', revisao: false },
  'PE08|PE11': { de: 'PE08', para: 'PE11', tipo: 'defesa', revisao: false, nota: 'PE11 parte do saddle defendendo: é a resposta de quem sofre PE08.' },
  'PE01|PE10': { de: 'PE01', para: 'PE10', tipo: 'defesa', revisao: false, nota: 'PE10 parte do ashi garami defendendo (defesa genérica da posição).' },
  'L18|FA09': { de: 'L18', para: 'FA09', tipo: 'defesa', revisao: false, nota: 'FA09 (buggy) é o contra-ataque de quem está por baixo do 100 kg.' },
  'S06|S19': { de: 'S06', para: 'S19', tipo: 'continuacao', revisao: true, nota: 'S19 defende a kimura da guarda fechada por cima; a kimura no norte-sul é outra defesa (lacuna 4.1-2 do relatório).' },
  'S23|S19': { de: 'S23', para: 'S19', tipo: 'continuacao', revisao: true, nota: 'S19 defende a kimura da guarda fechada por cima; a kimura no 100 kg é outra defesa (lacuna 4.1-2 do relatório).' },
};
// normaliza as chaves de MAO
const MAO_N = Object.fromEntries(Object.entries(MAO).map(([k, v]) => [chave(...k.split('|')), v]));

// ---------- classificação ----------
const saida = Object.fromEntries(T.map((t) => [t.id, []]));
const notas = [];
const vistas = new Map();
const add = (de, para, tipo, revisao, nota, origem) => {
  const e = { id: para, tipo };
  if (revisao) e.revisao_professor = true;
  saida[de].push(e);
  vistas.set(chave(de, para), true);
  notas.push({ de, para, tipo, revisao: !!revisao, nota: nota ?? '', origem });
};

const contVariacao = [], contDefesa = [];
for (const k of [...arestas].sort()) {
  const [a, b] = k.split('|');
  const A = M.get(a), B = M.get(b);
  const origem = [declaradas.has(k) && 'declarada', (A.continuacao === b || B.continuacao === a) && 'continuacao', trilhaViz.has(k) && 'trilha'].filter(Boolean).join('+');
  const contAB = A.continuacao === b, contBA = B.continuacao === a;

  // 0. à mão
  if (MAO_N[k]) {
    const m = MAO_N[k];
    if (m.tipo === 'continuacao' && contAB && contBA) { add(a, b, 'continuacao', m.revisao, m.nota, origem); add(b, a, 'continuacao', m.revisao, m.nota, origem); }
    else add(m.de, m.para, m.tipo, m.revisao, m.nota, origem);
    if (m.tipo === 'variacao') { if (contAB) contVariacao.push({ de: a, para: b, nota: m.nota }); if (contBA) contVariacao.push({ de: b, para: a, nota: m.nota }); }
    if (m.tipo === 'defesa' && (contAB || contBA)) contDefesa.push({ de: contAB ? a : b, para: contAB ? b : a, nota: m.nota });
    continue;
  }
  // 1. variação
  const famComum = (famDe.get(a) ?? []).find((f) => (famDe.get(b) ?? []).includes(f) && FAMILIAS[f].ids.length);
  if (famComum) {
    const ids = FAMILIAS[famComum].ids;
    const [p, v] = ids.indexOf(a) <= ids.indexOf(b) ? [a, b] : [b, a];
    const duv = FAMILIAS[famComum].duvida;
    add(p, v, 'variacao', !!duv, duv ?? `família ${famComum}`, origem);
    if (contAB) contVariacao.push({ de: a, para: b, nota: `família ${famComum}` }); if (contBA) contVariacao.push({ de: b, para: a, nota: `família ${famComum}` });
    continue;
  }
  // 2. defesa
  const rBA = responde(B, A), rAB = responde(A, B);
  const r = rBA && rAB ? (rBA.especifica || !rAB.especifica ? ['BA', rBA] : ['AB', rAB]) : rBA ? ['BA', rBA] : rAB ? ['AB', rAB] : null;
  if (r) {
    const [dir, info] = r;
    const [x, y] = dir === 'BA' ? [a, b] : [b, a];
    add(x, y, 'defesa', info.revisao, info.motivo + (info.especifica ? '' : ' (defesa genérica)'), origem);
    if (contAB) contDefesa.push({ de: a, para: b, nota: info.motivo }); if (contBA) contDefesa.push({ de: b, para: a, nota: info.motivo });
    continue;
  }
  // 3. continuação declarada
  if (contAB || contBA) {
    if (contAB) add(a, b, 'continuacao', false, '', origem);
    if (contBA) add(b, a, 'continuacao', false, '', origem);
    continue;
  }
  // 4. cadeia de posição: a chegada de um é a partida do outro (mesmo atleta segue)
  const enc = (x, y) => x.posicao_chegada !== 'Finalização' && x.posicao_chegada !== 'Exercício individual' && x.posicao_chegada !== 'Em pé' && x.posicao_chegada === y.posicao_partida && x.posicao_partida !== x.posicao_chegada;
  if (enc(A, B) && !enc(B, A)) { add(a, b, 'continuacao', false, 'chegada de ' + a + ' = partida de ' + b, origem); continue; }
  if (enc(B, A) && !enc(A, B)) { add(b, a, 'continuacao', false, 'chegada de ' + b + ' = partida de ' + a, origem); continue; }
  // 5. vizinho
  const [p, v] = ORDEM.get(a) <= ORDEM.get(b) ? [a, b] : [b, a];
  add(p, v, 'vizinho', false, '', origem);
}

// ---------- checagens ----------
const erros = [];
for (const k of arestas) if (!vistas.has(k)) erros.push('aresta publicada sem tipo: ' + k);
for (const [id, l] of Object.entries(saida)) for (const e of l) { if (!M.has(e.id)) erros.push(`${id} → ${e.id} inexistente`); if (!arestas.has(chave(id, e.id))) erros.push(`${id} → ${e.id} não está publicada`); }
const grau = Object.fromEntries(T.map((t) => [t.id, 0]));
for (const n of notas) { grau[n.de]++; grau[n.para]++; }
for (const [id, g] of Object.entries(grau)) if (!g) erros.push(id + ' sem ligação');

// ---------- saídas ----------
const ordenado = Object.fromEntries(T.map((t) => [t.id, saida[t.id].sort((x, y) => ['continuacao', 'defesa', 'variacao', 'vizinho'].indexOf(x.tipo) - ['continuacao', 'defesa', 'variacao', 'vizinho'].indexOf(y.tipo) || ORDEM.get(x.id) - ORDEM.get(y.id))]));
writeFileSync(join(raiz, 'inbox/organizacao/ligacoes-rascunho.json'), '{\n' + Object.entries(ordenado).map(([id, l]) => `  ${JSON.stringify(id)}: [\n${l.map((e) => '    ' + JSON.stringify(e)).join(',\n')}\n  ]`).join(',\n') + '\n}\n');

// finalizações sem defesa
const defPor = new Map();
for (const n of notas) if (n.tipo === 'defesa') defPor.set(n.de, [...(defPor.get(n.de) ?? []), n]);
const fins = T.filter((t) => t.objetivo_tipo === 'finalizar');
const semNada = [], soGenerica = [];
for (const f of fins) {
  const ds = defPor.get(f.id) ?? [];
  const espec = ds.filter((d) => !/genérica/.test(d.nota) && !d.revisao);
  if (!ds.length) semNada.push(f);
  else if (!espec.length) soGenerica.push([f, ds]);
}
// defesas que existem na base e não estão ligadas (sugestão de ligação nova)
const sugestoes = [];
for (const f of fins) {
  for (const [yid, d] of Object.entries(DEFESAS)) {
    if (!d.fam) continue;
    if (d.fam.some((fm) => marcas(f.id).includes(fm)) && !arestas.has(chave(f.id, yid)) && yid !== f.id) sugestoes.push([f.id, yid, posOk(d, f)]);
  }
}
const cont = {};
for (const n of notas) cont[n.tipo] = (cont[n.tipo] ?? 0) + 1;
const nRev = notas.filter((n) => n.revisao).length;
writeFileSync(join(process.argv[3], 'resultado.json'), JSON.stringify({ cont, nRev, total: notas.length, arestas: arestas.size, erros, contVariacao, contDefesa, semNada: semNada.map((f) => [f.id, f.nome, f.posicao_partida]), soGenerica: soGenerica.map(([f, ds]) => [f.id, f.nome, ds.map((d) => d.para + (d.revisao ? '*' : ''))]), sugestoes, revisoes: notas.filter((n) => n.revisao), notas }, null, 1));
console.log({ cont, nRev, total: notas.length, arestas: arestas.size, erros: erros.slice(0, 20), nErros: erros.length });
