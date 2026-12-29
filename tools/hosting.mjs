import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { setTimeout as esperar } from 'node:timers/promises';

const git = (...args) => execFileSync('git', args, { maxBuffer: 32 * 1024 * 1024 });
const projeto = 'Danibart54/tatame-jiu-jitsu';

export function validar(acao, sha, atual) {
  if (!['verificar', 'publicar', 'restaurar'].includes(acao)) throw Error('Ação inválida.');
  if (!/^[0-9a-f]{40}$/.test(sha)) throw Error('Cole o SHA completo do commit aprovado.');
  if (acao === 'publicar' && sha !== atual) throw Error('A publicação exige o commit atual da main.');
  if (acao === 'restaurar' && sha === atual) throw Error('Escolha um commit anterior para restaurar.');
}

export function conferirRevisao(sha, revisao) {
  // O push feito pelo GITHUB_TOKEN não gera evento push para outros workflows.
  const automatica = revisao?.event === 'workflow_dispatch' && revisao?.actor === 'github-actions[bot]';
  if (revisao?.headSha !== sha || revisao.headBranch !== 'main' ||
      (revisao.event !== 'push' && !automatica) || revisao.conclusion !== 'success') {
    throw Error('Falta uma Revisão do Tatame bem-sucedida desse commit na main.');
  }
}

function conferirGitHub(sha) {
  const gh = (...args) => execFileSync('gh', args, { encoding: 'utf8' }).trim();
  const main = gh('api', 'repos/' + projeto + '/git/ref/heads/main', '--jq', '.object.sha');
  if (main !== process.env.GITHUB_SHA || main !== git('rev-parse', 'HEAD').toString().trim()) {
    throw Error('A main mudou. Inicie uma nova execução.');
  }
  let [revisao] = JSON.parse(gh('run', 'list', '--repo', projeto, '--workflow', 'revisao.yml',
    '--branch', 'main', '--event', 'push', '--commit', sha, '--limit', '1',
    '--json', 'headSha,headBranch,event,conclusion'));
  if (!revisao) {
    [revisao] = JSON.parse(gh('api', 'repos/' + projeto + '/actions/workflows/revisao.yml/runs?branch=main&event=workflow_dispatch&head_sha=' + sha,
      '--jq', '[.workflow_runs[] | select(.actor.login=="github-actions[bot]") | {headSha:.head_sha,headBranch:.head_branch,event,conclusion,actor:.actor.login}]'));
  }
  conferirRevisao(sha, revisao);
}

// Só extrai blobs regulares. Scripts, configuração e histórico da versão antiga não rodam.
export function preparar(sha, pasta) {
  validar('verificar', sha);
  git('merge-base', '--is-ancestor', sha, 'HEAD');
  const entradas = git('ls-tree', '-rz', sha, 'public/').toString().split('\0').filter(Boolean);
  mkdirSync(pasta);
  for (const entrada of entradas) {
    const partes = /^100(?:644|755) blob ([a-f0-9]{40})\t(public\/(?:[\w-][\w.-]*\/)*[\w-][\w.-]*)$/.exec(entrada);
    if (!partes) throw Error('Arquivo inseguro ou caminho inválido em public/.');
    const [, blob, nome] = partes;
    const arquivo = join(pasta, nome);
    mkdirSync(dirname(arquivo), { recursive: true });
    writeFileSync(arquivo, git('cat-file', 'blob', blob), { flag: 'wx' });
  }
  for (const nome of ['index.html', 'sw.js']) readFileSync(join(pasta, 'public', nome));
  // Até a v100 a entrada era js/app.js: restaurar uma versão antiga continua valendo.
  if (!['app/app.js', 'js/app.js'].some(nome => existsSync(join(pasta, 'public', nome)))) throw Error('Falta a entrada do app em public/.');
  const { headers } = JSON.parse(readFileSync('firebase.json', 'utf8')).hosting;
  writeFileSync(join(pasta, 'firebase.json'), JSON.stringify({ hosting: { public: 'public', headers } }));
  console.log(entradas.length, 'arquivos preparados para', sha);
}

export async function verificar(pasta, obter = fetch, tentativas = 4) {
  const raiz = join(pasta, 'public');
  const arquivos = readdirSync(raiz, { recursive: true, withFileTypes: true }).filter(a => a.isFile());
  if (!arquivos.length) throw Error('Pasta pública vazia.');
  const pendentes = new Map(arquivos.map(a => {
    const caminho = join(a.parentPath, a.name);
    const url = caminho.slice(raiz.length + 1).replaceAll('\\', '/');
    return [url, readFileSync(caminho)];
  }));
  for (let i = 0; i < tentativas && pendentes.size; i++) {
    if (i) await esperar(i * 5000);
    const fila = [...pendentes];
    await Promise.all(Array.from({ length: 6 }, async () => {
      while (fila.length) {
        const [nome, bytes] = fila.pop();
        try {
          const resposta = await obter('https://jiu-jitsu-machine.web.app/' + nome + '?v=' + Date.now(),
            { signal: AbortSignal.timeout(15000), redirect: 'error', cache: 'no-store' });
          if (resposta.status === 200 && bytes.equals(Buffer.from(await resposta.arrayBuffer()))) {
            pendentes.delete(nome);
          }
        } catch { /* A propagação pelo CDN pode atrasar. */ }
      }
    }));
  }
  if (pendentes.size) throw Error('Verifique o Hosting ou restaure a versão anterior. Divergências em ' + [...pendentes.keys()].join(', '));
  console.log(arquivos.length, 'arquivos conferidos em produção.');
  return arquivos.length;
}

if (import.meta.main) {
  const { ACAO, ALVO, GITHUB_SHA, RUNNER_TEMP } = process.env;
  const pasta = join(RUNNER_TEMP, 'site-tatame');
  validar(ACAO, ALVO, GITHUB_SHA);
  if (process.argv[2] === 'preparar') {
    conferirGitHub(ALVO);
    preparar(ALVO, pasta);
  } else if (process.argv[2] === 'verificar') {
    await verificar(pasta);
  } else throw Error('Use preparar ou verificar.');
}
