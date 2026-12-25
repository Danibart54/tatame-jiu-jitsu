// Compositor: transforma uma receita ("mão na gola dele", "pé atrás do joelho") em pose, e mede o resultado.
// Receita: { posicao, base?, voce: { q, tr, giro, rumo, cab, frente, mao_e, mao_d, pe_e, pe_d, cot_e, cot_d, joe_e, joe_d }, parceiro: {…} }
// Alvo: [x, y, z] ou "p.canela_e" (p = parceiro, v = você), com ajuste no tatame "+dx,dy,dz" ou no corpo de quem é tocado "@frente,cima,lado".
// Sem ajuste, a mão ou o pé encosta na superfície, vindo do lado do próprio corpo.
import { afundado, colocar, esqueleto, partes, pessoas } from '../../public/js/jogos/boneco.js';
import { eixosDoTronco, lugar, partes3d } from '../../public/js/jogos/boneco3d.js';

const soma = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), menos = (a, b) => soma(a, b, -1), mix = (a, b, t) => soma(a, menos(b, a), t);
const ponto = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), tam = (a) => Math.hypot(...a), unir = (a) => a.map((v) => v / (tam(a) || 1));
const vezes = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const grau = (x) => (((x + 180) % 360) + 360) % 360 - 180;
const TIPO = { mao: 'braco', pe: 'perna' }, JUNTA = { braco: 'cot', perna: 'joe' };

function alvo(pose, valor, de, espessura) {
  if (Array.isArray(valor)) return valor;
  const [, nome, modo, ajuste] = /^([a-z]+\.[a-z_]+)(?:([+@])(.+))?$/.exec(valor) ?? [];
  if (!nome) throw Error('Alvo inválido: ' + valor);
  const { em, raio, eixos } = lugar(pose, nome);
  if (modo) { const n = ajuste.split(',').map(Number); return modo === '+' ? soma(em, n) : soma(soma(soma(em, eixos.frente, n[0]), eixos.cima, n[1]), eixos.lado, n[2]); }
  return soma(em, unir(menos(de, em)), raio + espessura);
}

/** Distância entre dois ossos (segmentos). */
export function entreOssos(a, b, c, d) {
  const u = menos(b, a), v = menos(d, c), w = menos(a, c), A = ponto(u, u), B = ponto(u, v), C = ponto(v, v), D = ponto(u, w), E = ponto(v, w), den = A * C - B * B, lim = (x) => Math.max(0, Math.min(1, x));
  let s = den > 1e-9 ? lim((B * E - C * D) / den) : 0, t = C > 1e-9 ? lim((B * s + E) / C) : 0;
  s = A > 1e-9 ? lim((B * t - D) / A) : 0;
  return tam(menos(soma(a, u, s), soma(c, v, t)));
}
const nomeDe = (p) => `${pessoas[p.corpo]}.${p.parte}`;
/** Quanto um corpo entra no outro (e em si mesmo), por par de partes. Pano e músculo cedem: até `folga` não conta. */
export function invasoes(pose, folga = 9, so = null) {
  const ps = partes3d(pose), piores = new Map();
  for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
    const a = ps[i], b = ps[j], na = nomeDe(a), nb = nomeDe(b);
    if (na === nb || (so && na !== so && nb !== so)) continue;
    const mesmo = a.corpo === b.corpo;
    if (mesmo && (a.parte === 'tronco' || b.parte === 'tronco')) { // a raiz do braço e da coxa nasce dentro do tronco
      const m = a.parte === 'tronco' ? b : a; if (m.ra >= 14 && m.ra !== 16) continue;
    }
    const d = Math.max(a.ra, a.rb) * 0.5 + Math.min(a.ra, a.rb) * 0.5 + Math.max(b.ra, b.rb) * 0.5 + Math.min(b.ra, b.rb) * 0.5 - entreOssos(a.a, a.b, b.a, b.b) - folga - (mesmo ? 5 : 0);
    if (d > 0) { const k = na + ' × ' + nb; piores.set(k, Math.max(piores.get(k) ?? 0, d)); }
  }
  return piores;
}
/** Joelho ou cotovelo dobrado para o lado errado: 1 = natural, -1 = ao contrário. */
export function dobraNatural(pose, id, e = esqueleto(pose)) {
  const [quem, parte] = id.split('.'), { frente, cima } = eixosDoTronco(pose, quem, e), [r, j, f] = e.membros.find((m) => m.id === id).pontos;
  const osso = unir(menos(j, r)), baixo = unir(menos(f, j)), giro = vezes(osso, baixo);
  if (tam(giro) < 0.25) return 1;
  const lado = vezes(frente, cima); // eixo da dobra quando o corpo está em pé, de frente
  return ponto(unir(giro), lado) * (parte.startsWith('perna') ? -1 : 1);
}

const ordenar = (pose) => {
  const e = esqueleto(pose), o = [];
  for (const w of pessoas) {
    const k = e[w === 'voce' ? 'azul' : 'laranja'];
    o.push([(k.ombro[2] + k.quadril[2]) / 2, w + '.tronco']);
    for (const m of e.membros.filter((x) => x.id.startsWith(w + '.'))) { const [r, j, f] = m.pontos; o.push([(r[2] + 2 * j[2] + f[2]) / 4 + (m.braco ? 4 : 0), m.id]); }
  }
  pose.ordem = o.sort((x, y) => x[0] - y[0]).map((x) => x[1]);
  return pose;
};
const NEUTRO = [0, 0, 110, 0, 0];
/** Exercício sozinho: o parceiro fica em pé, longe, e não é desenhado. */
const AUSENTE = { q: [0, 170, -380], tr: 90, pe_e: [20, 14, -350], pe_d: [-20, 14, -410] };

const trocaLado = (k) => k.replace(/_(e|d)$/, (_, l) => (l === 'e' ? '_d' : '_e'));
/** Troca o lado (e/d) de uma pessoa: nas chaves dela e em tudo que aponta para ela. */
function trocarLados(r, quem) {
  const letra = quem === 'voce' ? 'v' : 'p';
  r[quem] = Object.fromEntries(Object.entries(r[quem]).map(([k, v]) => [trocaLado(k), v]));
  for (const p of pessoas) for (const [k, v] of Object.entries(r[p])) if (typeof v === 'string' && v.startsWith(letra + '.')) {
    r[p][k] = v.replace(/^([a-z]+\.[a-z]+)_(e|d)/, (_, n, l) => n + (l === 'e' ? '_d' : '_e')).replace(/@(.+)$/, (_, a) => { const n = a.split(',').map(Number); n[2] *= -1; return '@' + n; });
  }
}
/** Muda a receita herdada sem redesenhar: trocar papéis, espelhar no comprimento, dar meia-volta, virar de barriga, rodar e mover no tatame. */
function transformar(r, { trocar, espelhar, meia = [], virar = [], rodar = 0, mover }) {
  for (const p of pessoas) r[p].frente ??= p === 'voce' ? 1 : -1;
  if (trocar) {
    [r.voce, r.parceiro] = [r.parceiro, r.voce];
    for (const p of pessoas) for (const [k, v] of Object.entries(r[p])) if (typeof v === 'string') r[p][k] = v.replace(/^[vp]\./, (x) => (x === 'v.' ? 'p.' : 'v.'));
  }
  const pontos = (f, g) => { for (const p of pessoas) for (const [k, v] of Object.entries(r[p])) {
    if (Array.isArray(v)) r[p][k] = f(v);
    else if (typeof v === 'string') r[p][k] = v.replace(/\+(.+)$/, (_, a) => '+' + g(a.split(',').map(Number)).map((n) => Math.round(n * 10) / 10));
  } };
  if (espelhar) {
    pontos(([x, y, z]) => [-x, y, z], ([x, y, z]) => [-x, y, z]);
    for (const c of pessoas.map((p) => r[p])) Object.assign(c, { tr: 180 - c.tr, cab: 180 - (c.cab ?? c.tr), frente: -c.frente, rumo: -(c.rumo ?? 0), giro: -(c.giro ?? 0) });
  }
  // As duas dão o mesmo corpo no mesmo lugar, escrito de outro jeito: é o que faz a passagem de um quadro ao outro girar para o lado certo.
  for (const p of meia) { const c = r[p]; trocarLados(r, p); Object.assign(r[p], { tr: 180 - c.tr, cab: 180 - (c.cab ?? c.tr), frente: -c.frente, rumo: (c.rumo ?? 0) + 180, giro: -(c.giro ?? 0) }); }
  for (const p of virar) { const c = r[p]; trocarLados(r, p); Object.assign(r[p], { frente: -c.frente, giro: (c.giro ?? 0) + 180 }); }
  if (rodar) {
    const g = rodar * Math.PI / 180, gira = ([x, y, z]) => [x * Math.cos(g) - z * Math.sin(g), y, x * Math.sin(g) + z * Math.cos(g)];
    pontos(gira, gira);
    for (const p of pessoas) r[p].rumo = (r[p].rumo ?? 0) + rodar;
  }
  if (mover) pontos((v) => soma(v, mover), (v) => v);
  return r;
}
const OPERACOES = ['trocar', 'espelhar', 'meia', 'virar', 'rodar', 'mover'];

export function herdar(receitas, id, visto = new Set()) {
  const r = receitas[id]?.sozinho ? { ...receitas[id], parceiro: { ...AUSENTE } } : receitas[id];
  if (!r) throw Error('Receita inexistente: ' + id);
  if (!r.base) return structuredClone(r);
  if (visto.has(id)) throw Error('Receitas em círculo: ' + id);
  const b = transformar(herdar(receitas, r.base, visto.add(id)), r), n = { ...b, ...structuredClone(r) };
  for (const p of pessoas) n[p] = Object.fromEntries(Object.entries({ ...b[p], ...r[p] }).filter(([, v]) => v !== null));
  for (const k of ['base', ...OPERACOES]) delete n[k];
  return n;
}

/** Monta a pose de uma receita completa (já com a herança resolvida). */
export function compor(receita) {
  const pose = { posicao: receita.posicao, vista: 'lado', ordem: [] };
  if (receita.sozinho) { pose.sozinho = true; receita = { ...receita, parceiro: AUSENTE }; }
  for (const p of pessoas) {
    const c = receita[p];
    pose[p] = { quadril: Array.isArray(c.q) ? [...c.q] : [0, 60, 0], frente: c.frente ?? (p === 'voce' ? 1 : -1), pe: 1,
      angulos: { giro: grau(c.giro ?? 0), rumo: grau(c.rumo ?? 0), tronco: grau(c.tr), cabeca: grau(c.cab ?? c.tr), ...Object.fromEntries(partes.map((m) => [m, [...NEUTRO]])) } };
  }
  for (const p of pessoas) if (typeof receita[p].q === 'string') pose[p].quadril = alvo(pose, receita[p].q, [0, 0, 0], 0);
  // De lado ou rolando, o corpo sobe o que precisar para se apoiar no tatame.
  for (const p of pessoas) { const y = afundado(pose, p); if (y) pose[p].quadril[1] += y + 3; }
  // Alvos no outro corpo dependem de onde ele ficou: algumas voltas bastam para assentar.
  for (let volta = 0; volta < 7; volta++) for (const p of pessoas) for (const m of partes) {
    const c = receita[p], [t, l] = m.split('_'), e = esqueleto(pose), raiz = e.membros.find((x) => x.id === `${p}.${m}`).pontos[0];
    const { frente, cima, lado } = eixosDoTronco(pose, p, e), k = l === 'e' ? 1 : -1, chave = (t === 'braco' ? 'mao_' : 'pe_') + l;
    const fim = c[chave] ? alvo(pose, c[chave], raiz, t === 'braco' ? 7 : 7) : soma(raiz, cima, -110);
    const dica = c[`${JUNTA[t]}_${l}`];
    const j = dica ? alvo(pose, dica, raiz, 0) : t === 'braco' ? soma(soma(soma(raiz, cima, -50), lado, k * 40), frente, -14) : soma(soma(soma(mix(raiz, fim, 0.5), frente, 60), lado, k * 16), cima, 18);
    colocar(pose, p, m, j, fim);
    if (c.livre === false || volta < 2) continue;
    // Gira o cotovelo ou o joelho em volta do membro até achar a folga, sem fugir da dica.
    const a = pose[p].angulos, polo = a[m].slice(3), eixo = unir(menos(fim, raiz)), aqui = esqueleto(pose).membros.find((x) => x.id === `${p}.${m}`).pontos, sai = menos(aqui[1], raiz);
    const perp = soma(sai, eixo, -ponto(sai, eixo)), outro = vezes(eixo, perp); let melhor = [Infinity];
    if (tam(perp) < 6) continue;
    for (let g = -100; g <= 100; g += 10) {
      const r = g * Math.PI / 180, junta = soma(raiz, soma(perp.map((v) => v * Math.cos(r)), outro, Math.sin(r)));
      colocar(pose, p, m, soma(junta, eixo, 1), fim);
      let custo = (g / (dica ? 22 : 40)) ** 2;
      for (const v of invasoes(pose, 6, `${p}.${m}`).values()) custo += v * v * 0.09;
      const n = dobraNatural(pose, `${p}.${m}`); if (n < 0) custo += n * n * (t === 'perna' ? 60 : 18);
      if (custo < melhor[0]) melhor = [custo, structuredClone(a[m])];
    }
    a[m] = melhor[1] ?? [...a[m].slice(0, 3), ...polo];
  }
  for (const p of pessoas) for (const m of partes) pose[p].angulos[m] = pose[p].angulos[m].map((v) => Math.round(v * 100) / 100);
  // Pano solto (lapela): passa pelos pontos combinados. Fica parado, preso ao tatame da pose.
  if (receita.panos) pose.panos = receita.panos.map(([de, pontos]) => ({ de, pontos: pontos.map((x) => alvo(pose, x, [0, 60, 0], 2).map((v) => Math.round(v * 10) / 10)) }));
  return ordenar(pose);
}

/** O que ficou longe do combinado, atravessado ou dobrado ao contrário. */
export function medir(receita, pose, { folga = 12 } = {}) {
  const e = esqueleto(pose), avisos = [];
  for (const p of receita.sozinho ? ['voce'] : pessoas) for (const [chave, valor] of Object.entries(receita[p])) {
    const [t, l] = chave.split('_'); if (!TIPO[t]) continue;
    const [r, , f] = e.membros.find((m) => m.id === `${p}.${TIPO[t]}_${l}`).pontos, a = alvo(pose, valor, r, 7), d = tam(menos(f, [a[0], Math.max(14, a[1]), a[2]]));
    if (d > 9) avisos.push(`${p}.${chave} a ${Math.round(d)} de ${valor}`);
  }
  for (const [k, v] of invasoes(pose, folga)) avisos.push(`${k} entra ${Math.round(v)}`);
  for (const p of pessoas) for (const m of partes) { const n = dobraNatural(pose, `${p}.${m}`, e); if (n < (m.startsWith('perna') ? -0.45 : -0.7)) avisos.push(`${p}.${m} dobra ao contrário (${n.toFixed(1)})`); }
  for (const x of partes3d(pose)) for (const [v, r] of [[x.a, x.ra], [x.b, x.rb]]) if (v[1] - r < -7) { avisos.push(`${nomeDe(x)} abaixo do tatame ${Math.round(v[1] - r)}`); break; }
  return [...new Set(avisos)];
}
