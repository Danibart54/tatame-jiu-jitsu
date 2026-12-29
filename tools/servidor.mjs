// Servidor estático mínimo para testar localmente: node tools/servidor.mjs [porta]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, normalize, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { cabecalhosDe } from './navegador.mjs';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const porta = Number(process.argv[2] ?? 5173);
const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };

createServer(async (req, res) => {
  const caminho = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([/\\])+/, '');
  // Pasta mostra o index.html dela, como no Firebase Hosting (é assim que /prato/ abre).
  const arquivo = join(raiz, /[\\/]$/.test(caminho) ? join(caminho, 'index.html') : caminho || 'index.html');
  if (!arquivo.startsWith(raiz + sep)) { res.writeHead(403).end(); return; }
  try {
    let dados = await readFile(arquivo);
    if (arquivo.endsWith('sw.js')) dados = String(dados).replace('const DIRETO = false', 'const DIRETO = true');
    res.writeHead(200, { 'Content-Type': TIPOS[extname(arquivo)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache', ...cabecalhosDe('/' + caminho.replaceAll('\\', '/')) }).end(dados);
  } catch {
    res.writeHead(404).end('não encontrado');
  }
}).listen(porta, '127.0.0.1', () => console.log(`Tatame em http://localhost:${porta}`));
