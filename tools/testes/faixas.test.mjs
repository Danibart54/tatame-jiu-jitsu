import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { faixaAtual, marcosDominio } from '../../public/js/regras/faixas.js';
import { jornada, faixasHtml } from '../../public/js/telas/faixas.js';
import { base } from '../../public/js/nucleo/dados.js';
import * as E from '../../public/js/nucleo/estado.js';

const tecnicas = JSON.parse(readFileSync(new URL('../../public/data/tecnicas.json', import.meta.url))).tecnicas;
const perfil = n => ({ progresso: Object.fromEntries(tecnicas.slice(0,n).map((t,i) => [
  t.id, { dominada: true, dominadaEm: i ? '2025-02-10' : '2025-01-10', aprovacoes: 4, tentativas: 4, acertos: 20, perguntas: 20 },
])), conquistas: {} });

test('a faixa usa técnicas distintas dominadas e mantém metas fixas ao expandir a base', () => {
  for (const [n, cor, grau] of [[0,'branca',0],[1,'branca',1],[4,'branca',4],[5,'azul',0],[20,'roxa',0],[50,'marrom',0],[100,'preta',0],[200,'preta',4]]) {
    const e = perfil(n);
    e.progresso[tecnicas[n].id] = { aprovacoes: 10 };
    const f = faixaAtual(e, [...tecnicas,{id:'novo'}]);
    assert.deepEqual([f.cor, f.grau, f.atual], [cor, grau, n]);
    assert.equal(f.seguinte == null, n === 200);
  }
  assert.equal(new Set(marcosDominio({},tecnicas).map(m => m.id)).size,24);
});

test('perfil antigo preserva graduação na primeira revisão reaberta, na mescla e no backup', () => {
  const dados = JSON.parse(readFileSync(new URL('../../public/data/tecnicas.json', import.meta.url)));
  Object.assign(base, dados, {porId: new Map(tecnicas.map(t => [t.id,t]))});
  E.iniciar({carregar: () => ({ versao:2, ...perfil(5), analises: [], treinos: [] }), salvar(){}});
  E.aplicarRedirecionamentos();
  const antes = structuredClone(E.obter());
  assert.equal(antes.conquistas['dominio-1'], '2025-01-10');
  assert.equal(antes.conquistas['dominio-5'], '2025-02-10');
  E.registrarAnalise({tecnicaId:tecnicas[0].id, modo:'avulsa', acertos:2, total:5});
  const e = E.lerBackup(E.exportar()).estado;
  assert.equal(faixaAtual(e, tecnicas).cor,'azul');
  assert.equal(faixaAtual(e, tecnicas).atual,4);
  assert.equal(faixaAtual(e, tecnicas).seguinte.meta,8);
  assert.equal(E.mesclar(e,antes).conquistas['dominio-5'],'2025-02-10');
});

test('jornada combina arquivo anual e registros recentes sem inventar eventos ou injetar HTML', () => {
  const e = { ...perfil(1), treinos: [{ data:'2099-01-01' }], analises: [{data:'2025-01-01'}],
    analisesArquivadas:{ anos:{2023:{dias:{'2023-05-07':[]}}} }, conquistas: {x:'2024-01-01',y:'2024-02-31'} };
  const marcos = [{ id:'x',nome:'<teste>' },{ id:'y',nome:'inválido' }];
  assert.deepEqual(jornada(e,tecnicas,marcos,'2026-01-01').map(x => x.data),['2025-01-10','2024-01-01','2023-05-07']);
  const html = faixasHtml(e,tecnicas,marcos);
  assert.ok(html.includes('&lt;teste&gt;') && !html.includes('<teste>'));
  assert.ok(!faixasHtml(e,tecnicas,marcos,true).includes('Minha jornada'));
  assert.equal(jornada({},tecnicas,marcos).length,0);
});
