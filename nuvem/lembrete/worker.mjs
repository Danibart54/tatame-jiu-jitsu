// Lembrete do Tatame: um aviso no celular quando o dia ainda não contou. Roda no plano grátis do Cloudflare.
// Guarda só o endereço de aviso do aparelho, o horário, o fuso e o último dia cumprido. Nada de treinos, caderno ou e-mail:
// o aluno vira um código (hash do uid) e a conta Google só prova quem está pedindo.
const PROJETO = 'jiu-jitsu-machine', SITE = 'https://jiu-jitsu-machine.web.app';
const ORIGENS = [SITE, 'https://jiu-jitsu-machine.firebaseapp.com'];
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const JANELA = 3 * 60, APARELHOS = 5; // minutos em que o aviso ainda faz sentido; aparelhos por aluno
// Só os serviços de aviso dos navegadores: o endereço vem do aparelho e não pode apontar para outro lugar.
const SERVICOS = /^https:\/\/((fcm|jmt17)\.googleapis\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com)\//;

const texto = new TextEncoder();
const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
const de64 = (s) => Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));
const juntar = (...partes) => { const r = new Uint8Array(partes.reduce((n, p) => n + p.length, 0)); let i = 0; for (const p of partes) { r.set(p, i); i += p.length; } return r; };

/** Dia e minuto do relógio do aluno. */
export function relogio(agora, fuso) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: fuso, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(agora).map((x) => [x.type, x.value]));
  return { dia: `${p.year}-${p.month}-${p.day}`, minuto: +p.hour * 60 + +p.minute };
}
/** Avisa uma vez, a partir do horário, se o dia ainda não contou. */
export function deveAvisar(m, agora) {
  if (!m?.hora) return null;
  const { dia, minuto } = relogio(agora, m.fuso), alvo = +m.hora.slice(0, 2) * 60 + +m.hora.slice(3);
  return minuto >= alvo && minuto < alvo + JANELA && m.feito !== dia && m.enviado !== dia ? dia : null;
}
export function inscricaoValida(x) {
  const s = x?.aparelho;
  let fusoOk = false;
  try { relogio(new Date(0), x.fuso); fusoOk = typeof x.fuso === 'string'; } catch { /* fuso desconhecido */ }
  return fusoOk && /^([01]\d|2[0-3]):[0-5]\d$/.test(x.hora ?? '') && typeof s?.endpoint === 'string' && s.endpoint.length < 1000 && SERVICOS.test(s.endpoint) &&
    /^[\w-]{80,100}$/.test(s.p256dh ?? '') && /^[\w-]{16,32}$/.test(s.auth ?? '');
}

/* ---------- quem está pedindo ---------- */
let chavesGoogle = { em: 0, lista: [] };
/** Confere o crachá do login (Firebase) e devolve o código do aluno. */
export async function aluno(cabecalho, agora = Date.now(), buscar = fetch) {
  const [h, c, a] = (cabecalho ?? '').replace(/^Bearer /, '').split('.');
  if (!a) throw Error('sem login');
  const topo = JSON.parse(new TextDecoder().decode(de64(h))), corpo = JSON.parse(new TextDecoder().decode(de64(c))), s = agora / 1000;
  if (topo.alg !== 'RS256' || corpo.aud !== PROJETO || corpo.iss !== `https://securetoken.google.com/${PROJETO}` || !corpo.sub || corpo.exp < s || corpo.iat > s + 300) throw Error('login vencido');
  if (agora - chavesGoogle.em > 36e5 || !chavesGoogle.lista.some((k) => k.kid === topo.kid)) chavesGoogle = { em: agora, lista: (await (await buscar('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')).json()).keys };
  const jwk = chavesGoogle.lista.find((k) => k.kid === topo.kid);
  if (!jwk) throw Error('login desconhecido');
  const chave = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  if (!await crypto.subtle.verify('RSASSA-PKCS1-v1_5', chave, de64(a), texto.encode(`${h}.${c}`))) throw Error('login inválido');
  return b64(await crypto.subtle.digest('SHA-256', texto.encode('tatame:' + corpo.sub))).slice(0, 32);
}

/* ---------- chave de aviso: nasce aqui e nunca sai daqui ---------- */
export async function chaveAviso(kv) {
  let jwk = await kv.get('chave', 'json');
  if (!jwk) {
    const par = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    jwk = await crypto.subtle.exportKey('jwk', par.privateKey);
    await kv.put('chave', JSON.stringify(jwk));
  }
  return { jwk, publica: b64(juntar(new Uint8Array([4]), de64(jwk.x), de64(jwk.y))) };
}
async function assinar({ jwk, publica }, endpoint, agora) {
  const parte = (x) => b64(texto.encode(JSON.stringify(x)));
  const base = `${parte({ typ: 'JWT', alg: 'ES256' })}.${parte({ aud: new URL(endpoint).origin, exp: Math.floor(agora / 1000) + 12 * 3600, sub: SITE })}`;
  const chave = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y, d: jwk.d }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  return `vapid t=${base}.${b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, chave, texto.encode(base)))}, k=${publica}`;
}
/** Mensagem cifrada para o aparelho (RFC 8291): nem o serviço de aviso lê o texto. */
export async function cifrar({ p256dh, auth }, mensagem) {
  const doAparelho = de64(p256dh), sal = crypto.getRandomValues(new Uint8Array(16));
  const meu = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const minha = new Uint8Array(await crypto.subtle.exportKey('raw', meu.publicKey));
  const publica = await crypto.subtle.importKey('raw', doAparelho, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const segredo = await crypto.subtle.deriveBits({ name: 'ECDH', public: publica }, meu.privateKey, 256);
  const hkdf = async (ikm, salt, info, n) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), n * 8));
  const ikm = await hkdf(segredo, de64(auth), juntar(texto.encode('WebPush: info\0'), doAparelho, minha), 32);
  const chave = await crypto.subtle.importKey('raw', await hkdf(ikm, sal, texto.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']);
  const iv = await hkdf(ikm, sal, texto.encode('Content-Encoding: nonce\0'), 12);
  const cifrado = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, chave, juntar(texto.encode(JSON.stringify(mensagem)), new Uint8Array([2]))));
  return juntar(sal, new Uint8Array([0, 0, 16, 0, minha.length]), minha, cifrado);
}

const MENSAGENS = {
  dia: { titulo: 'Falta fechar o dia', texto: 'Uma rodada curta de quiz ou o registro do treino já conta.' },
  teste: { titulo: 'Aviso funcionando', texto: 'É assim que o lembrete chega quando o dia ainda não contou.' },
};
/** Manda para todos os aparelhos do aluno. Devolve os que continuam valendo. */
async function mandar(kv, aparelhos, tipo, agora) {
  const chave = await chaveAviso(kv), vivos = [];
  let entregues = 0;
  for (const a of aparelhos) {
    try {
      const r = await fetch(a.endpoint, { method: 'POST', body: await cifrar(a, MENSAGENS[tipo]), headers: { Authorization: await assinar(chave, a.endpoint, agora), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: String(JANELA * 60), Urgency: 'normal' } });
      if (r.ok) entregues++;
      if (r.status !== 404 && r.status !== 410) vivos.push(a); // 404 e 410: o aparelho desligou os avisos
    } catch { vivos.push(a); }
  }
  return { vivos, entregues };
}

/* ---------- guardar ---------- */
// O que o relógio precisa fica no rótulo da chave: uma leitura por rodada, seja qual for o número de alunos.
const gravar = (kv, id, dados, m) => (dados.aparelhos.length ? kv.put('u:' + id, JSON.stringify(dados), { metadata: m }) : kv.delete('u:' + id));
async function ler(kv, id) {
  const { value, metadata } = await kv.getWithMetadata('u:' + id, 'json');
  return { dados: value ?? { aparelhos: [] }, m: metadata ?? {} };
}

async function atender(pedido, env) {
  const url = new URL(pedido.url), kv = env.LEMBRETES;
  if (url.pathname === '/chave' && pedido.method === 'GET') return Response.json({ chave: (await chaveAviso(kv)).publica });
  let id;
  try { id = await aluno(pedido.headers.get('Authorization')); } catch (e) { return Response.json({ erro: e.message }, { status: 401 }); }
  if (+(pedido.headers.get('Content-Length') ?? 0) > 4000) return Response.json({ erro: 'pedido grande demais' }, { status: 413 });
  const corpo = pedido.method === 'POST' ? await pedido.json().catch(() => null) : null, { dados, m } = await ler(kv, id);
  switch (`${pedido.method} ${url.pathname}`) {
    case 'POST /ligar': {
      if (!inscricaoValida(corpo)) return Response.json({ erro: 'inscrição inválida' }, { status: 400 });
      const { endpoint, p256dh, auth } = corpo.aparelho;
      dados.aparelhos = [...dados.aparelhos.filter((a) => a.endpoint !== endpoint), { endpoint, p256dh, auth }].slice(-APARELHOS);
      // Ligar depois do horário não dispara na hora: começa amanhã.
      const { dia, minuto } = relogio(Date.now(), corpo.fuso), passou = minuto >= +corpo.hora.slice(0, 2) * 60 + +corpo.hora.slice(3);
      await gravar(kv, id, dados, { ...m, hora: corpo.hora, fuso: corpo.fuso, ...(passou ? { enviado: dia } : { enviado: undefined }) });
      return Response.json({ ok: true, hora: corpo.hora });
    }
    case 'POST /cumprido': {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(corpo?.dia ?? '')) return Response.json({ erro: 'dia inválido' }, { status: 400 });
      if (dados.aparelhos.length && m.feito !== corpo.dia) await gravar(kv, id, dados, { ...m, feito: corpo.dia });
      return Response.json({ ok: true });
    }
    case 'POST /testar': {
      if (!dados.aparelhos.length) return Response.json({ erro: 'lembrete desligado' }, { status: 409 });
      if (Date.now() - (m.teste ?? 0) < 20000) return Response.json({ erro: 'espere alguns segundos' }, { status: 429 });
      const { vivos, entregues } = await mandar(kv, dados.aparelhos, 'teste', Date.now());
      await gravar(kv, id, { aparelhos: vivos }, { ...m, teste: Date.now() });
      return Response.json({ ok: entregues > 0, entregues });
    }
    case 'POST /desligar': {
      dados.aparelhos = dados.aparelhos.filter((a) => a.endpoint !== corpo?.endpoint);
      await gravar(kv, id, dados, m);
      return Response.json({ ok: true });
    }
    default: return Response.json({ erro: 'não existe' }, { status: 404 });
  }
}

export default {
  async fetch(pedido, env) {
    const origem = pedido.headers.get('Origin') ?? '', livre = ORIGENS.includes(origem) || (env.LOCAL === '1' && LOCAL.test(origem));
    const cors = { 'Access-Control-Allow-Origin': livre ? origem : SITE, 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Max-Age': '86400', Vary: 'Origin' };
    if (pedido.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    let r;
    try { r = await atender(pedido, env); } catch { r = Response.json({ erro: 'falha no lembrete' }, { status: 500 }); }
    for (const [k, v] of Object.entries(cors)) r.headers.set(k, v);
    return r;
  },
  async scheduled(evento, env) {
    const kv = env.LEMBRETES, agora = evento.scheduledTime;
    let cursor;
    do {
      const pagina = await kv.list({ prefix: 'u:', cursor });
      for (const { name, metadata } of pagina.keys) {
        const dia = deveAvisar(metadata, agora);
        if (!dia) continue;
        const { dados } = await ler(kv, name.slice(2));
        const { vivos } = await mandar(kv, dados.aparelhos, 'dia', agora);
        await gravar(kv, name.slice(2), { aparelhos: vivos }, { ...metadata, enviado: dia });
      }
      cursor = pagina.list_complete ? null : pagina.cursor;
    } while (cursor);
  },
};
