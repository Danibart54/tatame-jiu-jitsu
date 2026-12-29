// Testa a IA do Prato com os modelos de verdade, pelo mesmo código do servidor (nuvem/prato/worker.mjs). Gasta a cota grátis do dia.
// Uso: CLOUDFLARE_API_TOKEN=... node tools/prato/testar-ia.mjs comida foto.jpg [dica]   |   rotulo foto.jpg   |   texto "2 ovos e pão"   |   pergunta "posso comer à noite?"
//      --modelo N usa só o modelo N da lista (0 é o primeiro)
import { readFileSync } from 'node:fs';
import { MODELOS, montarPartes, pensar } from '../../nuvem/prato/worker.mjs';
import { definirBase } from '../../prato/src/regras/alimentos.ts';
import { daIa } from '../../prato/src/regras/conversa.ts';

const args = process.argv.slice(2), m = args.indexOf('--modelo'), so = m < 0 ? null : MODELOS[+args.splice(m, 2)[1]], [rota, valor, dica] = args;
if (!process.env.CLOUDFLARE_API_TOKEN || !['comida', 'rotulo', 'texto', 'pergunta'].includes(rota) || !valor) { console.error('Veja o uso no começo do arquivo.'); process.exit(1); }
const api = async (caminho, corpo) => {
  const r = await fetch(`https://api.cloudflare.com/client/v4${caminho}`, { method: corpo ? 'POST' : 'GET', headers: { Authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}`, 'Content-Type': 'application/json' }, body: corpo && JSON.stringify(corpo), signal: AbortSignal.timeout(90000) }), d = await r.json();
  if (!d.success) throw Error(`${r.status} ${JSON.stringify(d.errors)}`);
  return d.result;
};
const conta = process.env.CLOUDFLARE_ACCOUNT_ID ?? (await api('/accounts'))[0].id;
const ia = { run: async (modelo, pedido) => {
  if (so && modelo !== so) throw Error('pulado');
  const t = Date.now();
  try { const r = await api(`/accounts/${conta}/ai/run/${modelo}`, pedido); console.log(`${modelo} respondeu em ${((Date.now() - t) / 1000).toFixed(1)} s`); return r; } catch (e) { console.log(`${modelo} falhou: ${e.message.slice(0, 200)}`); throw e; }
} };
const foto = () => `data:image/jpeg;base64,${readFileSync(valor).toString('base64')}`;
const r = await pensar(ia, rota, montarPartes(rota, rota === 'texto' ? { texto: valor } : rota === 'pergunta' ? { pergunta: valor } : { foto: foto(), dica }));
console.log(JSON.stringify(r, null, 1));
if (r.itens) {
  definirBase(JSON.parse(readFileSync(new URL('../../public/prato/data/alimentos.json', import.meta.url), 'utf8')).alimentos);
  console.table(daIa(r.itens).map((x) => ({ disse: x.texto, naTabela: x.alimento?.n ?? '(não achei)', gramas: x.gramas, kcal: x.kcal && Math.round(x.kcal) })));
}
