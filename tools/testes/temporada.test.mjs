import test from 'node:test';
import assert from 'node:assert/strict';
import { carga, estabilidade } from '../../jornada/src/regras/temporada.ts';
import { lerCSV, cabecalho } from '../../jornada/src/regras/relogio.ts';
import { custoProteina, somarCampo } from '../../prato/src/regras/rotulos.ts';
import { apitar } from '../../app/src/pecas/placar.ts';
test('esforço ausente e notas inválidas não viram carga', () => {
  assert.deepEqual(
    carga([{ id: 'a', duracaoMin: 60 }, { id: 'b', duracaoMin: 40 }, { id: 'c' }], { a: 8, b: 11, c: 5 }),
    { n: 1, total: 3, valor: 480 },
  );
  assert.equal(carga([], {}).valor, null);
});
test('estabilidade exige duas amostras suficientes', () => {
  const a = { total: 15, acertos: 9, pesos: [80, 81, 79] };
  assert.deepEqual(estabilidade(a, a), { peso: true, tecnica: true });
  assert.deepEqual(estabilidade(a, { ...a, total: 14, pesos: [80] }), { peso: false, tecnica: false });
});
test('sódio zero é conhecido e desconhecido não conta', () => {
  assert.deepEqual(
    somarCampo(
      ['a', 'b', 'c'].map((alimentoId) => ({ alimentoId, gramas: 50 })),
      'Sódio',
      (i) => (i === 'a' ? {} : { Sódio: i === 'b' ? 0 : 140 }),
    ),
    { valor: 70, n: 2 },
  );
  assert.equal(custoProteina(20, 25), 2);
  assert.equal(custoProteina(30, 0), null);
});
test('faltas, desempate e encerramento', () => {
  const f = { lado: 0, acao: 'Falta grave' };
  assert.equal(apitar([f]).lider, 1);
  assert.deepEqual(apitar([f, f, f]).atletas[1], { pontos: 2, vantagens: 1, faltas: 0 });
  assert.equal(apitar([f, f, f, f, { lado: 0, acao: 'Finalização' }]).vencedor, 1);
  assert.equal(
    apitar([
      { lado: 0, acao: 'Passagem' },
      { lado: 1, acao: 'Finalização' },
    ]).vencedor,
    1,
  );
});
test('relógio preserva ausências e rejeita duplicatas, datas e medições inválidas', () => {
  const ler = (x) => lerCSV(cabecalho + '\n' + x, '2026-10-12'),
    linha = '2026-01-01,0,470,,45';
  assert.deepEqual(ler(linha), [{ data: '2026-01-01', passos: 0, sono: 470, minutos: 45 }]);
  for (const x of [
    linha + '\n' + linha,
    '2026-02-29,1,,,',
    '2026-12-31,1,,,',
    '2026-02-02,,,500,',
    '2026-01-01,,,,',
  ])
    assert.throws(() => ler(x));
});

import { indicadores } from '../videos/desempenho.mjs';
import { ocultarDados } from '../../public/js/nucleo/armazenamento.js';
test('histórico do agente omite os dados da tarefa e só calcula taxa de encerradas', () => {
  const tarefas = ['concluida', 'falha', 'pausada', 'incerta', 'pausada', 'pausada'].map((estado, inicio) => ({
    estado,
    inicio,
    tentativas: 1,
    agente: 'um',
    etapa: 'testar',
    resultado: { nome: 'pessoal' },
  }));
  const [a, b] = indicadores({ testar: 'um', ver: 'dois' }, tarefas, []);
  assert.equal(a.taxaConclusao, 50);
  assert.equal(b.taxaConclusao, null);
  assert.equal(a.recentes.length, 5);
  assert.deepEqual(a.recentes[0], { etapa: 'testar', estado: 'pausada', em: 5 });
});
test('diagnóstico oculta e-mail, credenciais e endereço do banco', () => {
  const texto = ocultarDados(
    'falha em postgresql://usuario:segredo@exemplo/db com teste@exemplo.org token=segredo e Bearer segredo',
  );
  assert.doesNotMatch(texto, /segredo|usuario|exemplo|@/);
  assert.match(texto, /falha/);
});
