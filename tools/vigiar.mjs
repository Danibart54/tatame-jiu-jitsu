// Vigia o que sai deste computador: segredo ou dado pessoal no repositório (que é público) e endereço novo que o app passa a chamar.
// Uso: node tools/vigiar.mjs [--historico]
// Termos só seus (nome de parceiro, data, telefone) vão em .claude/privado.txt, um por linha. O arquivo não vai para o Git.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = fileURLToPath(new URL('../', import.meta.url));
// A chave web do Firebase é pública por natureza: quem protege os dados são as regras do Firestore e o login.
const LIBERADO = { 'public/js/nucleo/firebase-config.js': ['chave do Google'] };
export const PADROES = [
  ['chave privada', /-----BEGIN [A-Z ]*PRIVATE KEY-----|"private_key"\s*:\s*"[^"]{20}/],
  ['conta de serviço', /[\w-]+@[\w-]+\.iam\.gserviceaccount\.com/],
  ['chave do Google', /AIza[\w-]{35}/],
  ['chave dos agentes', /tatame_agente_[\w-]{43}/],
  ['chave do GitHub', /\bgh[pousr]_[A-Za-z0-9]{30,}|\bgithub_pat_\w{30,}/],
  ['chave de API', /\bsk-[A-Za-z0-9_-]{24,}|\bxox[abp]-[\w-]{12,}|\bAKIA[A-Z0-9]{16}\b/],
  ['e-mail pessoal', /(?<![\w.+-])(?!(?:seu|sua|voce|nome|email|exemplo|fulano)[\w.-]*@)[\w.+-]+@(?:gmail|hotmail|outlook|yahoo|icloud|live|bol|uol)\.com(?:\.br)?\b/i],
  ['pasta do usuário', /[A-Z]:[\\/]Users[\\/](?!Public|<|\$|%|seu|voce|nome|x[\\/])[\w.-]+/i],
  ['telefone', /(?:\+55\s?)?\(\d{2}\)\s?9?\d{4}-\d{4}\b/],
  ['CPF', /\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/],
];
// Para onde o app pode falar. Serviço novo entra aqui junto com o ADR que o explica.
export const DESTINOS = [/(^|\.)gstatic\.com$/, /(^|\.)googleapis\.com$/, /(^|\.)google\.com$/, /(^|\.)firebaseapp\.com$/, /(^|\.)youtube(-nocookie)?\.com$/, /(^|\.)ytimg\.com$/, /^youtu\.be$/, /\.workers\.dev$/, /^www\.w3\.org$/, /^jiu-jitsu-machine\.web\.app$/, /^tatame-jiu-jitsu\.onrender\.com$/];

/** Procura os padrões em um texto: [{ tipo, linha }]. Nunca devolve o trecho achado, para o relatório não repetir o vazamento. */
export function procurar(texto, arquivo = '', termos = []) {
  const achados = [], livre = LIBERADO[arquivo] ?? [];
  texto.split('\n').forEach((l, i) => {
    for (const [tipo, re] of PADROES) if (!livre.includes(tipo) && re.test(l)) achados.push({ tipo, linha: i + 1 });
    for (const t of termos) if (l.toLowerCase().includes(t.toLowerCase())) achados.push({ tipo: 'termo da sua lista', linha: i + 1 });
  });
  return achados;
}
/** Endereços que o código do app chama de verdade (busca, importação ou envio), fora da lista. */
export function destinosNovos(js) {
  const l = [...js.matchAll(/(?:fetch|import|sendBeacon|WebSocket|EventSource|open)\s*\(\s*[`'"](?:https?|wss?):\/\/([^/`'"$]+)|from\s+['"]https?:\/\/([^/'"]+)/g)].map((m) => m[1] ?? m[2]);
  return [...new Set(l)].filter((h) => !DESTINOS.some((d) => d.test(h)));
}

const git = (...a) => execFileSync('git', a, { cwd: RAIZ, encoding: 'utf8', maxBuffer: 1 << 30 });
const TEXTO = /\.(m?js|json|md|html|css|txt|ya?ml|toml|py|csv|svg|webmanifest|rules|sh|ps1)$|(^|\/)\.[a-z]+$/i;

export function vigiar({ raiz = RAIZ } = {}) {
  const lista = [...new Set((git('ls-files') + git('ls-files', '--others', '--exclude-standard')).split('\n').filter(Boolean))];
  const seu = join(raiz, '.claude/privado.txt'), termos = existsSync(seu) ? readFileSync(seu, 'utf8').split(/\r?\n/).map((x) => x.trim()).filter((x) => x.length > 3) : [];
  const achados = [], proibidos = lista.filter((x) => /firebase-adminsdk|service-account|(^|\/)\.env|^videos\/|^reports\/videos\/|privado\.txt$/.test(x));
  for (const x of proibidos) achados.push({ arquivo: x, tipo: 'arquivo que não pode ir para o Git', linha: 0 });
  for (const arquivo of lista) {
    const caminho = join(raiz, arquivo);
    if (!TEXTO.test(arquivo) || !existsSync(caminho) || statSync(caminho).size > 5e6) continue;
    const texto = readFileSync(caminho, 'utf8');
    achados.push(...procurar(texto, arquivo, termos).map((a) => ({ arquivo, ...a })));
    if (/^public\/.*\.js$/.test(arquivo)) achados.push(...destinosNovos(texto).map((h) => ({ arquivo, tipo: `endereço fora da lista: ${h}`, linha: 0 })));
  }
  // O nome e o e-mail do autor também vão para o repositório público, dentro de cada commit.
  let autor = ''; try { autor = git('config', 'user.email'); } catch { /* sem autor configurado */ }
  if (procurar(autor).length) achados.push({ arquivo: 'git config user.email', tipo: 'e-mail pessoal: use o endereço noreply do GitHub', linha: 0 });
  return { arquivos: lista.length, termos: termos.length, achados };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { arquivos, termos, achados } = vigiar();
  for (const a of achados) console.error(`${a.arquivo}${a.linha ? `:${a.linha}` : ''} · ${a.tipo}`);
  if (process.argv.includes('--historico')) {
    // Linhas que já entraram em algum commit, mesmo que tenham saído depois.
    let commit = '', arquivo = ''; const vistos = new Set();
    for (const l of git('log', '--all', '-p', '--unified=0', '--no-color', '--format=commit %h').split('\n')) {
      if (l.startsWith('commit ')) commit = l.slice(7); else if (l.startsWith('+++ b/')) arquivo = l.slice(6);
      else if (l.startsWith('+')) for (const a of procurar(l.slice(1), arquivo)) { const k = `${arquivo} · ${a.tipo}`; if (!vistos.has(k)) { vistos.add(k); console.error(`histórico ${commit} ${k}`); } }
    }
    const autores = git('log', '--all', '--format=%ae%n%ce').split('\n').filter((x) => procurar(x).length).length;
    console.log(`Histórico: ${vistos.size} achado(s) nos arquivos, ${autores} e-mail(s) pessoal(is) em autor de commit.`);
  }
  if (!termos) console.log('Sua lista .claude/privado.txt está vazia: nomes, datas e telefones seus não estão sendo procurados.');
  console.log(`${arquivos} arquivos vigiados, ${termos} termo(s) seus · ${achados.length} achado(s).`);
  if (achados.length) process.exitCode = 1;
}
