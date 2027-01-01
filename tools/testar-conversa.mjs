// Contar o treino falando, resumo da semana e Professor com IA, no celular e no computador.
// Uso: node tools/testar-conversa.mjs [pasta]     (com pasta, guarda as fotos das telas)
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { hoje, somarDias } from '../public/js/nucleo/datas.js';
import { semanaDoResumo } from '../public/js/regras/semana.js';
import { abrirNavegador } from './navegador.mjs';

const pasta = process.argv[2], pedidos = [];
let resposta = null;
const ia = createServer(async (q, r) => {
  const topo = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'Authorization, Content-Type', 'content-type': 'application/json' };
  if (q.method === 'OPTIONS') { r.writeHead(204, topo).end(); return; }
  let t = ''; for await (const p of q) t += p;
  pedidos.push(JSON.parse(t)); r.writeHead(resposta.status ?? 200, topo).end(JSON.stringify(resposta.dados));
});
await new Promise((ok) => { ia.listen(0, '127.0.0.1', ok); });
const seg = semanaDoResumo(hoje()), treino = (id, n, extra) => ({ id, data: somarDias(seg, n), tipos: ['aula', 'rola'], tecnicaIds: [], duracaoMin: 60, criadoEm: `${somarDias(seg, n)}T22:00:00Z`, editadoEm: `${somarDias(seg, n)}T22:00:00Z`, ...extra });
const estado = { versao: 2, atualizadoEm: new Date().toISOString(), treinos: [treino('a', 0, { duvidas: '<b>Quando soltar a manga?</b>', placar: { eu: [{ resultado: 'raspagem', tecnicaId: 'R01' }], sofri: [{ resultado: 'finalizacao', tecnicaId: 'G02' }] } }), treino('b', 2, { placar: { eu: [], sofri: [{ resultado: 'finalizacao', tecnicaId: 'G02' }] } })], analises: [{ id: 'q', data: somarDias(seg, 1), ts: 1, tecnicaId: 'S04', acertos: 2, total: 5 }] };

for (const largura of [360, 1280]) {
  const { origem, enviar, js, ate, fechar } = await abrirNavegador({ largura });
  const conferir = async (x) => assert.ok(await ate(x), x);
  const escrever = (sel, v) => js(`(() => { const c = document.querySelector(${JSON.stringify(sel)}); Object.getOwnPropertyDescriptor(Object.getPrototypeOf(c), 'value').set.call(c, ${JSON.stringify(v)}); c.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  const foto = async (nome) => {
    assert.ok(await js('document.documentElement.scrollWidth <= innerWidth'), 'tela larga demais: ' + nome);
    if (pasta) { const r = await enviar('Page.captureScreenshot', {}); writeFileSync(join(pasta, `${nome}-${largura}.png`), Buffer.from(r.data, 'base64')); }
  };
  try {
    // Microfone de mentira: devolve a frase em dois pedaços, como o navegador faz.
    await enviar('Page.addScriptToEvaluateOnNewDocument', { source: `window.SpeechRecognition = window.webkitSpeechRecognition = class { start() { setTimeout(() => { this.onresult({ results: [[{ transcript: 'tomei armlock da guarda raspei duas vezes' }], [{ transcript: 'quase finalizei' }]] }); }, 50); } stop() { this.onend(); } abort() {} };` });
    await enviar('Page.navigate', { url: origem + '/#/hoje' });
    await conferir('document.querySelector("[data-treino]")');
    await js(`localStorage.setItem('tatame.progresso.v1', ${JSON.stringify(JSON.stringify(estado))}); localStorage.setItem('tatame.nuvem.teste', '1'); localStorage.setItem('tatame.nuvem.teste.logado', '1'); localStorage.setItem('tatame.professor.teste', 'http://127.0.0.1:${ia.address().port}')`);
    await enviar('Page.navigate', { url: origem + '/?a#/hoje' });
    await conferir('document.querySelector("[data-treino]")');
    await js('document.querySelector("[data-treino]").click()');
    await conferir('document.querySelector("[data-falar]")');
    await js('document.querySelector("[data-falar]").click()');
    await conferir('document.querySelectorAll("[data-contar] li").length === 2 && document.querySelector("[data-contar]").textContent.includes("quase finalizei")');
    await js('document.querySelector("[data-falar]").click()');
    await foto('contar');
    await js('document.querySelector("[data-usar]").click()');
    await conferir(`document.querySelector('[data-somar="eu:raspagem"] .digito')?.textContent === '2' && document.querySelector('[data-final="sofri:0"]')?.value === 'G02' && document.querySelector('#funcionou-rola').value === 'quase finalizei'`);
    assert.equal(await js(`JSON.parse(localStorage.getItem('tatame.progresso.v1')).treinos.length`), 2, 'nada foi salvo antes do Salvar');
    await js('document.querySelector("[data-form-treino]").requestSubmit()');
    await conferir(`JSON.parse(localStorage.getItem('tatame.progresso.v1')).treinos.length === 3`);

    await enviar('Page.navigate', { url: origem + '/?b#/semana' });
    await conferir('document.querySelector("#prioridade") && document.querySelector("main").textContent.includes("O que mais pegou você")');
    assert.ok(await js(`!document.querySelector('.nota-texto b') && document.querySelector('.nota-texto').textContent.includes('<b>')`), 'dúvida sai como texto');
    await foto('semana');
    await js(`document.querySelector('[aria-label="Semana anterior"]').click()`);
    await conferir('document.querySelector("main").textContent.includes("Nenhum treino ou quiz registrado")');

    // Quiz: a pergunta mostra de onde a técnica parte e explica a pegada de kimura.
    await enviar('Page.navigate', { url: origem + '/?q#/tecnica/L02' });
    await conferir(`[...document.querySelectorAll('main button')].some((b) => /Analisar esta/.test(b.textContent))`);
    await js(`[...document.querySelectorAll('main button')].find((b) => /Analisar esta/.test(b.textContent)).click()`);
    await conferir('document.querySelector("[data-comecar]")'); await js('document.querySelector("[data-comecar]").click()');
    await conferir('document.querySelector("[data-cena-pergunta] figure canvas") || document.querySelector("[data-trecho-pergunta]")');
    let explicou = false;
    for (let i = 0; i < 5; i++) {
      if (await js(`/pegada de kimura/i.test(document.querySelector('#enunciado').textContent + document.querySelector('.alternativas').textContent)`)) { await conferir('document.querySelector("[data-termo=pegada-kimura] canvas")'); explicou = true; }
      await foto(`quiz-${i}`); await js('document.querySelector(".alternativa").click()'); await conferir('document.querySelector("[data-proxima]")'); await js('document.querySelector("[data-proxima]").click()');
      await conferir(i < 4 ? '!document.querySelector("[data-proxima]")' : 'document.querySelector(".resultado")');
    }
    assert.ok(explicou, 'L02 sempre tem pergunta com a pegada de kimura');

    await enviar('Page.navigate', { url: origem + '/?c#/professor' });
    await conferir('document.querySelector("[data-ligar-ia]") && !document.querySelector("[data-ligar-ia]").checked');
    await conferir('document.querySelector("main").textContent.includes("Você sofreu essa finalização em 3 de 3")');
    const perguntar = async (x) => { await escrever('#prof-duvida', x); await js('document.querySelector("#prof-duvida").form.requestSubmit()'); };
    pedidos.length = 0;
    await perguntar('Como defender o armlock da guarda?');
    await conferir('document.querySelectorAll(".prof-resposta").length === 1');
    assert.equal(pedidos.length, 0, 'desligada, nada sai do aparelho');
    await conferir(`import('./js/nucleo/sincronizacao.js').then((S) => !!S.usuarioAtual())`);
    await js('document.querySelector("[data-ligar-ia]").click()');
    resposta = { dados: { resposta: 'Você foi pego duas vezes. Junte as mãos e <b>empilhe</b> antes de tirar o braço.', acao: 'Treine o empilhamento.', fichas: ['S15'] } };
    await perguntar('Como paro de tomar armlock da guarda?');
    await conferir('document.querySelector("[data-ia=pronta]")?.textContent.includes("<b>empilhe</b>")');
    assert.ok(!JSON.stringify(pedidos).includes('manga'), 'a dúvida pessoal não foi');
    await foto('professor');
    resposta = { dados: { resposta: 'Entre no berimbolo e termine nas costas dele agora.', acao: '', fichas: ['S15'] } };
    await perguntar('E se ele defender o armlock?');
    await conferir('document.querySelector("[data-ia=erro]")?.textContent.includes("saiu das fichas")');
    resposta = { status: 429, dados: { erro: 'Você chegou ao limite de perguntas à IA de hoje. Amanhã tem mais.' } };
    await perguntar('Como passar a guarda fechada?');
    await conferir('[...document.querySelectorAll("[data-ia=erro]")].some((x) => x.textContent.includes("limite"))');
    const n = pedidos.length; await perguntar('Estou com dor no joelho');
    await conferir('document.querySelector("[role=log]").textContent.includes("Interrompa o treino")'); assert.equal(pedidos.length, n, 'dor não vai para a IA');
  } finally { await fechar(); }
}
ia.close();
console.log('Contar o treino, resumo da semana, cena da pergunta e Professor com IA: tudo certo no celular e no computador.');
