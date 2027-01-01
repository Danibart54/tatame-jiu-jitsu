import { acelerar, cancelarVolume, iniciarVolume, volumeAtivo, resolucao } from './renderizador.js';
import { modelarCorpo } from './maos.js';
// O boneco na tela: gira com o dedo, tem ângulos prontos, destaque, setas e contatos numerados.
// Em movimento desenha menor para não travar; parado, desenha fino.
import { esqueleto, VISTAS } from './boneco.js';
import { camera as montarCamera, enquadrar, lugar, naTela, renderizar } from './boneco3d.js';

const ANGULOS = [['melhor', 'Melhor'], ['lado', 'Lado', [0, 12]], ['frente', 'Frente', [-90, 14]], ['cima', 'De cima', [0, 88]]];
const limite = (v, a, b) => Math.max(a, Math.min(b, v));
const reduzido = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const misturar = (a, b, u) => ({ ...b, escala: a.escala + (b.escala - a.escala) * u, x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
const MEMORIA = {}; // em movimento, um quadro usa as telas do anterior
const enquadramentos = new WeakMap();
function pintarEm(canvas, pose, { largura, proporcao, giro, altura, poses, destaque, fino, margem, silhueta, sombra, mescla, movendo, gpu, alvo }) {
  const l = Math.max(80, Math.round(largura * fino)), a = Math.round(l * proporcao);
  // Nas transições, a câmera enquadra sempre a mesma lista de poses.
  const anterior = movendo && enquadramentos.get(canvas);
  let quadro;
  if (anterior && anterior.poses === poses && anterior.giro === giro && anterior.altura === altura && anterior.l === l && anterior.a === a) {
    quadro = anterior.quadro;
  } else {
    quadro = enquadrar(poses, { giro, altura }, l, a, margem);
    if (movendo) enquadramentos.set(canvas, { poses, giro, altura, l, a, quadro });
  }
  if (mescla && mescla.u < 1) quadro = misturar(enquadrar(mescla.poses, { giro, altura }, l, a, margem), quadro, mescla.u);
  if (alvo) {
    const [dx,dy] = naTela(quadro, alvo, 0, 0);
    quadro = { ...quadro, x:quadro.x + dx / quadro.escala, y:quadro.y - dy / quadro.escala, escala:quadro.escala * 1.35 };
  }
  if (gpu && acelerar(canvas,pose,quadro,destaque,l,a,gpu,!movendo)) return { quadro, l, a, acelerado:true };
  cancelarVolume(canvas);
  if (canvas.width !== l || canvas.height !== a) { canvas.width = l; canvas.height = a; }
  const rgba = renderizar(pose, { largura: l, altura: a, giro, altura3d: altura, quadro, destaque, silhueta, sombra: movendo ? false : sombra, modelar: movendo || silhueta || l < 200 ? null : modelarCorpo, memoria: movendo ? MEMORIA : null });
  canvas.getContext('2d').putImageData(new ImageData(rgba, l, a), 0, 0);
  return { quadro, l, a, profundidade: rgba.profundidade };
}

/** Pinta no quadro fixo de 640 x 404 dos jogos com SVG por cima: o ponto projetado cai no mesmo lugar do corpo. */
const pendentes = new WeakMap();
export function pintarCena(canvas, pose, { vista = 'lado', destaque = [], movendo = false } = {}) {
  const v = VISTAS[vista], antes = pendentes.get(canvas);
  if (antes) { cancelAnimationFrame(antes.quadro); clearTimeout(antes.depois); }
  const estado = {};
  pendentes.set(canvas, estado);
  estado.quadro = requestAnimationFrame(() => {
    const largura = canvas.clientWidth;
    if (!largura) return;
    const l = Math.round(movendo ? Math.min(360, largura) : Math.min(900, largura * Math.min(2, devicePixelRatio || 1))), a = Math.round(l * 404 / 640), k = l / 640;
    if (canvas.width !== l || canvas.height !== a) { canvas.width = l; canvas.height = a; }
    const quadro = { cam: montarCamera(v), escala: v.escala * k, x: (320 - v.cx) / v.escala, y: (v.cy - 202) / v.escala };
    canvas.getContext('2d').putImageData(new ImageData(renderizar(pose, { largura: l, altura: a, quadro, destaque, memoria: movendo ? MEMORIA : null }), l, a), 0, 0);
    if (movendo) estado.depois = setTimeout(() => pintarCena(canvas, pose, { vista, destaque }), 160);
  });
}

// Muitos desenhos ao mesmo tempo prendem o celular: sai um, a tela responde, sai o próximo.
const fila = [];
let ultimaAnimacao = -Infinity;
function andar() {
  if (performance.now() - ultimaAnimacao < 160) { setTimeout(andar, 180); return; }
  fila.shift()();
  if (fila.length) setTimeout(andar);
}
const naFila = (f) => { if (fila.push(f) === 1) setTimeout(andar); };

/** Desenho parado, sem botões. Só pinta quando aparece na tela. */
export function miniatura(el, pose, { camera = [-26, 20], rotulo = '', proporcao = 0.7, poses = [pose], silhueta = false, sombra = true, nitidez = devicePixelRatio || 1, margem = 0.05 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.className = 'boneco3d-mini';
  canvas.style.aspectRatio = `1 / ${proporcao}`;
  if (rotulo) { canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', rotulo); } else canvas.setAttribute('aria-hidden', 'true');
  el.replaceChildren(canvas);
  const pintar = () => pintarEm(canvas, pose, { largura: canvas.clientWidth || 160, proporcao, giro: camera[0], altura: camera[1], poses, destaque: [], fino: Math.min(2, nitidez), margem, silhueta, sombra });
  if (!('IntersectionObserver' in globalThis)) { requestAnimationFrame(pintar); return canvas; }
  const olho = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { olho.disconnect(); naFila(() => { if (canvas.isConnected) pintar(); }); } }, { rootMargin: '200px' });
  olho.observe(canvas);
  return canvas;
}

/** Até onde, do centro de um número, o toque ainda vale para ele: um alvo de 48 px. */
export const ALCANCE = 24;

/**
 * Boneco que gira. Devolve { mostrar(pose, { destaque, seta, movendo }), girar(giro, altura), marcar(contatos, atual), cena(poses, camera) }.
 * cena: troca o que cabe no quadro e leva a câmera até lá sem corte.
 * poses: todas as que vão aparecer (o quadro não pula). contatos: [{ ponto }] numerados sobre o corpo.
 */
export function montarVista(el, { pose, poses = [pose], camera = [-26, 20], rotulo, proporcao = 0.66, contatos = [], aoTocar = null, angulos = true, dica = true, acelerarPausa = false, aoGirar = null }) {
  el.classList.add('boneco3d');
  el.innerHTML = `<div class="boneco3d-palco" tabindex="0" role="${aoTocar ? 'group' : 'img'}"><canvas aria-hidden="true"></canvas><svg class="boneco3d-seta" aria-hidden="true"></svg><div class="boneco3d-marcas"></div></div>
    ${angulos ? `<div class="boneco3d-angulos" role="group" aria-label="Ângulo da vista">${ANGULOS.map(([id, nome]) => `<button type="button" class="chip" data-angulo="${id}" aria-pressed="${id === 'melhor'}">${nome}</button>`).join('')}</div>` : ''}`;
  const palco = el.querySelector('.boneco3d-palco'), canvas = el.querySelector('canvas'), marcas = el.querySelector('.boneco3d-marcas'), seta = el.querySelector('svg');
  palco.setAttribute('aria-label', `${rotulo}${dica ? '. Arraste para girar ou use as setas do teclado' : ''}`);
  palco.style.aspectRatio = `1 / ${proporcao}`;
  let base = null, alvo = null;
  const sentido = () => el.closest('.mov-espelho') ? -1 : 1;
  let [giro, altura] = camera, atual = pose, destaque = [], rumo = null, marcados = contatos, escolhido = -1, fino = 0.75, pedido = 0, descanso = 0, viagem = 0, mescla = null, inicial = camera;

  function desenhar(movendo) {
    const largura = palco.clientWidth;
    if (!largura) return;
    const t = performance.now(), nitido = Math.min(2, devicePixelRatio || 1);
    const gpu = (movendo || acelerarPausa) && !marcas.childElementCount && volumeAtivo() ? () => atualizar(movendo) : null;
    const escala = gpu ? resolucao(canvas, largura, nitido) : fino;
    const r = pintarEm(canvas, atual, { gpu, alvo, largura, proporcao, giro, altura, poses, destaque, mescla, movendo, fino: movendo ? escala : Math.min(nitido, 900 / largura) });
    if (movendo && !r.acelerado) {
      const ms = performance.now() - t;
      if (ms > 24 || ms < 12) fino = limite(fino * (ms > 24 ? 0.72 : 1.08), 0.38, Math.min(1.2, nitido));
    }
    const k = largura / r.l;
    const etiquetas = [...marcas.children], onde = etiquetas.map((m, i) => {
      const { em, raio } = lugar(atual, marcados[i].ponto), [x, y, z] = naTela(r.quadro, em, r.l, r.a);
      m.classList.toggle('atras', r.profundidade[limite(Math.round(y), 0, r.a - 1) * r.l + limite(Math.round(x), 0, r.l - 1)] > z + raio + 9);
      return [x * k, y * k];
    });
    // Números não ficam um em cima do outro: os que encostam se afastam meio a meio.
    for (let volta = 0; volta < 6; volta++) for (let i = 0; i < onde.length; i++) for (let j = i + 1; j < onde.length; j++) {
      const dx = onde[j][0] - onde[i][0], dy = onde[j][1] - onde[i][1], d = Math.hypot(dx, dy) || 1;
      if (d >= 30) continue;
      const f = (30 - d) / 2 / d;
      onde[i][0] -= (dx || 1) * f; onde[i][1] -= dy * f; onde[j][0] += (dx || 1) * f; onde[j][1] += dy * f;
    }
    etiquetas.forEach((m, i) => { m.style.transform = `translate(${limite(onde[i][0], 16, largura - 16).toFixed(1)}px,${limite(onde[i][1], 16, largura * proporcao - 16).toFixed(1)}px)`; });
    if (seta.firstChild) seta.replaceChildren();
    if (rumo) {
      const [a, b] = rumo.map((p) => naTela(r.quadro, p, r.l, r.a).map((v) => v * k)), d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (d > 26) {
        const u = [(b[0] - a[0]) / d, (b[1] - a[1]) / d], f = [b[0] - u[0] * 13, b[1] - u[1] * 13], n = (v) => v.toFixed(1);
        const linha = `M${n(a[0])} ${n(a[1])}L${n(f[0])} ${n(f[1])}`, ponta = `M${n(b[0])} ${n(b[1])}L${n(f[0] - u[1] * 9)} ${n(f[1] + u[0] * 9)}L${n(f[0] + u[1] * 9)} ${n(f[1] - u[0] * 9)}Z`;
        seta.innerHTML = `<path class="fundo" d="${linha}"/><path class="fundo" d="${ponta}"/><path class="linha" d="${linha}"/><path class="ponta" d="${ponta}"/>`;
      }
    }
    if (base) {
      const tela = p => naTela(r.quadro,p,r.l,r.a).map(v=>v*k);
      const [x,y]=tela(base.centro), [u,v]=tela([base.centro[0],0,base.centro[2]]);
      seta.innerHTML += `<path d="M${x} ${y} L${u} ${v}" stroke="#102b50" stroke-width="2" stroke-dasharray="4 3"/>
        <circle cx="${x}" cy="${y}" r="7" fill="#ffcb31" stroke="#102b50" stroke-width="2"/>
        ${base.apoios.map(({p})=>{
          const [a,b]=tela(p);
          return `<circle cx="${a}" cy="${b}" r="5" fill="#102b50" stroke="white" stroke-width="2"/>`;
        }).join('')}`;
    }
  }
  // Câmera e corpos podem pedir desenho no mesmo quadro: sai um desenho só, e nenhum pedido cancela o do outro.
  let emMovimento = false;
  function atualizar(movendo = false) {
    if (movendo) ultimaAnimacao = performance.now();
    clearTimeout(descanso); emMovimento = movendo;
    pedido ||= requestAnimationFrame(() => { pedido = 0; if (!el.isConnected) return; desenhar(emMovimento); if (emMovimento && dedo) descanso = setTimeout(() => atualizar(), 180); });
  }
  const botao = (id) => el.querySelectorAll('[data-angulo]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.angulo === id)));
  // A vista parceira recebe a câmera sem retransmitir o movimento.
  function orientar(g, a, movendo) {
    cancelAnimationFrame(viagem);
    giro = g; altura = a;
    atualizar(movendo);
  }
  function girar(g, a, id = '', ms = 420) {
    cancelAnimationFrame(viagem); botao(id);
    const g0 = giro, a0 = altura, dg = ((g - g0 + 540) % 360) - 180, inicio = performance.now();
    if (reduzido()) { giro = g; altura = a; mescla = null; atualizar(); aoGirar?.(giro, altura, false); return; }
    const passo = (agora) => {
      const t = limite((agora - inicio) / ms, 0, 1), u = t*t*t*(10 + t*(6*t - 15));
      giro = g0 + dg * u; altura = a0 + (a - a0) * u;
      if (mescla) mescla = t < 1 ? { ...mescla, u } : null;
      atualizar(t < 1); aoGirar?.(giro, altura, t < 1);
      if (t < 1) viagem = requestAnimationFrame(passo);
    };
    viagem = requestAnimationFrame(passo);
  }
  el.querySelectorAll('[data-angulo]').forEach((b) => { b.onclick = () => { const [g, a] = ANGULOS.find(([id]) => id === b.dataset.angulo)[2] ?? inicial; girar(g, a, b.dataset.angulo); }; });
  // No toque, o dedo na horizontal gira e na vertical continua rolando a página.
  let dedo = null, girou = false;
  palco.onpointerdown = (e) => { girou = false; if (e.button || e.target.closest('button')) return; cancelAnimationFrame(viagem); if (mescla) { mescla = null; atualizar(); } dedo = [e.pointerId, e.clientX, e.clientY]; };
  palco.onpointermove = (e) => {
    if (dedo?.[0] !== e.pointerId) return;
    if (!palco.hasPointerCapture(e.pointerId)) { if (Math.abs(e.clientX - dedo[1]) + Math.abs(e.clientY - dedo[2]) < 4) return; palco.setPointerCapture(e.pointerId); }
    girou = true;
    giro -= sentido() * (e.clientX - dedo[1]) * 0.55;
    if (e.pointerType !== 'touch') altura = limite(altura + (e.clientY - dedo[2]) * 0.4, 0, 88);
    dedo = [e.pointerId, e.clientX, e.clientY];
    botao(''); atualizar(true); aoGirar?.(giro, altura, true);
  };
  palco.onpointerup = palco.onpointercancel = () => { if (dedo && emMovimento) { atualizar(); aoGirar?.(giro, altura, false); } dedo = null; };
  // O número tem 28 px, e dois podem estar a 30: aumentar encavalaria. Tocar perto vale para o mais próximo.
  palco.onclick = (e) => {
    if (!aoTocar || girou || e.target.closest('button')) return;
    const perto = [...marcas.querySelectorAll('button')].map((b) => { const r = b.getBoundingClientRect(); return [Math.hypot(r.x + r.width / 2 - e.clientX, r.y + r.height / 2 - e.clientY), b]; }).sort((a, b) => a[0] - b[0])[0];
    if (perto?.[0] <= ALCANCE) perto[1].click();
  };
  palco.onkeydown = (e) => {
    const passo = { ArrowLeft: [-15, 0], ArrowRight: [15, 0], ArrowUp: [0, 10], ArrowDown: [0, -10] }[e.key];
    if (!passo || e.target !== palco) return;
    e.preventDefault();
    girar(giro + sentido() * passo[0], limite(altura + passo[1], 0, 88));
  };
  function marcar(lista = marcados, qual = escolhido) {
    marcados = lista; escolhido = qual;
    marcas.innerHTML = lista.map((c, i) => { const eu = c.ponto.startsWith('voce'); return aoTocar ? `<button type="button" class="${eu ? 'eu' : 'par'}${i === qual ? ' escolhido' : ''}${c.classe ? ' ' + c.classe : ''}" data-marca="${i}" aria-label="Ponto ${i + 1}">${i + 1}</button>` : `<span class="${eu ? 'eu' : 'par'}${i === qual ? ' escolhido' : ''}" aria-hidden="true">${i + 1}</span>`; }).join('');
    marcas.querySelectorAll('button').forEach((b) => { b.onclick = () => aoTocar(+b.dataset.marca); });
    atualizar();
  }
  let observador;
  if ('ResizeObserver' in globalThis) {
    let larguraAnterior;
    observador = new ResizeObserver(([entrada]) => {
      const largura = entrada.contentRect.width;
      if (larguraAnterior !== undefined && largura !== larguraAnterior) atualizar(emMovimento);
      larguraAnterior = largura;
    });
    observador.observe(palco);
  }
  iniciarVolume();
  marcar(contatos);
  return {
    marcar, girar, orientar,
    encerrar() {
      observador?.disconnect();
      cancelAnimationFrame(viagem);
      cancelAnimationFrame(pedido);
      clearTimeout(descanso);
      cancelarVolume(canvas);
    },
    cena(novas, nova, { suave = true, ms = 900 } = {}) {
      mescla = suave ? { poses, u: 0 } : null; poses = novas; inicial = nova;
      if (suave) girar(nova[0], nova[1], 'melhor', ms); else { cancelAnimationFrame(viagem); [giro, altura] = nova; botao('melhor'); atualizar(); }
    },
    mostrar(nova, { destaque: d = [], seta: s = null, movendo = false, apoio = null, seguir = null } = {}) { alvo = seguir; base = apoio; atual = nova; destaque = d; rumo = s; atualizar(movendo); },
  };
}

/** A parte que mais andou entre dois quadros, entre as destacadas: vira a seta do movimento. */
export function maiorCaminho(antes, depois, destaque = []) {
  if (!antes) return null;
  const a = esqueleto(antes), b = esqueleto(depois);
  const onde = (e, id) => { const [q, parte] = id.split('.'), c = q === 'voce' ? e.azul : e.laranja; return parte === 'tronco' ? [c.quadril, c.ombro] : e.membros.find((m) => m.id === id).pontos.slice(1).reverse(); };
  let melhor = null, maior = 38;
  for (const id of destaque) { const x = onde(a, id), y = onde(b, id); x.forEach((p, i) => { const d = Math.hypot(...p.map((v, k) => v - y[i][k])); if (d > maior) { maior = d; melhor = [p, y[i]]; } }); }
  return melhor;
}
