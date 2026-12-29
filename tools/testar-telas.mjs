// Abre todas as telas do app num navegador sem janela, no celular e no computador, e confere:
// a tela abre com conteúdo, sem erro de JavaScript, sem arquivo faltando e sem passar da largura.
// Uso: node tools/testar-telas.mjs   (usa o Chrome ou o Edge instalado; CHROME_PATH aponta para outro)
// As rotas vêm de public/js/app.js: tela nova entra no teste sozinha. Sem login e sem rede externa.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cabecalhosDe } from './navegador.mjs';

const publico = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const navegador = [process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((c) => c && existsSync(c));
if (!navegador) {
  console.error('Chrome ou Edge não encontrado. Defina CHROME_PATH.');
  process.exit(1);
}

// ---------- rotas ----------
const app = readFileSync(join(publico, 'js/app.js'), 'utf8');
const bloco = app.match(/const telas = \{([\s\S]*?)\n {2}\};/)?.[1] ?? '';
const nomes = [...bloco.matchAll(/^ {4}([a-z]+): \(\) =>/gm)].map((m) => m[1]);
if (nomes.length < 10) throw Error('Não achei as rotas em public/js/app.js.');
const base = JSON.parse(readFileSync(join(publico, 'data/tecnicas.json'), 'utf8'));
const trilhas = JSON.parse(readFileSync(join(publico, 'data/trilhas.json'), 'utf8'));
const posicoes = JSON.parse(readFileSync(join(publico, 'data/posicoes.json'), 'utf8'));
const PARAM = { trilha: trilhas.sequencia[0].id, tecnica: 'G03', guia: base.guias[0]?.id, posicao: posicoes.posicoes[0].id };
const seguintes = Object.fromEntries(JSON.parse(readFileSync(new URL('../public/data/tecnicas.json', import.meta.url), 'utf8')).tecnicas.map((t) => [t.id, t.continuacao]));
const rotas = nomes.map((n) => '#/' + n + (PARAM[n] ? '/' + PARAM[n] : ''));

// Todas as poses passam pelos testes de unidade; no navegador basta uma ficha por bloco e as obrigatórias.
const comBoneco=new Set(base.tecnicasComBoneco),blocos=new Set();
const animadas=base.tecnicas.filter(t=>comBoneco.has(t.id)&&(t.obrigatoria||!blocos.has(t.bloco)&&blocos.add(t.bloco))).map(t=>'#/tecnica/'+t.id);
const duplas = ['G04','G06','G07','M05','M07','G02','G05','L01','C01','C06','C08','Q01','Q05'];
animadas.push(...duplas.map(id=>'#/tecnica/'+id));
rotas.push(...animadas);
// Cada assunto de Além do tatame é uma tela.
const subtelas = /const TELAS = \{([^}]*)\}/.exec(readFileSync(join(publico, 'js/telas/alem.js'), 'utf8'))[1];
rotas.push(...[...subtelas.matchAll(/(\w+):/g)].map((m) => '#/alem/' + m[1]));

// ---------- servidor só da pasta public ----------
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const servidor = createServer((req, res) => {
  const caminho = normalize(join(publico, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  const arquivo = caminho.endsWith(sep) ? join(caminho, 'index.html') : caminho;
  if (!arquivo.startsWith(publico + sep) || !existsSync(arquivo)) return res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': TIPOS[extname(arquivo)] ?? 'application/octet-stream', ...cabecalhosDe(new URL(req.url, 'http://x').pathname) }).end(readFileSync(arquivo));
});
await new Promise((r) => servidor.listen(0, '127.0.0.1', r));
const origem = 'http://127.0.0.1:' + servidor.address().port;

// ---------- navegador (protocolo de depuração do Chrome) ----------
const perfil = mkdtempSync(join(tmpdir(), 'tatame-telas-'));
const processo = spawn(navegador, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + perfil,
  '--no-first-run', '--no-default-browser-check', '--disable-gpu', ...(process.env.CI ? ['--no-sandbox'] : []), 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const falhas = [];
let ws;
try {
  const url = await new Promise((resolve, reject) => {
    let texto = '';
    const prazo = setTimeout(() => reject(Error('O navegador não abriu em 30 s.')), 30000);
    processo.stderr.on('data', (d) => {
      const m = /DevTools listening on (ws:\S+)/.exec(texto += d);
      if (m) { clearTimeout(prazo); resolve(m[1]); }
    });
    processo.on('exit', () => reject(Error('O navegador fechou antes do teste.')));
  });
  ws = new WebSocket(url);
  await new Promise((r, x) => { ws.onopen = r; ws.onerror = x; });
  const espera = new Map();
  let seq = 0, onde = '', sessao;
  const enviar = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++seq;
    espera.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params, ...(sessao ? { sessionId: sessao } : {}) }));
  });
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) {
      const e = espera.get(m.id);
      espera.delete(m.id);
      return m.error ? e.reject(Error(m.error.message)) : e.resolve(m.result);
    }
    if (m.method === 'Runtime.exceptionThrown') {
      const d = m.params.exceptionDetails;
      falhas.push(`${onde}: erro de JavaScript: ${(d.exception?.description ?? d.text).split('\n').slice(0, 2).join(' ')}`);
    }
    // Só o que é do próprio site conta: YouTube e Firebase estão bloqueados de propósito.
    if (m.method === 'Network.responseReceived' && m.params.response.url.startsWith(origem) && m.params.response.status >= 400)
      falhas.push(`${onde}: arquivo faltando: ${m.params.response.url.slice(origem.length)}`);
  };
  const { targetId } = await enviar('Target.createTarget', { url: 'about:blank' });
  sessao = (await enviar('Target.attachToTarget', { targetId, flatten: true })).sessionId;
  await Promise.all(['Page.enable', 'Runtime.enable', 'Network.enable'].map((m) => enviar(m)));
  await enviar('Network.setBypassServiceWorker', { bypass: true });
  await enviar('Network.setBlockedURLs', { urls: ['*://*.gstatic.com/*', '*://*.googleapis.com/*', '*://*.youtube.com/*', '*://*.youtube-nocookie.com/*', '*://*.ytimg.com/*'] });
  const avaliar = async (expression) => {
    const r = await enviar('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };

  for (const [tela, largura, altura] of [['celular', 360, 780], ['computador', 1280, 800]]) {
    await enviar('Emulation.setDeviceMetricsOverride', { width: largura, height: altura, deviceScaleFactor: 1, mobile: largura < 600 });
    onde = tela + ' início';
    await enviar('Page.navigate', { url: origem + '/' });
    const abriu = await avaliar(`new Promise(async (r) => { for (let i = 0; i < 100; i++) { if (document.querySelector('main h2')) return r(true); await new Promise((z) => setTimeout(z, 100)); } r(false); })`);
    if (!abriu) { falhas.push(`${onde}: o app não carregou em 10 s`); continue; }
    for (const rota of rotas) {
      onde = `${tela} ${rota}`;
      const r = await avaliar(`(async () => {
        location.hash = ${JSON.stringify(rota)};
        await new Promise((z) => setTimeout(z, 350));
        const m = document.querySelector('main');
        // Computador ocupado demora a desenhar: espera até 5 segundos. Tela vazia de verdade continua vazia e reprova.
        for (let i = 0; i < 50 && (m.innerText.trim().length < 40 || !m.querySelector('h2, h3')); i++) await new Promise((z) => setTimeout(z, 100));
        // A página corta o que sobra, então mede cada elemento visível (menos o que está dentro de uma área que rola de lado).
        const rola = (e) => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) if (/auto|scroll|hidden|clip/.test(getComputedStyle(p).overflowX)) return true; return false; };
        const largura = document.documentElement.clientWidth;
        const sobra = Math.max(document.documentElement.scrollWidth - innerWidth, ...[...document.querySelectorAll('header *, main *')]
          .map((e) => [e, e.getBoundingClientRect()]).filter(([e, b]) => b.width > 1 && b.height > 1 && b.right > largura + 1 && !rola(e)).map(([, b]) => Math.round(b.right - largura)), 0);
        return { texto: m.innerText.trim().length, titulo: !!m.querySelector('h2, h3'), sobra,
          ruins: (m.innerText.match(/\\bundefined\\b|\\bNaN\\b|\\[object Object\\]/g) ?? []).join(', ') };
      })()`);
      if (animadas.includes(rota)) {
        const funciona=await avaliar(`(async()=>{
          const area=document.querySelector('#movimento'), espera=(f)=>new Promise(async r=>{for(let i=0;i<60&&!f();i++)await new Promise(z=>setTimeout(z,50));r()});
          await espera(()=>area?.querySelector('input[type=range]')&&area.querySelector('canvas'));
          const tela=area?.querySelector('canvas'), barra=area?.querySelector('input[type=range]');
          if(!tela||!barra)return false;
          const foto=()=>area.querySelector('canvas').toDataURL();
          for(const modo of ['certo','erro']){
            area.querySelector('[data-modo='+modo+']').click();
            await espera(()=>false||foto().length>2000);
            const inicial=foto();
            barra.value=barra.max;
            barra.dispatchEvent(new Event('change'));
            await espera(()=>foto()!==inicial);
            if(foto()===inicial||!area.querySelector('.mov-texto').textContent||area.querySelectorAll('.mov-tira li').length!==+barra.max+1)return false;
          }
          if (${duplas.includes(rota.split('/').pop())}) {
            const q=s=>area.querySelector(s);
            q('[data-modo=certo]').click();
            q('[data-espelho]').click();
            const inicial=q('[data-papel][aria-pressed=true]').dataset.papel;
            for (let i=0;i<2;i++) {
              const outro=q('[data-papel][aria-pressed=false]');
              outro.click();
              await espera(()=>!outro.isConnected);
              if(outro.isConnected || !q('[data-reacao].mov-reagir') || !q('.mov-detalhe strong').textContent ||
                !area.classList.contains('mov-espelho') || q('[data-papel][aria-pressed=true]').dataset.papel!==outro.dataset.papel ||
                area.scrollWidth>area.clientWidth+1) return false;
            }
            if(q('[data-papel][aria-pressed=true]').dataset.papel!==inicial) return false;
            if(inicial==='G04'){
              q('[data-modo=certo]').click();
              q('[data-tocar]').click();
              await espera(()=>q('[data-tocar]').textContent==='Continuar');
              if(!q('[data-reacao].mov-reagir') || q('[data-tocar]').textContent!=='Continuar')return false;
            }
          }
          return true;
        })()`);
        if(!funciona)falhas.push(onde+': animação ou erro indisponível');
      }
      if (r.texto < 40 || !r.titulo) falhas.push(`${onde}: tela vazia ou sem título`);
      if (r.sobra > 1) falhas.push(`${onde}: passa ${r.sobra}px da largura`);
      if (r.ruins) falhas.push(`${onde}: texto quebrado na tela (${r.ruins})`);
    }
    // Cena a cena: uma luta inteira, com um erro no começo; no computador, sem o arquivo dos bonecos.
    const semBoneco = largura > 600;
    onde = `${tela} jogando #/cadeia${semBoneco ? ' sem boneco' : ''}`;
    if (semBoneco) {
      await enviar('Network.setCacheDisabled', { cacheDisabled: true });
      await enviar('Network.setBlockedURLs', { urls: ['*bonecos-*', '*://*.gstatic.com/*', '*://*.googleapis.com/*', '*://*.youtube.com/*', '*://*.youtube-nocookie.com/*', '*://*.ytimg.com/*'] });
      await enviar('Page.navigate', { url: origem + '/?sem-boneco' });
      await avaliar(`new Promise(async (r) => { for (let i = 0; i < 100 && !document.querySelector('main h2'); i++) await new Promise((z) => setTimeout(z, 100)); r(); })`);
    }
    const luta = await avaliar(`(async () => {
      const seguintes = ${JSON.stringify(seguintes)}, q = (s) => document.querySelector(s), todos = (s) => [...document.querySelectorAll(s)];
      const visivel = () => todos('.palco-cena .boneco3d-palco canvas').find(c => getComputedStyle(c).visibility === 'visible');
      const ate = async (f, o) => { for (let i = 0; i < 160; i++) { const x = f(); if (x) return x; await new Promise((z) => setTimeout(z, 50)); } throw Error('não chegou: ' + o); };
      try {
        location.hash = '#/jogar'; await ate(() => q('a[href="#/cadeia"]'), 'área Jogar'); location.hash = '#/cadeia';
        const comeco = await ate(() => q('[data-comecar]'), 'início'); let id = comeco.dataset.comecar, decisoes = 0; comeco.click();
        for (;;) {
          (await ate(() => q('[data-seguir]'), 'técnica ' + id)).click();
          if (q('.resultado')) break;
          await ate(() => todos('.alternativa').length === 3, 'opções de ' + id);
          if (${semBoneco} !== !!q('.passos-cena, .palco-cena[hidden]')) return 'modo do boneco trocado';
          if (!${semBoneco} && visivel().toDataURL().length < 2000) return 'boneco em branco em ' + id;
          const certa = seguintes[id];
          if (!decisoes) { todos('.alternativa').find((b) => b.dataset.op !== certa).click(); await ate(() => q('.explicacao .tit') && todos('.alternativa').length === 2, 'explicação do erro'); if (document.activeElement !== q('.explicacao .tit')) return 'o foco não foi para a explicação'; }
          todos('.alternativa').find((b) => b.dataset.op === certa).click(); id = certa; decisoes++;
          // Compare a imagem exibida, tanto em WebGL quanto no desenho local.
          if (!${semBoneco} && decisoes === 1) {
            const amostra = document.createElement('canvas'), fotos = new Set();
            amostra.width = 96;
            amostra.height = 54;
            const ctx = amostra.getContext('2d', {willReadFrequently:true});
            const inicio = performance.now();
            while (performance.now() - inicio < 1000) {
              const tela = visivel();
              if (tela) {
                ctx.clearRect(0,0,96,54);
                ctx.drawImage(tela,0,0,96,54);
                fotos.add(amostra.toDataURL());
              }
              await new Promise(z => setTimeout(z,45));
            }
            if (fotos.size < 6) return 'a passagem entre as técnicas ficou parada (' + fotos.size + ' imagens distintas)';
          }
          (await ate(() => q('[data-continuar]'), 'encaixe de ' + id)).click();
          if (document.documentElement.scrollWidth > innerWidth + 1) return 'passa da largura';
        }
        const elos = JSON.parse(localStorage.getItem('tatame.progresso.v1')).cadeia.partidas.at(-1).elos;
        if (elos.length !== decisoes || todos('.cadeia-elos li').length !== decisoes) return 'partida guardada diferente da jogada';
        return /\\bundefined\\b|\\bNaN\\b/.test(q('main').innerText) ? 'texto quebrado' : '';
      } catch (e) { return e.message; }
    })()`);
    if (luta) falhas.push(`${onde}: ${luta}`);
  }
} finally {
  ws?.close();
  const fechou = new Promise((r) => processo.once('exit', r));
  if (processo.exitCode === null) { processo.kill(); await Promise.race([fechou, new Promise((r) => setTimeout(r, 5000))]); }
  servidor.close();
  try { rmSync(perfil, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* o sistema limpa a pasta temporária depois */ }
}
if (falhas.length) {
  console.error(`Telas com problema (${falhas.length}):\n  ` + [...new Set(falhas)].join('\n  '));
  process.exitCode = 1;
} else console.log(`${rotas.length} telas abertas em 2 tamanhos (360 e 1280 px), sem erro. Telas: ${nomes.join(', ')}.`);
