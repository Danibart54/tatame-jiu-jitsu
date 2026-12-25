import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { aluno, cifrar, deveAvisar, inscricaoValida, relogio } from '../../nuvem/lembrete/worker.mjs';

const b64 = (b) => Buffer.from(b).toString('base64url');
const FUSO = 'America/Sao_Paulo';
const as = (h) => Date.parse(`2026-12-28T${h}:00-03:00`);

test('lembrete: avisa uma vez, no horário do aluno, só se o dia não contou', () => {
  const m = { hora: '20:00', fuso: FUSO };
  assert.deepEqual(relogio(as('23:59'), FUSO), { dia: '2026-12-28', minuto: 1439 });
  assert.equal(deveAvisar(m, as('19:59')), null);
  assert.equal(deveAvisar(m, as('20:00')), '2026-12-28');
  assert.equal(deveAvisar(m, as('22:59')), '2026-12-28', 'rodada atrasada ainda avisa');
  assert.equal(deveAvisar(m, as('23:00')), null, 'tarde demais não acorda ninguém');
  assert.equal(deveAvisar({ ...m, feito: '2026-12-28' }, as('20:05')), null);
  assert.equal(deveAvisar({ ...m, enviado: '2026-12-28' }, as('20:05')), null);
  assert.equal(deveAvisar({ ...m, feito: '2026-12-27', enviado: '2026-12-27' }, as('20:05')), '2026-12-28');
  assert.equal(deveAvisar(null, as('20:05')), null);
});

async function aparelho(n = 1) {
  const par = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const publica = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey)), auth = crypto.getRandomValues(new Uint8Array(16));
  return { par, publica, segredo: auth, dados: { endpoint: `https://web.push.apple.com/aparelho-${n}`, p256dh: b64(publica), auth: b64(auth) } };
}
test('lembrete: só aceita endereço de serviço de aviso, horário e fuso de verdade', async () => {
  const { dados } = await aparelho(), x = { hora: '20:00', fuso: FUSO, aparelho: dados };
  assert.ok(inscricaoValida(x));
  for (const ruim of [{ hora: '24:00' }, { hora: '8:00' }, { fuso: 'Marte/Base' }, { aparelho: { ...dados, endpoint: 'https://exemplo.com/x' } }, { aparelho: { ...dados, endpoint: 'http://web.push.apple.com/x' } }, { aparelho: { ...dados, endpoint: 'https://web.push.apple.com.exemplo.com/x' } }, { aparelho: { ...dados, auth: '' } }, { aparelho: undefined }])
    assert.ok(!inscricaoValida({ ...x, ...ruim }), JSON.stringify(ruim).slice(0, 60));
});

/** Abre a mensagem do jeito que o aparelho abre (RFC 8291). */
async function decifrar(a, corpo) {
  const sal = corpo.slice(0, 16), n = corpo[20], dela = corpo.slice(21, 21 + n), cifrado = corpo.slice(21 + n), t = new TextEncoder();
  const segredo = await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', dela, { name: 'ECDH', namedCurve: 'P-256' }, false, []) }, a.par.privateKey, 256);
  const hkdf = async (ikm, salt, info, k) => crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), k * 8);
  const ikm = await hkdf(segredo, a.segredo, Buffer.concat([t.encode('WebPush: info\0'), a.publica, dela]), 32);
  const chave = await crypto.subtle.importKey('raw', await hkdf(ikm, sal, t.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['decrypt']);
  const claro = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: await hkdf(ikm, sal, t.encode('Content-Encoding: nonce\0'), 12) }, chave, cifrado));
  assert.equal(claro.at(-1), 2);
  return JSON.parse(new TextDecoder().decode(claro.slice(0, -1)));
}
test('lembrete: o aparelho consegue abrir a mensagem cifrada', async () => {
  const a = await aparelho();
  assert.deepEqual(await decifrar(a, await cifrar(a.dados, { titulo: 'Olá', texto: 'ação' })), { titulo: 'Olá', texto: 'ação' });
});

function guardar() {
  const m = new Map();
  return { m, get: async (k) => (m.has(k) ? JSON.parse(m.get(k).v) : null), getWithMetadata: async (k) => ({ value: m.has(k) ? JSON.parse(m.get(k).v) : null, metadata: m.get(k)?.meta ?? null }),
    put: async (k, v, o) => { m.set(k, { v, meta: o?.metadata && JSON.parse(JSON.stringify(o.metadata)) }); }, delete: async (k) => { m.delete(k); },
    list: async ({ prefix }) => ({ keys: [...m].filter(([k]) => k.startsWith(prefix)).map(([name, x]) => ({ name, metadata: x.meta })), list_complete: true }) };
}
const google = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const jwkGoogle = { ...await crypto.subtle.exportKey('jwk', google.publicKey), kid: 'k1' };
async function cracha(uid, mudar = {}) {
  const s = Math.floor(Date.now() / 1000), parte = (x) => b64(JSON.stringify(x));
  const base = `${parte({ alg: 'RS256', kid: 'k1' })}.${parte({ aud: 'jiu-jitsu-machine', iss: 'https://securetoken.google.com/jiu-jitsu-machine', sub: uid, iat: s, exp: s + 3600, ...mudar })}`;
  return `Bearer ${base}.${b64(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', google.privateKey, new TextEncoder().encode(base)))}`;
}
const buscarChave = async () => Response.json({ keys: [jwkGoogle] });

test('lembrete: só atende quem prova o login deste app', async () => {
  const id = await aluno(await cracha('ana'), Date.now(), buscarChave);
  assert.match(id, /^[\w-]{32}$/);
  assert.ok(!id.includes('ana'));
  assert.notEqual(id, await aluno(await cracha('bia'), Date.now(), buscarChave));
  for (const mudar of [{ aud: 'outro' }, { iss: 'https://exemplo.com' }, { exp: 1 }, { sub: '' }]) await assert.rejects(async () => aluno(await cracha('ana', mudar), Date.now(), buscarChave));
  const bom = await cracha('ana');
  await assert.rejects(aluno(bom.slice(0, -8) + 'AAAAAAAA', Date.now(), buscarChave));
  await assert.rejects(aluno(null, Date.now(), buscarChave));
});

test('lembrete: do ligar ao desligar, sem guardar dado pessoal', async (t) => {
  const kv = guardar(), env = { LEMBRETES: kv }, a = await aparelho(1), b = await aparelho(2), enviados = [];
  let resposta = 201;
  t.mock.method(globalThis, 'fetch', async (url, o) => { if (String(url).includes('securetoken')) return buscarChave(); enviados.push({ url, ...o }); return new Response(null, { status: resposta }); });
  const chamar = async (caminho, corpo, uid = 'ana') => worker.fetch(new Request('https://l.exemplo' + caminho, { method: corpo ? 'POST' : 'GET', headers: { Origin: 'https://jiu-jitsu-machine.web.app', ...(uid ? { Authorization: await cracha(uid) } : {}) }, ...(corpo ? { body: JSON.stringify(corpo) } : {}) }), env);

  const { chave } = await (await chamar('/chave', null, null)).json();
  assert.equal(Buffer.from(chave, 'base64url').length, 65);
  assert.equal((await (await chamar('/chave', null, null)).json()).chave, chave, 'a chave não muda');
  assert.equal((await chamar('/ligar', { hora: '20:00' }, null)).status, 401);
  assert.equal((await chamar('/ligar', { hora: '20:00', fuso: FUSO, aparelho: { ...a.dados, endpoint: 'https://exemplo.com' } })).status, 400);

  for (const x of [a, b, a]) assert.equal((await chamar('/ligar', { hora: '00:00', fuso: 'UTC', aparelho: x.dados })).status, 200);
  const [nome] = [...kv.m.keys()].filter((k) => k.startsWith('u:'));
  assert.equal(JSON.parse(kv.m.get(nome).v).aparelhos.length, 2, 'o mesmo aparelho não repete');
  assert.ok(!/ana|mail|@/.test(nome + JSON.stringify([...kv.m.values()])));

  const amanha = new Date(Date.now() + 864e5).toISOString().slice(0, 10), rodada = (h) => worker.scheduled({ scheduledTime: Date.parse(`${amanha}T${h}:00Z`) }, env);
  await rodada('00:05');
  assert.equal(enviados.length, 2, 'os dois aparelhos recebem');
  assert.equal((await decifrar(a, new Uint8Array(enviados.find((e) => e.url === a.dados.endpoint).body))).titulo, 'Falta fechar o dia');
  assert.match(enviados[0].headers.Authorization, /^vapid t=[\w-]+\.[\w-]+\.[\w-]+, k=[\w-]+$/);
  await rodada('00:10');
  assert.equal(enviados.length, 2, 'uma vez por dia');

  const depois = new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10);
  await chamar('/cumprido', { dia: depois });
  await worker.scheduled({ scheduledTime: Date.parse(`${depois}T00:05:00Z`) }, env);
  assert.equal(enviados.length, 2, 'dia cumprido não recebe aviso');
  assert.equal((await chamar('/cumprido', { dia: 'ontem' })).status, 400);

  resposta = 410;
  assert.deepEqual(await (await chamar('/testar', {})).json(), { ok: false, entregues: 0 });
  assert.ok(![...kv.m.keys()].some((k) => k.startsWith('u:')), 'aparelho que saiu é apagado');
  resposta = 201;
  await chamar('/ligar', { hora: '20:00', fuso: FUSO, aparelho: a.dados });
  await chamar('/desligar', { endpoint: a.dados.endpoint });
  assert.ok(![...kv.m.keys()].some((k) => k.startsWith('u:')));
  const outro = await worker.fetch(new Request('https://l.exemplo/ligar', { method: 'OPTIONS', headers: { Origin: 'https://exemplo.com' } }), env);
  assert.equal(outro.headers.get('Access-Control-Allow-Origin'), 'https://jiu-jitsu-machine.web.app');
});
