// Mede o app como ele é no dia a dia: celular quatro vezes mais lento que este computador, 4G fraco, toque e sem internet.
// Uso: node tools/medir-uso.mjs [--cpu 4] [--json] [--apps, só Prato e Jornada]   (precisa de Chrome ou Edge). Falha se algo passar do limite.
import { pathToFileURL } from 'node:url';
import { abrirNavegador, rotas } from './navegador.mjs';

/** Limites para o celular lento. Só mudam com motivo escrito em decisions/. Os números sobre o boneco ficam fora do alvo: o toque perto deles já vale (vista3d.js). */
export const LIMITES = { abrir: 7000, voltar: 3500, tela: 900, trava: 700, fluidez: 30, pesoAbertura: 900, alvo: 40, abrirApp: 5000 };
const REDE = { offline: false, latency: 150, downloadThroughput: 200_000, uploadThroughput: 90_000 }; // 1,6 Mb/s e 150 ms

/** Compara as medidas com os limites: lista de { onde, medida, valor, limite }. */
export function acima(m, limites = LIMITES) {
  const l = [], ver = (onde, medida, valor, limite, ruim = valor > limite) => { if (ruim) l.push({ onde, medida, valor, limite }); };
  ver('primeira abertura', 'ms', m.abrir, limites.abrir); ver('segunda abertura', 'ms', m.voltar, limites.voltar);
  ver('primeira abertura', 'KB até usar', m.peso, limites.pesoAbertura);
  for (const a of m.apps ?? []) { ver(a.app, 'ms na primeira abertura', a.abrir, limites.abrirApp); ver(a.app, 'ms na segunda abertura', a.voltar, limites.voltar); ver(a.app, 'KB até usar', a.peso, limites.pesoAbertura); ver(a.app, 'abre sem internet', a.semInternet, true, !a.semInternet); ver(a.app, 'ms com a rede presa', a.presa, limites.voltar); ver(a.app, 'versão nova entra sozinha', a.versaoNova, true, !a.versaoNova); }
  for (const t of m.telas) { ver(t.rota, 'ms para aparecer', t.ms, limites.tela); ver(t.rota, 'ms de tela travada', t.trava, limites.trava); }
  for (const [onde, fps] of Object.entries(m.fluidez)) ver(onde, 'quadros por segundo', fps, limites.fluidez, fps < limites.fluidez);
  for (const [onde, ok] of Object.entries(m.redeRuim)) ver(onde, 'funciona', ok, true, !ok);
  return l;
}

/** O Prato e a Jornada: primeira abertura, volta e sem internet, cada um em um navegador limpo. */
async function medirApp(app, cpu) {
  let presa = false, publicada = false;
  const { origem, enviar, js, ate, bytes, derrubar, fechar } = await abrirNavegador({ prender: () => presa, trocar: (a, d) => (!publicada ? d : a.endsWith(`${app}/sw.js`) ? String(d).replace(/const CACHE = '[^']+'/, `const CACHE = '${app}-ensaio'`) : a.endsWith(`${app}/index.html`) ? String(d).replace('<body', '<body data-ensaio="1"') : d) });
  try {
    await enviar('Emulation.setCPUThrottlingRate', { rate: cpu });
    const abrir = async () => {
      const t = Date.now(); await enviar('Page.navigate', { url: `${origem}/${app}/` });
      for (;;) { if (await js(`!!document.querySelector('main h2, main h3') && document.querySelector('main').innerText.length > 80`).catch(() => false)) return Date.now() - t; if (Date.now() - t > 20000) return Infinity; await new Promise((r) => setTimeout(r, 40)); }
    };
    await enviar('Network.emulateNetworkConditions', REDE);
    const m = { app, abrir: await abrir() }; m.peso = Math.round(bytes() / 1024);
    await enviar('Network.emulateNetworkConditions', { ...REDE, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    await js(`(async()=>{await navigator.serviceWorker.ready;for(let i=0;i<20&&!navigator.serviceWorker.controller;i++)await new Promise(z=>setTimeout(z,250))})()`);
    await enviar('Network.emulateNetworkConditions', REDE); m.voltar = await abrir();
    presa = true; m.presa = await abrir(); presa = false;
    // Versão nova no ar, sem ninguém tocar na tela: ela se instala e entra sozinha.
    await enviar('Network.emulateNetworkConditions', { ...REDE, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    publicada = true; await abrir(); m.versaoNova = !!await ate(`document.body.dataset.ensaio==='1'&&document.querySelector('main h2')`);
    await derrubar(); m.semInternet = (await abrir()) < 20000;
    return m;
  } finally { await fechar(); }
}

async function medir({ cpu = 4 } = {}) {
  let publicada = 0, presa = false; // ensaio de versão nova no ar
  const { origem, enviar, js, ate, bytes, derrubar, fechar } = await abrirNavegador({ prender: () => presa, trocar: (a, d) => (!publicada ? d : a.endsWith('sw.js') ? String(d).replace(/VERSAO = '[^']+'/, `VERSAO = 'tatame-v9999-ensaio${publicada}'`) : a.endsWith('index.html') ? String(d).replace('<body', `<body data-ensaio="${publicada}"`) : d) });
  try {
    await enviar('Emulation.setTouchEmulationEnabled', { enabled: true });
    await enviar('Emulation.setCPUThrottlingRate', { rate: cpu });
    await enviar('Network.emulateNetworkConditions', REDE);
    await enviar('Page.addScriptToEvaluateOnNewDocument', { source: `window.__travas=[];new PerformanceObserver(l=>{for(const e of l.getEntries())__travas.push([e.startTime,e.duration])}).observe({type:'longtask',buffered:true});` });
    const abrir = async () => {
      const t = Date.now(); await enviar('Page.navigate', { url: `${origem}/` });
      for (;;) { if (await js(`!!document.querySelector('main h2, main h3') && document.querySelector('main').innerText.length > 80`).catch(() => false)) return Date.now() - t; if (Date.now() - t > 40000) return Infinity; await new Promise((r) => setTimeout(r, 40)); }
    };
    const m = { cpu, telas: [], fluidez: {}, redeRuim: {}, alvos: [] };
    m.abrir = await abrir(); m.peso = Math.round(bytes() / 1024);
    // Espera o service worker guardar tudo antes de medir a volta e o modo sem internet.
    await enviar('Network.emulateNetworkConditions', { ...REDE, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    await js(`(async()=>{await navigator.serviceWorker?.ready;for(let i=0;i<120;i++){const k=(await caches.keys()).find(x=>x.startsWith('tatame-'));const n=k?(await(await caches.open(k)).keys()).map(r=>r.url):[];if(n.filter(u=>/bonecos-\\d/.test(u)).length>=18)return true;await new Promise(z=>setTimeout(z,250))}return false})()`);
    await enviar('Network.emulateNetworkConditions', REDE);
    m.voltar = await abrir();
    for (const rota of rotas()) {
      const r = await js(`(async()=>{const antes=document.querySelector('main').innerHTML;__travas.length=0;const t=performance.now();location.hash=${JSON.stringify(rota)};
        for(let i=0;i<300;i++){await new Promise(z=>setTimeout(z,20));const x=document.querySelector('main');if(x.innerHTML!==antes&&x.innerText.trim().length>40)break}
        const ms=performance.now()-t;await new Promise(z=>setTimeout(z,900));
        const ruins=[...document.querySelectorAll('main button, main a, main input, main select, main summary')].filter(e=>{const b=e.getBoundingClientRect();if(b.width<2||b.height<2||e.disabled||getComputedStyle(e).display==='inline'||e.matches('.boneco3d-marcas button'))return false;return b.height<${LIMITES.alvo}&&e.type!=='range'&&e.type!=='checkbox'&&e.type!=='radio'}).map(e=>(e.className||e.tagName)+':'+Math.round(e.getBoundingClientRect().height));
        return{ms:Math.round(ms),trava:Math.round(Math.max(0,...__travas.map(x=>x[1]))),alvos:[...new Set(ruins)].slice(0,4)}})()`);
      m.telas.push({ rota, ms: r.ms, trava: r.trava }); if (r.alvos.length) m.alvos.push(`${rota} ${r.alvos.join(', ')}`);
    }
    // Conta no máximo uma entrega por ciclo da tela. Ler os pixels a cada
    // ciclo força cópias da GPU e atrasa a própria animação medida.
    const contar = seletor => `new Promise(resolve => {
      let mudou = false, quadros = 0;
      const inicio = performance.now(), restaurar = [];
      function observar(proto, metodo) {
        if (!proto) return;
        const original = proto[metodo];
        proto[metodo] = function(...args) {
          const retorno = original.apply(this,args);
          if (this.canvas.matches(${JSON.stringify(seletor)}) && this.canvas.isConnected) mudou = true;
          return retorno;
        };
        restaurar.push(() => { proto[metodo] = original; });
      }
      observar(CanvasRenderingContext2D.prototype, 'putImageData');
      observar(globalThis.ImageBitmapRenderingContext?.prototype, 'transferFromImageBitmap');
      function medir() {
        if (mudou) quadros++;
        mudou = false;
        const tempo = performance.now() - inicio;
        if (tempo < 2500) requestAnimationFrame(medir);
        else {
          restaurar.forEach(fn => fn());
          resolve(Math.round(quadros * 1000 / tempo));
        }
      }
      requestAnimationFrame(medir);
    })`;
    await js(`location.hash='#/tecnica/S04'`); await ate(`document.querySelector('#movimento [data-tocar]')`); await js(`document.querySelector('#movimento').scrollIntoView();document.querySelector('#movimento [data-tocar]').click()`);
    m.fluidez['boneco da ficha'] = await js(contar('#movimento .boneco3d-palco canvas'));
    await js(`location.hash='#/cadeia'`); await ate(`document.querySelector('[data-comecar]')`); await js(`document.querySelector('[data-comecar]').click()`); await ate(`document.querySelector('.palco-cena canvas')`);
    m.fluidez['Cena a cena'] = await js(contar('.palco-cena .boneco3d-palco canvas'));
    // Versão nova no ar: a primeira abertura ainda é a antiga; a nova entra sozinha se ninguém tocou, ou na troca de tela.
    await enviar('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    const ensaio = (n) => ate(`document.body.dataset.ensaio==='${n}'&&document.querySelector('main h2')`);
    publicada = 1; await abrir(); m.redeRuim['versão nova entra sozinha'] = await ensaio(1);
    publicada = 2;
    // O toque vem assim que a página existe: em computador rápido a versão nova chega antes de um toque mandado depois.
    const { identifier } = await enviar('Page.addScriptToEvaluateOnNewDocument', { source: `{const t=setInterval(()=>dispatchEvent(new Event('pointerdown')),20);setTimeout(()=>clearInterval(t),6000)}` });
    await abrir(); await enviar('Page.removeScriptToEvaluateOnNewDocument', { identifier });
    await js(`new Promise(r=>{navigator.serviceWorker.addEventListener('controllerchange',()=>setTimeout(r,600));setTimeout(r,12000)})`);
    const segurou = await js(`document.body.dataset.ensaio`); await js(`setTimeout(()=>{location.hash='#/estudar'},50)`);
    m.redeRuim['versão nova espera quem está usando'] = segurou === '1' && await ensaio(2);
    await js(`(async()=>{for(let i=0;i<120;i++){const k=(await caches.keys()).find(x=>x.includes('ensaio2'));if(k&&(await(await caches.open(k)).keys()).filter(r=>/bonecos-\\d/.test(r.url)).length>=18)return;await new Promise(z=>setTimeout(z,250))}})()`);
    // Rede presa: ela aceita o pedido e nunca responde.
    presa = true; const demora = await abrir(); m.redeRuim[`abre com a rede presa (${demora} ms)`] = demora < LIMITES.voltar; presa = false;
    // Sem internet, do zero: abre, mostra uma ficha com boneco, uma pergunta e a luta.
    // O corte da rede não alcança o service worker, então quem cai é o servidor.
    await derrubar();
    await enviar('Network.emulateNetworkConditions', { ...REDE, offline: true });
    m.redeRuim['abrir sem internet'] = (await abrir()) < 20000;
    const viu = async (rota, x) => { await js(`location.hash=${JSON.stringify(rota)}`); return ate(x); };
    m.redeRuim['ficha com boneco sem internet'] = await viu('#/tecnica/P11', `document.querySelector('#movimento canvas')`);
    m.redeRuim['Cena a cena sem internet'] = await viu('#/cadeia', `document.querySelector('[data-comecar], .em-cena')`);
    m.redeRuim['quiz sem internet'] = await js(`(async()=>{location.hash='#/tecnica/S04';for(let i=0;i<100&&!document.querySelector('[data-analisar]');i++)await new Promise(z=>setTimeout(z,50));document.querySelector('[data-analisar]').click();for(let i=0;i<100;i++){if(location.hash.includes('analise')&&document.querySelector('.alternativa, [data-iniciar], [data-comecar]'))return true;await new Promise(z=>setTimeout(z,50))}return false})()`);
    return m;
  } finally { await fechar(); }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const i = process.argv.indexOf('--cpu'), cpu = i > 0 ? Number(process.argv[i + 1]) : 4, apps = [];
  for (const app of ['prato', 'jornada']) apps.push(await medirApp(app, cpu));
  const m = process.argv.includes('--apps') ? null : await medir({ cpu });
  if (!m) { const ruins = acima({ apps, telas: [], fluidez: {}, redeRuim: {} }); console.log(apps, ruins); process.exit(ruins.length ? 1 : 0); }
  m.apps = apps;
  const ruins = acima(m);
  if (process.argv.includes('--json')) console.log(JSON.stringify({ ...m, ruins }, null, 1));
  else {
    console.log(`Celular ${m.cpu}x mais lento, 4G fraco: abre em ${m.abrir} ms (${m.peso} KB) e, na volta, em ${m.voltar} ms.`);
    for (const a of m.apps) console.log(`${a.app}: abre em ${a.abrir} ms (${a.peso} KB), volta em ${a.voltar} ms, com a rede presa em ${a.presa} ms, versão nova ${a.versaoNova ? 'ok' : 'FALHOU'}, sem internet ${a.semInternet ? 'ok' : 'FALHOU'}.`);
    console.log('Telas mais lentas:', [...m.telas].sort((a, b) => b.ms - a.ms).slice(0, 5).map((t) => `${t.rota} ${t.ms} ms`).join(' · '));
    console.log('Mais tempo travada:', [...m.telas].sort((a, b) => b.trava - a.trava).slice(0, 5).map((t) => `${t.rota} ${t.trava} ms`).join(' · '));
    console.log('Quadros por segundo:', Object.entries(m.fluidez).map((x) => x.join(' ')).join(' · '));
    console.log('Rede ruim:', Object.entries(m.redeRuim).map(([k, v]) => `${k} ${v ? 'ok' : 'FALHOU'}`).join(' · '));
    if (m.alvos.length) console.log(`Botões com menos de ${LIMITES.alvo} px:\n  ` + m.alvos.join('\n  '));
    console.log(ruins.length ? `Acima do limite (${ruins.length}):\n  ` + ruins.map((r) => `${r.onde}: ${r.valor} ${r.medida} (limite ${r.limite})`).join('\n  ') : 'Tudo dentro do limite.');
  }
  if (ruins.length) process.exitCode = 1;
}
