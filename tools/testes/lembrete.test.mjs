import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { aluno, cifrar, contarGravacao, esquecerChaves, deveAvisar, avisoDaVez, extrasDaVez, extrasValidos, inscricaoValida, relogio } from '../../nuvem/lembrete/worker.mjs';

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
  t.mock.method(globalThis, 'fetch', async (url, o) => { if (String(url).includes('securetoken')) return buscarChave(); if (String(url).startsWith('https://firestore.')) return new Response(null, { status: 404 }); enviados.push({ url, ...o }); return new Response(null, { status: resposta }); });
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
  const sobra = () => [...kv.m].filter(([k]) => k.startsWith('u:')).map(([, x]) => [x.v, Object.keys(x.meta).join()]);
  assert.deepEqual(sobra(), [['{"aparelhos":[]}', 'gd,gn']], 'aparelho que saiu é apagado: fica só o contador do dia');
  resposta = 201;
  await chamar('/ligar', { hora: '20:00', fuso: FUSO, aparelho: a.dados });
  await chamar('/desligar', { endpoint: a.dados.endpoint });
  assert.deepEqual(sobra(), [['{"aparelhos":[]}', 'gd,gn']]);
  const outro = await worker.fetch(new Request('https://l.exemplo/ligar', { method: 'OPTIONS', headers: { Origin: 'https://exemplo.com' } }), env);
  assert.equal(outro.headers.get('Access-Control-Allow-Origin'), 'https://jiu-jitsu-machine.web.app');
});

test('lembrete: ninguém de fora gasta a cota do dono', async (t) => {
  const kv = guardar(), env = { LEMBRETES: kv }, a = await aparelho(1);
  let gravou = 0, buscas = 0;
  const put = kv.put; kv.put = async (...x) => { gravou++; return put(...x); };
  t.mock.method(globalThis, 'fetch', async (url) => { if (String(url).includes('securetoken')) { buscas++; return buscarChave(); } return new Response(null, { status: 201 }); });
  const chamar = async (caminho, corpo, uid, cabecalho = {}) => worker.fetch(new Request('https://l.exemplo' + caminho, { method: 'POST', headers: { Authorization: await cracha(uid), ...cabecalho }, body: JSON.stringify(corpo) }), env);
  const ligar = (uid) => chamar('/ligar', { hora: '20:00', fuso: FUSO, aparelho: a.dados }, uid);
  // Ligar e desligar sem parar: o contador do dia não zera.
  const respostas = [];
  for (let i = 0; i < 30; i++) { respostas.push((await ligar('laco')).status); await chamar('/desligar', { endpoint: a.dados.endpoint }, 'laco'); }
  assert.ok(gravou <= 21, `gravou ${gravou} vezes`);
  assert.equal(respostas.at(-1), 429);
  assert.equal(contarGravacao({ gd: 1, gn: 20 }, 864e5), null);
  assert.deepEqual(contarGravacao({ gd: 1, gn: 20, hora: '20:00' }, 2 * 864e5), { hora: '20:00', gd: 2, gn: 1 }, 'no dia seguinte volta a valer');
  // Contas demais: as novas ficam de fora e quem já estava continua.
  for (let i = 0; i < 25; i++) await ligar('conta' + i);
  assert.ok([...kv.m.keys()].filter((k) => k.startsWith('u:')).length <= 20);
  let listas = 0; const list = kv.list; kv.list = async (x) => { listas++; return list(x); };
  for (let i = 0; i < 30; i++) assert.equal((await ligar('mais-uma')).status, 403);
  assert.ok(listas <= 1, 'recusa não vira uma contagem a cada tentativa');
  // Quem já estava desliga e religa sem perder a vaga, mesmo com tudo cheio.
  await chamar('/desligar', { endpoint: a.dados.endpoint }, 'conta0');
  assert.equal((await ligar('conta0')).status, 200);
  // Pedido enorme sem dizer o tamanho.
  assert.equal((await chamar('/ligar', { x: 'a'.repeat(5000) }, 'conta0')).status, 413);
  // Crachás com chave inventada não viram uma busca no Google cada um.
  esquecerChaves(); buscas = 0;
  const falso = 'Bearer ' + [{ alg: 'RS256', kid: 'inventada' }, { aud: 'jiu-jitsu-machine', iss: 'https://securetoken.google.com/jiu-jitsu-machine', sub: 'x', iat: 1, exp: 9e9 }].map((x) => b64(JSON.stringify(x))).join('.') + '.AAAA';
  for (let i = 0; i < 10; i++) assert.equal((await chamar('/testar', {}, 'x', { Authorization: falso })).status, 401);
  assert.equal(buscas, 1);
});

test('lembrete: um aluno com registro estragado não deixa os outros sem aviso', async (t) => {
  const kv = guardar(), env = { LEMBRETES: kv }, a = await aparelho(1), enviados = [];
  t.mock.method(globalThis, 'fetch', async (url) => { enviados.push(url); return new Response(null, { status: 201 }); });
  await kv.put('u:ruim', '{"aparelhos":5}', { metadata: { hora: '20:00', fuso: FUSO } });
  await kv.put('u:bom', JSON.stringify({ aparelhos: [a.dados] }), { metadata: { hora: '20:00', fuso: FUSO } });
  await worker.scheduled({ scheduledTime: as('20:00') }, env);
  assert.deepEqual(enviados, [a.dados.endpoint]);
});

test('lembrete: a fechadura do progresso vale aqui, e o envio não desfaz o que o aluno mudou', async (t) => {
  const kv = guardar(), env = { LEMBRETES: kv }, a = await aparelho(1), b = await aparelho(2);
  let acesso = 403, aviso = 201, durante = null, enviados = 0;
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (String(url).includes('securetoken')) return buscarChave();
    if (String(url).startsWith('https://firestore.')) return new Response(null, { status: acesso });
    enviados++; const d = durante; durante = null; await d?.(); return new Response(null, { status: aviso });
  });
  const chamar = async (caminho, corpo, uid = 'dono') => worker.fetch(new Request('https://l.exemplo' + caminho, { method: 'POST', headers: { Authorization: await cracha(uid) }, body: JSON.stringify(corpo) }), env);
  const ligar = (hora, x) => chamar('/ligar', { hora, fuso: 'UTC', aparelho: x.dados });
  assert.equal((await ligar('00:00', a)).status, 403, 'conta barrada no banco não liga');
  acesso = 404; assert.equal((await ligar('00:00', a)).status, 200, 'conta nova, ainda sem progresso, liga');
  const dia = (n, h) => worker.scheduled({ scheduledTime: Date.parse(new Date(Date.now() + n * 864e5).toISOString().slice(0, 10) + `T${h}:00Z`) }, env);
  aviso = 503; await dia(1, '00:01'); aviso = 201; await dia(1, '00:06');
  assert.equal(enviados, 2, 'serviço fora do ar: tenta de novo');
  await dia(1, '00:11'); assert.equal(enviados, 2);
  durante = async () => { await ligar('07:00', b); }; await dia(2, '00:01');
  const { v, meta } = [...kv.m].find(([k]) => k.startsWith('u:'))[1];
  assert.equal(meta.hora, '07:00'); assert.equal(JSON.parse(v).aparelhos.length, 2);
});

test('lembrete: avisos a mais saem no dia e na hora certos, uma vez, e só dos tipos conhecidos', () => {
  const m = { fuso: FUSO, extras: [{ t: 'antes', h: '16:30', d: '1010100' }, { t: 'pesar', h: '07:00', d: '1000000' }, { t: 'cozinhar', h: '10:00', d: '0010001' }] }; // 28/12/2026 é segunda
  const v = (h, x = m) => extrasDaVez(x, as(h)).map((e) => e.tipo);
  assert.deepEqual([v('06:59'), v('07:00'), v('07:59'), v('08:00'), v('10:00'), v('16:30'), v('17:31')], [[], ['pesar'], ['pesar'], [], [], ['antes'], []]);
  assert.deepEqual(v('16:35', { ...m, ex: ['2026-12-28', '', ''] }), [], 'já saiu hoje');
  assert.deepEqual(v('16:35', { ...m, ex: ['2026-12-27', '', ''] }), ['antes']);
  assert.deepEqual([extrasDaVez(null, 0), extrasDaVez({ extras: m.extras }, 0), extrasDaVez({ fuso: FUSO }, 0)], [[], [], []]);
  for (const ruim of [null, 'x', [{ t: 'oferta', h: '10:00', d: '1111111' }], [{ t: 'pesar', h: '25:00', d: '1111111' }], [{ t: 'pesar', h: '10:00', d: '111' }], Array(10).fill(m.extras[0])]) assert.ok(!extrasValidos(ruim));
  assert.ok(extrasValidos([]) && extrasValidos(m.extras));
  const dia = { hora: '20:00', fuso: FUSO };
  assert.equal(avisoDaVez({ ...dia, calado: true }, as('20:00')), null, 'calado não avisa do dia');
  assert.equal(avisoDaVez(dia, as('20:00')).tipo, 'dia');
});
test('lembrete: liga avisos a mais, manda um por rodada e religar não os apaga', async (t) => {
  const kv = guardar(), env = { LEMBRETES: kv }, a = await aparelho(1), enviados = [];
  t.mock.method(globalThis, 'fetch', async (url, o) => { if (String(url).includes('securetoken')) return buscarChave(); if (String(url).startsWith('https://firestore.')) return new Response(null, { status: 200 }); enviados.push(o.body); return new Response(null, { status: 201 }); });
  const chamar = async (caminho, corpo) => worker.fetch(new Request('https://l.exemplo' + caminho, { method: 'POST', headers: { Authorization: await cracha('dono') }, body: JSON.stringify(corpo) }), env), todo = '1111111';
  assert.equal((await chamar('/extras', { extras: [{ t: 'pesar', h: '07:00', d: todo }] })).status, 409, 'sem aparelho não há para onde mandar');
  await chamar('/ligar', { hora: '07:00', fuso: 'UTC', aparelho: a.dados });
  assert.equal((await chamar('/extras', { extras: [{ t: 'propaganda', h: '07:00', d: todo }] })).status, 400);
  assert.equal((await chamar('/extras', { extras: [{ t: 'pesar', h: '07:00', d: todo, nome: 'Ana' }] })).status, 200);
  const meta = () => [...kv.m].find(([k]) => k.startsWith('u:'))[1].meta;
  assert.deepEqual(meta().extras, [{ t: 'pesar', h: '07:00', d: todo }], 'campo a mais não fica guardado');
  await chamar('/ligar', { hora: '07:00', fuso: 'UTC', aparelho: a.dados });
  assert.equal(meta().extras.length, 1, 'mudar o horário não apaga os outros');
  const dia = new Date(Date.now() + 864e5).toISOString().slice(0, 10), rodada = (h) => worker.scheduled({ scheduledTime: Date.parse(`${dia}T${h}:00Z`) }, env), titulos = async () => Promise.all(enviados.map(async (b) => (await decifrar(a, new Uint8Array(b))).titulo));
  await rodada('07:00'); await rodada('07:05'); await rodada('07:10');
  assert.deepEqual(await titulos(), ['Hora de pesar', 'Falta fechar o dia']);
  assert.ok(JSON.stringify(meta()).length < 1000, 'o rótulo do Cloudflare aceita até 1024 bytes');
});
test('lembrete: a hora de comer antes sai da agenda do Prato, sem mandar o motivo', async () => {
  globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
  const { montarExtras } = await import('../../public/js/nucleo/lembrete.js');
  const agenda = [{ dia: 0, hora: '19:00' }, { dia: 2, hora: '19:00' }, { dia: 5, hora: '10:00' }, { dia: 6, hora: '06:30' }];
  assert.deepEqual(montarExtras({ antes: true, pesar: '07:00' }, agenda), [{ t: 'antes', h: '16:30', d: '1010000' }, { t: 'antes', h: '07:30', d: '0000010' }, { t: 'pesar', h: '07:00', d: '1000000' }], 'aula cedo demais não gera aviso de madrugada');
  assert.deepEqual(montarExtras({}, agenda), []);
  assert.ok(extrasValidos(montarExtras({ antes: true, cozinhar: '10:00', pesar: '07:00' }, agenda)));
});
