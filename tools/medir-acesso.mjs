// Mede o app para quem usa leitor de tela, teclado, letra grande ou precisa de contraste. Passa por todas as telas dos três apps nos dois temas.
// Uso: node tools/medir-acesso.mjs [--json]   (precisa de Chrome ou Edge). Falha se achar algo.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { abrirNavegador, rotas } from './navegador.mjs';

/* Roda dentro da página: devolve [{ tipo, onde }]. */
const naPagina = function () {
  const achados = [], ver = (tipo, e, extra = '') => achados.push({ tipo, onde: `${e.tagName.toLowerCase()}${e.className && typeof e.className === 'string' ? `.${e.className.trim().split(/\s+/).join('.')}` : ''}${extra}` });
  const visivel = (e) => { const b = e.getBoundingClientRect(), s = getComputedStyle(e); return b.width > 1 && b.height > 1 && s.visibility !== 'hidden' && !e.closest('[aria-hidden="true"]') && e.checkVisibility({ opacityProperty: true }); };
  const nome = (e) => (e.getAttribute('aria-label') ?? '').trim() || (e.getAttribute('aria-labelledby') ?? '').split(' ').map((i) => document.getElementById(i)?.textContent ?? '').join(' ').trim() || [...(e.labels ?? [])].map((l) => l.textContent).join(' ').trim() || e.textContent.trim() || e.title || e.placeholder || e.querySelector('img[alt]:not([alt=""]), svg[aria-label], [role=img][aria-label]')?.getAttribute('aria-label') || e.querySelector('img')?.alt || '';
  // 1. Tudo que se toca precisa de nome para o leitor de tela.
  for (const e of document.querySelectorAll('header button, header a, nav a, main button, main a, main input:not([type=hidden]), main select, main textarea, main summary, main [role=button], main [role=slider]')) if (visivel(e) && !nome(e)) ver('sem nome para o leitor de tela', e);
  for (const e of document.querySelectorAll('main img:not([alt]), main [role=img]:not([aria-label]):not([aria-labelledby])')) if (visivel(e)) ver('imagem sem descrição', e);
  // 2. Referência a id que não existe, id repetido.
  for (const at of ['aria-labelledby', 'aria-describedby', 'aria-controls', 'for']) for (const e of document.querySelectorAll(`[${at}]`)) for (const i of e.getAttribute(at).split(' ')) if (i && !document.getElementById(i) && at !== 'aria-controls') ver(`${at} aponta para id que não existe`, e, ` → ${i}`);
  const ids = [...document.querySelectorAll('[id]')].map((e) => e.id); for (const i of new Set(ids.filter((x, k) => ids.indexOf(x) !== k))) ver('id repetido', document.getElementById(i), ` #${i}`);
  // 3. Títulos em ordem: quem usa leitor navega por eles.
  let antes = 1; for (const h of document.querySelectorAll('main h1, main h2, main h3, main h4, main h5')) { if (!h.checkVisibility()) continue; const n = +h.tagName[1]; if (n > antes + 1) ver(`título pula de h${antes} para h${n}`, h, ` “${h.textContent.trim().slice(0, 30)}”`); antes = n; }
  // 4. Contraste do texto com o fundo que está mesmo atrás dele.
  const tela = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const cor = (c) => { tela.clearRect(0, 0, 1, 1); tela.fillStyle = '#000'; tela.fillStyle = c; tela.fillRect(0, 0, 1, 1); const [r, g, b, a] = tela.getImageData(0, 0, 1, 1).data; return [r, g, b, a / 255]; };
  const sobre = (c, f) => c.slice(0, 3).map((v, i) => v * c[3] + f[i] * (1 - c[3]));
  const luz = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const fundo = (e) => { const camadas = []; for (let p = e; p; p = p.parentElement) { const s = getComputedStyle(p); if (s.backgroundImage !== 'none') return null; const c = cor(s.backgroundColor); if (c[3] > 0) { camadas.push(c); if (c[3] > 0.99) break; } } return camadas.reverse().reduce((f, c) => sobre(c, f), [255, 255, 255]); };
  const vistos = new Set(), anda = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (anda.nextNode()) {
    const e = anda.currentNode.parentElement; if (!anda.currentNode.data.trim() || !e || /^(SCRIPT|STYLE|NOSCRIPT|TEXT)$/i.test(e.tagName) || e.closest('svg') || !visivel(e) || e.closest(':disabled, .visual-oculto')) continue;
    const s = getComputedStyle(e), f = fundo(e); if (!f) continue;
    let opaco = 1; for (let p = e; p; p = p.parentElement) opaco *= +getComputedStyle(p).opacity;
    const c = cor(s.color); c[3] *= opaco; const [a, b] = [luz(sobre(c, f)), luz(f)].sort((x, y) => y - x), razao = (a + 0.05) / (b + 0.05), px = parseFloat(s.fontSize), grande = px >= 24 || (px >= 18.66 && +s.fontWeight >= 700);
    const chave = `${e.className}|${s.color}|${f}`; if (razao < (grande ? 3 : 4.5) && !vistos.has(chave)) { vistos.add(chave); ver(`contraste ${razao.toFixed(2)}`, e); }
  }
  // 5. Com o teclado, dá para ver onde está o foco.
  const estilos = new Set(), uma = (e) => { const s = getComputedStyle(e); return [s.outlineStyle === 'none' || s.outlineWidth === '0px' ? '' : s.outlineColor, s.boxShadow, s.borderColor, s.backgroundColor].join('|'); }, marca = (e) => uma(e) + (e.matches('input') ? uma(e.parentElement) : ''); // o campo pode mostrar o foco na moldura dele
  for (const e of document.querySelectorAll('header button, header a, nav a, main button, main a, main input:not([type=hidden]), main select, main textarea, main summary, main [tabindex="0"]')) {
    if (!visivel(e) || e.disabled || estilos.has(e.tagName + e.className)) continue; estilos.add(e.tagName + e.className);
    document.activeElement?.blur(); const sem = marca(e); e.focus({ preventScroll: true }); if (document.activeElement === e && marca(e) === sem) ver('foco do teclado não aparece', e);
  }
  document.activeElement?.blur();
  return achados;
};
/* A página cabe em 320 px, o que equivale a zoom de 400% no computador e letra grande no celular? */
const SOBRA = `(()=>{const L=document.documentElement.clientWidth,rola=e=>{for(let p=e.parentElement;p&&p!==document.body;p=p.parentElement)if(/auto|scroll|hidden|clip/.test(getComputedStyle(p).overflowX))return true;return false};const r=[...document.querySelectorAll('header *, main *, nav *')].map(e=>[e,e.getBoundingClientRect()]).filter(([e,b])=>b.width>1&&b.height>1&&b.right>L+1&&!rola(e)).sort((a,b)=>b[1].right-a[1].right)[0];return r?(r[0].className||r[0].tagName)+' passa '+Math.round(r[1].right-L)+' px':''})()`;

/** As telas do Prato e da Jornada, lidas do `TELAS` de cada main.tsx: tela nova entra na medição sozinha. */
export const telasDe = (app) => [...readFileSync(new URL(`../${app}/src/main.tsx`, import.meta.url), 'utf8').match(/^const TELAS\b.*$/m)[0].split('= {')[1].matchAll(/(\w+): \[/g)].map((m) => m[1]);
/** Perfil e medida de mentira: sem eles, plano e evolução mostrariam só o convite. */
const SEMENTE = `(()=>{const q=new Date().toISOString(),d=new Date().toLocaleDateString('sv');localStorage.setItem('prato.dados.v1',JSON.stringify({versao:1,atualizadoEm:q,perfil:{sexo:'h',nascimento:'1995-05-10',altura:178,objetivo:'perder',ritmo:'normal',rotina:'sentado',treinosSemana:3,minutosTreino:60,metaPeso:78,refeicoesDia:4,editadoEm:q},medidas:{m1:{data:d,peso:85,gordura:22,editadoEm:q}}}))})()`;

export async function medirAcesso() {
  const n = await abrirNavegador({ escala: 1 }), achados = new Map(), telas = rotas();
  const anotar = (rota, tema, l) => { for (const a of l) { const k = `${a.tipo} · ${a.onde}`, v = achados.get(k) ?? { ...a, telas: new Set(), temas: new Set() }; v.telas.add(rota); v.temas.add(tema); achados.set(k, v); } };
  try {
    await n.enviar('Page.navigate', { url: `${n.origem}/` }); await n.ate(`document.querySelector('main h2')`);
    const tema = (value) => n.enviar('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value }, { name: 'prefers-reduced-motion', value: 'reduce' }] });
    const largura = (width) => n.enviar('Emulation.setDeviceMetricsOverride', { width, height: 664, deviceScaleFactor: 1, mobile: true });
    await tema('light');
    // Uma tecla antes: o navegador só mostra o foco para quem está no teclado.
    for (const type of ['keyDown', 'keyUp']) await n.enviar('Input.dispatchKeyEvent', { type, key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
    const medir = async (rota, hash) => {
      await n.js(`(async()=>{location.hash=${JSON.stringify(hash)};await new Promise(z=>setTimeout(z,380))})()`);
      anotar(rota, 'claro', await n.js(`(${naPagina})()`));
      await tema('dark'); anotar(rota, 'escuro', await n.js(`(${naPagina})()`));
      await largura(320); const s = await n.js(`(async()=>{await new Promise(z=>setTimeout(z,60));return ${SOBRA}})()`); if (s) anotar(rota, '320 px', [{ tipo: 'não cabe em 320 px', onde: s }]);
      await largura(390); await tema('light');
    };
    for (const rota of telas) await medir(rota, rota);
    await n.js(SEMENTE);
    for (const app of ['prato', 'jornada']) {
      await n.enviar('Page.navigate', { url: `${n.origem}/${app}/` });
      // Na primeira vez, o app instala o próprio pacote e recarrega: medir no meio disso derruba a página.
      await new Promise((z) => setTimeout(z, 2500));
      if (!await n.ate(`document.querySelector('main h2') && /${app}/.test(location.pathname)`)) throw new Error(`${app} não abriu`);
      for (const type of ['keyDown', 'keyUp']) await n.enviar('Input.dispatchKeyEvent', { type, key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
      for (const t of telasDe(app)) { telas.push(`${app}/${t}`); await medir(`${app}/${t}`, `#/${t}`); }
    }
    return { telas: telas.length, achados: [...achados.values()].map((a) => ({ ...a, telas: [...a.telas], temas: [...a.temas] })) };
  } finally { await n.fechar(); }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const r = await medirAcesso();
  if (process.argv.includes('--json')) console.log(JSON.stringify(r, null, 1));
  else { for (const a of r.achados) console.log(`${a.tipo} · ${a.onde} · ${a.temas.join(' e ')} · ${a.telas.slice(0, 3).join(' ')}${a.telas.length > 3 ? ` +${a.telas.length - 3}` : ''}`); console.log(`${r.telas} telas, dois temas · ${r.achados.length} achado(s).`); }
  if (r.achados.length) process.exitCode = 1;
}
