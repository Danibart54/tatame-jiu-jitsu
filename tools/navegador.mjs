// Abre o app em um navegador sem janela, para os medidores. Usado por medir-uso.mjs e medir-acesso.mjs.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

export const PUBLICO = join(fileURLToPath(new URL('../', import.meta.url)), 'public');
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const NAVEGADORES = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];

/** As telas do app, lidas de app.js: tela nova entra na medição sozinha. */
export function rotas() {
  const app = readFileSync(join(PUBLICO, 'js/app.js'), 'utf8'), dado = (x) => JSON.parse(readFileSync(join(PUBLICO, 'data', x), 'utf8'));
  const PARAM = { trilha: dado('trilhas.json').sequencia[0].id, tecnica: 'S04', guia: dado('tecnicas.json').guias[0]?.id, posicao: dado('posicoes.json').posicoes[2].id, sinta: 'S04', filmar: 'S01' };
  const nomes = [...app.match(/const telas = \{([\s\S]*?)\n {2}\};/)[1].matchAll(/^ {4}([a-z]+): \(\) =>/gm)].map((m) => m[1]);
  const alem = /const TELAS = \{([^}]*)\}/.exec(readFileSync(join(PUBLICO, 'js/telas/alem.js'), 'utf8'))[1];
  return [...nomes.map((n) => `#/${n}${PARAM[n] ? `/${PARAM[n]}` : ''}`), ...[...alem.matchAll(/(\w+):/g)].map((m) => `#/alem/${m[1]}`)];
}

/** Os cabeçalhos que o firebase.json manda para um endereço do site. */
export function cabecalhosDe(caminho) {
  const regra = (g) => new RegExp('^' + g.replace(/[.+^$()|[\]\\]/g, (c) => (/[()|]/.test(c) ? c : '\\' + c)).replace(/@\(/g, '(').replace(/\*\*\/?/g, '\u0001').replace(/\*/g, '[^/]*').replace(/\u0001/g, '.*') + '$');
  const { headers } = JSON.parse(readFileSync(join(PUBLICO, '../firebase.json'), 'utf8')).hosting;
  return Object.fromEntries(headers.filter((h) => regra(h.source).test(h.source.startsWith('/') ? caminho : caminho.replace(/^\//, ''))).flatMap((h) => h.headers.map((x) => [x.key.toLowerCase(), x.value])));
}

/** `trocar(arquivo, dados)` muda o que o servidor entrega, para ensaiar uma versão nova; `prender()` deixa a rede sem resposta; `cabecalhos` manda os do firebase.json. Devolve
 * { origem, enviar, js, ate, bytes, derrubar, fechar }. Chame sempre fechar(), mesmo com erro.
 */
export async function abrirNavegador({ largura = 390, altura = 664, escala = 2, trocar = (_, d) => d, prender = () => false, cabecalhos = false } = {}) {
  const nav = NAVEGADORES.find((x) => x && existsSync(x));
  if (!nav) throw Error('Não achei Chrome nem Edge. Defina CHROME_PATH.');
  // Comprime como o Firebase Hosting, senão o peso medido não é o do site.
  const servidor = createServer((q, r) => {
    if (prender()) return;
    const c = normalize(join(PUBLICO, decodeURIComponent(new URL(q.url, 'http://x').pathname))), a = c.endsWith(sep) ? join(c, 'index.html') : c;
    if (!a.startsWith(PUBLICO + sep) || !existsSync(a)) { r.writeHead(404).end(); return; }
    const d = trocar(a, readFileSync(a)), texto = /\.(html|js|css|json|svg|webmanifest)$/.test(a);
    r.writeHead(200, { 'content-type': TIPOS[extname(a)] ?? 'application/octet-stream', 'cache-control': 'no-cache', ...(cabecalhos ? cabecalhosDe(new URL(q.url, 'http://x').pathname) : {}), ...(texto ? { 'content-encoding': 'gzip' } : {}) }).end(texto ? gzipSync(d) : d);
  });
  await new Promise((r) => servidor.listen(0, '127.0.0.1', r));
  const perfil = mkdtempSync(join(tmpdir(), 'tatame-medir-'));
  const processo = spawn(nav, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${perfil}`, '--no-first-run', '--no-default-browser-check', ...(process.env.CI ? ['--no-sandbox'] : []), 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  let ws, seq = 0, sessao, bytes = 0; const espera = new Map();
  const derrubar = async () => { servidor.closeAllConnections(); await new Promise((r) => { servidor.close(r); }); };
  const fechar = async () => {
    ws?.close(); const fim = new Promise((r) => { processo.once('exit', r); }); processo.kill(); await Promise.race([fim, new Promise((r) => { setTimeout(r, 5000); })]); await derrubar();
    try { rmSync(perfil, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* o sistema limpa depois */ }
  };
  try {
    const url = await new Promise((ok, nao) => { let t = ''; const z = setTimeout(() => nao(Error('O navegador não abriu em 30 s.')), 30000); processo.stderr.on('data', (d) => { const m = /listening on (ws:\S+)/.exec(t += d); if (m) { clearTimeout(z); ok(m[1]); } }); });
    ws = new WebSocket(url); await new Promise((r) => { ws.onopen = r; });
    const enviar = (method, params = {}) => new Promise((ok, nao) => { const id = ++seq; espera.set(id, [ok, nao]); ws.send(JSON.stringify({ id, method, params, ...(sessao ? { sessionId: sessao } : {}) })); });
    ws.onmessage = ({ data }) => { const m = JSON.parse(data); if (m.id) { const [ok, nao] = espera.get(m.id); espera.delete(m.id); if (m.error) nao(Error(m.error.message)); else ok(m.result); } else if (m.method === 'Network.loadingFinished') bytes += m.params.encodedDataLength; };
    const { targetId } = await enviar('Target.createTarget', { url: 'about:blank' });
    sessao = (await enviar('Target.attachToTarget', { targetId, flatten: true })).sessionId;
    for (const x of ['Page', 'Runtime', 'Network']) await enviar(`${x}.enable`);
    await enviar('Network.setBlockedURLs', { urls: ['*://*.gstatic.com/*', '*://*.googleapis.com/*', '*://*.youtube.com/*', '*://*.youtube-nocookie.com/*', '*://*.ytimg.com/*'] });
    await enviar('Emulation.setDeviceMetricsOverride', { width: largura, height: altura, deviceScaleFactor: escala, mobile: largura < 600 });
    const js = async (expression) => { const r = await enviar('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
    // Pergunta daqui, e não de dentro da página: ela pode recarregar no meio da espera.
    const ate = async (x) => { for (let i = 0; i < 250; i++) { if (await js(`!!(${x})`).catch(() => false)) return true; await new Promise((r) => { setTimeout(r, 40); }); } return false; };
    return { origem: `http://127.0.0.1:${servidor.address().port}`, enviar, js, ate, bytes: () => bytes, derrubar, fechar };
  } catch (e) { await fechar(); throw e; }
}
