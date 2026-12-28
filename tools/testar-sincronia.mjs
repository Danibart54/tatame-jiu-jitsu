// Confere a sincronização com os dados novos (rolas, missões, simulador, plano "Meu jogo"):
// 1) nada se perde ao juntar dois aparelhos; 2) o progresso de um aluno intenso cabe na nuvem.
// Uso: node tools/testar-sincronia.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const { base } = await import('../public/js/nucleo/dados.js');
const t = JSON.parse(readFileSync(new URL('../public/data/tecnicas.json', import.meta.url)));
Object.assign(base, t, { porId: new Map(t.tecnicas.map((x) => [x.id, x])), trilhas: { sequencia: [], principio: [], bloco: [] }, trilhaPorId: new Map() });
const E = await import('../public/js/nucleo/estado.js');
const { empacotar } = await import('../public/js/nucleo/pacote.js');
const ok = (m) => console.log('  ✓ ' + m);
const copia = (x) => JSON.parse(JSON.stringify(x));
const novo = () => { let s = null; E.iniciar({ carregar: () => s, salvar: (e) => { s = copia(e); return true; } }); return copia(E.obter()); };
const dia = (n) => new Date(Date.UTC(2026, 0, 1 + n)).toISOString().slice(0, 10);

console.log('Juntar dois aparelhos');
{
  const ini = novo();
  const treino = (id, extra) => ({ id, data: dia(1), tipos: ['rola'], tecnicaIds: ['G03'], editadoEm: '2026-01-02T10:00:00Z', ...extra });
  const rolas = { faixas: ['azul'], detalhes: [{ apelido: 'Parceiro', eventos: [{ tipo: 'raspagem', tecnicaId: 'R01', posicao: 'Guarda fechada' }] }], dificuldades: ['Costas'], tentativas: [{ tecnicaId: 'G03', total: 3 }] };
  const missoes = [{ id: 'm1', total: 2, concluida: true }];
  const a = { ...copia(ini), atualizadoEm: '2026-01-02T10:00:00Z', treinos: [treino('ta', { rolas, missoes })] };
  const b = { ...copia(ini), atualizadoEm: '2026-01-02T11:00:00Z', treinos: [treino('tb', {})] };
  for (const junto of [E.mesclar(a, b), E.mesclar(b, a)]) {
    assert.deepEqual(junto.treinos.map((x) => x.id).sort(), ['ta', 'tb']);
    const ta = junto.treinos.find((x) => x.id === 'ta');
    assert.deepEqual(ta.rolas, rolas);
    assert.deepEqual(ta.missoes, missoes);
  }
  ok('rolas e missões de um aparelho sobrevivem à mudança do outro');

  const plano = [{ id: 1, pai: 0, tecnicaId: 'G03' }];
  let s = null;
  E.iniciar({ carregar: () => s, salvar: (e) => { s = copia(e); return true; } });
  E.definirConfig({ jogoPessoal: plano });
  const celular = { ...copia(E.obter()), atualizadoEm: '2026-01-03T10:00:00Z' };
  // O tablet ficou sem internet com o plano antigo (vazio) e depois registrou outra coisa.
  const tablet = { ...copia(ini), atualizadoEm: '2026-01-03T12:00:00Z', config: { ...copia(ini).config, jogoPessoal: [] } };
  for (const junto of [E.mesclar(celular, tablet), E.mesclar(tablet, celular)]) assert.deepEqual(junto.config.jogoPessoal, plano);
  ok('um aparelho desatualizado não apaga o plano "Meu jogo"');
}

console.log('Tamanho na nuvem');
{
  const ids = t.tecnicas.map((x) => x.id);
  const id = (p, n) => p + String(n).padStart(8, '0') + '-' + crypto.randomUUID().slice(9);
  // Texto sem repetição de propósito: letra repetida compactaria de mentira. Frase de verdade compacta melhor que isto.
  const frase = (n) => Array.from({ length: n }, () => 'aeiourstlnmdcpv '[Math.floor(Math.random() * 16)]).join('');
  const PERFIS = {
    normal: { analises: 3, treinos: 3, rolas: 2, eventos: 1, placar: 2, texto: 40 },
    intenso: { analises: 5, treinos: 4, rolas: 4, eventos: 4, placar: 7, texto: 75 },
  };
  const montar = (p, dias) => {
    const e = novo();
    let n = 0;
    for (let d = 0; d < dias; d++) {
      const data = dia(d);
      for (let k = 0; k < p.analises; k++) {
        const tec = ids[(d * p.analises + k) % ids.length];
        e.analises.push({ id: id('a', n++), data, ts: Date.parse(data), tecnicaId: tec, acertos: 4, total: 5, aprovada: true, modo: 'trilha', revisao: false, perguntas: [1, 2, 3, 4, 5].map((q) => `${tec}-Q${q}`), erradas: [`${tec}-Q2`] });
        e.progresso[tec] = { tentativas: 3, acertos: 12, perguntas: 15, ultima: data, revisao: { etapa: 2, proxima: data } };
      }
      if (d % 7 < p.treinos) e.treinos.push({
        id: id('t', d), data, tipos: ['aula', 'rola'], modalidade: 'gi', duracao: 60, intensidade: 'media', tecnicaIds: [ids[d % 300]], editadoEm: data + 'T22:00:00.000Z',
        funcionou: frase(p.texto), naoFuncionou: frase(p.texto), funcionouRola: frase(p.texto), duvidas: frase(p.texto),
        placar: { inicio: 'pe', eu: Array(p.placar).fill({ resultado: 'finalizacao', tecnicaId: 'G03', posicao: 'Guarda fechada' }), sofri: [] },
        rolas: { faixas: Array(p.rolas).fill('azul'), detalhes: Array(p.rolas).fill({ apelido: 'Parceiro', eventos: Array(p.eventos).fill({ tipo: 'raspagem', tecnicaId: 'R01', posicao: 'Guarda fechada' }) }), dificuldades: ['Costas'], tentativas: [{ tecnicaId: 'G03', total: 5 }] },
      });
      if (d % 7 === 5) e.simulacoes.push({ id: id('s', d), ts: Date.parse(data), data, estilo: 'guardeiro', nivel: 2, acertos: 4, total: 5, tecnicaId: 'G03' });
    }
    return E.fecharAnos(e, dia(dias)).estado;
  };
  const kb = (x) => Math.round(JSON.stringify(x).length / 1000);
  const linhas = [];
  for (const [nome, p] of Object.entries(PERFIS)) {
    let estoura = null;
    for (let mes = 3; mes <= 60 && !estoura; mes += 1) {
      const e = montar(p, Math.round(mes * 30.4)), m = E.medirTamanho(e, await empacotar(e));
      if ([6, 12, 24, 36].includes(mes)) linhas.push({ perfil: nome, meses: mes, kb: m.kb, uso: Math.round(m.fracao * 100) + '%', analises: kb(e.analises), treinos: kb(e.treinos) });
      if (m.bytes >= E.LIMITE_NUVEM) estoura = mes;
    }
    PERFIS[nome].estoura = estoura;
  }
  console.table(linhas);
  for (const [nome, p] of Object.entries(PERFIS)) console.log(`  perfil ${nome}: ${p.estoura ? 'passa do limite no mês ' + p.estoura : 'cabe por 5 anos'}`);
  // Trava contra regressão: um campo novo pesado não pode encurtar o uso normal nem o intenso para menos de cinco anos.
  for (const [nome, p] of Object.entries(PERFIS)) assert.ok(!p.estoura, `cinco anos de uso ${nome} precisam caber na nuvem`);
  ok('cinco anos de uso normal e intenso cabem na nuvem');
}
console.log('\nSincronização conferida.');
