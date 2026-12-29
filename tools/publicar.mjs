// Publica o app de uma vez: confere, envia ao GitHub, espera a revisão ficar verde, manda ao Firebase e compara o site.
// Publicar é decisão do dono: rode só depois do "pode publicar" dele.
// Uso: node tools/publicar.mjs             tudo, a partir da main com os commits prontos
//      node tools/publicar.mjs --conferir  só compara o site no ar com a pasta public/
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { cabecalhosDe } from './navegador.mjs';
import { atualizar, APPS_REACT, atualizarReact } from './versionar.mjs';

const raiz = fileURLToPath(new URL('..', import.meta.url)), SITE = 'https://jiu-jitsu-machine.web.app/', win = process.platform === 'win32';
const env = { ...process.env, ...(win ? { Path: `${process.env.Path ?? process.env.PATH};C:\\Program Files\\Git\\cmd;C:\\Program Files\\GitHub CLI` } : {}) };
const parar = (texto) => { console.error('Parei: ' + texto); process.exit(1); };
const rodar = (cmd, args, { mostrar = false, shell = false } = {}) => {
  const r = spawnSync(cmd, args, { cwd: raiz, env, shell, encoding: 'utf8', stdio: mostrar ? 'inherit' : 'pipe' });
  if (r.status !== 0) parar(`${cmd} ${args.slice(0, 3).join(' ')} falhou.\n${(r.stderr ?? '').trim()}`);
  return (r.stdout ?? '').trim();
};
const git = (...a) => rodar('git', a), dormir = (s) => new Promise((ok) => setTimeout(ok, s * 1000));

/** Compara cada arquivo do commit atual com o que o site entrega. */
async function comparar() {
  const arquivos = git('ls-files', 'public').split('\n').filter((f) => f && !f.endsWith('404.html')), diferentes = [];
  const fila = [...arquivos];
  await Promise.all(Array.from({ length: 12 }, async () => {
    for (let f; (f = fila.shift());) {
      const r = await fetch(SITE + f.slice(7) + '?v=' + Date.now()).catch(() => null), texto = (b) => (/\.(png|woff2|webp|ico)$/.test(f) ? b : Buffer.from(b.toString('utf8').replace(/\r\n/g, '\n')));
      if (!r?.ok || !texto(Buffer.from(await r.arrayBuffer())).equals(texto(readFileSync(raiz + f)))) diferentes.push(f.slice(7));
    }
  }));
  // A proteção do site são os cabeçalhos do firebase.json: sem eles no ar, a publicação não está pronta.
  for (const p of ['/', '/index.html', '/app/app.js', '/prato/', '/jornada/']) {
    const h = (await fetch(SITE + p.slice(1), { method: 'HEAD', cache: 'no-store' }).catch(() => null))?.headers;
    for (const [k, v] of Object.entries(cabecalhosDe(p))) if (h?.get(k) !== v) diferentes.push(`cabeçalho ${k} em ${p}`);
  }
  return { total: arquivos.length, diferentes };
}
async function conferirSite(tentativas) {
  for (let i = 1; ; i++) {
    const { total, diferentes } = await comparar();
    if (!diferentes.length) return console.log(`No ar: os ${total} arquivos do site são iguais aos do projeto.`);
    if (i >= tentativas) parar(`${diferentes.length} de ${total} arquivos diferentes no ar: ${diferentes.slice(0, 8).join(', ')}`);
    await dormir(10);
  }
}

if (process.argv.includes('--conferir')) { await conferirSite(1); process.exit(); }
if (git('branch', '--show-current') !== 'main') parar('publique a partir da main.');
if (git('status', '--porcelain')) parar('há mudanças fora do commit.');
// O Firebase envia a pasta inteira, até o que o Git ignora: um vídeo ou uma chave esquecida ali iria para o ar.
const escondidos = git('status', '--porcelain', '--ignored', 'public').split('\n').filter((l) => l.startsWith('!!'));
if (escondidos.length) parar(`há arquivo ignorado pelo Git dentro de public/: ${escondidos.slice(0, 5).join(', ')}`);
const sw = readFileSync(raiz + 'public/sw.js', 'utf8');
if (atualizar(sw).replace(/\r/g, '') !== sw.replace(/\r/g, '')) parar('sw.js desatualizado: rode node tools/versionar.mjs.');
for (const app of APPS_REACT) { const s = readFileSync(`${raiz}public/${app}/sw.js`, 'utf8').replace(/\r/g, ''); if (atualizarReact(s, app) !== s) parar(`${app}/sw.js desatualizado: rode node tools/versionar.mjs.`); }
// A curadoria grava na main no fim da rodada. Um envio no meio dela faz o GitHub recusar o dela (foi o que houve em 25/12/2026).
const curadoriaAberta = () => JSON.parse(rodar('gh', ['run', 'list', '--workflow', 'curadoria.yml', '--json', 'status', '--limit', '5'])).some((r) => r.status !== 'completed');
for (let i = 0; curadoriaAberta(); i++) {
  if (i >= 90) parar('a curadoria está rodando há mais de 45 minutos: veja a rodada no GitHub.');
  if (!i) console.log('A curadoria está rodando: espero ela terminar antes de enviar.');
  await dormir(30);
}
git('fetch', '--quiet', 'origin', 'main');
if (git('rev-list', '--count', 'HEAD..origin/main') !== '0') parar('o GitHub tem commits que faltam aqui: traga antes de publicar.');
const sha = git('rev-parse', 'HEAD'), noAr = /tatame-v\d+-\w+/.exec(await (await fetch(SITE + 'sw.js?v=' + Date.now())).text())?.[0], nova = /tatame-v\d+-\w+/.exec(sw)[0];
if (noAr === nova && (await comparar()).diferentes.length) parar(`a versão ${nova} já está no ar com outros arquivos: rode node tools/versionar.mjs --nova.`);
if (git('rev-list', '--count', 'origin/main..HEAD') !== '0') { rodar('git', ['push', 'origin', 'main'], { mostrar: true }); console.log('Enviado ao GitHub.'); }
let revisao;
for (let i = 0; i < 90; i++) {
  revisao = JSON.parse(rodar('gh', ['run', 'list', '--workflow', 'revisao.yml', '--commit', sha, '--json', 'status,conclusion,url', '--limit', '1']))[0];
  if (revisao?.status === 'completed') break;
  await dormir(10);
}
if (revisao?.conclusion !== 'success') parar(`a revisão do GitHub não ficou verde: ${revisao?.url ?? 'não apareceu'}`);
console.log('Revisão do GitHub verde.');
rodar(win ? 'npx.cmd' : 'npx', ['--yes', 'firebase-tools@16.0.1', 'deploy', '--only', 'hosting', '--project', 'jiu-jitsu-machine', '--non-interactive'], { mostrar: true, shell: win });
await conferirSite(12);
console.log(`Publicado: ${nova} (antes: ${noAr}).`);
