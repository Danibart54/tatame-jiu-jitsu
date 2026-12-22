import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { validar, conferirRevisao, verificar } from '../hosting.mjs';

const atual = 'a'.repeat(40);
const anterior = 'b'.repeat(40);

test('Hosting exige SHA completo e diferencia publicação de restauração', () => {
  validar('publicar', atual, atual);
  validar('restaurar', anterior, atual);
  validar('verificar', anterior, atual);
  assert.throws(() => validar('publicar', anterior, atual));
  assert.throws(() => validar('restaurar', atual, atual));
  assert.throws(() => validar('verificar', '--help', atual));
  assert.throws(() => validar('apagar', atual, atual));
});

test('Hosting exige revisão do push exato na main', () => {
  const sucesso = { headSha: atual, headBranch: 'main', event: 'push', conclusion: 'success' };
  conferirRevisao(atual, sucesso);
  assert.throws(() => conferirRevisao(atual, undefined));
  for (const diferenca of [{ headSha: anterior }, { headBranch: 'outro' }, { event: 'pull_request' }, { conclusion: null }, { conclusion: 'failure' }]) {
    assert.throws(() => conferirRevisao(atual, { ...sucesso, ...diferenca }));
  }
});

test('Hosting compara bytes de cada arquivo, inclusive subpastas, e falha se um deles divergir', async t => {
  const pasta = mkdtempSync(join(tmpdir(), 'tatame-hosting-'));
  t.after(() => rmSync(pasta, { recursive: true, force: true }));
  mkdirSync(join(pasta, 'public/js'), { recursive: true });
  writeFileSync(join(pasta, 'public/index.html'), 'Tatame');
  writeFileSync(join(pasta, 'public/js/app.js'), 'app');
  const obter = resposta => async url => {
    const { origin, pathname } = new URL(url);
    assert.equal(origin, 'https://jiu-jitsu-machine.web.app');
    if (pathname === '/index.html') return new Response('Tatame');
    assert.equal(pathname, '/js/app.js');
    return resposta;
  };
  assert.equal(await verificar(pasta, obter(new Response('app')), 1), 2);
  await assert.rejects(verificar(pasta, obter(new Response('antigo')), 1), /js\/app\.js/);
  await assert.rejects(verificar(pasta, obter(new Response('app', { status: 404 })), 1), /js\/app\.js/);
});

test('revisão da curadoria exige o bot, o commit e a main',()=>{
  const r={headSha:atual,headBranch:'main',event:'workflow_dispatch',actor:'github-actions[bot]',conclusion:'success'};
  conferirRevisao(atual,r);
  for(const mod of [{actor:'outro'},{headSha:anterior},{headBranch:'dev'},{conclusion:'failure'}])
    assert.throws(()=>conferirRevisao(atual,{...r,...mod}));
});
