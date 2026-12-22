// Entrada privada do pesquisador. Não modifica a curadoria nem chama APIs.
import { readFileSync, statSync } from 'node:fs';
import { base, buscar } from '../../public/js/nucleo/dados.js';
import { lerPedidos } from '../../public/js/regras/buscas.js';
import { explorar } from '../../public/js/regras/explorador.js';

try {
  const caminho = process.argv[2];
  if (!caminho || !statSync(caminho).isFile() || statSync(caminho).size > 65536) throw new Error();
  const pedidos = lerPedidos(readFileSync(caminho, 'utf8'));
  Object.assign(base, JSON.parse(readFileSync(new URL('../../public/data/tecnicas.json', import.meta.url))));
  base.porId = new Map(base.tecnicas.map(t => [t.id, t]));
  const pendentes = pedidos.filter(p => !buscar(p.termo, 1).length);
  console.log(JSON.stringify({ agente: 'pesquisador-videos', comResultado: pedidos.length - pendentes.length,
    pedidos: explorar([], pendentes).pedidos }, null, 2));
} catch {
  console.error('Informe um arquivo válido de até 64 KiB. Uso: node tools/videos/pedidos-pesquisa.mjs tatame-pedidos.json');
  process.exitCode = 1;
}
