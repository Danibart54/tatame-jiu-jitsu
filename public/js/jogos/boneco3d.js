// Boneco em volume: os mesmos ossos de boneco.js vistos de qualquer ângulo, sem biblioteca externa.
// Cada parte é um cone arredondado; a profundidade é resolvida ponto a ponto, então corpos entrelaçados não se misturam.
// Só contas e memória: funciona igual no navegador e no Node (tools/boneco/folha.mjs).
import { esqueleto, frenteDe, pessoas } from './boneco.js';

const RAD = Math.PI / 180;
const soma = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const menos = (a, b) => soma(a, b, -1);
const meio = (a, b, t = 0.5) => soma(a, menos(b, a), t);
const ponto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const vezes = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const tamanho = (a) => Math.hypot(...a);
const unir = (a) => { const n = tamanho(a) || 1; return [a[0] / n, a[1] / n, a[2] / n]; };

/** Eixos do tronco: para a cabeça, para o lado "_e" e para onde o peito olha. */
export function eixosDoTronco(pose, quem, e = esqueleto(pose)) {
  const c = e[quem === 'voce' ? 'azul' : 'laranja'];
  const raiz = (n) => e.membros.find((m) => m.id === `${quem}.${n}`).pontos[0];
  const cima = unir(menos(c.ombro, c.quadril)), lado = unir(menos(raiz('braco_e'), raiz('braco_d')));
  const sinal = frenteDe(pose, quem);
  return { cima, lado, frente: vezes(cima, lado).map((v) => v * sinal) };
}

/** O pé acompanha a canela: em pé aponta para a frente do joelho; ajoelhado, deita no tatame. */
function ponta([raiz, joelho, pe], frente) {
  const canela = unir(menos(pe, joelho));
  if (Math.abs(canela[1]) < 0.35 && pe[1] < 34) return unir([canela[0], 0, canela[2]]);
  const reta = unir(menos(pe, raiz)), sai = menos(joelho, raiz);
  let d = soma(sai, reta, -ponto(sai, reta));
  if (tamanho(d) < 14) d = soma(d, frente, 14);
  d = soma(d, canela, -ponto(d, canela));
  if (pe[1] < 30) d[1] = 0;
  return unir(d);
}

/** Todas as partes dos dois corpos: [de, até, raio inicial, raio final]. */
export function partes3d(pose) {
  const e = esqueleto(pose), saida = [];
  pessoas.forEach((quem, corpo) => {
    if (corpo && pose.sozinho) return;
    const c = e[quem === 'voce' ? 'azul' : 'laranja'], eixos = eixosDoTronco(pose, quem, e);
    const { quadril: q, ombro: o, cabeca: h } = c, { frente } = eixos;
    const membro = (n) => e.membros.find((m) => m.id === `${quem}.${n}`).pontos;
    const por = (parte, a, b, ra, rb, pele = false, tronco = null) => saida.push({ corpo, parte, a, b, ra, rb, pele, tronco });
    const local = { q, ...eixos };
    por('tronco', membro('perna_d')[0], membro('perna_e')[0], 21, 21, false, local);
    por('tronco', q, meio(q, o, 0.55), 25, 27, false, local);
    por('tronco', meio(q, o, 0.5), meio(q, o, 0.9), 28, 27, false, local);
    por('tronco', meio(membro('braco_d')[0], q, 0.1), meio(membro('braco_e')[0], q, 0.1), 19, 19, false, local);
    const pescoco = unir(menos(h, o));
    por('tronco', o, meio(o, h, 0.6), 13, 12, true);
    por('tronco', soma(h, pescoco, -5), soma(h, pescoco, 7), 21, 23, true);
    const rosto = unir(soma(frente, pescoco, -ponto(frente, pescoco)));
    por('tronco', soma(h, rosto, 20), soma(h, rosto, 25), 5, 4, true);
    for (const lado of ['e', 'd']) {
      const [ra, ja, ma] = membro('braco_' + lado), dedos = unir(menos(ma, ja));
      por('braco_' + lado, ra, ja, 15, 12.5);
      por('braco_' + lado, ja, soma(ma, dedos, -6), 12.5, 10);
      por('braco_' + lado, soma(ma, dedos, -5), soma(ma, dedos, 7), 8.5, 9.5, true);
      const perna = membro('perna_' + lado), [rp, jp, fp] = perna;
      por('perna_' + lado, rp, jp, 20, 16);
      por('perna_' + lado, jp, fp, 16, 10.5);
      por('perna_' + lado, soma(fp, menos(jp, fp).map((v) => v / 87), 1), soma(fp, ponta(perna, frente), 25), 10, 7.5, true);
    }
  });
  for (const { de, pontos } of pose.panos ?? []) for (let i = 1; i < pontos.length; i++)
    saida.push({ corpo: pessoas.indexOf(de), parte: 'pano', a: pontos[i - 1], b: pontos[i], ra: 7, rb: 7, pele: false, tronco: null });
  return saida;
}

/** Onde fica um ponto do corpo e a que distância do osso está a superfície. */
export function lugar(pose, nome, e = esqueleto(pose)) {
  const [quem, resto] = nome.split('.'), p = (quem === 'v' ? 'voce' : quem === 'p' ? 'parceiro' : quem), c = e[p === 'voce' ? 'azul' : 'laranja'], [parte, lado] = resto.split('_');
  const eixos = eixosDoTronco(pose, p, e), { quadril: q, ombro: o, cabeca: h } = c, m = (t) => e.membros.find((x) => x.id === `${p}.${t}_${lado}`).pontos;
  const tronco = { quadril: [q, 25], cintura: [meio(q, o, 0.2), 26], barriga: [meio(q, o, 0.38), 28], peito: [meio(q, o, 0.72), 28], pescoco: [meio(o, h, 0.4), 13], cabeca: [h, 23], ombro: [o, 25], gola: [soma(soma(o, eixos.frente, 15), eixos.cima, 2), 9] };
  if (!lado) { if (!tronco[parte]) throw Error('Ponto desconhecido: ' + nome); return { em: tronco[parte][0], raio: tronco[parte][1], eixos, p }; }
  const [r, j, f] = m(['ombro', 'braco', 'cotovelo', 'antebraco', 'punho', 'mao'].includes(parte) ? 'braco' : 'perna');
  const membro = { ombro: [r, 17], braco: [meio(r, j, 0.55), 13], cotovelo: [j, 12], antebraco: [meio(j, f, 0.5), 11], punho: [meio(j, f, 0.88), 10], mao: [f, 9], quadril: [r, 21], coxa: [meio(r, j, 0.55), 18], virilha: [meio(r, j, 0.22), 19], joelho: [j, 16], canela: [meio(j, f, 0.5), 13], panturrilha: [meio(j, f, 0.3), 14], tornozelo: [meio(j, f, 0.9), 11], pe: [f, 10] }[parte];
  if (!membro) throw Error('Ponto desconhecido: ' + nome);
  return { em: membro[0], raio: membro[1], eixos, p };
}

/** Câmera ortográfica. giro 0 = de lado; 90 = de frente para o eixo do tatame; altura 90 = de cima. */
export function camera({ giro = 0, altura = 14 } = {}) {
  const g = giro * RAD, a = altura * RAD;
  return {
    direita: [Math.cos(g), 0, -Math.sin(g)],
    cima: [-Math.sin(g) * Math.sin(a), Math.cos(a), -Math.cos(g) * Math.sin(a)],
    perto: [Math.sin(g) * Math.cos(a), Math.sin(a), Math.cos(g) * Math.cos(a)],
  };
}
const naCamera = (cam, p) => [ponto(p, cam.direita), ponto(p, cam.cima), ponto(p, cam.perto)];

const extremos = new WeakMap();
const pontas = (pose) => { let v = extremos.get(pose); if (!v) extremos.set(pose, v = partes3d(pose).flatMap((p) => [[p.a, p.ra], [p.b, p.rb]])); return v; };
/** Escala e centro em que todas as poses cabem no quadro. */
export function enquadrar(poses, vista, largura, altura, margem = 0.06) {
  const cam = camera(vista);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const pose of poses) for (const [v, r] of pontas(pose)) {
    const [x, y] = naCamera(cam, v);
    x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); y0 = Math.min(y0, y - r); y1 = Math.max(y1, y + r);
  }
  const util = 1 - 2 * margem;
  return { cam, escala: Math.min(largura * util / (x1 - x0), altura * util / (y1 - y0), Math.max(largura, altura) / 330), x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
}
/** Lugar de um ponto do tatame na imagem. */
export function naTela(quadro, p, largura, altura) {
  const [x, y, z] = naCamera(quadro.cam, p);
  return [largura / 2 + (x - quadro.x) * quadro.escala, altura / 2 - (y - quadro.y) * quadro.escala, z];
}

// roupa, pele, faixa e contorno. O contraste entre os dois é de claro e escuro, não só de cor.
const CORES = [
  { roupa: [38, 92, 156], pele: [152, 190, 226], faixa: [255, 253, 249], lapela: [21, 58, 106], borda: [8, 28, 56] },
  { roupa: [255, 199, 46], pele: [255, 236, 184], faixa: [28, 30, 38], lapela: [190, 150, 24], borda: [84, 58, 0] },
];
const CLARO = [236, 234, 228];
const LUZ = [-0.42, 0.78, 0.5]; // presa à câmera: girar o boneco não o deixa no escuro

// Sombra no tatame: mapa pequeno visto de cima, borrado.
const CELULA = 6, LADO = 128;
const MAPAS = [new Float32Array(LADO * LADO), new Float32Array(LADO * LADO)]; // não saem daqui: servem a todos os desenhos
function mapaDeSombra(partes) {
  let [mapa, novo] = MAPAS;
  mapa.fill(0);
  for (const p of partes) {
    const n = Math.max(1, Math.ceil(tamanho(menos(p.b, p.a)) / 8));
    for (let i = 0; i <= n; i++) {
      const c = meio(p.a, p.b, i / n), r = p.ra + (p.rb - p.ra) * i / n;
      const forca = Math.max(0.16, 1 - (c[1] - r) / 105), cx = c[0] / CELULA + LADO / 2, cz = c[2] / CELULA + LADO / 2, rr = r / CELULA + 0.4;
      for (let z = Math.max(0, Math.floor(cz - rr)); z <= Math.min(LADO - 1, cz + rr); z++)
        for (let x = Math.max(0, Math.floor(cx - rr)); x <= Math.min(LADO - 1, cx + rr); x++)
          if ((x - cx) ** 2 + (z - cz) ** 2 <= rr * rr) mapa[z * LADO + x] = Math.max(mapa[z * LADO + x], forca);
    }
  }
  for (const passo of [1, LADO, 1, LADO]) {
    novo.fill(0);
    for (let i = 2 * LADO; i < novo.length - 2 * LADO; i++) novo[i] = (mapa[i - 2 * passo] + mapa[i - passo] + mapa[i] + mapa[i + passo] + mapa[i + 2 * passo]) / 5;
    [mapa, novo] = [novo, mapa];
  }
  return mapa;
}

/** As telas de um desenho. Com `memoria`, reaproveita as do quadro anterior: criar outras a cada quadro engasga o celular. */
function telas(memoria, n) {
  const novas = (t) => ({ prof: new Float32Array(t), dono: new Uint8Array(t), rgba: new Uint8ClampedArray(t * 4) });
  if (!memoria) return novas(n);
  if (!(memoria.prof?.length >= n)) Object.assign(memoria, novas(n));
  const r = { prof: memoria.prof.subarray(0, n), dono: memoria.dono.subarray(0, n), rgba: memoria.rgba.subarray(0, n * 4) };
  r.dono.fill(0); r.rgba.fill(0);
  return r;
}
const VIZINHO_X = [1, -1, 0, 0], VIZINHO_Y = [0, 0, 1, -1];

/**
 * Desenha a pose e devolve os pontos RGBA (fundo transparente, com a sombra do tatame).
 * destaque: partes que ficam na cor cheia ("voce.braco_e"); silhueta: uma cor só por corpo, sem dobras.
 * memoria: objeto de quem desenha em movimento; o resultado só vale até o próximo desenho com ele.
 */
export function renderizar(pose, { largura, altura, giro = 0, altura3d = 14, quadro = null, destaque = [], sombra = true, silhueta = false, recorte = null, modelar = null, memoria = null } = {}) {
  const L = largura | 0, A = altura | 0, vista = { giro, altura: altura3d };
  const { cam, escala, x: cx, y: cy } = quadro ?? enquadrar([pose], vista, L, A);
  const partes = partes3d(pose), { prof, dono, rgba } = telas(memoria, L * A);
  prof.fill(-1e9);
  // A malha visual pode subdividir uma parte sem alterar o esqueleto e os contatos.
  if (modelar) modelar(partes);
  const frenteChao = unir([cam.direita[2] * -1, 0, cam.direita[0]]);
  const luz = naCamera(cam, unir([0, 1, 2].map((i) => cam.direita[i] * LUZ[0] + (i === 1 ? LUZ[1] : 0) + frenteChao[i] * LUZ[2]))), aceso = new Set(destaque);
  partes.forEach((p, indice) => {
    if (recorte && !recorte.has(p.origem ?? indice)) return;
    const a = naCamera(cam, p.a), b = naCamera(cam, p.b), { ra, rb } = p, cor = CORES[p.corpo];
    const apagado = aceso.size && !aceso.has(`${pessoas[p.corpo]}.${p.parte}`);
    const ba = menos(b, a), rr = ra - rb, m0 = ponto(ba, ba), d2 = m0 - rr * rr, m2 = -ba[2], k2 = d2 - m2 * m2;
    const px0 = Math.max(0, Math.floor(L / 2 + (Math.min(a[0] - ra, b[0] - rb) - cx) * escala)), px1 = Math.min(L - 1, Math.ceil(L / 2 + (Math.max(a[0] + ra, b[0] + rb) - cx) * escala));
    const py0 = Math.max(0, Math.floor(A / 2 - (Math.max(a[1] + ra, b[1] + rb) - cy) * escala)), py1 = Math.min(A - 1, Math.ceil(A / 2 - (Math.min(a[1] - ra, b[1] - rb) - cy) * escala));
    const t3 = p.tronco && { cima: naCamera(cam, p.tronco.cima), lado: naCamera(cam, p.tronco.lado), frente: naCamera(cam, p.tronco.frente), q: naCamera(cam, p.tronco.q) };
    for (let py = py0; py <= py1; py++) {
      const y = cy - (py + 0.5 - A / 2) / escala;
      for (let px = px0; px <= px1; px++) {
        const x = cx + (px + 0.5 - L / 2) / escala;
        // Raio paralelo entrando na tela (0,0,-1), saindo de z = 0. Cone arredondado: solução exata.
        const ox = x - a[0], oy = y - a[1], oz = -a[2], qx = x - b[0], qy = y - b[1], qz = -b[2];
        let z = -1e9, nx = 0, ny = 0, nz = 0, achou = false;
        if (d2 > 0) {
          const m1 = ba[0] * ox + ba[1] * oy + ba[2] * oz, m3 = -oz, m5 = ox * ox + oy * oy + oz * oz;
          const k1 = d2 * m3 - m1 * m2 + m2 * rr * ra, k0 = d2 * m5 - m1 * m1 + m1 * rr * ra * 2 - m0 * ra * ra, h = k1 * k1 - k0 * k2;
          if (h >= 0 && k2 > 1e-6) {
            const t = (-Math.sqrt(h) - k1) / k2, yy = m1 - ra * rr + t * m2;
            if (yy > 0 && yy < d2) { achou = true; z = -t; nx = d2 * ox - ba[0] * yy; ny = d2 * oy - ba[1] * yy; nz = d2 * (oz - t) - ba[2] * yy; }
          }
        }
        if (!achou) {
          const h1 = ra * ra - ox * ox - oy * oy, h2 = rb * rb - qx * qx - qy * qy;
          if (h1 < 0 && h2 < 0) continue;
          const za = h1 >= 0 ? a[2] + Math.sqrt(h1) : -1e9, zb = h2 >= 0 ? b[2] + Math.sqrt(h2) : -1e9;
          if (za > zb) { z = za; nx = ox; ny = oy; nz = za - a[2]; } else { z = zb; nx = qx; ny = qy; nz = zb - b[2]; }
        }
        const i = py * L + px;
        if (z <= prof[i]) continue;
        prof[i] = z; dono[i] = indice + 1;
        let tom = p.tom ?? (p.pele ? cor.pele : cor.roupa);
        if (t3 && !silhueta) {
          const vx = x - t3.q[0], vy = y - t3.q[1], vz = z - t3.q[2];
          const v = vx * t3.cima[0] + vy * t3.cima[1] + vz * t3.cima[2];
          if (v > 14 && v < 27) tom = cor.faixa;
          else if (v >= 27 && vx * t3.frente[0] + vy * t3.frente[1] + vz * t3.frente[2] > 4) {
            const u = Math.abs(vx * t3.lado[0] + vy * t3.lado[1] + vz * t3.lado[2]);
            if (Math.abs(u - (v - 27) * 0.2) < 4.2) tom = cor.lapela;
          }
        }
        const n = Math.hypot(nx, ny, nz) || 1, brilho = (nx * luz[0] + ny * luz[1] + nz * luz[2]) / n;
        const k = silhueta ? 1 : 0.7 + 0.34 * Math.min(1, Math.max(0, (brilho + 0.12) * 1.9)) + (brilho > 0.93 ? 0.05 : 0);
        const f = apagado ? 0.52 : 0, j = i * 4;
        rgba[j] = tom[0] * k * (1 - f) + CLARO[0] * f; rgba[j + 1] = tom[1] * k * (1 - f) + CLARO[1] * f; rgba[j + 2] = tom[2] * k * (1 - f) + CLARO[2] * f; rgba[j + 3] = 255;
      }
    }
  });
  // Contorno: onde a parte da frente termina diante de outra parte, do outro corpo ou do fundo.
  const grosso = Math.max(1, Math.round(escala * 1.5)), sombras = sombra ? mapaDeSombra(partes) : null;
  const chave = (d) => { const p = partes[d - 1]; return p.corpo * 10 + (p.parte === 'tronco' ? 0 : p.parte.length * 2 + (p.parte.endsWith('e') ? 1 : 0)) % 10; };
  const chaves = partes.map((_, i) => chave(i + 1));
  for (let py = 0; py < A; py++) for (let px = 0; px < L; px++) {
    const i = py * L + px, d = dono[i], j = i * 4;
    if (!d) {
      if (!sombras || cam.perto[1] < 0.05) continue;
      // Encontro do raio com o tatame (y = 0).
      const x = cx + (px + 0.5 - L / 2) / escala, y = cy - (py + 0.5 - A / 2) / escala, z = -(x * cam.direita[1] + y * cam.cima[1]) / cam.perto[1];
      const mx = (x * cam.direita[0] + y * cam.cima[0] + z * cam.perto[0]) / CELULA + LADO / 2, mz = (x * cam.direita[2] + y * cam.cima[2] + z * cam.perto[2]) / CELULA + LADO / 2;
      if (mx < 1 || mz < 1 || mx >= LADO - 2 || mz >= LADO - 2) continue;
      const ix = mx | 0, iz = mz | 0, fx = mx - ix, fz = mz - iz, k = iz * LADO + ix;
      const s = (sombras[k] * (1 - fx) + sombras[k + 1] * fx) * (1 - fz) + (sombras[k + LADO] * (1 - fx) + sombras[k + LADO + 1] * fx) * fz;
      if (s > 0.01) { rgba[j] = 10; rgba[j + 1] = 24; rgba[j + 2] = 48; rgba[j + 3] = s * 92; }
      continue;
    }
    if (silhueta) continue;
    let borda = false;
    for (let v = 0; v < 4; v++) {
      const x = px + VIZINHO_X[v] * grosso, y = py + VIZINHO_Y[v] * grosso;
      if (x < 0 || y < 0 || x >= L || y >= A) continue;
      const n = y * L + x;
      if (!dono[n]) { borda = true; break; }
      if (chaves[dono[n] - 1] !== chaves[d - 1] && prof[i] > prof[n] + 5) { borda = true; break; }
    }
    if (borda) {
      const p = partes[d - 1], c = CORES[p.corpo].borda, f = aceso.size && !aceso.has(`${pessoas[p.corpo]}.${p.parte}`) ? 0.42 : 0;
      for (let k = 0; k < 3; k++) rgba[j + k] = c[k] * (1 - f) + CLARO[k] * f;
    }
  }
  // Identidade do segmento que venceu o teste de profundidade em cada pixel.
  if (modelar) {
    const original = partes.map((parte, i) => (parte.origem ?? i) + 1);
    for (let i = 0; i < dono.length; i++) if (dono[i]) dono[i] = original[dono[i] - 1];
  }
  rgba.dono = dono;
  rgba.profundidade = prof;
  return rgba;
}
