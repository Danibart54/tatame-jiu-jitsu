import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const arquivos = new Map([
  ['/', ['index.html', 'text/html']],
  ['/index.html', ['index.html', 'text/html']],
  ['/painel.css', ['painel.css', 'text/css']],
  ['/painel.js', ['painel.js', 'text/javascript']],
]);
const limite = 128 * 1024;

function json(res, status, dados) {
  const corpo = JSON.stringify(dados);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(corpo);
}

async function receber(req, res, revisar) {
  const cab = req.headers;
  if (!cab.origin || cab['x-tatame'] !== '1') return json(res, 403, { erro: 'Use o painel local.' });
  if (cab['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return json(res, 415, { erro: 'Envie a revisão em JSON.' });
  }

  const partes = [];
  let bytes = 0;
  for await (const parte of req.iterator({ destroyOnReturn: false })) {
    bytes += parte.length;
    if (bytes > limite) {
      res.setHeader('Connection', 'close');
      return json(res, 413, { erro: 'Revisão maior que 128 KiB.' });
    }
    partes.push(parte);
  }
  let dados;
  try {
    dados = JSON.parse(Buffer.concat(partes).toString('utf8'));
    if (!dados || typeof dados !== 'object' || Array.isArray(dados)) throw new Error();
  } catch {
    return json(res, 400, { erro: 'Envie um objeto JSON válido.' });
  }
  try {
    return json(res, 200, await revisar(dados));
  } catch (e) {
    // Apenas validações de negócio têm mensagens destinadas ao usuário.
    if (e.constructor !== Error || e.code) throw e;
    return json(res, 400, { erro: e.message });
  }
}

// Somente por solicitação do operador. Nenhum ping periódico mantém o Render acordado.
export async function medirApi(consultar = fetch) {
  const { SERVIDOR_URL } = await import('../../public/js/nucleo/servidor-config.js');
  const resultados = [];
  for (const [rota, esperado] of [['health',200],['catalog',200],['me/state/version',401]]) {
    const inicio = Date.now();
    try {
      const r = await consultar(SERVIDOR_URL + '/api/v1/' + rota, {
        redirect:'error', credentials:'omit', cache:'no-store', signal:AbortSignal.timeout(120000)
      });
      let ok = r.status === esperado;
      if(ok && rota === 'health') ok = (await r.json()).status === 'ok';
      else if(ok && rota === 'catalog') ok = (await r.json()).techniques > 0;
      else await r.body?.cancel();
      resultados.push({rota,ok,status:r.status,ms:Date.now()-inicio});
    } catch {
      resultados.push({rota,ok:false,status:0,ms:Date.now()-inicio});
      break;
    }
  }
  return resultados;
}

/** Iniciar com .listen(porta, '127.0.0.1'). Nenhuma pasta do repositório é servida. */
export function criarServidor({ listar, revisar, situacao, central, somenteLeitura=false }) {
  return createServer({ requestTimeout: 15000 }, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('Content-Security-Policy', "default-src 'self'; frame-src https://www.youtube-nocookie.com; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'");
    const { host, origin } = req.headers;
    const { localPort, remoteAddress } = req.socket;
    if (remoteAddress !== '127.0.0.1' ||
        !['127.0.0.1:' + localPort, 'localhost:' + localPort].includes(host) ||
        (origin !== undefined && origin !== 'http://' + host)) {
      return json(res, 403, { erro: 'Origem não permitida.' });
    }
    try {
      if (req.method === 'POST' && req.url === '/api/revisar') return somenteLeitura ? json(res,403,{erro:'Cópia somente para consulta.'}) : await receber(req, res, revisar);
      if (req.method === 'GET') {
        if (req.url === '/api/saude' && req.headers['x-tatame']==='1') return json(res,200,await medirApi());
        if (req.url === '/api/central' && central) return json(res,200,await central());
        if (req.url === '/api/cota' && situacao) return json(res, 200, situacao());
        if (req.url === '/api/videos') return json(res, 200, await listar());
        const arquivo = arquivos.get(req.url);
        if (arquivo) {
          const conteudo = await readFile(new URL('./painel/' + arquivo[0], import.meta.url));
          res.writeHead(200, { 'Content-Type': arquivo[1] + '; charset=utf-8' });
          return res.end(conteudo);
        }
      }
      json(res, 404, { erro: 'Rota inexistente.' });
    } catch {
      json(res, 500, { erro: 'Falha interna. Confira os arquivos da curadoria.' });
    }
  });
}
