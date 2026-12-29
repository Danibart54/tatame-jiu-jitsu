// Testa as travas do gerador (tools/gerar-dados.mjs) sem tocar em data/ nem em public/data:
// cada caso copia o gerador e data/ para uma pasta temporária, muda uma coisa e roda --verificar.
// Uso: node tools/testar-gerador.mjs
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync, mkdirSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { lerCatalogo } from './catalogo.mjs';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const ok = (msg) => console.log('  ✓ ' + msg);

/** Copia gerador + data/ para uma pasta nova, aplica `mudar(dir)` e roda o gerador. */
function rodar(mudar = () => {}, args = ['--verificar']) {
  const dir = mkdtempSync(join(tmpdir(), 'gerador-'));
  try {
    mkdirSync(join(dir, 'tools'));
    cpSync(join(raiz, 'tools', 'gerar-dados.mjs'), join(dir, 'tools', 'gerar-dados.mjs'));
    cpSync(join(raiz, 'tools', 'catalogo.mjs'), join(dir, 'tools', 'catalogo.mjs'));
    cpSync(join(raiz, 'tools/videos/evidencia.mjs'), join(dir, 'tools/videos/evidencia.mjs'));
    for (const f of ['public/js/jogos', 'public/js/nucleo', 'tools/boneco']) cpSync(join(raiz, f), join(dir, f), { recursive: true });
    cpSync(join(raiz, 'data'), join(dir, 'data'), { recursive: true });
    mudar(dir);
    const r = spawnSync(process.execPath, [join(dir, 'tools', 'gerar-dados.mjs'), ...args], { encoding: 'utf8' });
    const pub = (arq) => (existsSync(join(dir, 'public', 'data', arq)) ? JSON.parse(readFileSync(join(dir, 'public', 'data', arq), 'utf8')) : null);
    return { bonecos: pub('bonecos.json'), codigo: r.status, saida: r.stdout + r.stderr, publicado: pub('tecnicas.json'), lutas: pub('lutas.json'), novidades: pub('novidades.json') };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
const lerJ = (dir, p) => JSON.parse(readFileSync(join(dir, 'data', p), 'utf8'));
const gravarJ = (dir, p, o) => writeFileSync(join(dir, 'data', p), JSON.stringify(o, null, 2));
const editar = (p, f) => (dir) => { const o = lerJ(dir, p); f(o, dir); gravarJ(dir, p, o); };
const falhaCom = (r, trecho) => {
  assert.equal(r.codigo, 1, `devia falhar (${trecho}):\n${r.saida}`);
  assert.ok(r.saida.includes(trecho), `mensagem esperada: "${trecho}"\n${r.saida}`);
};

console.log('Gerador: uma só fonte (ADR 005)');
{
  const codigo = readFileSync(join(raiz, 'tools', 'gerar-dados.mjs'), 'utf8');
  assert.ok(!/from\s+['"][^'"]*fonte/.test(codigo) && !/import\([^)]*fonte/.test(codigo), 'o gerador voltou a importar tools/fonte');
  ok('o gerador não importa nada de tools/fonte nem de tools/fonte-congelada');
  const r = rodar();
  assert.equal(r.codigo, 0, r.saida);
  const versaoPublicada = JSON.parse(readFileSync(join(raiz, 'public', 'data', 'tecnicas.json'), 'utf8')).versao;
  assert.ok(r.saida.includes(`versão ${versaoPublicada}`), `data/ e public/data estão diferentes (rode node tools/gerar-dados.mjs):\n${r.saida.split('\n').at(-2)}`);
  ok(`data/ gera exatamente a base publicada (versão ${versaoPublicada})`);
}

console.log('Bonecos · biblioteca e isolamento dos rascunhos');
{
  const testar=(fn,args)=>rodar(editar('boneco/acervo.json',b=>fn(b.sequencias[0],b)),args);
  falhaCom(testar(s=>s.quadros[0].pose='nao-existe'),'pose inexistente');
  falhaCom(testar(s=>s.erro.quadros[0].passo=1000),'passo fora da ficha');
  falhaCom(testar(s=>s.quadros[0].destaque=['voce.inexistente']),'membro desconhecido');
  falhaCom(testar(s=>s.fontes=[s.fontes[0],s.fontes[0]]),'duas fontes distintas');
  const r=testar((s,b)=>{
    s.estado='validado';
    b.poses.descartada=b.poses[s.quadros[0].pose];
    b.poses[s.quadros[0].pose].referencia='dado de teste';
  },[]);
  assert.equal(r.codigo,0,r.saida);
  assert.ok(r.bonecos.sequencias.some(s=>s.tecnica_id==='S01'));
  assert.ok(!r.bonecos.poses.descartada && !JSON.stringify(r.bonecos).includes('dado de teste'));
  assert.ok(!testar(s=>s.estado='rascunho',[]).bonecos.sequencias.some(s=>s.tecnica_id==='S01'));
  ok('referências, fontes e publicação de poses');
}

console.log('Ids e redirecionamentos (erros)');
const editarFicha = (bloco, id, alterar) => editar(`tecnicas/bloco-${bloco}.json`, lista => {
  const ficha = lista.find(t => t.id === id);
  assert.ok(ficha, id);
  alterar(ficha, lista);
});
falhaCom(rodar(editarFicha('06', 'P01', (t, lista) => { const { quiz, ...semQuiz } = t; lista.push({ ...semQuiz, id: 'F08' }); })), 'id reaproveitado');
falhaCom(rodar(editarFicha('06', 'P01', (t, lista) => lista.push(t))), 'id duplicado');
falhaCom(rodar(editarFicha('06', 'P01', t => { t.bloco = 7; })), 'bloco incorreto');
falhaCom(rodar(editarFicha('15', 'CA11', t => { t.quiz.id_tecnica = 'P01'; })), 'quiz inválido');
ok('recusa id reaproveitado, duplicata, bloco errado e quiz trocado');
falhaCom(rodar(editar('ids_redirecionados.json', (r) => r.push({ id_antigo: 'P02', id_atual: 'F08', motivo: 'teste', data: '2026-12-16' }))), 'redirecionamento em cadeia');
ok('redirecionamento em cadeia (P02 → F08 → P01) é recusado');
falhaCom(rodar(editar('ids_redirecionados.json', (r) => r.push({ id_antigo: 'ZZ01', id_atual: 'ZZ99', motivo: 'teste', data: '2026-12-16' }))), 'redirecionamento quebrado');
ok('redirecionamento para id inexistente é recusado');
falhaCom(rodar(editarFicha('06', 'P02', (t) => { t.continuacao = 'P02'; })), 'continuação para a própria técnica');
ok('continuação para a própria técnica é recusada');
falhaCom(rodar(editarFicha('06', 'P02', (t) => { t.continuacao = 'F08'; })), 'continuação para o id redirecionado F08');
ok('continuação para id redirecionado é recusada');
falhaCom(rodar(editar('ajustes.json', (a) => { a.F08 = { nome: 'x' }; })), 'data/ajustes.json: F08 é id redirecionado');
ok('ajuste em id redirecionado é recusado');

console.log('Fonte dos vídeos (erros)');
falhaCom(rodar(editar('ajustes.json', (a) => { delete a.S23.videos_adicionar[0].fonte; })), 'vídeo novo zWSncdvIBoc sem "fonte"');
ok('vídeo novo em ajustes.json sem fonte é recusado');
falhaCom(rodar(editarFicha('11', 'GM13', (t) => { delete t.videos[0].fonte; })), 'vídeo novo QJgkJa58gVs sem "fonte"');
ok('vídeo de técnica nova sem fonte é recusado');
falhaCom(rodar(editarFicha('11', 'GM13', (t) => { t.videos[0] = { youtube_id: t.videos[0].youtube_id, idioma: 'pt', legado: true }; })), 'marcado "legado"');
ok('técnica nova não pode marcar vídeo como legado');
{
  const r = rodar(editarFicha('01', 'F01', (t) => { t.videos = t.videos.map(({ legado, ...v }) => v); }));
  falhaCom(r, 'data/tecnicas/bloco-01.json (F01): vídeo novo');
  ok('vídeo sem "legado" numa técnica antiga também precisa de fonte');
}

console.log('Vínculos entre perguntas e vídeos (ADR 007)');
{
  // A F01 entra com dois vídeos. O ajuste substitui um deles e muda a ordem.
  const ajustar = f => editar('ajustes.json', a => f(a.F01));
  falhaCom(rodar(ajustar(a => { a.videos_remover = []; })), 'bloco-01.json (F01): máximo de 2 vídeos');
  falhaCom(rodar(ajustar(a => { a.videos_adicionar.push(a.videos_adicionar[0]); })), 'vídeo repetido');
  ok('recusa terceiro vídeo e duplicatas na mesma técnica após os ajustes');

  const mudarVideo = ajustar(a => { a.videos_adicionar[0].youtube_id = 'abcdefghijk'; });
  falhaCom(rodar(mudarVideo), 'vídeo novo sem trecho aprovado');
  // Decisão do dono (29/12/2026): em qualquer bloco o vídeo entra sem trecho, mas só com canal, título e data conferidos.
  const naExpansao = (bloco, conferido) => rodar((dir) => {
    const ficha = structuredClone(lerJ(dir, 'tecnicas/bloco-03.json').find((t) => t.id === 'S22'));
    const { quiz, ...resto } = ficha;
    const nova = { ...resto, id: 'ZZ01', nome: 'Defesa de teste', bloco, origem: 'teste', continuacao: 'S16', conexoes: ['S16'],
      videos: [{ youtube_id: 'abcdefghijk', idioma: 'pt', fonte: 'https://www.youtube.com/watch?v=abcdefghijk', ...(conferido ? { conferido } : {}) }],
      quiz: { ...quiz, id_tecnica: 'ZZ01', perguntas: quiz.perguntas.map((p) => ({ ...p, id: p.id.replace('S22', 'ZZ01') })) } };
    const arq = `tecnicas/bloco-${String(bloco).padStart(2, '0')}.json`;
    let atuais = []; try { atuais = lerJ(dir, arq); } catch (e) { if (e.code !== 'ENOENT') throw e; } // bloco ainda sem técnica
    gravarJ(dir, arq, [...atuais, nova]);
  }, []);
  const conferido = { titulo: 'Aula', canal: 'Canal', em: '2026-12-28' };
  falhaCom(naExpansao(25), 'sem trecho aprovado nem canal e título conferidos');
  falhaCom(naExpansao(25, { ...conferido, canal: ' ' }), 'sem trecho aprovado nem canal');
  falhaCom(naExpansao(3), 'sem trecho aprovado nem canal e título conferidos');
  assert.ok(!naExpansao(3, conferido).saida.includes('sem trecho aprovado'), 'bloco do exame também aceita vídeo conferido');
  const aberta = naExpansao(25, conferido);
  assert.equal(aberta.codigo, 0, aberta.saida);
  assert.deepEqual(aberta.publicado.blocos.find((b) => b.id === 25), { id: 25, nome: 'Defesa de finalizações', fase: 'repertorio' });
  assert.ok(!JSON.stringify(aberta.publicado).includes('"conferido"'), 'a conferência do vídeo não vai para o app');
  ok('vídeo sem trecho só entra com canal, título e data da conferência, em qualquer bloco');
  const ficha = f => editarFicha('01', 'F01', f);
  const vincular = campos => ficha(t => Object.assign(t.quiz.perguntas[0], campos));
  const youtube_id = 'I30j5WPkC4Q';
  const trecho = { tecnica_id: 'F01', inicio_seg: 0, fim_seg: 12, evidencia: 'Entrada demonstrada de frente', confianca: 'alta' };
  const comTrecho = (campos, status = 'aprovado', t = trecho) => dir => {
    gravarJ(dir, 'videos/analises.json', { [youtube_id]: { status, trechos: [t] } });
    vincular(campos)(dir);
  };
  const ligada = { youtube_id, timestamp_seg: 0 };
  const r = rodar(comTrecho(ligada), []);
  assert.equal(r.codigo, 0, r.saida);
  const t = r.publicado.tecnicas.find(t => t.id === 'F01');
  assert.equal(t.videos[1].youtube_id, youtube_id);
  assert.equal(t.perguntas[0].youtube_id, youtube_id);
  assert.equal(t.perguntas[0].timestamp_seg, 0);
  assert.ok(!('youtube_id' in t.perguntas[1]));
  ok('publica vínculo com o segundo vídeo e tempo zero sem alterar perguntas comuns');

  assert.ok(!JSON.stringify(r.publicado).includes(trecho.evidencia));
  for (const p of r.publicado.tecnicas.flatMap(t => t.perguntas).filter(p => !p.id)) {
    assert.ok(!['video', 'momento_video'].includes(p.tipo) && !/^No vídeo/.test(p.enunciado));
  }
  ok('não publica evidências e não atribui perguntas de template a vídeos');

  falhaCom(rodar(comTrecho(ligada, 'revisao')), 'sem trecho aprovado');
  falhaCom(rodar(comTrecho(ligada, 'aprovado', { ...trecho, tecnica_id: 'F02' })), 'sem trecho aprovado');
  falhaCom(rodar(comTrecho(ligada, 'aprovado', { ...trecho, evidencia: '  ' })), 'sem trecho aprovado');
  falhaCom(rodar(comTrecho({ youtube_id, timestamp_seg: 12 })), 'sem trecho aprovado');
  falhaCom(rodar(vincular({ tipo: 'momento_video' })), 'timestamp_seg exige youtube_id');
  falhaCom(rodar(vincular({ youtube_id })), 'timestamp_seg inválido');
  ok('exige evidência aprovada para o vídeo, a técnica e o segundo exatos');
  falhaCom(rodar(vincular({ youtube_id: 'c7KI_us-J1o' })), 'fora da ficha após ajustes');
  falhaCom(rodar(vincular({ timestamp_seg: 12 })), 'timestamp_seg exige youtube_id');
  for (const timestamp_seg of [-1, 1.5, '2']) {
    falhaCom(rodar(vincular({ youtube_id, timestamp_seg })), 'timestamp_seg inválido');
  }
  ok('recusa vídeo removido, tempo sem referência e tempos inválidos');

  falhaCom(rodar(ficha(t => {
    for (const p of t.quiz.perguntas.slice(4)) p.youtube_id = youtube_id;
  })), 'precisa de 5 perguntas independentes de vídeo');
  ok('exige cinco perguntas utilizáveis sem vídeo');
}

console.log('Ligações com tipo (data/ligacoes.json)');
{
  const sem = rodar((dir) => rmSync(join(dir, 'data', 'ligacoes.json'), { force: true }), []);
  assert.ok(sem.publicado.tecnicas.every((t) => !('ligacoes' in t)), 'sem data/ligacoes.json não deveria publicar "ligacoes"');
  ok('sem data/ligacoes.json, nada muda (campo "ligacoes" não aparece)');
  const com = rodar((dir) => gravarJ(dir, 'ligacoes.json', {
    G05: [{ id: 'R14', tipo: 'continuacao' }, { id: 'G06', tipo: 'variacao', revisao_professor: true }],
    G02: [{ id: 'S19', tipo: 'defesa' }, { id: 'G05', tipo: 'vizinho' }],
  }), []);
  assert.equal(com.codigo, 0, com.saida);
  const lig = (id) => com.publicado.tecnicas.find((t) => t.id === id).ligacoes;
  assert.deepEqual(lig('G05'), [{ id: 'R14', tipo: 'continuacao' }, { id: 'G06', tipo: 'variacao' }, { id: 'G02', tipo: 'vizinho' }]);
  assert.deepEqual(lig('R14'), [{ id: 'G05', tipo: 'vem_antes' }]);
  assert.deepEqual(lig('G06'), [{ id: 'G05', tipo: 'familia' }]);
  assert.deepEqual(lig('S19'), [{ id: 'G02', tipo: 'ataque' }]);
  assert.deepEqual(lig('F01'), []);
  assert.ok(!JSON.stringify(com.publicado).includes('revisao_professor'), 'revisao_professor não pode ser publicado');
  assert.deepEqual(com.publicado.tecnicas.map((t) => t.conexoes), sem.publicado.tecnicas.map((t) => t.conexoes));
  ok('ligações direcionais publicadas com o inverso (vem_antes, ataque, familia; vizinho simétrico), sem revisao_professor e com "conexoes" igual');
  const dupla = rodar((dir) => gravarJ(dir, 'ligacoes.json', { S01: [{ id: 'S02', tipo: 'continuacao' }], S02: [{ id: 'S01', tipo: 'continuacao' }] }));
  assert.equal(dupla.codigo, 0, dupla.saida);
  assert.match(dupla.saida, /ligação S01–S02 declarada dos dois lados/);
  ok('par declarado dos dois lados sai como aviso de organização');
  falhaCom(rodar((dir) => gravarJ(dir, 'ligacoes.json', { G05: [{ id: 'R14', tipo: 'familia' }] })), 'tipo inválido "familia"');
  falhaCom(rodar((dir) => gravarJ(dir, 'ligacoes.json', { G05: [{ id: 'ZZ01', tipo: 'defesa' }] })), 'G05 → ZZ01: id inexistente');
  falhaCom(rodar((dir) => gravarJ(dir, 'ligacoes.json', { ZZ01: [{ id: 'G05', tipo: 'defesa' }] })), 'técnica inexistente ZZ01');
  falhaCom(rodar((dir) => gravarJ(dir, 'ligacoes.json', { G05: [{ id: 'G05', tipo: 'defesa' }] })), 'G05 ligado a si mesmo');
  falhaCom(rodar((dir) => gravarJ(dir, 'ligacoes.json', { G05: [{ id: 'F08', tipo: 'defesa' }] })), 'redirecionado para P01');
  ok('tipo inválido, id inexistente, id redirecionado e ligação para si mesma são recusados');
}

const LUTA_ROGER = 'lutas/2009-mundial-ibjjf-roger-gracie-x-romulo-barral.json';
const LUTA_GORDON = 'lutas/2024-adcc-gordon-ryan-x-yuri-simoes.json';
const lerPublicado = (arq) => JSON.parse(readFileSync(join(raiz, 'public', 'data', arq), 'utf8'));

console.log('Lutas (data/lutas, item 13)');
{
  const r = rodar(() => {}, []);
  assert.equal(r.codigo, 0, r.saida);
  assert.deepEqual(r.lutas, lerPublicado('lutas.json'), 'data/lutas e public/data/lutas.json diferentes (rode node tools/gerar-dados.mjs)');
  assert.deepEqual(r.novidades, lerPublicado('novidades.json'), 'novidades.json diferente do que data/ gera (rode node tools/gerar-dados.mjs)');
  ok('data/ gera exatamente lutas.json e novidades.json publicados');
  const txt = JSON.stringify(r.lutas);
  for (const campo of ['"fontes"', '"origem"', '"fonte"', '"aprovado_em"', '"comparacao_trilhas"', '"pendencias"', '"perguntas_sugeridas"']) assert.ok(!txt.includes(campo), `lutas.json não pode publicar ${campo}`);
  ok('lutas.json sai sem fontes, origem, aprovado_em nem notas de análise');
  const tec = (id) => r.publicado.tecnicas.find((t) => t.id === id);
  assert.deepEqual(tec('M05').lutas, [{ luta: '2009-mundial-ibjjf-roger-gracie-x-romulo-barral', momento: 5 }]);
  assert.ok(!('lutas' in tec('F01')), 'técnica sem luta não ganha o campo "lutas"');
  const roger = r.lutas.find((l) => l.id === '2009-mundial-ibjjf-roger-gracie-x-romulo-barral');
  assert.deepEqual(roger.momentos[0].tecnica_id, null);
  assert.equal(roger.momentos[0].tecnica_proposta, 'Puxar para a guarda fechada');
  assert.ok(r.publicado.tecnicas.every((t) => !(t.lutas ?? []).some((x) => x.luta === roger.id && x.momento === 1)), 'momento só com tecnica_proposta não entra no índice');
  const gordon = r.lutas.find((l) => l.id === '2024-adcc-gordon-ryan-x-yuri-simoes');
  assert.deepEqual(gordon.momentos[2], { ordem: 3, inicio_seg: 370, fim_seg: 753, tempo_a_confirmar: true, tecnica_id: 'PA10', principio: 'base', descricao: gordon.momentos[2].descricao });
  ok('índice reverso "lutas" só nas técnicas citadas; tecnica_proposta sai só como texto; janela de capítulo continua "a confirmar"');
  const sem = rodar((dir) => rmSync(join(dir, 'data', 'lutas'), { recursive: true, force: true }), []);
  assert.equal(sem.codigo, 0, sem.saida);
  assert.deepEqual(sem.lutas, []);
  assert.ok(sem.publicado.tecnicas.every((t) => !('lutas' in t)), 'sem data/lutas não deveria publicar "lutas"');
  const semCampo = (x) => x.publicado.tecnicas.map(({ lutas, ...t }) => t);
  assert.deepEqual(semCampo(r), semCampo(sem), 'as lutas só podem acrescentar o campo "lutas" nas técnicas');
  ok('sem data/lutas, nada muda nas técnicas; com lutas, só aparece o campo "lutas"');
  const red = rodar(editar(LUTA_ROGER, (l) => { l.momentos[4].tecnica_id = 'C10'; }), []);
  assert.equal(red.codigo, 0, red.saida);
  assert.match(red.saida, /momento 5: C10 foi redirecionado; publicado como C07/);
  assert.equal(red.lutas[0].momentos[4].tecnica_id, 'C07');
  assert.deepEqual(red.publicado.tecnicas.find((t) => t.id === 'C07').lutas, [{ luta: '2009-mundial-ibjjf-roger-gracie-x-romulo-barral', momento: 5 }]);
  ok('tecnica_id redirecionado vira o id atual, com aviso');
  falhaCom(rodar(editar(LUTA_ROGER, (l) => { l.momentos[4].tecnica_id = 'ZZ01'; })), 'momento 5: técnica inexistente ZZ01');
  falhaCom(rodar(editar(LUTA_ROGER, (l) => { l.cadeias[0].ids.push('ZZ02'); })), 'cadeia 1: técnica inexistente ZZ02');
  falhaCom(rodar(editar(LUTA_ROGER, (l) => { l.video.youtube_id = 'HJ0x1w-XWu'; })), 'youtube_id inválido');
  falhaCom(rodar(editar(LUTA_GORDON, (l) => { l.momentos[2].fim_seg = 370; })), 'momento 3: inicio_seg tem de ser menor que fim_seg');
  falhaCom(rodar(editar(LUTA_GORDON, (l) => { l.momentos[2].fim_seg = 5000; })), 'fim_seg depois do fim do vídeo');
  falhaCom(rodar(editar(LUTA_ROGER, (l) => { delete l.momentos[1].tempo_a_confirmar; })), 'nunca inventar tempo');
  falhaCom(rodar(editar(LUTA_ROGER, (l) => { delete l.fontes; })), 'luta sem "fontes"');
  falhaCom(rodar(editar(LUTA_ROGER, (l) => { l.fontes = []; })), 'luta sem "fontes"');
  falhaCom(rodar(editar(LUTA_ROGER, (l) => { delete l.aprovado_em; })), 'sem "aprovado_em"');
  falhaCom(rodar(editar(LUTA_ROGER, (l) => { l.momentos[0].principio = 'forca'; })), 'princípio desconhecido forca');
  falhaCom(rodar(editar(LUTA_ROGER, (l) => { l.momentos[0].tecnica_proposta = null; })), 'sem tecnica_id e sem tecnica_proposta');
  ok('técnica inexistente, youtube_id inválido, inicio_seg >= fim_seg, tempo inventado, luta sem fontes ou sem aprovado_em são recusados');
}

console.log('Novidades (item 15)');
{
  const r = rodar(() => {}, []);
  const datas = r.novidades.map((n) => n.data);
  assert.deepEqual(datas, [...datas].sort().reverse(), 'novidades fora de ordem (mais recente primeiro)');
  assert.ok(r.novidades.every((n) => ['ajuste', 'variacao', 'nova', 'uniao'].includes(n.tipo) && n.resumo && r.publicado.tecnicas.some((t) => t.id === n.tecnica_id)));
  assert.ok(r.novidades.some((n) => n.tipo === 'uniao' && n.tecnica_id === 'C07'), 'união C10 → C07 aparece na técnica que fica');
  const novasNoDia = new Set(r.novidades.filter((n) => n.tipo === 'nova').map((n) => n.data + n.tecnica_id));
  const quizNoDia = lerCatalogo().filter((t) => t.aprovado_em && t.quiz?.aprovado_em === t.aprovado_em && novasNoDia.has(t.aprovado_em + t.id));
  assert.ok(quizNoDia.length > 0, 'há técnica nova com quiz do mesmo dia para testar');
  assert.ok(!r.novidades.some((n) => n.tipo === 'ajuste' && quizNoDia.some((t) => t.id === n.tecnica_id && t.aprovado_em === n.data)), 'quiz de técnica nova no mesmo dia não repete');
  assert.ok(r.novidades.some((n) => n.tecnica_id === 'S01' && n.tipo === 'ajuste'), 'quiz aprovado vira novidade');
  assert.equal(r.publicado.tecnicas.find((t) => t.id === 'G09').nome, 'Mão de vaca da guarda');
  assert.ok(r.publicado.tecnicas.every((t) => !('resumo' in t) && !('aprovado_em' in t) && !('tipo_novidade' in t)), 'resumo/aprovado_em/tipo_novidade não entram na ficha');
  ok('novidades em ordem, com tipo válido, união na técnica que fica, quiz aprovado e sem campos novos na ficha');
  const padrao = rodar(editar('ajustes.json', (a) => { delete a.G09.resumo; delete a.L01.resumo; }), []);
  assert.equal(padrao.codigo, 0, padrao.saida);
  assert.ok(padrao.novidades.some((n) => n.tecnica_id === 'G09' && n.resumo === 'Os passos são da mão de vaca, não da americana.'), 'sem resumo, o padrão vem do motivo (G09)');
  assert.ok(padrao.novidades.some((n) => n.tecnica_id === 'L01' && n.resumo === 'Vídeo fora do ar ou com embed bloqueado.'), 'sem resumo, o padrão vem do motivo');
  ok('sem "resumo", o padrão vem do motivo');
  // Datas relativas à novidade mais recente (a base cresce; não fixe datas).
  const diasAntes = (n) => { const d = new Date(r.novidades[0].data + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
  // A técnica "antiga" é um ajuste cuja única outra novidade é o quiz; na cópia os dois ficam com 60 dias.
  const ajustes = lerJ(raiz, 'ajustes.json');
  const ANTIGA = Object.keys(ajustes).find((id) => id !== 'G09' && r.novidades.filter((n) => n.tecnica_id === id).length === 2);
  assert.ok(ANTIGA, 'precisa de um ajuste sem outra novidade para testar a janela');
  const blocoAntiga = String(r.publicado.tecnicas.find((t) => t.id === ANTIGA).bloco).padStart(2, '0');
  const janela = rodar((dir) => {
    editar('ajustes.json', (a) => { a.G09.aprovado_em = diasAntes(59); a[ANTIGA].aprovado_em = diasAntes(60); })(dir);
    editarFicha(blocoAntiga, ANTIGA, (t) => { t.quiz.aprovado_em = diasAntes(60); })(dir);
  }, []);
  assert.equal(janela.codigo, 0, janela.saida);
  assert.ok(janela.novidades.some((n) => n.tecnica_id === 'G09'), 'o 60º dia (contando o da mais recente) ainda entra');
  assert.ok(!janela.novidades.some((n) => n.tecnica_id === ANTIGA), 'mais de 60 dias fica de fora');
  assert.equal(janela.novidades.at(-1).tecnica_id, 'G09');
  ok('só os últimos 60 dias (contados da novidade mais recente), a mais antiga no fim');
  falhaCom(rodar(editar('ajustes.json', (a) => { delete a.G09.aprovado_em; })), 'data/ajustes.json: G09: data de aprovação ausente');
  falhaCom(rodar(editar('ajustes.json', (a) => { a.G09.tipo_novidade = 'moda'; })), 'tipo_novidade inválido "moda"');
  falhaCom(rodar(editar('ajustes.json', (a) => { a.G09.resumo = 'x'.repeat(161); })), 'resumo com 161 caracteres');
  falhaCom(rodar(editar('ids_redirecionados.json', (r) => { r[0].data = '16/12/2026'; })), 'ids_redirecionados.json: F08: data de aprovação ausente ou inválida');
  ok('ajuste sem aprovado_em, data inválida, tipo inválido e resumo longo são recusados');
}

console.log('Organização (avisos, não bloqueiam)');
{
  const r = rodar();
  assert.equal(r.codigo, 0);
  assert.match(r.saida, /Organização – avisos \(\d+\)/);
  assert.match(r.saida, /possível duplicata: .*mesmo vídeo/);
  assert.match(r.saida, /texto idêntico em G08\.objetivo, M14\.objetivo/);
  const t = rodar(editar('trilhas.json', (tr) => { tr['seq-fundamentos'] = ['F01', 'F02', 'F11', 'F10', 'F04', 'F03', 'F06', 'F05', 'S24']; }));
  assert.equal(t.codigo, 0, t.saida);
  assert.match(t.saida, /trilha seq-fundamentos: salto de nível F05 \(1\) → S24 \(3\)/);
  ok('duplicata provável, texto idêntico e salto de nível saem como aviso de organização');
}

console.log('\nTodos os testes do gerador passaram.');
