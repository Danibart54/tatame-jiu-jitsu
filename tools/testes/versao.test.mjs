import test from 'node:test';
import assert from 'node:assert/strict';
import { aoChegarVersao, temVersaoNova, vigiar } from '../../public/js/nucleo/versao.js';

function abrir({ controller = {}, protocol = 'https:' } = {}) {
  const sw = Object.assign(new EventTarget(), { controller }), janela = new EventTarget();
  let recargas = 0;
  janela.location = { protocol, reload: () => { recargas++; } };
  vigiar(sw, janela);
  return { trocar: () => sw.dispatchEvent(new Event('controllerchange')), fazer: (e) => janela.dispatchEvent(new Event(e)), recargas: () => recargas };
}

test('versão nova entra sozinha, mesmo que chegue antes de a tela existir', () => {
  const a = abrir();
  a.trocar(); assert.equal(a.recargas(), 1);
  a.trocar(); assert.equal(a.recargas(), 1, 'não recarrega duas vezes');
});

test('versão nova espera quem já tocou no app e entra na troca de tela', () => {
  for (const toque of ['pointerdown', 'keydown']) {
    const a = abrir();
    a.fazer(toque); a.fazer('hashchange'); assert.equal(a.recargas(), 0, 'sem versão nova, trocar de tela não recarrega');
    a.trocar(); assert.equal(a.recargas(), 0);
    a.fazer('hashchange'); assert.equal(a.recargas(), 1);
  }
});

test('quem fica na mesma tela recebe o aviso, e só quando a versão está pronta', () => {
  let avisos = 0; const parar = aoChegarVersao(() => { avisos++; }), a = abrir();
  a.fazer('pointerdown'); assert.equal(avisos, 0);
  a.trocar(); a.trocar(); assert.deepEqual([avisos, temVersaoNova(), a.recargas()], [1, true, 0]);
  parar();
});

test('na primeira visita e sem service worker nada recarrega', () => {
  const a = abrir({ controller: null });
  a.trocar(); a.fazer('hashchange'); assert.equal(a.recargas(), 0);
  assert.doesNotThrow(() => vigiar(undefined, {}));
});
