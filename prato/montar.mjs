// Monta o Prato e a Jornada: npm run build (na pasta prato/). Confere os tipos, gera public/prato e public/jornada,
// anota de que código cada um saiu e atualiza as listas dos service workers.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { APPS, marcaDoCodigo } from '../tools/prato/marca.mjs';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const node = (...a) => execFileSync(process.execPath, a, { stdio: 'inherit' });
node('../tools/prato/montar-alimentos.mjs');
for (const app of APPS) node('node_modules/typescript/bin/tsc', '-p', `../${app}`);
for (const app of APPS) { await build({ mode: app }); writeFileSync(`../${app}/montagem.json`, `${JSON.stringify({ codigo: marcaDoCodigo(app) })}\n`); }
node('../tools/versionar.mjs');
