import { abrirNavegador } from './navegador.mjs';
import assert from 'node:assert/strict';
const n = await abrirNavegador({ cabecalhos: true }),
  { enviar, js, ate } = n;
const ok = async (x) => {
  if (!(await ate(x))) {
    console.log(await js('document.body.innerText.slice(-360)'));
    throw Error(x);
  }
};
const clicar = (s) => js('document.querySelector(' + JSON.stringify(s) + ').click()');
try {
  await enviar('Emulation.setDeviceMetricsOverride', {
    width: 320,
    height: 750,
    deviceScaleFactor: 1,
    mobile: true,
  });
  await enviar('Page.navigate', { url: n.origem + '/#/progresso' });
  await ok('document.querySelector("[data-mapa-dor]")');
  await clicar('[data-mapa-dor] summary');
  assert.ok(await js('document.querySelectorAll("[data-mapa-dor] circle").length>8'));
  await clicar('[aria-controls="meu-jogo"]');
  await ok('document.querySelector("[data-lugar=guarda]")');
  await clicar('[data-lugar=guarda]');
  await ok('document.querySelectorAll("[data-evolucao-lugar] tbody tr").length===3');
  assert.ok(await js('document.documentElement.scrollWidth<=321'));
  await js('location.hash="#/professor"');
  await ok('document.querySelector("[data-agendar]")');
  const dia = await js('document.querySelector("[data-agendar]").dataset.agendar');
  await clicar('[data-agendar]');
  await ok('document.querySelector("[data-agenda-professor]").innerText.includes("Desfazer")');
  assert.ok(await js('document.documentElement.scrollWidth<=321'));
  await js(`[...document.querySelectorAll('[data-agenda-professor] button')].find(b=>b.innerText.includes('Desfazer')).click()`);
  await ok(`document.querySelector('[data-agendar="${dia}"]')`);
  await js('location.hash="#/arvore/G02"');
  await ok('document.querySelector(".palco-vivo canvas")');
  assert.ok(await js('document.documentElement.scrollWidth<=321'));
  await clicar('[data-decisao] summary');
  await clicar('[data-opcao=G05]');
  await ok('document.querySelector("[data-decisao] a")?.href.includes("G05")');
  assert.ok(await js('document.documentElement.scrollWidth<=321'));
  console.log('Mapa, agenda e árvore ok');
  await js('location.hash="#/planejamento"');
  await ok('document.querySelector(".ag59 form")');
  await js(
    '(()=>{let x=document.querySelector(".ag59 select");x.value="campeonato";x.dispatchEvent(new Event("change",{bubbles:true}))})()',
  );
  await ok('document.querySelector(".ag59 input[type=date]")');
  await js(
    '(()=>{let x=document.querySelector(".ag59 input[type=date]");Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(x,x.max);x.dispatchEvent(new Event("input",{bubbles:true}))})()',
  );
  await js('document.querySelector(".ag59 form").requestSubmit()');
  await ok('document.querySelector("[data-campeonato]")');
  await clicar('[data-campeonato] summary');
  await js(
    '(()=>{let x=document.querySelector("[data-campeonato] input");Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(x,"Leve");x.dispatchEvent(new Event("input",{bubbles:true}))})()',
  );
  await ok('document.querySelector("[data-campeonato] a")');
  await clicar('[data-campeonato] button:nth-of-type(2)');
  await ok('document.querySelector("[role=timer]")');
  assert.ok(await js('document.documentElement.scrollWidth<=321'));
  await clicar('[data-campeonato] a');
  await ok('document.querySelector(".sim41 form")');
  await js('document.querySelector(".sim41 form").requestSubmit()');
  await ok('document.querySelector(".palco-vivo canvas")');
  assert.ok(await js('document.documentElement.scrollWidth<=321'));
  assert.ok(await js('!document.querySelector(".palco-vivo button")'));
  assert.ok(await js('document.documentElement.scrollWidth<=321'));
  console.log('Campeonato e simulador 3D ok');
} finally {
  await n.fechar();
}
