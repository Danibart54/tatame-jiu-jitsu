// Monta todas as poses a partir das receitas e grava data/boneco/montadas.json (arquivo gerado: não edite à mão).
// Uso: node tools/boneco/montar.mjs [--tudo] [--conferir]   (sem --tudo, refaz só as receitas que mudaram)
import { createHash } from 'node:crypto';
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { readFileSync, writeFileSync } from 'node:fs';
import { lugar } from '../../public/js/jogos/boneco3d.js';
import { compactar, expandir } from '../../public/js/jogos/acervo.js';
import { compor, herdar, medir } from './compor.mjs';

const raiz = new URL('../../', import.meta.url), texto = (p) => readFileSync(new URL(p, raiz), 'utf8').replace(/\r\n/g, '\n'), ler = (p) => JSON.parse(texto(p));
const MOTOR = ['tools/boneco/compor.mjs', 'public/js/jogos/boneco3d.js'];
export const ARQUIVO = 'data/boneco/montadas.json';
/** As poses montadas, prontas para usar. */
export const posesMontadas = (arquivo = ler(ARQUIVO)) => Object.fromEntries(Object.entries(arquivo.poses).map(([id, x]) => [id, expandir(x)]));
/** Muda quando uma receita ou o próprio compositor muda: é assim que o gerador sabe que falta montar de novo. */
export function assinatura() {
  const h = createHash('sha1');
  for (const p of ['data/boneco/posicoes.json', 'data/boneco/pecas.json', 'data/boneco/movimentos.json', ...MOTOR]) h.update(texto(p));
  return h.digest('hex').slice(0, 12);
}
/** Todas as receitas em um só dicionário: posições (pos-…), peças (k-…, só servem de base) e quadros das técnicas (r01-0, r01-erro-0). */
export function receitas(posicoes = ler('data/boneco/posicoes.json'), movimentos = ler('data/boneco/movimentos.json'), pecas = ler('data/boneco/pecas.json')) {
  const todas = { ...posicoes, ...pecas };
  for (const [id, m] of Object.entries(movimentos)) for (const [tipo, quadros] of [['', m.quadros], ['erro-', m.erro]]) quadros.forEach((q, i) => {
    const { passo, destaque, ...r } = q;
    todas[`${id.toLowerCase()}-${tipo}${i}`] = r;
  });
  return todas;
}
const FRENTE = { voce: 1, parceiro: -1 };
/** Sem o que é padrão e com uma casa decimal: o arquivo do app fica pela metade. */
function enxugar(pose) {
  for (const p of ['voce', 'parceiro']) {
    if (pose[p].frente === FRENTE[p]) delete pose[p].frente;
    pose[p].quadril = pose[p].quadril.map((v) => Math.round(v * 10) / 10);
    for (const [k, v] of Object.entries(pose[p].angulos)) pose[p].angulos[k] = Array.isArray(v) ? v.map((n) => Math.round(n * 10) / 10) : Math.round(v * 10) / 10;
  }
  return pose;
}
const digerir = (x) => createHash('sha1').update(x).digest('hex').slice(0, 10);
/** Monta só o que mudou, dividido entre alguns processadores. */
export async function montar(ids, todas = receitas()) {
  const n = Math.min(8, Math.max(1, Math.floor(availableParallelism() * 0.6)), Math.ceil(ids.length / 6)), partes = Array.from({ length: n }, (_, i) => ids.filter((_, k) => k % n === i));
  const prontas = await Promise.all(partes.map((lista) => new Promise((ok, falha) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { lista, todas } });
    w.once('message', ok); w.once('error', falha);
  })));
  return Object.assign({}, ...prontas);
}
if (!isMainThread && workerData?.lista) {
  const { lista, todas } = workerData;
  parentPort.postMessage(Object.fromEntries(lista.map((id) => { const c = herdar(todas, id), pose = enxugar(compor(c)); return [id, { pose, avisos: medir(c, pose) }]; })));
}
/** Sequências das técnicas no formato do acervo. */
export const sequencias = (movimentos = ler('data/boneco/movimentos.json')) => Object.entries(movimentos).map(([tecnica_id, m]) => {
  // Quadro sem mudança nenhuma aproveita a pose que já existe.
  const quadros = (lista, tipo) => lista.map(({ passo, destaque }, i) => ({ pose: `${tecnica_id.toLowerCase()}-${tipo}${i}`, passo, destaque }));
  return { tecnica_id, estado: 'validado', camera: m.camera, quadros: quadros(m.quadros, ''), erro: { fim: m.fim, quadros: quadros(m.erro, 'erro-') }, ...(m.fontes ? { fontes: m.fontes } : { origem: 'ficha' }) };
});

/** Atlas do app: toda posição do mapa tem uma pose, três a cinco contatos, o trabalho de cada um e duas fontes. */
export function gerarAtlas(poses, catalogo, receitas = ler('data/boneco/posicoes.json')) {
  const exigir = (ok, erro) => { if (!ok) throw Error('Atlas · ' + erro); }, atlas = { posicoes: {}, poses: {} };
  const frase = (v, n) => typeof v === 'string' && v.trim() === v && v.length >= 12 && v.length <= n && /[.!]$/.test(v) && !/laranja|undefined/i.test(v);
  for (const [id, r] of Object.entries(receitas)) {
    const p = catalogo.find((x) => x.id === r.posicao), pose = poses[id];
    exigir(p && !p.especial && pose, id + ' · posição ou pose inexistente');
    exigir(!atlas.posicoes[p.id], p.id + ' · posição repetida');
    exigir(Array.isArray(r.camera) && r.camera.length === 2 && r.camera.every(Number.isFinite), id + ' · câmera inválida');
    exigir(frase(r.resumo, 130) && !/\b(dele|dela|ele|você|seu|sua|suas|seus)\b/i.test(r.resumo), id + ' · resumo inválido (o texto vale para os dois lados)');
    exigir(['voce', 'parceiro'].every((q) => frase(r.papeis?.[q], 130)), id + ' · trabalho de cada um inválido');
    exigir(Array.isArray(r.contatos) && r.contatos.length >= 3 && r.contatos.length <= 5 && new Set(r.contatos.map((c) => c[0])).size === r.contatos.length, id + ' · são três a cinco contatos');
    for (const [ponto, t] of r.contatos) {
      exigir(frase(t, 90) && !/\b(dele|dela|ele|você|seu|sua|suas|seus)\b/i.test(t), id + ' · contato inválido (o texto vale para os dois lados): ' + t);
      lugar(pose, ponto);
    }
    exigir(Array.isArray(r.fontes) && new Set(r.fontes).size >= 2 && r.fontes.every((f) => /^https:\/\/\S+$/.test(f)), id + ' · informe duas fontes');
    atlas.posicoes[p.id] = { pose: id };
    if (p.par && p.par !== p.id) { exigir(!atlas.posicoes[p.par], p.par + ' · posição repetida'); atlas.posicoes[p.par] = { pose: id, trocar: true }; }
    atlas.poses[id] = { pose, camera: r.camera, resumo: r.resumo, papeis: r.papeis, contatos: r.contatos.map(([ponto, t]) => ({ ponto, texto: t })) };
  }
  for (const p of catalogo) exigir(p.especial || atlas.posicoes[p.id], p.id + ' · falta no atlas');
  return atlas;
}
if (isMainThread && process.argv[1]?.endsWith('montar.mjs')) {
  const marca = assinatura();
  if (process.argv.includes('--conferir')) { const atual = ler(ARQUIVO).assinatura; console.log(atual === marca ? 'Poses em dia com as receitas.' : 'Receitas mudaram: rode node tools/boneco/montar.mjs'); process.exit(atual === marca ? 0 : 1); }
  let antes = {}; try { antes = ler(ARQUIVO); } catch { /* primeira vez */ }
  const tudo = receitas(), todas = Object.fromEntries(Object.entries(tudo).filter(([id]) => !id.startsWith('k-'))), motor = digerir(MOTOR.map(texto).join('')), marcas = Object.fromEntries(Object.keys(todas).map((id) => [id, digerir(motor + JSON.stringify(herdar(tudo, id)))]));
  const mudou = Object.keys(todas).filter((id) => process.argv.includes('--tudo') || antes.marcas?.[id] !== marcas[id]);
  const novas = mudou.length ? await montar(mudou, tudo) : {};
  // Encostar de leve é jiu-jitsu; só o que passa do razoável merece revisão. --avisos mostra tudo.
  const grave = (a) => process.argv.includes('--avisos') || +(/ a (\d+) de/.exec(a)?.[1] ?? 0) > 40 || +(/entra (\d+)/.exec(a)?.[1] ?? 0) > 16 || /contrário \(-0\.[7-9]|contrário \(-1/.test(a);
  for (const [id, { avisos }] of Object.entries(novas)) { const a = avisos.filter(grave); if (a.length) console.log(id + ': ' + a.join(' | ')); }
  const linhas = Object.keys(todas).map((id) => `${JSON.stringify(id)}:${JSON.stringify(novas[id] ? compactar(novas[id].pose) : antes.poses[id])}`).join(',\n');
  writeFileSync(new URL(ARQUIVO, raiz), `{"assinatura":"${marca}","marcas":${JSON.stringify(marcas)},"poses":{\n${linhas}\n}}\n`);
  console.log(`${mudou.length} de ${Object.keys(todas).length} poses montadas de novo.`);
}
