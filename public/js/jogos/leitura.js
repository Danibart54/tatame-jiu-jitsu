// Jogos de leitura com o boneco: Sombra (que posição é e quem manda), Três segundos antes (o que vem agora) e Onde está o peso?
import { esqueleto, espelhar, projetar, trocar } from './boneco.js';
import { sorteador } from '../nucleo/sorteio.js';

export const RODADA = 5;
export const MOVIMENTO = 25; // passo que quase não muda o desenho não vira pergunta
export const DIFERENCA = 34; // distância média entre as juntas para dois desenhos não se confundirem
const DISTANTE = 50; // pose de outra técnica precisa ser bem diferente da certa
export const VANTAGENS = { voce: 'Você (azul)', parceiro: 'Ele (laranja)', igual: 'Equilibrado' };

/** "Montada – por baixo" → "Montada". */
export const familia = (posicao) => posicao.nome.split(' – ')[0];

/** Quem controla a posição. Na guarda os dois têm jogo: embaixo raspa e finaliza, em cima passa. */
export function vantagem(posicao) {
  if (['guarda', 'passagem'].includes(posicao.faixa_mapa)) return 'igual';
  return posicao.lado === 'por-cima' ? 'voce' : 'parceiro';
}

/** Guarda aberta e fechada se confundem no desenho: nunca disputam a mesma pergunta. */
const parecidas = (a, b) => a === b || (/^guarda/i.test(a) && /^guarda/i.test(b));

const juntas = (pose) => {
  const { azul, laranja, membros } = esqueleto(pose);
  return [azul, laranja].flatMap((c) => [c.quadril, c.ombro, c.cabeca]).concat(membros.flatMap((m) => m.pontos.slice(1))).map(projetar);
};
export function diferenca(a, b) {
  const x = juntas(a), y = juntas(b);
  return x.reduce((s, p, i) => s + Math.hypot(p[0] - y[i][0], p[1] - y[i][1]), 0) / x.length;
}

/** Recorte do desenho em volta dos corpos, para caber grande numa opção pequena. */
export function recorte(...poses) {
  const p = poses.flatMap(juntas), xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), m = 46;
  const x = Math.min(...xs) - m, y = Math.min(...ys) - m;
  return [x, y, Math.max(...xs) + m - x, Math.max(...ys) + m - y].map(Math.round).join(' ');
}

/** Primeiro o que nunca apareceu, depois o que foi errado, por fim o mais antigo. */
function escolher(lista, feitos, s) {
  const peso = (x) => (!feitos[x.id] ? 0 : feitos[x.id].resultado === 'errou' ? 1 : 2);
  return s.misturar(lista).sort((a, b) => peso(a) - peso(b) || (feitos[a.id]?.em ?? '').localeCompare(feitos[b.id]?.em ?? '')).slice(0, RODADA);
}

export function rodadaSombra(banco, posicoes, feitos, chave) {
  const s = sorteador(chave), porId = new Map(posicoes.map((p) => [p.id, p]));
  const lista = (banco.sombras ?? []).filter((id) => banco.poses[id]);
  const familias = [...new Set(lista.map((id) => familia(porId.get(banco.poses[id].posicao))))];
  return escolher(lista.map((id) => ({ id: 'sombra:' + id, pose: id })), feitos, s).map((x) => {
    const pose = structuredClone(banco.poses[x.pose]);
    let posicao = porId.get(pose.posicao);
    if (s.acaso() < 0.5) { trocar(pose); posicao = porId.get(posicao.par); }
    if (s.acaso() < 0.5) espelhar(pose);
    const certa = familia(posicao);
    return { ...x, pose, posicao, certa, vantagem: vantagem(posicao),
      opcoes: s.misturar([certa, ...s.misturar(familias.filter((f) => !parecidas(f, certa))).slice(0, 3)]) };
  });
}

/** Uma pergunta por passagem de um passo da ficha para o seguinte. */
export function momentos(banco) {
  return banco.sequencias.flatMap((s) => {
    const ultimo = (passo) => s.quadros.findLastIndex((q) => q.passo === passo);
    const passos = [...new Set(s.quadros.map((q) => q.passo))].sort((a, b) => a - b);
    return passos.slice(0, -1).map((passo, i) => ({ id: `antes:${s.tecnica_id}-${passo}`, tecnica_id: s.tecnica_id, passo, proximo: passos[i + 1], para: ultimo(passo), ate: ultimo(passos[i + 1]) }));
  }).filter((m) => {
    const q = banco.sequencias.find((s) => s.tecnica_id === m.tecnica_id).quadros;
    return diferenca(banco.poses[q[m.para].pose], banco.poses[q[m.ate].pose]) >= MOVIMENTO;
  }).map((m) => ({ ...m, opcoes: alternativas(m, banco) })).filter((m) => m.opcoes);
}

/** O certo, o erro comum da própria técnica (quando dá para distinguir) e poses de outras. */
function alternativas(m, banco) {
  const s = banco.sequencias.find((x) => x.tecnica_id === m.tecnica_id);
  const pose = (id) => banco.poses[id], certa = s.quadros[m.ate].pose, meus = new Set(s.quadros.map((q) => q.pose));
  const erros = new Set(s.erro.quadros.slice(1).map((q) => q.pose).filter((id) => !meus.has(id)));
  // Último passo de quem termina na mesma guarda também estaria certo.
  const chegada = new Set(banco.sequencias.filter((x) => parecidas(pose(x.quadros.at(-1).pose).posicao, pose(certa).posicao)).flatMap((x) => x.quadros.filter((q) => q.passo === x.quadros.at(-1).passo).map((q) => q.pose)));
  const escolhidas = [];
  const serve = (id) => !meus.has(id) && (erros.has(id) || !chegada.has(id) && !parecidas(pose(id).posicao, pose(certa).posicao)) && [certa, s.quadros[m.para].pose, ...escolhidas].every((x) => diferenca(pose(id), pose(x)) >= DIFERENCA);
  const perto = (a, b) => diferenca(pose(a), pose(certa)) - diferenca(pose(b), pose(certa));
  for (const id of [...erros].sort(perto)) if (escolhidas.length < 1 && serve(id)) escolhidas.push(id);
  for (const id of banco.sequencias.flatMap((x) => x.quadros.map((q) => q.pose)).sort(perto)) if (escolhidas.length < 2 && serve(id) && diferenca(pose(id), pose(certa)) >= DISTANTE) escolhidas.push(id);
  return escolhidas.length < 2 ? null : [{ pose: certa, tipo: 'certo' }, ...escolhidas.map((id) => ({ pose: id, tipo: erros.has(id) ? 'erro' : 'outra' }))];
}

export function rodadaAntes(banco, feitos, chave) {
  const s = sorteador(chave);
  return escolher(momentos(banco), feitos, s).map((m) => ({ ...m, opcoes: s.misturar(m.opcoes) }));
}

/** Validação do gerador. */
export function validarSombras(lista, banco, posicoes) {
  const exigir = (ok, texto) => { if (!ok) throw Error('Sombra · ' + texto); };
  exigir(Array.isArray(lista) && new Set(lista).size === lista.length, 'lista inválida ou repetida');
  const porId = new Map(posicoes.map((p) => [p.id, p]));
  for (const id of lista) {
    exigir(typeof id === 'string' && Object.hasOwn(banco.poses, id), 'pose inexistente: ' + id);
    exigir(!id.startsWith('esq-'), id + ' · esquema ainda não conferido');
    const p = porId.get(banco.poses[id].posicao);
    exigir(['por-cima', 'por-baixo'].includes(p?.lado) && porId.has(p.par), id + ' · posição sem os dois lados');
  }
  exigir(!lista.length || new Set(lista.map((id) => familia(porId.get(banco.poses[id].posicao)))).size >= 4, 'são precisas quatro posições diferentes');
  return lista;
}

/* ---------- Onde está o peso? ---------- */
const PARTES = { cabeca: 'Cabeça', peito: 'Ombro', quadril: 'Quadril', mao: 'Mão', cotovelo: 'Cotovelo', joelho: 'Joelho', pe: 'Pé' };
const dividir = (ponto) => {
  const [quem, resto] = ponto.split('.'), [parte, lado] = resto.split('_');
  return { quem, parte, lado };
};
/** Nome do ponto na tela. "peito" é o peito dele, que pesa, e o seu ombro, que apoia. */
export function nomePonto(ponto) {
  const { quem, parte } = dividir(ponto);
  const nome = parte === 'peito' && quem === 'parceiro' ? 'Peito' : PARTES[parte];
  if (quem === 'parceiro') return nome + ' dele';
  return (['cabeca', 'mao'].includes(parte) ? 'Sua ' : 'Seu ') + nome.toLowerCase();
}
/** Lugar do ponto no desenho visto de lado. */
export function lugarPonto(pose, ponto) {
  const { quem, parte, lado } = dividir(ponto), e = esqueleto(pose), corpo = quem === 'voce' ? e.azul : e.laranja;
  if (parte === 'cabeca' || parte === 'quadril') return projetar(corpo[parte]);
  if (parte === 'peito') return projetar(quem === 'voce' ? corpo.ombro : corpo.ombro.map((v, i) => v + 0.3 * (corpo.quadril[i] - v)));
  const braco = parte === 'mao' || parte === 'cotovelo';
  const { pontos } = e.membros.find((m) => m.id === `${quem}.${braco ? 'braco' : 'perna'}_${lado}`);
  return projetar(pontos[parte === 'cotovelo' || parte === 'joelho' ? 1 : 2]);
}

export function rodadaPeso(banco, feitos, chave) {
  const s = sorteador(chave);
  return escolher((banco.pesos ?? []).map((x) => ({ ...x, id: 'peso:' + x.id })), feitos, s).map((x) => ({ ...x, pontos: s.misturar(x.pontos) }));
}

export function validarPesos(lista, banco, tecnicas) {
  const exigir = (ok, texto) => { if (!ok) throw Error('Peso · ' + texto); };
  exigir(Array.isArray(lista), 'formato inválido');
  const ids = new Set();
  for (const x of lista) {
    exigir(/^[a-z0-9-]{3,40}$/.test(x?.id) && !ids.has(x.id), 'id inválido ou repetido: ' + x?.id);
    ids.add(x.id);
    const s = banco.sequencias.find((y) => y.tecnica_id === x.tecnica_id);
    exigir(s && tecnicas.some((t) => t.id === x.tecnica_id), x.id + ' · técnica sem boneco');
    const poses = new Set([...s.quadros, ...s.erro.quadros].map((q) => q.pose));
    exigir([x.pose, ...(x.depois ?? [])].every((p) => poses.has(p)), x.id + ' · pose fora da técnica');
    exigir(Array.isArray(x.pontos) && x.pontos.length >= 3 && x.pontos.length <= 4 && new Set(x.pontos).size === x.pontos.length &&
      x.pontos.every((p) => /^(voce|parceiro)\.(cabeca|peito|quadril|(mao|cotovelo|joelho|pe)_[ed])$/.test(p)) && x.pontos.includes(x.certo), x.id + ' · pontos inválidos');
    for (const k of ['pergunta', 'porque']) exigir(typeof x[k] === 'string' && x[k].length >= 20 && x[k].length <= 200, x.id + ' · texto inválido: ' + k);
    exigir(Array.isArray(x.fontes) && new Set(x.fontes).size >= 2 && x.fontes.every((f) => /^https:\/\//.test(f)), x.id + ' · informe duas fontes');
    const alvos = x.pontos.map((p) => lugarPonto(banco.poses[x.pose], p));
    exigir(alvos.every(([a, b], i) => alvos.slice(i + 1).every(([c, d]) => Math.hypot(a - c, b - d) >= 44)), x.id + ' · pontos encostados');
  }
  return lista;
}
