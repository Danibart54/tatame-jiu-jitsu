// Peças de tela do Prato. Escapar texto é regra: nada que venha de fora ou de você entra no HTML sem esc().
const MAPA = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => MAPA[c]);
export const n0 = (x) => Math.round(x || 0).toLocaleString('pt-BR');
export const n1 = (x) => (Math.round((x || 0) * 10) / 10).toLocaleString('pt-BR');
/** "82,4" e "82.4" → 82.4 */
export const lerNumero = (s) => { const v = parseFloat(String(s ?? '').trim().replace(/\.(?=\d{3}\b)/g, '').replace(',', '.')); return Number.isFinite(v) ? v : 0; };

const ic = (d) => `<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
export const ICONES = {
  hoje: ic('M3 11 12 3l9 8M5 10v11h5v-7h4v7h5V10'), conversa: ic('M4 5h16v11h-9l-5 4v-4H4zM8 9h8M8 12.500h5'), plano: ic('M6 5H5v16h14V5h-1M9 3h6v4H9zM8.500 12h7M8.500 16h5'), corpo: ic('M12 3a2 2 0 1 0 .01 0M4 11l8-1.500 8 1.500M12 9.500V15M12 15l-5 6M12 15l5 6'),
  evolucao: ic('M3 20h18M4 15l5-5 4 3 7-8M15 5h5v5'), mais: ic('M12 5v14M5 12h14'), x: ic('M6 6l12 12M18 6L6 18'), camera: ic('M4 8h4l2-3h4l2 3h4v11H4zM12 10a3 3 0 1 0 .01 0'), enviar: ic('M4 12l16-8-6 16-3-7z'), lapis: ic('M4 20l1-5L16 4l4 4L9 19z'), lixo: ic('M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13'),
  agua: ic('M12 3q7 8 7 12a7 7 0 0 1-14 0q0-4 7-12z'), seta: ic('M9 6l6 6-6 6'), voltar: ic('M15 6l-6 6 6 6'), trocar: ic('M4 8h13l-3-3M20 16H7l3 3'), check: ic('M5 12.500l4.500 4.500L19 7.500'), busca: ic('M10.500 4a6.500 6.500 0 1 0 .01 0M15.500 15.500L21 21'), codigo: ic('M4 5v14M8 5v14M11 5v14M15 5v14M20 5v14'), balanca: ic('M4 5h16v15H4zM8 9q4-3 8 0l-3 3h-2z'), compras: ic('M3 4h3l2 11h10l2-8H7M9 19.500v.01M17 19.500v.01'), alerta: ic('M12 4L2.500 20h19zM12 10v5M12 17.500v.01'), pessoa: ic('M12 4a4 4 0 1 0 .01 0M4 21q1-7 8-7t8 7'),
};

export function toast(texto, acao) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = texto;
  if (acao) {
    const b = Object.assign(document.createElement('button'), { type: 'button', className: 'toast-acao', textContent: acao.texto });
    b.onclick = () => { el.remove(); acao.fazer(); };
    el.append(' ', b);
  }
  document.getElementById('toasts').append(el);
  setTimeout(() => el.remove(), acao ? 7000 : 4000);
}

let abertura = 0;
export function abrirFolha(titulo, html, aoFechar) {
  const f = document.getElementById('folha'), minha = ++abertura;
  f.onclose = null;
  if (f.open) f.close();
  f.innerHTML = `<div class="folha-topo"><h2 id="folha-titulo">${esc(titulo)}</h2><button type="button" class="icone-botao" data-fechar aria-label="Fechar">${ICONES.x}</button></div><div class="folha-conteudo">${html}</div>`;
  f.querySelector('[data-fechar]').onclick = () => f.close();
  f.onclose = () => { if (minha === abertura && !f.open) { f.onclose = null; f.innerHTML = ''; f.removeAttribute('aria-labelledby'); aoFechar?.(); } };
  f.onclick = (e) => { if (e.target === f) f.close(); };
  f.setAttribute('aria-labelledby', 'folha-titulo');
  f.showModal();
  return f.querySelector('.folha-conteudo');
}
export const fecharFolha = () => document.getElementById('folha').close();
/** Pergunta de sim ou não na folha do app. */
export const confirmar = (titulo, texto, sim) => new Promise((ok) => {
  let r = false;
  const c = abrirFolha(titulo, `<p>${esc(texto)}</p><div class="linha"><button type="button" class="botao" data-sim>${esc(sim)}</button><button type="button" class="botao discreto" data-nao>Cancelar</button></div>`, () => ok(r));
  c.querySelector('[data-sim]').onclick = () => { r = true; fecharFolha(); };
  c.querySelector('[data-nao]').onclick = fecharFolha;
});

export function baixar(nome, conteudo, tipo = 'application/json') {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo })), a = Object.assign(document.createElement('a'), { href: url, download: nome });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
/** Abre a câmera ou a galeria e devolve o arquivo (ou null). */
export const escolherFoto = () => new Promise((ok) => {
  const i = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*' });
  i.onchange = () => ok(i.files[0] ?? null);
  i.oncancel = () => ok(null);
  i.click();
});

// ---------- metas do dia ----------
export const MACROS = [['p', 'Proteína'], ['c', 'Carboidrato'], ['g', 'Gordura']];
/** Barra de um nutriente: valor, meta e o que falta, sempre em texto. */
export function barraMacro(k, nome, tem, meta) {
  const f = meta ? tem / meta : 0;
  return `<div class="macro" data-k="${k}"><div class="macro-nomes"><span>${nome}</span><span><strong>${n0(tem)}</strong>${meta ? ` / ${n0(meta)} g` : ' g'}</span></div><span class="trilho" aria-hidden="true"><i style="width:${Math.min(100, f * 100).toFixed(1)}%"></i></span></div>`;
}
const ponto = (r, g) => { const a = (g - 90) * Math.PI / 180; return `${(120 + r * Math.cos(a)).toFixed(1)} ${(120 + r * Math.sin(a)).toFixed(1)}`; };
/** Fatia de uma rosca, de `r0` até `r1`, entre dois ângulos. */
const fatia = (r0, r1, a, b) => `M${ponto(r0, a)}L${ponto(r1, a)}A${r1} ${r1} 0 0 1 ${ponto(r1, b)}L${ponto(r0, b)}A${r0} ${r0} 0 0 0 ${ponto(r0, a)}Z`;
/**
 * O prato do dia, visto de cima. A borda conta as calorias; cada terço enche do meio para fora com um nutriente
 * (a área pintada é proporcional). O número do meio diz o que falta ou o que passou.
 */
export function prato(tem, metas) {
  const f = Math.min(1, tem.kcal / metas.kcal), r = 107, c = 2 * Math.PI * r, passou = tem.kcal > metas.kcal * 1.05, r0 = 45, r1 = 90;
  const setores = ['p', 'c', 'g'].map((k, i) => { const x = Math.min(1, tem[k] / metas[k] || 0), a = i * 120 + 1.5, b = (i + 1) * 120 - 1.5; return `<path class="vaga" data-k="${k}" d="${fatia(r0, r1, a, b)}"/>${x > 0.02 ? `<path data-k="${k}" d="${fatia(r0, Math.sqrt(r0 ** 2 + x * (r1 ** 2 - r0 ** 2)), a, b)}"/>` : ''}`; }).join('');
  return `<svg class="prato${passou ? ' passou' : ''}" viewBox="0 0 240 240" role="img" aria-label="Prato do dia: ${n0(tem.kcal)} de ${n0(metas.kcal)} quilocalorias"><circle class="louca" cx="120" cy="120" r="118"/><circle class="borda" cx="120" cy="120" r="${r}"/>${f > 0.005 ? `<circle class="cheio" cx="120" cy="120" r="${r}" stroke-dasharray="${(c * f).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 120 120)"/>` : ''}<circle class="vinco" cx="120" cy="120" r="96"/>${setores}<text x="120" y="126" class="prato-num">${n0(Math.abs(metas.kcal - tem.kcal))}</text><text x="120" y="143" class="prato-rot">${tem.kcal > metas.kcal ? 'kcal acima' : 'kcal faltam'}</text></svg>`;
}

// ---------- gráficos ----------
// Medidas pensadas para a largura do celular: a letra do eixo sai com perto de 12 px na tela.
const L = 360, A = 200, M = { e: 42, d: 10, t: 12, b: 24 };
const bonito = (x) => { const p = 10 ** Math.floor(Math.log10(x || 1)), n = x / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; };
/**
 * Um gráfico, uma escala. cfg = { titulo, coluna, rotulos, valores, linha?, meta?, nomeMeta?, tipo: 'barra' | 'pontos', formato, zero }.
 * `linha` é a média que acompanha os pontos. A tabela embaixo traz os mesmos números.
 */
export function grafico(el, cfg) {
  const { rotulos, valores, linha, meta, tipo, formato, titulo, coluna } = cfg, todos = [...valores, ...(linha ?? []), ...(meta ? [meta] : [])].filter((v) => v != null);
  if (!valores.some((v) => v != null)) { el.innerHTML = `<p class="vazio">${esc(cfg.vazio ?? 'Ainda sem dados.')}</p>`; return; }
  let min = cfg.zero ? 0 : Math.min(...todos), max = Math.max(...todos);
  if (max - min < 1) { max += 1; if (!cfg.zero) min -= 1; }
  const passo = bonito((max - min) / 4);
  min = Math.floor(min / passo) * passo; max = Math.ceil(max / passo) * passo;
  const n = valores.length, larg = L - M.e - M.d, alt = A - M.t - M.b, x = (i) => M.e + (tipo === 'barra' ? (i + 0.5) * larg / n : n === 1 ? larg / 2 : i * larg / (n - 1)), y = (v) => M.t + alt - (v - min) / (max - min) * alt;
  let grade = '';
  for (let v = min; v <= max + passo / 9; v += passo) grade += `<line class="grade-linha" x1="${M.e}" x2="${L - M.d}" y1="${y(v)}" y2="${y(v)}"/><text x="${M.e - 6}" y="${y(v) + 4}" text-anchor="end">${esc((max >= 100 ? n0 : n1)(v))}</text>`;
  const cada = Math.ceil(n / 4), eixo = rotulos.map((r, i) => (i % cada === 0 ? `<text x="${x(i)}" y="${A - 8}" text-anchor="middle">${esc(r)}</text>` : '')).join('');
  let marcas = '';
  if (tipo === 'barra') {
    const w = Math.min(24, larg / n * 0.7);
    marcas = valores.map((v, i) => { if (!v) return ''; const h = M.t + alt - y(v), r = Math.min(4, h, w / 2), a = x(i) - w / 2; return `<path class="barra-serie" d="M${a},${M.t + alt}V${y(v) + r}Q${a},${y(v)} ${a + r},${y(v)}H${a + w - r}Q${a + w},${y(v)} ${a + w},${y(v) + r}V${M.t + alt}Z"/>`; }).join('');
  } else {
    marcas = valores.map((v, i) => (v == null ? '' : `<circle class="${linha ? 'ponto-fraco' : 'ponto'}" cx="${x(i)}" cy="${y(v)}" r="${linha ? 2.5 : 4}"/>`)).join('');
    const seg = linha ?? valores;
    let d = '';
    seg.forEach((v, i) => { if (v != null) d += `${d ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`; });
    marcas = `<path class="linha-serie" d="${d}"/>${marcas}`;
  }
  const alvo = meta ? `<line class="linha-meta" x1="${M.e}" x2="${L - M.d}" y1="${y(meta)}" y2="${y(meta)}"/>` : '';
  const legenda = [linha ? `<span><i class="lg-ponto"></i>${esc(cfg.nomePonto ?? 'Medida')}</span><span><i class="lg-linha"></i>${esc(cfg.nomeLinha ?? 'Tendência')}</span>` : '', meta ? `<span><i class="lg-meta"></i>${esc(cfg.nomeMeta ?? 'Meta')}: ${esc(formato(meta))}</span>` : ''].join('');
  el.innerHTML = `${legenda ? `<p class="legenda">${legenda}</p>` : ''}<div class="grafico"><svg viewBox="0 0 ${L} ${A}" role="img" aria-label="${esc(titulo)}"><g class="eixo">${grade}${eixo}</g>${marcas}${alvo}${valores.map((_, i) => `<rect class="alvo" data-i="${i}" x="${Math.max(M.e, x(i) - larg / n / 2)}" y="${M.t}" width="${larg / n}" height="${alt}"/>`).join('')}</svg><div class="dica" hidden></div></div>
    <details><summary class="pequeno">Ver os números</summary><table class="tabela-dados"><thead><tr><th>Data</th><th>${esc(coluna)}</th>${linha ? '<th>Tendência</th>' : ''}</tr></thead><tbody>${rotulos.map((r, i) => (valores[i] == null ? '' : `<tr><td>${esc(r)}</td><td>${esc(formato(valores[i]))}</td>${linha ? `<td>${esc(formato(linha[i]))}</td>` : ''}</tr>`)).join('')}</tbody></table></details>`;
  const svg = el.querySelector('svg'), dica = el.querySelector('.dica');
  svg.querySelectorAll('.alvo').forEach((r) => ['pointerenter', 'pointerdown'].forEach((ev) => r.addEventListener(ev, () => {
    const i = +r.dataset.i, v = valores[i], k = svg.getBoundingClientRect().width / L;
    dica.hidden = false;
    dica.textContent = `${rotulos[i]}: ${v == null ? 'sem registro' : formato(v)}${linha?.[i] != null ? ` · tendência ${formato(linha[i])}` : ''}`;
    dica.style.left = `${Math.min(Math.max(x(i), 90), L - 90) * k}px`;
    dica.style.top = `${(v == null ? M.t + alt / 2 : y(v)) * k}px`;
  })));
  svg.addEventListener('pointerleave', () => { dica.hidden = true; });
}
