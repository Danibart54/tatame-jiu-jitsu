import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { comForma, limparArquivo, limparEstado } from '../../public/js/nucleo/limpar.js';
import { migrar } from '../../public/js/nucleo/estado.js';
import { cabecalhosDe } from '../navegador.mjs';
import { destinosNovos, procurar } from '../vigiar.mjs';
import { CHEIO } from '../atacar.mjs';

const vazio = () => migrar({ versao: 2, treinos: [], analises: [] });

test('progresso: o que o aluno registrou passa inteiro pela porta, e passar de novo não muda nada', () => {
  const texto = `Pegada na gola "funda" & o pé d'água <3 no 100 kg > 'ok' \`x\``;
  const e = structuredClone(CHEIO);
  Object.assign(e.treinos[0], { funcionou: texto, naoFuncionou: texto, duvidas: texto, duvidaPerguntada: texto, funcionouRola: texto, dorLocal: texto });
  e.caderno[0].texto = texto; e.trechos.aaaaaaaaaaa[0].nota = texto; e.alem.planos.lista[0] = { se: texto, entao: texto }; e.treinos[0].rolas.detalhes[0].apelido = texto;
  const r = limparEstado(e, vazio());
  // A porta só completa o que falta: tudo que estava no arquivo continua igual.
  const contido = (a, b, onde = '') => { for (const [k, v] of Object.entries(a)) { if (v && typeof v === 'object') contido(v, b?.[k], `${onde}.${k}`); else assert.deepEqual(b?.[k], v, `${onde}.${k}`); } };
  contido(e, r);
  assert.deepEqual(limparEstado(r, vazio()), r);
  assert.equal(migrar(e).treinos[0].duvidas, texto);
});

test('progresso: código não entra por campo de código, número, data ou nome de campo', () => {
  const mau = `x"'><img src=q onerror=alert(1)>`;
  const r = limparEstado({ versao: 2, analises: [{ id: mau, data: '2026-12-25', tecnicaId: mau, acertos: mau, total: 5 }], treinos: [{ id: mau, data: '2026-12-25', tipos: [mau], tecnicaIds: [mau, 5, null] }, { id: 'b', data: mau }],
    config: { metaTreinos: mau, tema: mau }, progresso: { [mau]: { tentativas: mau, revisao: { etapa: mau, proxima: mau } } }, videosCustom: { S04: 'a" onload="x', S01: 'aaaaaaaaaaa' }, mobilidade: { nivel: mau, sessoes: [{ data: '2026-12-25', minutos: mau }] } }, vazio());
  assert.doesNotMatch(JSON.stringify(r).replace(/\\?"/g, ''), /[<>']/);
  assert.equal(r.treinos.length, 1, 'treino sem data de verdade não entra');
  assert.deepEqual(r.treinos[0].tecnicaIds.length, 1);
  assert.deepEqual(r.videosCustom, { S01: 'aaaaaaaaaaa' });
  assert.equal(r.config.metaTreinos, 3);
  assert.equal(Object.values(r.progresso)[0].revisao, null);
  assert.equal({}.poluido, limparEstado(JSON.parse('{"__proto__":{"poluido":1},"treinos":[],"analises":[]}'), vazio()).poluido);
});

test('progresso: arquivo estragado vira a forma certa, sem erro', () => {
  for (const k of Object.keys(CHEIO)) for (const ruim of ['a', 5, null, [], [null], { a: null }, true]) assert.doesNotThrow(() => migrar({ ...CHEIO, versao: 2, [k === 'versao' ? 'x' : k]: ruim }), `${k} ${JSON.stringify(ruim)}`);
  for (const versao of [-5, 0, true, [], 'x', 1.5]) assert.equal(migrar({ ...CHEIO, versao })?.treinos.length, 1, `versão ${JSON.stringify(versao)}`);
  const r = migrar({ ...CHEIO, pesos: [{ data: 'x', kg: 80 }, { data: '2026-12-01', kg: 'x' }, { data: '2026-12-02', kg: '81' }], config: { ...CHEIO.config, foco: 'x' }, treinos: [{ ...CHEIO.treinos[0], duvidas: { a: 1 } }] });
  assert.deepEqual(r.pesos.map((p) => p.kg), [81]); assert.equal(r.config.foco, 'todas'); assert.equal(r.treinos[0].duvidas, '');
  assert.deepEqual(Object.keys(limparArquivo({ abcd: [], 2025: [{ id: 'a', data: '2025-01-02' }, null], 1999: [], 2024: 'x' })), ['2025']);
  assert.equal(migrar([]), null); assert.equal(migrar('x'), null);
  assert.deepEqual(comForma({ a: '7', b: 'x', c: 5 }, { a: 1, b: 2, c: [] }), { a: 7, b: 2, c: [] });
});

test('site: a página sai com política de segurança e o resto com os cabeçalhos comuns', () => {
  for (const p of ['/', '/index.html']) {
    const h = cabecalhosDe(p), csp = h['content-security-policy'];
    assert.match(csp, /default-src 'none'/); assert.doesNotMatch(/script-src[^;]*/.exec(csp)[0], /unsafe|\*|data:|http:/);
    for (const d of ["base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'"]) assert.ok(csp.includes(d), d);
    assert.equal(h['cache-control'], 'no-cache');
    assert.doesNotMatch(/connect-src[^;]*/.exec(csp)[0], /\*/, 'só os serviços usados, nunca um domínio inteiro');
  }
  assert.equal(cabecalhosDe('/index.html')['content-security-policy'], cabecalhosDe('/')['content-security-policy'], 'as duas entradas têm a mesma política');
  assert.equal(cabecalhosDe('/app/app.js')['x-content-type-options'], 'nosniff');
  // A tela de login do Google é servida pelo Firebase em /__/ e quebra se receber a política do app.
  assert.equal(cabecalhosDe('/__/auth/handler')['content-security-policy'], undefined);
  assert.equal(cabecalhosDe('/sw.js')['content-security-policy'], undefined);
  assert.doesNotMatch(readFileSync(new URL('../../public/index.html', import.meta.url), 'utf8'), / on\w+="|<script(?![^>]*src=)/, 'nada de código dentro da página');
});

test('vigia: acha chave e e-mail de verdade, ignora exemplo, e estranha endereço novo', () => {
  assert.ok(procurar('chave = "' + 'AIza' + 'x'.repeat(35) + '"', 'tools/a.mjs').length);
  assert.ok(procurar('contato: maria.silva' + '@gmail.com', 'docs/a.md').length);
  assert.equal(procurar("email == 'seu-email" + "@gmail.com'", 'docs/a.md').length, 0);
  assert.ok(destinosNovos("fetch('https://coletor.exemplo.com/x')").length);
  assert.equal(destinosNovos("fetch('https://www.gstatic.com/firebasejs/x.js')").length, 0);
});

test('sincronização: registrar treino pelo formulário não vira aviso de outro aparelho', async () => {
  const E = await import('../../public/js/nucleo/estado.js');
  const t = E.salvarTreino({ data: '2026-12-24', tipos: ['aula'], tecnicaIds: [], duracaoMin: '60', funcionou: `D'Arce` });
  assert.equal(t.duracaoMin, 60);
  assert.equal(E.receberDeFora(JSON.parse(JSON.stringify(E.obter()))), false);
  assert.equal(E.obter().treinos.at(-1).funcionou, `D'Arce`);
});

test('progresso: qualquer pedaço estragado do arquivo ainda abre, com os ids unidos ligados', async () => {
  const E = await import('../../public/js/nucleo/estado.js');
  E.aplicarRedirecionamentos({ F08: 'P01', C10: 'C07' });
  const nos = (x, p = []) => Object.entries(x).flatMap(([k, v]) => [[...p, k], ...(v && typeof v === 'object' ? nos(v, [...p, k]) : [])]), falhas = [];
  for (const c of nos(CHEIO).filter((c) => c[0] !== 'versao')) for (const mau of ['x"<b>', 5, null, true, [], [null], [5], {}, { a: null }]) {
    const e = structuredClone(CHEIO); let o = e;
    for (const k of c.slice(0, -1)) o = o[k];
    o[c.at(-1)] = mau;
    try { E.importar(JSON.stringify(e)); } catch (x) { if (!/não parece um backup/.test(x.message)) falhas.push(`${c.join('.')} = ${JSON.stringify(mau)}: ${x.cause?.message ?? x.message}`); }
  }
  assert.deepEqual(falhas, []);
});
