// Fotografa as telas do app para conferir o visual, com um aluno de exemplo e sem rede externa.
// Uso: node tools/fotografar.mjs . <pasta-de-saida> <claro|escuro> <largura> [rota,rota!seletor>>seletor] [--folhas N] [--alto H]
// "!" clica no seletor depois de abrir a rota. As fotos podem mostrar perguntas do quiz: não vão para o dono nem para o git.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, normalize, sep } from 'node:path';
const [repo, saida, tema, larg, filtro] = process.argv.slice(2);
const op = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? Number(process.argv[i + 1]) : d; };
const largura = Number(larg), cel = largura < 600, colunas = op('--folhas', cel ? 5 : 2), alto = op('--alto', cel ? 1700 : 1500);
const publico = join(repo, 'public'); mkdirSync(saida, { recursive: true });
const app = readFileSync(join(publico, 'js/app.js'), 'utf8');
const nomes = [...app.match(/const telas = \{([\s\S]*?)\n {2}\};/)[1].matchAll(/^ {4}([a-z]+): \(\) =>/gm)].map((m) => m[1]);
const base = JSON.parse(readFileSync(join(publico, 'data/tecnicas.json'))), trilhas = JSON.parse(readFileSync(join(publico, 'data/trilhas.json'))), pos = JSON.parse(readFileSync(join(publico, 'data/posicoes.json')));
const P = { trilha: trilhas.sequencia[0].id, tecnica: 'S01', guia: base.guias[0]?.id, posicao: pos.posicoes[0].id, sinta: 'S01', filmar: 'S01' };
let rotas = [...nomes.map((n) => n + (P[n] ? '/' + P[n] : '')), 'planejamento/exame'];
if (filtro && !filtro.startsWith('--')) rotas = filtro.split(',').map((r) => r + (P[r] ? '/' + P[r] : ''));
// aluno de exemplo: a massa de teste do projeto, com as datas trazidas até ontem
const bruto = JSON.parse(readFileSync(join(repo, 'tools/fixtures/estado-v1-exemplo.json'))); let est = bruto.estado ?? bruto;
const dias = Math.round((Date.now() - Date.parse('2026-12-14T12:00:00Z')) / 864e5) - 1;
est = JSON.parse(JSON.stringify(est).replace(/(\d{4}-\d{2}-\d{2})(?=["T])/g, (d) => new Date(Date.parse(d + 'T12:00:00Z') + dias * 864e5).toISOString().slice(0, 10)).replace(/"ts":(\d+)/g, (_, n) => '"ts":' + (Number(n) + dias * 864e5)));
est.config.tema = tema;
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const srv = createServer((q, r) => { const c = normalize(join(publico, decodeURIComponent(new URL(q.url, 'http://x').pathname))); const a = c.endsWith(sep) ? join(c, 'index.html') : c; if (!a.startsWith(publico) || !existsSync(a)) return r.writeHead(404).end(); r.writeHead(200, { 'Content-Type': T[extname(a)] ?? 'application/octet-stream' }).end(readFileSync(a)); });
await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const origem = 'http://127.0.0.1:' + srv.address().port;
const perfil = mkdtempSync(join(tmpdir(), 'fotos-'));
const nav = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
const pr = spawn(nav, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + perfil, '--no-first-run', '--hide-scrollbars', '--disable-gpu', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const url = await new Promise((ok) => { let t = ''; pr.stderr.on('data', (d) => { const m = /listening on (ws:\S+)/.exec(t += d); if (m) ok(m[1]); }); });
const ws = new WebSocket(url); await new Promise((r) => ws.onopen = r); let seq = 0, sessao; const esp = new Map();
const env = (method, params = {}) => new Promise((ok, no) => { const id = ++seq; esp.set(id, [ok, no]); ws.send(JSON.stringify({ id, method, params, ...(sessao ? { sessionId: sessao } : {}) })); });
ws.onmessage = ({ data }) => { const m = JSON.parse(data); if (m.id) { const [ok, no] = esp.get(m.id); m.error ? no(Error(m.error.message)) : ok(m.result); } if (m.method === 'Runtime.exceptionThrown') console.log('ERRO', m.params.exceptionDetails.exception?.description?.split('\n')[0]); };
const { targetId } = await env('Target.createTarget', { url: 'about:blank' }); sessao = (await env('Target.attachToTarget', { targetId, flatten: true })).sessionId;
await env('Page.enable'); await env('Runtime.enable'); await env('Network.enable'); await env('Network.setBypassServiceWorker', { bypass: true });
await env('Network.setBlockedURLs', { urls: ['*://*.gstatic.com/*', '*://*.googleapis.com/*', '*://*.youtube.com/*', '*://*.youtube-nocookie.com/*'] });
await env('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
const js = async (expression) => { const r = await env('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description); return r.result.value; };
const medir = (h) => env('Emulation.setDeviceMetricsOverride', { width: largura, height: h, deviceScaleFactor: 1, mobile: cel });
await medir(cel ? 780 : 800);
await env('Page.addScriptToEvaluateOnNewDocument', { source: `if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('tatame.progresso.v1',${JSON.stringify(JSON.stringify(est))})}` });
await env('Page.navigate', { url: origem + '/' }); await js(`new Promise(async r=>{for(let i=0;i<100&&!document.querySelector('main h2');i++)await new Promise(z=>setTimeout(z,100));r()})`);
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const fotos = [];
for (const rota of rotas) {
  const [r, acao] = rota.split('!');
  await js(`document.querySelectorAll('dialog[open]').forEach(d=>d.close());location.hash='#/${r}';0`); await espera(450);
  for (const a of (acao?.split(">>") ?? [])) { await js(`document.querySelector(${JSON.stringify(a)})?.click();0`); await espera(450); }
  const h = await js(`Math.ceil(document.documentElement.scrollHeight)`);
  const dlg = await js(`!!document.querySelector('dialog[open]')`);
  const H = dlg ? (cel ? 780 : 800) : Math.min(alto, h);
  if (!dlg) { await medir(H); await espera(500); }
  const { data } = await env('Page.captureScreenshot', { format: 'png', captureBeyondViewport: !dlg, clip: { x: 0, y: 0, width: largura, height: H, scale: 1 } });
  fotos.push({ rota, h, data }); if (!dlg) await medir(cel ? 780 : 800);
}
const E = cel ? 300 : 760; let n = 0;
for (let i = 0; i < fotos.length; i += colunas * (cel ? 1 : 2)) {
  const g = fotos.slice(i, i + colunas * (cel ? 1 : 2));
  const larguraFolha = colunas * (E + 10) + 10;
  const html = `<body style="margin:0;padding:5px;background:#777;font:700 14px sans-serif;color:#fff;display:grid;grid-template-columns:repeat(${colunas},${E}px);gap:10px;align-items:start">${g.map((f) => `<div>${f.rota} · ${f.h}px<img style="width:${E}px;display:block" src="data:image/png;base64,${f.data}"></div>`).join('')}</body>`;
  await env('Emulation.setDeviceMetricsOverride', { width: larguraFolha, height: 900, deviceScaleFactor: 1, mobile: false });
  const { frameTree } = await env('Page.getFrameTree');
  await env('Page.setDocumentContent', { frameId: frameTree.frame.id, html }); await espera(400);
  const h = await js('document.body.scrollHeight');
  const { data } = await env('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: larguraFolha, height: h, scale: 1 } });
  const arq = join(saida, `${tema}-${largura}-${String(++n).padStart(2, '0')}.png`); writeFileSync(arq, Buffer.from(data, 'base64')); console.log(arq.split(/[\\/]/).pop(), g.map((f) => f.rota + ':' + f.h).join(' '));
}
ws.close(); pr.kill(); srv.close(); await espera(300); try { rmSync(perfil, { recursive: true, force: true }); } catch {} process.exit(0);
