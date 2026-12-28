import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { base, definirPosicoes, posicaoDoTexto, serveNoFoco, tecnica } from '../../public/js/nucleo/dados.js';
import * as B from '../../public/js/jogos/baralho.js';
import * as E from '../../public/js/nucleo/estado.js';
import * as L from '../../public/js/jogos/leitura.js';
import { lugar } from '../../public/js/jogos/boneco3d.js';
import { trocar } from '../../public/js/jogos/boneco.js';
import { rodada } from '../../public/js/jogos/principio-secreto.js';
import { REGRAS, comDor, descobertas, filaRegras, normalizarRegra } from '../../public/js/jogos/regra-do-dia.js';
import { somarDias } from '../../public/js/nucleo/datas.js';

const ler = (n) => JSON.parse(readFileSync(new URL('../../public/data/' + n, import.meta.url)));
Object.assign(base, ler('tecnicas.json'));
base.porId = new Map(base.tecnicas.map((t) => [t.id, t]));
definirPosicoes(ler('posicoes.json'));
const basicas = () => B.EMPRESTADAS.map((id) => B.carta(id));

/** Joga sozinho. acerto(tipo) diz se a decisão é certa; devolve a partida encerrada. */
function simular({ semente, acerto, chefe = null, inicio, foco = 'todas', cartas = basicas() }) {
  const p = B.novaPartida({ cartas, chefe, inicio, semente, serve: (t) => serveNoFoco(t, foco) });
  let passos = 0;
  while (!p.fim) {
    assert.ok(++passos <= B.RODADAS, 'a partida termina');
    const opcoes = B.jogadas(p).filter((j) => j.pode).sort((a, b) => B.pontosDe(b.t) - B.pontosDe(a.t) || b.custo - a.custo);
    if (opcoes.length) {
      const j = opcoes[0];
      assert.equal(posicaoDoTexto(j.t.posicao_partida).id, p.pos, 'carta só sai na posição dela');
      assert.ok(serveNoFoco(j.t, foco) || cartas.some((c) => c.id === j.id));
      const { q, ordem } = B.perguntaDaCarta(p, j.t);
      assert.ok(q.alternativas[q.correta]);
      assert.deepEqual([...ordem].sort(), [0, 1, 2, 3]);
      B.jogar(p, j.id, acerto('carta'));
    } else B.respirar(p);
    if (!p.fim) {
      const a = B.ataqueDoRival(p);
      if (a) {
        assert.equal(new Set(a.opcoes.map((t) => t.id)).size, 3);
        assert.ok(a.opcoes.includes(a.t));
        assert.ok(a.sinais.length < a.t.passos.length, 'nunca mostra o golpe inteiro');
        assert.ok(a.opcoes.every((t) => !B.ehResposta(t)));
        const leu = acerto('leitura');
        B.defender(p, a, leu ? a.t.id : a.opcoes.find((t) => t !== a.t).id, !leu && B.socorro(p, a) ? acerto('defesa') : null);
      }
    }
    for (const l of [p.eu, p.ele]) assert.ok(l.folego >= 0 && l.folego <= B.FOLEGO + 2 && l.pontos >= 0);
    if (!p.fim) B.virarRodada(p);
  }
  return p;
}

test('todas as cartas emprestadas e técnicas de estudo existem e servem com e sem kimono', () => {
  assert.equal(new Set(B.EMPRESTADAS).size, B.TAMANHO);
  for (const id of [...B.EMPRESTADAS, ...B.CHEFES.flatMap((c) => c.estudo)]) {
    assert.ok(B.podeSerCarta(tecnica(id)), id);
    assert.equal(tecnica(id).modalidade, 'ambos', id);
  }
  for (const c of B.CHEFES) assert.ok(base.posicaoPorId.has(c.inicio), c.id);
});

test('quem sabe ganha e quem erra perde, em qualquer estilo e modalidade', () => {
  for (const foco of ['todas', 'gi', 'nogi']) for (const chefe of [null, ...B.CHEFES]) {
    let sabe = 0, erra = 0;
    for (let semente = 1; semente <= 15; semente++) {
      sabe += simular({ semente, chefe, foco, acerto: () => true }).fim.venceu;
      erra += simular({ semente, chefe, foco, acerto: () => false }).fim.venceu;
    }
    assert.ok(sabe >= 14, `${foco} ${chefe?.id}: acertando tudo venceu ${sabe} de 15`);
    assert.ok(erra <= 1, `${foco} ${chefe?.id}: errando tudo venceu ${erra} de 15`);
  }
});

test('a mesma semente repete a partida', () => {
  const a = B.resumo(simular({ semente: 7, acerto: () => false })), b = B.resumo(simular({ semente: 7, acerto: () => false }));
  assert.deepEqual(a, b);
});

test('pontos seguem a regra: virar quem está montado não é raspagem', () => {
  const pontos = (id) => B.pontosDe(tecnica(id));
  assert.deepEqual(['Q06', 'R03', 'P03', 'S01', 'S10', 'M01', 'L19', 'M04', 'P16', 'C01', 'Q11', 'G05'].map(pontos), [2, 6, 3, 0, 0, 4, 2, 0, 0, 4, 0, 0]);
});

test('carta: força vem do progresso, revisão vencida cansa e custa mais', () => {
  const prog = { G05: { aprovacoes: 1 }, G01: { aprovacoes: 2, revisao: { etapa: 2 } }, S01: { aprovacoes: 4, dominada: true } };
  assert.deepEqual(['G05', 'G01', 'S01', 'M07'].map((id) => B.carta(id, prog).forca), [1, 2, 3, 1]);
  assert.equal(B.carta('M07', prog).emprestada, true);
  const c = B.carta('G05', prog, ['G05']);
  assert.equal(B.custo(tecnica('G05'), c), 4);
  const livres = B.liberadas(prog).map((t) => t.id);
  assert.ok(livres.includes('G05') && !livres.includes('G06'));
  const auto = B.montarSozinho(B.liberadas(prog).map((t) => B.carta(t.id, prog)));
  assert.equal(auto.length, B.TAMANHO);
  assert.ok(auto.includes('S01'));
});

test('sem carta para a posição, o parceiro empresta uma que serve ali', () => {
  for (const pos of base.posicoes.filter((x) => !x.especial)) {
    const p = B.novaPartida({ cartas: [], inicio: pos.id, semente: 1 });
    for (const j of B.jogadas(p)) assert.equal(posicaoDoTexto(j.t.posicao_partida).id, pos.id);
  }
  const p = B.novaPartida({ cartas: [], inicio: 'montada-por-baixo', semente: 1 });
  const [j] = B.jogadas(p);
  assert.ok(j.t.obrigatoria && j.avulsa);
  B.jogar(p, j.id, true);
  assert.deepEqual(p.semCarta, ['montada-por-baixo']);
  assert.throws(() => B.jogar(p, j.id, true), 'a posição mudou');
});

test('carta de defesa só entra na hora do golpe e segura quem não leu', () => {
  const cartas = ['S17', 'P01'].map((id) => B.carta(id));
  const p = B.novaPartida({ cartas, inicio: 'guarda-fechada-por-cima', semente: 3 });
  assert.deepEqual(B.jogadas(p).map((j) => j.id), ['P01']);
  const ataque = { t: tecnica('G05'), opcoes: [] };
  assert.equal(B.socorro(p, ataque).id, 'S17');
  assert.equal(B.socorro(p, { t: tecnica('R01'), opcoes: [] }), null);
  const antes = p.eu.folego;
  const r = B.defender(p, ataque, 'X', true);
  assert.ok(r.salvou && !r.acertou && r.efeito === null);
  assert.equal(p.eu.folego, antes - 1);
  assert.equal(B.socorro(p, ataque), null);
  // Nenhuma carta fica sem uso: ou sai na sua vez, ou é a defesa ligada a um golpe.
  assert.ok(B.ehDefesa(tecnica('Q11')) && !B.ehDefesa(tecnica('C14')) && B.ehDefesa(tecnica('P18')) && !B.ehDefesa(tecnica('P20')));
});

test('chefão muda na segunda e abre de sexta a domingo', () => {
  const semana = Array.from({ length: 7 }, (_, i) => B.chefeDaSemana(somarDias('2026-12-21', i)));
  assert.equal(new Set(semana.map((x) => x.chefe.id)).size, 1);
  assert.deepEqual(semana.map((x) => x.aberto), [false, false, false, false, true, true, true]);
  const seis = Array.from({ length: 6 }, (_, i) => B.chefeDaSemana(somarDias('2026-12-21', i * 7)).chefe.id);
  assert.equal(new Set(seis).size, B.CHEFES.length);
});

test('princípio secreto: uma resposta certa só, sem entregar no texto, todo dia do ano', () => {
  const vistos = new Set();
  for (let i = 0; i < 366; i++) {
    const r = rodada(base.tecnicas, base.principios, somarDias('2026-12-21', i));
    assert.ok(r);
    vistos.add(r.principio);
    const trio = r.tecnicas.map(tecnica);
    assert.equal(new Set(trio.map((t) => t.objetivo_tipo)).size, 3);
    assert.equal(new Set(r.opcoes).size, 4);
    for (const t of trio) assert.deepEqual(r.opcoes.filter((o) => t.principios.some((p) => p.id === o)), [r.principio]);
    assert.deepEqual(r.candidatas.filter((id) => tecnica(id).principios.some((p) => p.id === r.principio)), [r.quarta]);
    assert.ok(!r.tecnicas.includes(r.quarta));
  }
  assert.ok(vistos.size >= 7, [...vistos].join(', '));
  assert.deepEqual(rodada(base.tecnicas, base.principios, 'x'), rodada(base.tecnicas, base.principios, 'x'));
});

test('estado: jogos são unidos entre aparelhos sem perder nem duplicar', () => {
  const luta = (id, ts) => ({ id, ts, data: '2026-12-21', rival: 'livre', venceu: true, motivo: 'pontos', pontos: [2, 0], erros: [] });
  const a = { atualizadoEm: '2026-12-21T10:00:00Z', jogos: { partidas: [luta('a', 1), luta('x', 2)], baralho: { ids: ['S01'], editadoEm: '2026-12-21T09:00:00Z' }, principios: { '2026-12-21': { acertos: 1, em: '2026-12-21T08:00:00Z' } } } };
  const b = { atualizadoEm: '2026-12-21T11:00:00Z', jogos: { partidas: [luta('b', 3), luta('x', 2), { id: 'ruim' }], baralho: { ids: ['S02'], editadoEm: '2026-12-20T09:00:00Z' }, principios: { '2026-12-21': { acertos: 2, em: '2026-12-21T09:00:00Z' }, lixo: 3 } } };
  for (const m of [E.mesclar(a, b), E.mesclar(b, a)]) {
    assert.deepEqual(m.jogos.partidas.map((p) => p.id), ['a', 'x', 'b']);
    assert.deepEqual(m.jogos.baralho.ids, ['S01']);
    assert.deepEqual(m.jogos.principios, { '2026-12-21': { acertos: 1, em: '2026-12-21T08:00:00Z' } });
  }
  assert.deepEqual(E.migrar({}).jogos, { partidas: [], baralho: { ids: [], editadoEm: null }, principios: {}, consertos: {}, leitura: {}, simulados: [], domino: null });
  // Um aparelho antigo, sem o campo, não apaga nada.
  assert.equal(E.mesclar(a, { atualizadoEm: '2026-12-22T00:00:00Z' }).jogos.partidas.length, 2);
});

test('sombra: quatro opções sem ambiguidade, com a posição do lado certo', () => {
  const atlas = ler('atlas.json'), { posicoes } = ler('posicoes.json'), vistas = new Set();
  for (let i = 0; i < 80; i++) {
    const r = L.rodadaSombra(atlas, posicoes, {}, i * 7919);
    assert.equal(r.length, L.RODADA);
    for (const x of r) {
      vistas.add(x.posicao.id);
      assert.equal(new Set(x.opcoes).size, 4);
      assert.ok(x.opcoes.includes(x.certa));
      // Guardas abertas se confundem no desenho: só uma por pergunta. A fechada é outra coisa.
      assert.ok(x.opcoes.filter((o) => /^Guarda/.test(o) && !/fechada/.test(o)).length <= 1, x.opcoes.join(' | '));
      // Na guarda os dois jogam; na montada, nos 100 kg e nas costas manda quem está por cima.
      assert.equal(x.vantagem, L.vantagem(x.posicao));
      if (/^guarda/.test(x.posicao.id)) assert.equal(x.vantagem, 'igual');
      if (/^(montada|cem-kg|joelho-na-barriga)/.test(x.posicao.id)) {
        assert.equal(x.vantagem, x.posicao.lado === 'por-cima' ? 'voce' : 'parceiro');
        assert.equal(x.pose.voce.quadril[1] > x.pose.parceiro.quadril[1], x.vantagem === 'voce');
      }
    }
  }
  assert.ok(vistas.size >= 12, 'aparecem os dois lados das posições');
});

test('acerte o contato: cinco posições diferentes, uma resposta e o lado certo', () => {
  const atlas = ler('atlas.json'), { posicoes } = ler('posicoes.json'), vistos = new Set();
  const todos = L.contatosPerguntaveis(atlas, posicoes);
  assert.ok(todos.length >= 60, todos.length + ' perguntas');
  assert.equal(new Set(todos.map((x) => x.id)).size, todos.length);
  for (let i = 0; i < 40; i++) {
    const r = L.rodadaContato(atlas, posicoes, {}, i * 31 + 7);
    assert.equal(new Set(r.map((x) => x.id.split(':')[1])).size, L.RODADA);
    for (const x of r) {
      vistos.add(x.id);
      assert.ok(x.contatos.length >= 3 && x.contatos[x.certo].texto === x.texto);
      for (const c of x.contatos) assert.ok(lugar(x.pose, c.ponto).em.every(Number.isFinite));
      // Quando você joga do outro lado, o corpo e o nome do ponto trocam juntos.
      const original = atlas.poses[x.id.split(':')[1]], a = original.contatos[x.certo].ponto, perto = (p, q) => Math.hypot(...p.map((v, k) => v - q[k]));
      const trocou = a.slice(0, 5) !== x.contatos[x.certo].ponto.slice(0, 5);
      const outra = structuredClone(original.pose);
      if (trocou) trocar(outra);
      const altura = lugar(outra, x.contatos[x.certo].ponto).em;
      assert.ok(perto(altura, lugar(x.pose, x.contatos[x.certo].ponto).em) < 0.01);
    }
  }
  assert.ok(vistos.size > 40);
});

test('três segundos antes: uma certa e duas bem diferentes, do passo seguinte da ficha', () => {
  const banco = ler('bonecos.json'), lista = L.momentos(banco);
  assert.ok(lista.length >= 8);
  for (const m of lista) {
    const { quadros } = banco.sequencias.find((s) => s.tecnica_id === m.tecnica_id);
    assert.equal(m.opcoes.length, 3);
    assert.deepEqual(m.opcoes.filter((o) => o.tipo === 'certo').map((o) => o.pose), [quadros[m.ate].pose]);
    assert.ok(m.proximo > m.passo && quadros[m.ate].passo === m.proximo);
    for (const o of m.opcoes) for (const p of m.opcoes) if (o !== p) assert.ok(L.diferenca(banco.poses[o.pose], banco.poses[p.pose]) >= L.DIFERENCA);
  }
  // O gerador deixa as opções prontas; o celular só sorteia.
  assert.deepEqual(banco.antes, Object.fromEntries(lista.map((m) => [m.id, m.opcoes.map((o) => [o.pose, o.tipo])])));
  const r = L.rodadaAntes(banco, {}, 7);
  assert.equal(r.length, L.RODADA);
  for (const m of r) assert.deepEqual(m.opcoes.map((o) => o.pose).sort(), banco.antes[m.id].map(([pose]) => pose).sort());
  const [a] = lista;
  assert.ok(!L.rodadaAntes(banco, Object.fromEntries(lista.slice(0, 5).map((m) => [m.id, { resultado: 'acertou', em: '1' }])), 7).some((m) => m.id === a.id), 'o que nunca apareceu vem antes');
});

test('onde está o peso: pontos separados no desenho, uma certa e fontes fora do app', () => {
  const banco = ler('bonecos.json');
  const fonte = JSON.parse(readFileSync(new URL('../../data/boneco/pesos.json', import.meta.url)));
  const acervo = JSON.parse(readFileSync(new URL('../../data/boneco/acervo.json', import.meta.url)));
  assert.equal(banco.pesos.length, fonte.length);
  assert.ok(banco.pesos.every((x) => !x.fontes));
  const com = (mudar) => { const l = structuredClone(fonte); mudar(l[0]); return () => L.validarPesos(l, acervo, base.tecnicas); };
  assert.doesNotThrow(com(() => {}));
  assert.throws(com((x) => { x.fontes.pop(); }), /duas fontes/);
  assert.throws(com((x) => { x.certo = 'voce.quadril'; }), /pontos/);
  assert.throws(com((x) => { x.pose = 's04-0'; }), /pose fora/);
  const r = L.rodadaPeso(banco, { ['peso:' + fonte[0].id]: { resultado: 'acertou', em: '1' } }, 7);
  assert.equal(r.length, L.RODADA);
  assert.ok(!r.some((x) => x.id === 'peso:' + fonte[0].id), 'o que nunca apareceu vem antes');
});

test('estado: leitura guarda a última resposta', () => {
  const de = (resultado, em) => ({ atualizadoEm: em, jogos: { leitura: { 'antes:S01-1': { resultado, em }, lixo: { resultado: 'x', em } } } });
  const a = de('errou', '2026-12-22T09:00:00Z'), b = de('acertou', '2026-12-22T10:00:00Z');
  for (const m of [E.mesclar(a, b), E.mesclar(b, a)]) assert.deepEqual(m.jogos.leitura, b.jogos.leitura && { 'antes:S01-1': { resultado: 'acertou', em: '2026-12-22T10:00:00Z' } });
});

test('estado: conserto guarda o resultado mais recente e descarta lixo', () => {
  const a = { atualizadoEm: '2026-12-22T10:00:00Z', jogos: { consertos: { x: { resultado: 'viu', em: '2026-12-22T09:00:00Z' }, y: { resultado: 'z', em: '1' } } } };
  const b = { atualizadoEm: '2026-12-22T09:00:00Z', jogos: { consertos: { x: { resultado: 'direto', em: '2026-12-22T09:30:00Z' } } } };
  for (const m of [E.mesclar(a, b), E.mesclar(b, a)]) assert.deepEqual(m.jogos.consertos, { x: { resultado: 'direto', em: '2026-12-22T09:30:00Z' } });
});

test('regra do dia combina com o foco, respeita a dor e guarda só o que vale', () => {
  assert.equal(new Set(REGRAS.map((r) => r.id)).size, REGRAS.length);
  for (const tipo of ['proteger', 'sair', 'controlar', 'derrubar', 'inverter', 'finalizar', 'passar']) for (const dor of [false, true]) {
    const f = filaRegras('2026-12-21', tipo, dor);
    assert.ok(f[0].tipos.includes(tipo) || dor);
    assert.notEqual(f[0].id, f[1].id);
    if (dor) assert.ok(f.every((r) => r.leve));
  }
  assert.ok(comDor([{ data: '2026-12-10', dor: 'sim' }], '2026-12-21'));
  assert.ok(!comDor([{ data: '2026-12-01', dor: 'sim' }], '2026-12-21'));
  assert.equal(normalizarRegra({ id: 'moldura', cumpriu: '', descobriu: ' ' }), null);
  assert.equal(normalizarRegra({ id: 'nada', cumpriu: 'sim' }), null);
  assert.deepEqual(normalizarRegra({ id: 'moldura', cumpriu: 'x', descobriu: ' oi ' }), { id: 'moldura', cumpriu: '', descobriu: 'oi' });
  assert.equal(descobertas([{ data: '2026-12-20', regra: { id: 'moldura', descobriu: 'a' } }, { data: '2026-12-21', regra: { id: 'moldura', descobriu: '' } }]).length, 1);
});
