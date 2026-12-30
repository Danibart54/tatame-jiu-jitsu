import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { criarServidor } from '../videos/servidor.mjs';

test('painel local serve apenas a interface, a listagem e a revisão autorizada', async t => {
  const videos = [{ youtube_id: 'abcdef12345' }];
  const gravados = [];
  const servidor = criarServidor({
    listar: () => videos,
    revisar(dados) {
      if (!dados.youtube_id) throw new Error('Falta o vídeo.');
      gravados.push(dados);
      return dados;
    },
  });
  servidor.listen(0, '127.0.0.1');
  await once(servidor, 'listening');
  t.after(() => servidor.close());
  const origin = 'http://127.0.0.1:' + servidor.address().port;
  const pagina = await fetch(origin);
  assert.equal(pagina.status, 200);
  assert.match(pagina.headers.get('content-security-policy'), /frame-src https:\/\/www.youtube-nocookie.com/);
  assert.equal(pagina.headers.get('referrer-policy'), 'strict-origin');
  for (const caminho of ['/painel.css', '/painel.js']) {
    const recurso = await fetch(origin + caminho);
    assert.equal(recurso.status, 200);
    assert.ok((await recurso.text()).length);
  }
  assert.equal((await fetch(origin + '/servidor.mjs')).status, 404);
  assert.deepEqual(await (await fetch(origin + '/api/videos')).json(), videos);

  const headers = { origin, 'X-Tatame': '1', 'Content-Type': 'application/json' };
  const enviar = (body, cab = headers) => fetch(origin + '/api/revisar', { method: 'POST', headers: cab, body });
  const valido = JSON.stringify(videos[0]);
  assert.equal((await enviar(valido, { ...headers, origin: 'https://outro.example' })).status, 403);
  assert.equal((await enviar(valido, { origin })).status, 403);
  assert.equal((await enviar(valido, { 'X-Tatame': '1' })).status, 403);
  assert.equal((await enviar(valido, { ...headers, 'Content-Type': 'text/plain' })).status, 415);
  assert.equal((await enviar('a'.repeat(140000))).status, 413);
  for (const corpo of ['null', '[]', '{']) assert.equal((await enviar(corpo)).status, 400);
  assert.deepEqual(await (await enviar('{}')).json(), { erro: 'Falta o vídeo.' });
  assert.deepEqual(gravados, []);
  assert.deepEqual(await (await enviar(valido)).json(), videos[0]);
  assert.deepEqual(gravados, videos);
});

test('central em modo remoto permite consulta e bloqueia alterações no servidor',async t=>{
  const s=criarServidor({central:()=>({quizzes:[]}),somenteLeitura:true,revisar:()=>assert.fail()});
  s.listen(0,'127.0.0.1');
  await once(s,'listening');
  t.after(()=>s.close());
  const origin='http://127.0.0.1:'+s.address().port;
  assert.deepEqual(await (await fetch(origin+'/api/central')).json(),{quizzes:[]});
  assert.equal((await fetch(origin+'/api/revisar',{method:'POST',headers:{origin}})).status,403);
});

test('diagnóstico verifica o catálogo e exige recusa sem login, sem expor o corpo', async () => {
  const {medirApi} = await import('../videos/servidor.mjs');
  const medidas = await medirApi(async (url, opcoes) => {
    assert.equal(opcoes.credentials, 'omit');
    return Response.json({status:'ok',techniques:500,detalhe:'privado'});
  });
  assert.deepEqual(medidas.map(x=>x.ok),[true,true,false]);
  assert.ok(!JSON.stringify(medidas).includes('privado'));
  const erro = await medirApi(async () => {throw Error('fora');});
  assert.equal(erro.length,1);
  assert.equal(erro[0].ok,false);
});
