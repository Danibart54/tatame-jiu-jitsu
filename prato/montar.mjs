// Monta o Prato: npm run build (na pasta prato/). Confere os tipos, gera public/prato, anota de que código ele saiu e atualiza a lista do service worker.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { marcaDoCodigo } from '../tools/prato/marca.mjs';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));
execFileSync(process.execPath, ['../tools/prato/montar-alimentos.mjs'], { stdio: 'inherit' });
execFileSync(process.execPath, ['node_modules/typescript/bin/tsc', '-p', '.'], { stdio: 'inherit' });
await build();
writeFileSync('montagem.json', `${JSON.stringify({ codigo: marcaDoCodigo() })}\n`);
execFileSync(process.execPath, ['../tools/versionar.mjs'], { stdio: 'inherit' });
