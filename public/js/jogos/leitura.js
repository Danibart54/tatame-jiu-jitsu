// Jogos de leitura com o boneco: Sombra (que posição é e quem manda), Acerte o contato (o que segura a posição),
// Três segundos antes (o que vem agora) e Onde está o peso?
import { esqueleto, espelhar, projetar, trocar } from './boneco.js';
import { sorteador } from '../nucleo/sorteio.js';

export const RODADA = 5;
export const MOVIMENTO = 25; // passo que quase não muda o desenho não vira pergunta
export const DIFERENCA = 34; // distância média entre as juntas para dois desenhos não se confundirem
const DISTANTE = 50; // pose de outra técnica precisa ser bem diferente da certa
export const VANTAGENS = { voce: 'Você (azul)', parceiro: 'Ele (amarelo)', igual: 'Equilibrado' };

/** "Montada – por baixo" → "Montada". */
export const familia = (posicao) => posicao.nome.split(' – ')[0];

/** Quem controla a posição. Na guarda os dois têm jogo; no ataque às pernas e na passagem já feita, não. */
const DE_QUEM_ATACA = ['leg-drag-por-cima', 'saddle-atacando', 'ashi-garami-atacando'];
export function vantagem(posicao) {
  const dupla = [posicao.id, posicao.par], ataque = DE_QUEM_ATACA.find((id) => dupla.includes(id));
  if (ataque) return ataque === posicao.id ? 'voce' : 'parceiro';
  if (!posicao.par || posicao.par === posicao.id || ['guarda', 'passagem'].includes(posicao.faixa_mapa)) return 'igual';
  return posicao.lado === 'por-cima' ? 'voce' : 'parceiro';
}

/** Guardas que se confundem no desenho nunca disputam a mesma pergunta: valem só a fechada, a meia e as abertas. */
function grupo(posicao) {
  if (!['guarda', 'passagem'].includes(posicao.faixa_mapa)) return posicao.id.replace(/-(por-cima|por-baixo|atacando|defendendo)$/, '');
  return /^guarda-fechada/.test(posicao.id) ? 'fechada' : /^(meia-guarda|lockdown|headquarters)/.test(posicao.id) ? 'meia' : 'aberta';
}
const parecidas = (a, b) => a === b || (/^guarda/i.test(a) && /^guarda/i.test(b));

// Montar o esqueleto é a parte cara e as poses do arquivo não mudam: cada uma é medida uma vez só.
const medidas = new WeakMap();
const juntas = (pose) => {
  if (!medidas.has(pose)) {
    const { azul, laranja, membros } = esqueleto(pose);
    medidas.set(pose, [azul, laranja].flatMap((c) => [c.quadril, c.ombro, c.cabeca]).concat(membros.flatMap((m) => m.pontos.slice(1))).map(projetar));
  }
  return medidas.get(pose);
};
export function diferenca(a, b) {
  const x = juntas(a), y = juntas(b);
  return x.reduce((s, p, i) => s + Math.hypot(p[0] - y[i][0], p[1] - y[i][1]), 0) / x.length;
}

/** Primeiro o que nunca apareceu, depois o que foi errado, por fim o mais antigo. */
function escolher(lista, feitos, s, quantas = RODADA) {
  const peso = (x) => (!feitos[x.id] ? 0 : feitos[x.id].resultado === 'errou' ? 1 : 2);
  return s.misturar(lista).sort((a, b) => peso(a) - peso(b) || (feitos[a.id]?.em ?? '').localeCompare(feitos[b.id]?.em ?? '')).slice(0, quantas);
}

/** As posições do atlas que têm os dois corpos em jogo, com nome curto e grupo. */
function doAtlas(atlas, posicoes) {
  return posicoes.filter((p) => atlas.posicoes[p.id] && !atlas.posicoes[p.id].trocar && p.id !== 'em-pe-agarrado')
    .map((posicao) => ({ chave: atlas.posicoes[posicao.id].pose, posicao, familia: familia(posicao), grupo: grupo(posicao), pose: atlas.poses[atlas.posicoes[posicao.id].pose].pose }));
}
/** A mesma pose vista pelos dois lados e espelhada: a menor diferença entre dois desenhos. */
const distancias = new Map();
function distintas(a, b) {
  const chave = [a.chave, b.chave].sort().join('|');
  if (!distancias.has(chave)) {
    const outras = [0, 1, 2, 3].map((n) => { const p = structuredClone(b.pose); if (n & 1) trocar(p); if (n & 2) espelhar(p); return p; });
    distancias.set(chave, Math.min(...outras.map((p) => diferenca(a.pose, p))));
  }
  return distancias.get(chave) >= DIFERENCA;
}
/** De que lado você está nesta rodada; a pose acompanha. */
function sortearLado(x, porId, s) {
  const pose = structuredClone(x.pose), outro = x.posicao.par && x.posicao.par !== x.posicao.id ? porId.get(x.posicao.par) : null;
  if (!outro || s.acaso() < 0.5) return { pose, posicao: x.posicao, trocou: false };
  trocar(pose);
  return { pose, posicao: outro, trocou: true };
}

export function rodadaSombra(atlas, posicoes, feitos, chave) {
  const s = sorteador(chave), porId = new Map(posicoes.map((p) => [p.id, p])), todas = doAtlas(atlas, posicoes);
  return escolher(todas.map((x) => ({ ...x, id: 'sombra:' + x.chave })), feitos, s).map((x) => {
    const { pose, posicao } = sortearLado(x, porId, s);
    if (s.acaso() < 0.5) espelhar(pose);
    const outras = s.misturar(todas.filter((o) => o.grupo !== x.grupo && distintas(x, o))), usados = new Set();
    const erradas = outras.filter((o) => !usados.has(o.grupo) && usados.add(o.grupo)).slice(0, 3).map((o) => o.familia);
    return { id: x.id, camera: atlas.poses[x.chave].camera, resumo: atlas.poses[x.chave].resumo, pose, posicao, certa: x.familia, vantagem: vantagem(posicao), opcoes: s.misturar([x.familia, ...erradas]) };
  });
}

/* ---------- Acerte o contato ---------- */
const CITA = { mao: /\bmãos?\b/i, pe: /\bpés?\b|gancho/i, joelho: /joelho/i, quadril: /quadril/i, peito: /peito/i, cabeca: /cabeça/i, cotovelo: /cotovelo/i, canela: /canela/i, ombro: /ombro/i };
const parteDe = (ponto) => ponto.split('.')[1].split('_')[0];
const palavras = (texto) => new Set(texto.toLowerCase().normalize('NFD').replace(/[^a-z ]/g, '').split(' ').filter((p) => p.length > 3));
/** Dois contatos que fazem quase a mesma coisa teriam duas respostas certas. */
const semelhantes = (a, b) => { const x = palavras(a), y = palavras(b); return [...x].filter((p) => y.has(p)).length / Math.min(x.size, y.size) >= 0.4; };
/** Perguntas possíveis: o texto não pode citar a própria parte do corpo nem servir para outro ponto. */
export function contatosPerguntaveis(atlas, posicoes) {
  return doAtlas(atlas, posicoes).flatMap((x) => {
    const { contatos } = atlas.poses[x.chave];
    return contatos.map((c, i) => ({ ...x, id: `contato:${x.chave}:${i}`, i, texto: c.texto }))
      .filter(({ i }) => !CITA[parteDe(contatos[i].ponto)]?.test(contatos[i].texto) && contatos.every((c, k) => k === i || !semelhantes(c.texto, contatos[i].texto)));
  });
}
export function rodadaContato(atlas, posicoes, feitos, chave) {
  const s = sorteador(chave), porId = new Map(posicoes.map((p) => [p.id, p])), usadas = new Set(), fila = escolher(contatosPerguntaveis(atlas, posicoes), feitos, s, Infinity);
  // Uma pergunta por posição: a rodada passa por cinco lugares diferentes da luta.
  return fila.filter((x) => !usadas.has(x.chave) && usadas.add(x.chave)).slice(0, RODADA).map((x) => {
    const { pose, posicao, trocou } = sortearLado(x, porId, s), outro = (p) => (trocou ? p.replace(/^(voce|parceiro)/, (q) => (q === 'voce' ? 'parceiro' : 'voce')) : p);
    return { id: x.id, camera: atlas.poses[x.chave].camera, pose, posicao, texto: x.texto, certo: x.i, contatos: atlas.poses[x.chave].contatos.map((c) => ({ ponto: outro(c.ponto), texto: c.texto })) };
  });
}

/** Uma pergunta por passagem de um passo da ficha para o seguinte. */
const passagens = (banco) => banco.sequencias.flatMap((s) => {
  const ultimo = (passo) => s.quadros.findLastIndex((q) => q.passo === passo);
  const passos = [...new Set(s.quadros.map((q) => q.passo))].sort((a, b) => a - b);
  return passos.slice(0, -1).map((passo, i) => ({ id: `antes:${s.tecnica_id}-${passo}`, tecnica_id: s.tecnica_id, passo, proximo: passos[i + 1], para: ultimo(passo), ate: ultimo(passos[i + 1]) }));
});
/** A passagem com as três opções, ou null se quase nada se mexe ou faltam poses diferentes. */
function comOpcoes(m, banco) {
  const q = banco.sequencias.find((s) => s.tecnica_id === m.tecnica_id).quadros;
  if (diferenca(banco.poses[q[m.para].pose], banco.poses[q[m.ate].pose]) < MOVIMENTO) return null;
  const opcoes = alternativas(m, banco);
  return opcoes && { ...m, opcoes };
}
export const momentos = (banco) => passagens(banco).map((m) => comOpcoes(m, banco)).filter(Boolean);

/** O certo, o erro comum da própria técnica (quando dá para distinguir) e poses de outras. */
function alternativas(m, banco) {
  const s = banco.sequencias.find((x) => x.tecnica_id === m.tecnica_id);
  const pose = (id) => banco.poses[id], certa = s.quadros[m.ate].pose, meus = new Set(s.quadros.map((q) => q.pose));
  const erros = new Set(s.erro.quadros.slice(1).map((q) => q.pose).filter((id) => !meus.has(id)));
  // Último passo de quem termina na mesma guarda também estaria certo.
  const chegada = new Set(banco.sequencias.filter((x) => parecidas(pose(x.quadros.at(-1).pose).posicao, pose(certa).posicao)).flatMap((x) => x.quadros.filter((q) => q.passo === x.quadros.at(-1).passo).map((q) => q.pose)));
  const escolhidas = [];
  const serve = (id) => !meus.has(id) && (erros.has(id) || !chegada.has(id) && !parecidas(pose(id).posicao, pose(certa).posicao)) && [certa, s.quadros[m.para].pose, ...escolhidas].every((x) => diferenca(pose(id), pose(x)) >= DIFERENCA);
  const longe = new Map(), distancia = (id) => { if (!longe.has(id)) longe.set(id, diferenca(pose(id), pose(certa))); return longe.get(id); };
  const perto = (a, b) => distancia(a) - distancia(b);
  for (const id of [...erros].sort(perto)) if (escolhidas.length < 1 && serve(id)) escolhidas.push(id);
  for (const id of banco.sequencias.flatMap((x) => x.quadros.map((q) => q.pose)).filter((id) => distancia(id) >= DISTANTE).sort(perto)) if (escolhidas.length < 2 && serve(id)) escolhidas.push(id);
  return escolhidas.length < 2 ? null : [{ pose: certa, tipo: 'certo' }, ...escolhidas.map((id) => ({ pose: id, tipo: erros.has(id) ? 'erro' : 'outra' }))];
}

/** As opções de cada passagem, que são sempre as mesmas. Quem mede é o gerador (campo `antes` de bonecos.json): comparar milhares de poses travava o celular. */
export const opcoesProntas = (banco) => Object.fromEntries(momentos(banco).map((m) => [m.id, m.opcoes.map((o) => [o.pose, o.tipo])]));
export function rodadaAntes(banco, feitos, chave) {
  const s = sorteador(chave);
  return escolher(passagens(banco).filter((m) => banco.antes[m.id]), feitos, s)
    .map((m) => ({ ...m, opcoes: s.misturar(banco.antes[m.id].map(([pose, tipo]) => ({ pose, tipo }))) }));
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
