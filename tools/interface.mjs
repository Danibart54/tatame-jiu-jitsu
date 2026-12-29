// Interface em React (app/): o site publica o resultado pronto, public/app/, que vai para o git.
// Uso: cd app && npm ci && npm run montar     monta e carimba
//      node tools/interface.mjs               confere, sem npm, se o que está pronto veio das fontes atuais
//      node tools/interface.mjs --carimbar    grava de quais fontes a montagem veio (o "npm run montar" já chama)
//      node tools/interface.mjs --remontar    confere os tipos, monta de novo e exige o mesmo resultado (precisa do npm ci)
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const RAIZ = new URL('../', import.meta.url), APP = new URL('app/', RAIZ), PRONTO = new URL('public/app/', RAIZ), CARIMBO = new URL('app/montagem.json', RAIZ);
const resumo = (arquivos) => { const h = createHash('sha256'); for (const [nome, bytes] of arquivos) h.update(`${nome}\0${bytes.length}\0`).update(bytes); return h.digest('hex'); };
const ler = (pasta, nomes) => nomes.map((n) => [n, readFileSync(new URL(n, pasta))]);
const varrer = (pasta) => readdirSync(pasta, { recursive: true, withFileTypes: true }).filter((e) => e.isFile())
  .map((e) => `${e.parentPath}/${e.name}`.replaceAll('\\', '/').slice(fileURLToPath(pasta).replaceAll('\\', '/').length).replace(/^\//, '')).sort();

/** Texto com fim de linha do Windows não pode mudar o carimbo. */
const semCR = ([n, b]) => [n, Buffer.from(String(b).replaceAll('\r\n', '\n'))];
/** O Tailwind lê as classes de public/js citadas nas fontes; a montagem só depende do que está em app/. */
export const fontes = () => resumo([...ler(new URL('src/', APP), varrer(new URL('src/', APP))), ...ler(APP, ['package.json', 'package-lock.json', 'tsconfig.json', 'vite.config.ts'])].map(semCR));
export const pronto = () => resumo(ler(PRONTO, varrer(PRONTO)).map(semCR));

/** Lista de problemas; vazia quando está em dia. */
export function conferir() {
  if (!existsSync(CARIMBO) || !existsSync(PRONTO)) return ['a interface ainda não foi montada'];
  const c = JSON.parse(readFileSync(CARIMBO, 'utf8')), l = [];
  if (c.fontes !== fontes()) l.push('app/ mudou depois da última montagem');
  if (c.pronto !== pronto()) l.push('public/app/ foi mexido à mão: as mudanças vão em app/src/');
  return l;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--carimbar')) {
    writeFileSync(CARIMBO, `${JSON.stringify({ fontes: fontes(), pronto: pronto() }, null, 2)}\n`);
    console.log('Montagem carimbada.');
  } else {
    const l = conferir();
    if (process.argv.includes('--remontar') && !l.length) {
      const antes = pronto(), rodar = (...a) => execFileSync('npx', a, { cwd: fileURLToPath(APP), stdio: 'inherit', shell: process.platform === 'win32' });
      rodar('tsc', '--noEmit'); rodar('vite', 'build', '--logLevel', 'warn');
      if (antes !== pronto()) l.push('montar de novo deu outro resultado: rode npm ci e npm run montar em app/');
    }
    if (l.length) { console.error(`Interface desatualizada:\n  ${l.join('\n  ')}\nRode: cd app && npm ci && npm run montar`); process.exit(1); }
    console.log(`Interface em dia: ${varrer(PRONTO).length} arquivos em public/app/ vieram das fontes atuais.`);
  }
}
