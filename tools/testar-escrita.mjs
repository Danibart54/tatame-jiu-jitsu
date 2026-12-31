// Exame simulado escrito de memória e conferência das obrigatórias, no celular e no computador.
// Uso: node tools/testar-escrita.mjs [pasta]     (com pasta, guarda as fotos das telas)
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { abrirNavegador } from './navegador.mjs';
const pasta = process.argv[2];
for (const largura of [360, 1280]) {
  const { origem, enviar, js, ate, fechar } = await abrirNavegador({ largura, cabecalhos: true });
  const conferir = async (cond) => assert.ok(await ate(cond), cond);
  const clicar = async (sel) => { const alvo = `document.querySelector(${JSON.stringify(sel)})`; await conferir(alvo); await js(alvo + '.click()'); };
  const foto = async (nome) => {
    assert.ok(await js('document.documentElement.scrollWidth <= innerWidth'), 'tela larga demais: ' + nome);
    if (!pasta) return;
    const r = await enviar('Page.captureScreenshot', { captureBeyondViewport: true });
    writeFileSync(join(pasta, `${nome}-${largura}.png`), Buffer.from(r.data ?? r.result.data, 'base64'));
  };
  const estado = "(await import('./js/nucleo/estado.js')).obter()";
  try {
    await enviar('Page.navigate', { url: origem + '/#/simulado' });
    await clicar('[data-tamanho="curto"]');
    await clicar('[data-escrever]');
    await conferir('document.activeElement.id === "de-memoria" && document.querySelector("[data-comparar]").disabled');
    await js(`(() => { const c = document.querySelector('#de-memoria'); Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(c, 'Primeiro eu <b>controlo</b> a pegada.\\nDepois subo o quadril.'); c.dispatchEvent(new Event('input', { bubbles: true })); })()`);
    await foto('escrever');
    // Fechar e abrir de novo não perde o que foi escrito.
    await enviar('Page.reload');
    await clicar('[data-continuar]');
    await conferir('document.querySelector("#de-memoria")?.value.includes("Depois subo")');
    await clicar('[data-comparar]');
    await conferir('document.querySelector(".simulado-texto").textContent.includes("<b>controlo</b>") && !document.querySelector(".simulado-texto b")');
    await clicar('[data-lembrado="0"]');
    await clicar('[data-anotar]');
    await foto('comparar');
    await clicar('[data-guardar]');
    // A próxima começa limpa, e demonstrar continua como antes.
    await clicar('[data-conferir="fez"]');
    await clicar('[data-r="fez"]');
    await clicar('[data-encerrar]');
    await conferir('document.querySelector(".simulado h2").textContent.includes("1 de 1 feita inteira")');
    await foto('resultado');
    const salvo = JSON.parse(await js(`(async () => { const e = ${estado}; return JSON.stringify({ itens: e.jogos.simulados.at(-1).itens, nota: e.caderno.at(-1).texto, tudo: JSON.stringify(e), analises: e.analises.length }); })()`));
    assert.equal(salvo.itens.length, 2);
    assert.equal(salvo.itens[0].r, 'travou');
    assert.equal(salvo.itens[0].passos[0], 1);
    assert.equal(salvo.itens[1].escrita, undefined);
    assert.match(salvo.nota, /^De memória, faltou/);
    assert.ok(!salvo.tudo.includes('Depois subo'), 'o texto escrito não pode ser salvo');
    assert.equal(salvo.analises, 0);
    await clicar('[data-outro]');
    await conferir('document.querySelector("[data-preparo]")?.textContent.includes("1 / 1")');
    await clicar('[data-personalizar]');
    await conferir('document.querySelector("[data-personalizar]").checked');
    await foto('personalizar');
    await clicar('[data-tamanho="curto"]');
    await conferir('document.querySelector("[data-escrever]")');
    const ids = await js("JSON.parse(localStorage.getItem('tatame.simulado.v1.visitante')).ids");
    assert.equal(ids.length, 6);
    assert.ok(ids.includes(salvo.itens[0].id));

    await js(`(async () => {
      const E = await import('./js/nucleo/estado.js'), { hoje, somarDias } = await import('./js/nucleo/datas.js'), { base } = await import('./js/nucleo/dados.js'), e = E.obter();
      for (const t of base.tecnicas.filter((t) => t.obrigatoria)) e.progresso[t.id] = { tentativas: 4, aprovacoes: 4, acertos: 20, perguntas: 20, revisao: null, dominada: true, ultima: somarDias(hoje(), -60) };
      e.config.exame = { data: somarDias(hoje(), 90), desde: hoje(), dias: [0, 1, 2, 3, 4, 5, 6] };
      location.hash = '#/planejamento/exame';
    })()`);
    await conferir('document.querySelector(".exame-hoje")?.textContent.includes("Ainda está na mão?")');
    await js('document.querySelector(".exame-hoje").scrollIntoView()');
    await foto('exame');
  } finally { await fechar(); }
}
console.log('Escrita de memória e conferência das obrigatórias: tudo certo no celular e no computador.');
