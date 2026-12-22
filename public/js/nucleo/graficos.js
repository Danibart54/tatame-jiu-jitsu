// Gráficos SVG simples, uma série por gráfico (sem legenda), com dica ao passar
// o dedo/mouse e tabela de dados acessível logo abaixo.
import { esc } from './ui.js';

const L = 600, A = 220, M = { e: 40, d: 12, t: 14, b: 28 };

function escala(valores, fixoMax) {
  const max = fixoMax ?? Math.max(1, ...valores.filter((v) => v != null));
  const passo = niceStep(max / 4);
  const topo = fixoMax ?? Math.ceil(max / passo) * passo;
  const marcas = [];
  for (let v = 0; v <= topo + 1e-9; v += passo) marcas.push(+v.toFixed(4));
  return { topo, marcas };
}
function niceStep(x) {
  const p = 10 ** Math.floor(Math.log10(x || 1));
  const n = x / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

/**
 * @param {HTMLElement} el
 * @param {{rotulos:string[], valores:(number|null)[], tipo:'linha'|'barra', formato:(v)=>string, max?:number, titulo:string, colunaValor:string}} cfg
 */
export function desenharGrafico(el, cfg) {
  const { rotulos, valores, tipo, formato, titulo, colunaValor } = cfg;
  const temDados = valores.some((v) => v != null && v !== 0) || (tipo === 'linha' && valores.some((v) => v != null));
  if (!temDados) {
    el.innerHTML = `<p class="vazio">Ainda sem dados para “${esc(titulo)}”.</p>`;
    return;
  }
  const { topo, marcas } = escala(valores, cfg.max);
  const n = valores.length;
  const larg = L - M.e - M.d, alt = A - M.t - M.b;
  const x = (i) => M.e + (tipo === 'barra' ? (i + 0.5) * (larg / n) : n === 1 ? larg / 2 : (i * larg) / (n - 1));
  const y = (v) => M.t + alt - (v / topo) * alt;

  const grade = marcas.map((m) => `<line class="grade-linha" x1="${M.e}" x2="${L - M.d}" y1="${y(m)}" y2="${y(m)}"/><text x="${M.e - 6}" y="${y(m) + 4}" text-anchor="end">${esc(formato(m))}</text>`).join('');
  const passoRot = Math.ceil(n / 6);
  const eixoX = rotulos.map((r, i) => (i % passoRot === 0 || i === n - 1 ? `<text x="${x(i)}" y="${A - 8}" text-anchor="middle">${esc(r)}</text>` : '')).join('');

  let marcasSerie = '';
  if (tipo === 'linha') {
    const pts = valores.map((v, i) => (v == null ? null : [x(i), y(v)]));
    let d = '', novo = true;
    pts.forEach((p) => { if (!p) { novo = true; return; } d += `${novo ? 'M' : 'L'}${p[0].toFixed(1)},${p[1].toFixed(1)}`; novo = false; });
    marcasSerie = `<path class="linha-serie" d="${d}"/>` + pts.map((p) => (p ? `<circle class="ponto" cx="${p[0]}" cy="${p[1]}" r="4.5"/>` : '')).join('');
  } else {
    const bw = Math.min(28, (larg / n) * 0.6);
    marcasSerie = valores.map((v, i) => {
      if (!v) return '';
      const h = alt - (y(v) - M.t), x0 = x(i) - bw / 2, y0 = y(v), r = Math.min(4, h);
      // topo arredondado (4px), base reta no eixo
      return `<path class="barra-serie" d="M${x0},${M.t + alt}V${y0 + r}Q${x0},${y0} ${x0 + r},${y0}H${x0 + bw - r}Q${x0 + bw},${y0} ${x0 + bw},${y0 + r}V${M.t + alt}Z"/>`;
    }).join('');
  }
  const alvos = valores.map((_, i) => {
    const w = larg / n;
    const x0 = tipo === 'barra' ? M.e + i * w : x(i) - (n > 1 ? larg / (n - 1) / 2 : larg / 2);
    return `<rect class="alvo" data-i="${i}" x="${Math.max(M.e, x0)}" y="${M.t}" width="${tipo === 'barra' ? w : n > 1 ? larg / (n - 1) : larg}" height="${alt}"/>`;
  }).join('');

  el.innerHTML = `
    <div class="grafico">
      <svg viewBox="0 0 ${L} ${A}" role="img" aria-label="${esc(titulo)}">
        <g class="eixo">${grade}${eixoX}</g>
        <line class="cruz" data-cruz x1="0" x2="0" y1="${M.t}" y2="${M.t + alt}" visibility="hidden"/>
        ${marcasSerie}
        <g>${alvos}</g>
      </svg>
      <div class="dica" data-dica hidden></div>
    </div>
    <details><summary class="sutil pequeno" style="min-height:44px;display:flex;align-items:center;cursor:pointer">Ver tabela de dados</summary>
      <table class="tabela-dados"><thead><tr><th>Período</th><th>${esc(colunaValor)}</th></tr></thead>
      <tbody>${rotulos.map((r, i) => `<tr><td>${esc(r)}</td><td>${valores[i] == null ? '—' : esc(formato(valores[i]))}</td></tr>`).join('')}</tbody></table>
    </details>`;

  const svg = el.querySelector('svg');
  const dica = el.querySelector('[data-dica]');
  const cruz = el.querySelector('[data-cruz]');
  const mostrar = (i) => {
    const v = valores[i];
    const caixa = svg.getBoundingClientRect();
    const k = caixa.width / L;
    dica.hidden = false;
    dica.textContent = `${rotulos[i]}: ${v == null ? 'sem dados' : formato(v)}`;
    dica.style.left = `${x(i) * k}px`;
    dica.style.top = `${(v == null ? M.t + alt / 2 : y(v)) * k}px`;
    if (tipo === 'linha') { cruz.setAttribute('x1', x(i)); cruz.setAttribute('x2', x(i)); cruz.setAttribute('visibility', 'visible'); }
  };
  const esconder = () => { dica.hidden = true; cruz.setAttribute('visibility', 'hidden'); };
  svg.querySelectorAll('.alvo').forEach((r) => {
    r.addEventListener('pointerenter', () => mostrar(Number(r.dataset.i)));
    r.addEventListener('pointerdown', () => mostrar(Number(r.dataset.i)));
  });
  svg.addEventListener('pointerleave', esconder);
}
