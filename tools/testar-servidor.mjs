// O app conversando com o servidor do Tatame: primeiro envio, sem internet, volta, outro aparelho e servidor fora do ar.
// Uso: node tools/testar-servidor.mjs            servidor de mentira (tools/servidor-teste.mjs)
//      SERVIDOR=http://127.0.0.1:3000 node tools/testar-servidor.mjs   uma API local de verdade, que aceite o login "teste"
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { abrirNavegador } from './navegador.mjs';
import { desempacotar, empacotar } from '../public/js/nucleo/pacote.js';
import { abrirServidor } from './servidor-teste.mjs';

const servidor = process.env.SERVIDOR ? { url: process.env.SERVIDOR, fechar() {}, derrubar: null } : await abrirServidor();
const exemplo = JSON.parse(readFileSync(new URL('fixtures/estado-v1-exemplo.json', import.meta.url), 'utf8')).estado;
const api = async (caminho, opcoes = {}) => (await fetch(servidor.url + '/api/v1' + caminho, { ...opcoes, headers: { authorization: 'Bearer teste', 'content-type': 'application/json' } })).json();
const la = async () => { const r = await api('/me/state'); return { versao: r.version, estado: r.body && await desempacotar(r.body) }; };
const { origem, enviar, js, ate, fechar } = await abrirNavegador({ largura: 390 });
const conferir = async (x) => assert.ok(await ate(x), x);
const cartao = 'document.querySelector("[data-servidor]")';
const agora = () => js(`import('./js/nucleo/servidor.js').then((m) => m.sincronizar())`);
try {
  await enviar('Page.navigate', { url: origem + '/#/hoje' });
  await conferir('document.querySelector("main h2")');
  await js(`localStorage.setItem('tatame.progresso.v1', ${JSON.stringify(JSON.stringify(exemplo))}); localStorage.setItem('tatame.nuvem.teste', '1'); localStorage.setItem('tatame.nuvem.teste.logado', '1'); localStorage.setItem('tatame.servidor.teste', ${JSON.stringify(servidor.url)})`);
  await enviar('Page.navigate', { url: origem + '/?a#/progresso' });
  await conferir('document.querySelector("main h2")');
  await js(`[...document.querySelectorAll('main nav button')].find((b) => b.textContent === 'Ajustes').click()`);
  await conferir('document.querySelector("[data-sync-agora]")');
  await agora();
  await conferir(`${cartao}?.dataset.servidor === 'igual'`);
  const primeiro = await la();
  assert.equal(primeiro.estado.treinos.length, exemplo.treinos.length);
  console.log(`  ✓ primeiro login leva o histórico: ${exemplo.treinos.length} treinos no servidor, conferidos com o aparelho`);

  // Segunda auditoria depois de 24 h. Uma única renovação de login após 401.
  await js(`{
    const chave = 'tatame.servidor', m = JSON.parse(localStorage.getItem(chave));
    localStorage.setItem(chave, JSON.stringify({ ...m, desde: Date.now()-90000000, verificadoEm: 0 }));
    const original = window.fetch;
    window.tentativas = 0;
    window.fetch = (...args) => {
      if (String(args[0]).endsWith('/me/state/version') && ++window.tentativas === 1) return Promise.resolve(new Response('', {status:401}));
      return original(...args);
    };
  }`);
  await agora();
  await conferir(`window.tentativas === 2 && JSON.parse(localStorage.getItem('tatame.servidor')).pronto`);
  await agora();
  await conferir(`${cartao}?.textContent.includes('PostgreSQL prioritário')`);
  console.log('  ✓ renova login uma vez e prioriza o servidor após duas conferências');

  await enviar('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await js(`import('./js/nucleo/estado.js').then((E) => { E.salvarTreino({ data: '2026-12-20', tipos: ['aula'], tecnicaIds: [], funcionou: 'sem internet' }); })`);
  await agora();
  await conferir(`${cartao}?.dataset.servidor === 'esperando'`);
  assert.equal((await la()).versao, primeiro.versao);
  await enviar('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await conferir(`${cartao}?.dataset.servidor === 'igual'`);
  assert.ok((await la()).estado.treinos.some((t) => t.funcionou === 'sem internet'));
  console.log('  ✓ treino sem internet fica no aparelho e sobe sozinho quando ela volta');

  const { versao, estado } = await la();
  estado.treinos.push({ ...estado.treinos[0], id: 'outro-aparelho', funcionou: 'no computador' }); estado.atualizadoEm = new Date().toISOString();
  await api('/me/state', { method: 'PUT', body: JSON.stringify({ base: versao, body: await empacotar(estado) }) });
  await agora();
  await conferir(`(JSON.parse(localStorage.getItem('tatame.progresso.v1')).treinos.some((t) => t.id === 'outro-aparelho'))`);
  await conferir(`JSON.parse(localStorage.getItem('tatame.nuvem.teste.dados') ?? '{}').treinos?.some((t) => t.id === 'outro-aparelho')`);
  console.log('  ✓ o que outro aparelho enviou chega aqui e segue para o Firestore');

  // Agentes: a chave nasce no app, a sugestão aparece em Hoje e só muda algo com o toque.
  await conferir(`document.querySelector('[data-agentes="desligado"]')`);
  await js(`document.querySelector('[data-criar-chave]').click()`);
  await conferir(`document.querySelector('[data-chave]')?.textContent.startsWith('tatame_agente_') && document.querySelector('[data-agentes="ligado"]')`);
  assert.ok(!await js(`Object.values(localStorage).some((v) => v.includes('tatame_agente_'))`), 'a chave não fica no aparelho');
  if (servidor.conta) {
    const texto = { agent: 'estrategista', reason: 'Três armlocks sofridos em 30 dias.', status: 'pending', createdAt: new Date().toISOString() };
    servidor.conta('teste').agentes.sugestoes.push({ ...texto, id: 'ruim', kind: 'tecnica', target: 'ZZ99', title: 'Ficha que não existe' }, { ...texto, id: 's1', kind: 'tecnica', target: 'S15', title: '<img src=x onerror=window.furou=1>' }, { ...texto, id: 's2', kind: 'ciclo', target: 'saidas', title: 'Duas semanas de saídas' });
    await js(`import('./js/nucleo/agentes.js').then((A) => A.atualizarAgentes(true)).then(() => { location.hash = '#/hoje'; })`);
    await conferir(`document.querySelector('[data-sugestao="tecnica"] h3')?.textContent.startsWith('<img')`);
    assert.ok(!await js('window.furou'), 'texto de fora não vira código');
    const plano = `Object.values(JSON.parse(localStorage.getItem('tatame.progresso.v1')).planos ?? {}).some((p) => p.tecnicaId === 'S15')`;
    assert.ok(!await js(plano), 'nada muda antes do toque');
    await js(`document.querySelector('[data-aceitar-sugestao]').click()`);
    await conferir(plano);
    await conferir(`document.querySelector('[data-sugestao="ciclo"]')`);
    await js(`document.querySelector('[data-dispensar-sugestao]').click()`);
    await conferir(`!document.querySelector('[data-sugestao]')`);
    await js('new Promise((ok) => setTimeout(ok, 1500))');
    assert.deepEqual(servidor.conta('teste').agentes.sugestoes.map((s) => s.status), ['pending', 'accepted', 'dismissed']);
    await js(`location.hash = '#/progresso#ajustes'`);
    await conferir(`document.querySelector('[data-desligar-agentes]')`);
    await js(`document.querySelector('[data-desligar-agentes]').click()`);
    await conferir(`document.querySelector('[data-agentes="desligado"]')`);
  }
  console.log('  ✓ agentes: chave criada no app, sugestão só vale com o toque, e desligar corta');

  if (servidor.derrubar) {
    servidor.derrubar(true); await agora();
    await conferir(`${cartao}?.dataset.servidor === 'esperando'`);
    assert.ok(await js(`import('./js/nucleo/sincronizacao.js').then((S) => S.sincronizar().then(() => S.obterSituacao().estado === 'sincronizado'))`));
    console.log('  ✓ com o servidor fora do ar, o Firestore segue salvando');
    servidor.derrubar(false);
  }
  await js(`document.querySelector('[data-sair]').click()`);
  await conferir(`!${cartao}`);
  await conferir(`document.querySelector('[data-agentes="sem-conta"]') && document.querySelector('[data-entrar-agentes]')`);
  console.log('  ✓ ao sair da conta, o envio para');
} finally { await fechar(); await servidor.fechar(); }
