// Servidor de mentira com o mesmo contrato de apps/api/src/learning/state.ts, para testar o app sem PostgreSQL.
// O contrato de verdade é testado em apps/api/test/state.test.cjs.
import { createServer } from 'node:http';
import { desempacotar } from '../public/js/nucleo/pacote.js';

export function criarServidor() {
  const contas = new Map(), pedidos = [];
  let fora = false;
  const conta = (uid) => { if (!contas.has(uid)) contas.set(uid, { version: 0, body: null, anos: {} }); return contas.get(uid); };
  const erro = (status) => ({ status, dados: { statusCode: status } });
  async function atender(uid, metodo, caminho, corpo) {
    pedidos.push(`${metodo} ${caminho}`);
    if (fora) return erro(503);
    if (!uid) return erro(401);
    const c = conta(uid), ano = /^\/me\/state\/archive\/(20\d\d)$/.exec(caminho)?.[1];
    if (metodo === 'GET' && caminho === '/me/state/version') return { status: 200, dados: { version: c.version, archives: Object.entries(c.anos).map(([a, v]) => ({ year: +a, version: v.version })) } };
    if (caminho !== '/me/state' && !ano) return erro(404);
    const linha = ano ? c.anos[ano] ?? { version: 0, body: null } : c;
    if (metodo === 'GET') return { status: 200, dados: { version: linha.version, body: linha.body, updatedAt: null } };
    const v = await desempacotar(corpo.body), igual = linha.body === corpo.body;
    if (linha.version !== corpo.base && !igual) return erro(409);
    const nova = { version: igual ? linha.version : corpo.base + 1, body: corpo.body };
    if (ano) c.anos[ano] = nova; else Object.assign(c, nova);
    return { status: 200, dados: { version: nova.version, trainings: ano ? 0 : v.treinos.length, attempts: ano ? v.length : v.analises.length } };
  }
  return { atender, conta, pedidos, derrubar: (x) => { fora = x; } };
}

/** O mesmo servidor atrás de uma porta, para o navegador. */
export async function abrirServidor(s = criarServidor()) {
  const http = createServer(async (q, r) => {
    const cab = { 'access-control-allow-origin': q.headers.origin ?? '*', 'access-control-allow-headers': 'Authorization, Content-Type', 'access-control-allow-methods': 'GET, PUT', 'content-type': 'application/json' };
    if (q.method === 'OPTIONS') { r.writeHead(204, cab).end(); return; }
    let t = ''; for await (const p of q) t += p;
    const { status, dados } = await s.atender(/^Bearer (.+)$/.exec(q.headers.authorization ?? '')?.[1], q.method, q.url.replace(/^\/api\/v1/, ''), t ? JSON.parse(t) : null);
    r.writeHead(status, cab).end(JSON.stringify(dados));
  });
  await new Promise((ok) => { http.listen(0, '127.0.0.1', ok); });
  return { ...s, url: `http://127.0.0.1:${http.address().port}`, fechar: () => new Promise((ok) => { http.closeAllConnections(); http.close(ok); }) };
}
