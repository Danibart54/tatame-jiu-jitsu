// Lembrete do Tatame: um aviso no celular quando o dia ainda não contou. Roda no plano grátis do Cloudflare.
// Guarda só o endereço de aviso do aparelho, os horários e dias dos avisos, o fuso e o último dia cumprido. Nada de treinos, caderno ou e-mail:
// o aluno vira um código (hash do uid) e a conta Google só prova quem está pedindo.
const PROJETO = 'jiu-jitsu-machine', SITE = 'https://jiu-jitsu-machine.web.app';
const ORIGENS = [SITE, 'https://jiu-jitsu-machine.firebaseapp.com'];
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const JANELA = 3 * 60, APARELHOS = 5; // minutos em que o aviso ainda faz sentido; aparelhos por aluno
// O plano grátis dá mil gravações por dia: com estes tetos, ninguém de fora consegue gastar a cota do dono.
const ALUNOS = 20, GRAVACOES = 20, MAIOR = 4000; // alunos no total; gravações por aluno por dia; tamanho do pedido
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
/** No domingo, quem pediu recebe o aviso do resumo, mesmo com o dia já cumprido. Um aviso por dia: ele toma o lugar do outro. */
export function avisoDaVez(m, agora) {
  if (!m?.hora) return null;
  const { dia } = relogio(agora, m.fuso);
  if (m.semana === true && new Date(`${dia}T12:00:00Z`).getUTCDay() === 0) { const d = deveAvisar({ ...m, feito: undefined }, agora); return d && { dia: d, tipo: 'semana' }; }
  const d = m.calado ? null : deveAvisar(m, agora);
  return d && { dia: d, tipo: 'dia' };
}
/** Avisos a mais, cada um com hora e dias da semana (sete posições, de segunda a domingo). */
export const EXTRAS = ['antes', 'cozinhar', 'pesar'], MAX_EXTRAS = 9;
const UMA_HORA = 60; // passou disso, o aviso perdeu o sentido
export const extrasValidos = (l) => Array.isArray(l) && l.length <= MAX_EXTRAS && l.every((x) => EXTRAS.includes(x?.t) && /^([01]\d|2[0-3]):[0-5]\d$/.test(x.h ?? '') && /^[01]{7}$/.test(x.d ?? ''));
/** Os que vencem agora e ainda não saíram hoje. `m.ex` guarda o último dia de cada um. */
export function extrasDaVez(m, agora) {
  if (!m?.extras?.length || !m.fuso) return [];
  const { dia, minuto } = relogio(agora, m.fuso), sem = (new Date(`${dia}T12:00:00Z`).getUTCDay() + 6) % 7;
  return m.extras.flatMap((x, i) => { const alvo = +x.h.slice(0, 2) * 60 + +x.h.slice(3); return x.d[sem] === '1' && minuto >= alvo && minuto < alvo + UMA_HORA && m.ex?.[i] !== dia ? [{ i, tipo: x.t, dia }] : []; });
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
export const esquecerChaves = () => { chavesGoogle = { em: 0, lista: [] }; };
/** Confere o crachá do login (Firebase) e devolve o código do aluno. */
export async function aluno(cabecalho, agora = Date.now(), buscar = fetch) {
  const [h, c, a] = (cabecalho ?? '').replace(/^Bearer /, '').split('.');
  if (!a) throw Error('sem login');
  const topo = JSON.parse(new TextDecoder().decode(de64(h))), corpo = JSON.parse(new TextDecoder().decode(de64(c))), s = agora / 1000;
  if (topo.alg !== 'RS256' || corpo.aud !== PROJETO || corpo.iss !== `https://securetoken.google.com/${PROJETO}` || !corpo.sub || corpo.exp < s || corpo.iat > s + 300) throw Error('login vencido');
  // Crachá falso com chave inventada não pode virar uma busca no Google a cada pedido.
  const velha = agora - chavesGoogle.em;
  if (velha > 36e5 || (velha > 6e4 && !chavesGoogle.lista.some((k) => k.kid === topo.kid))) {
    const { keys } = await (await buscar('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')).json();
    if (!Array.isArray(keys)) throw Error('o Google não respondeu: tente de novo');
    chavesGoogle = { em: agora, lista: keys };
  }
  const jwk = chavesGoogle.lista.find((k) => k.kid === topo.kid);
  if (!jwk) throw Error('login desconhecido');
  const chave = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  if (!await crypto.subtle.verify('RSASSA-PKCS1-v1_5', chave, de64(a), texto.encode(`${h}.${c}`))) throw Error('login inválido');
  return b64(await crypto.subtle.digest('SHA-256', texto.encode('tatame:' + corpo.sub))).slice(0, 32);
}

/* ---------- chave de aviso: nasce aqui e nunca sai daqui ---------- */
const chaves = new WeakMap(); // por armazenamento: evita uma leitura a cada pedido
export async function chaveAviso(kv) {
  if (chaves.has(kv)) return chaves.get(kv);
  let jwk = await kv.get('chave', 'json');
  if (!jwk) {
    const par = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    jwk = await crypto.subtle.exportKey('jwk', par.privateKey);
    await kv.put('chave', JSON.stringify(jwk));
  }
  const chave = { jwk, publica: b64(juntar(new Uint8Array([4]), de64(jwk.x), de64(jwk.y))) };
  chaves.set(kv, chave);
  return chave;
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
  // Nada do que foi treinado sai do aparelho: o resumo é montado lá, quando a pessoa abre.
  semana: { titulo: 'Seu resumo da semana está pronto', texto: 'Um minuto para ver o que pegou e o que treinar agora.', abrir: 'semana' },
  antes: { titulo: 'Coma antes do treino', texto: 'Uma refeição leve agora cai bem. A de hoje já está no Prato.', abrir: 'prato' },
  cozinhar: { titulo: 'Dia de cozinhar', texto: 'As panelas e os potes dos próximos dias já estão na lista.', abrir: 'cozinhar' },
  pesar: { titulo: 'Hora de pesar', texto: 'Antes do café, com pouca roupa. Leva um minuto.', abrir: 'corpo' },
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
// Sem aparelho, sobra só o contador de gravações, que some em um dia: apagar na hora deixaria ligar e desligar sem fim.
const gravar = (kv, id, dados, m) => (dados.aparelhos.length ? kv.put('u:' + id, JSON.stringify(dados), { metadata: m })
  : kv.put('u:' + id, '{"aparelhos":[]}', { metadata: { gd: m.gd, gn: m.gn }, expirationTtl: 86400 }));
async function ler(kv, id) {
  const { value, metadata } = await kv.getWithMetadata('u:' + id, 'json');
  return { dados: value ?? { aparelhos: [] }, m: metadata ?? {} };
}

/** Conta a gravação de hoje deste aluno. Devolve o rótulo novo ou null se passou do teto. */
export function contarGravacao(m, agora) {
  const dia = Math.floor(agora / 864e5), n = m.gd === dia ? (m.gn ?? 0) : 0;
  return n >= GRAVACOES ? null : { ...m, gd: dia, gn: n + 1 };
}
const recusa = (erro, status) => Response.json({ erro }, { status });
/** A mesma fechadura do progresso (firestore.rules): conta que não pode ler o próprio progresso também não liga o lembrete. */
async function liberada(cabecalho) {
  const { sub } = JSON.parse(new TextDecoder().decode(de64(cabecalho.split('.')[1])));
  const r = await fetch(`https://firestore.googleapis.com/v1/projects/${PROJETO}/databases/(default)/documents/usuarios/${encodeURIComponent(sub)}?mask.fieldPaths=app`, { headers: { Authorization: cabecalho } });
  return r.ok || r.status === 404;
}
const cheio = new WeakMap(); // vagas cheias até tal hora: não conta de novo a cada tentativa

async function atender(pedido, env) {
  const url = new URL(pedido.url), kv = env.LEMBRETES;
  if (url.pathname === '/chave' && pedido.method === 'GET') return Response.json({ chave: (await chaveAviso(kv)).publica });
  let id;
  try { id = await aluno(pedido.headers.get('Authorization')); } catch (e) { return Response.json({ erro: e.message }, { status: 401 }); }
  if (+(pedido.headers.get('Content-Length') ?? 0) > MAIOR) return recusa('pedido grande demais', 413);
  const bruto = pedido.method === 'POST' ? await pedido.text() : '';
  if (bruto.length > MAIOR) return recusa('pedido grande demais', 413);
  let corpo = null;
  try { corpo = JSON.parse(bruto); } catch { /* cada caminho confere o que precisa */ }
  const { dados, m: antes } = await ler(kv, id), sair = url.pathname === '/desligar';
  // Desligar sempre pode: só grava se havia aparelho, e religar já conta.
  const m = contarGravacao(antes, Date.now()) ?? (sair ? antes : null);
  if (!m) return recusa('muitas mudanças hoje: tente amanhã', 429);
  switch (`${pedido.method} ${url.pathname}`) {
    case 'POST /ligar': {
      if (!inscricaoValida(corpo)) return Response.json({ erro: 'inscrição inválida' }, { status: 400 });
      if (!dados.aparelhos.length) {
        if (!await liberada(pedido.headers.get('Authorization'))) return recusa('esta conta não tem acesso', 403);
        // Quem desligou hoje ainda tem o contador guardado: volta sem disputar vaga.
        if (!antes.gd) {
          if (Date.now() < (cheio.get(kv) ?? 0)) return recusa('sem vagas', 403);
          if ((await kv.list({ prefix: 'u:', limit: ALUNOS + 1 })).keys.length >= ALUNOS) { cheio.set(kv, Date.now() + 6e5); return recusa('sem vagas', 403); }
        }
      }
      const { endpoint, p256dh, auth } = corpo.aparelho;
      dados.aparelhos = [...dados.aparelhos.filter((a) => a.endpoint !== endpoint), { endpoint, p256dh, auth }].slice(-APARELHOS);
      // Ligar depois do horário não dispara na hora: começa amanhã.
      const { dia, minuto } = relogio(Date.now(), corpo.fuso), passou = minuto >= +corpo.hora.slice(0, 2) * 60 + +corpo.hora.slice(3);
      await gravar(kv, id, dados, { ...m, hora: corpo.hora, fuso: corpo.fuso, semana: corpo.semana === true || undefined, calado: corpo.calado === true || undefined, ...(passou ? { enviado: dia } : { enviado: undefined }) });
      return Response.json({ ok: true, hora: corpo.hora });
    }
    case 'POST /extras': {
      if (!extrasValidos(corpo?.extras)) return Response.json({ erro: 'avisos inválidos' }, { status: 400 });
      if (!dados.aparelhos.length) return Response.json({ erro: 'lembrete desligado' }, { status: 409 });
      // O que já passou hoje não dispara na hora de ligar.
      const { dia, minuto } = relogio(Date.now(), m.fuso), ex = corpo.extras.map((x) => (minuto >= +x.h.slice(0, 2) * 60 + +x.h.slice(3) ? dia : ''));
      await gravar(kv, id, dados, { ...m, extras: corpo.extras.length ? corpo.extras.map(({ t, h, d }) => ({ t, h, d })) : undefined, ex: corpo.extras.length ? ex : undefined });
      return Response.json({ ok: true });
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
      const ficam = dados.aparelhos.filter((a) => a.endpoint !== corpo?.endpoint);
      if (ficam.length !== dados.aparelhos.length) await gravar(kv, id, { aparelhos: ficam }, m);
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
        if (!avisoDaVez(metadata, agora) && !extrasDaVez(metadata, agora).length) continue;
        // Um aluno com problema não pode deixar os outros sem aviso.
        try {
          // A listagem pode vir atrasada: confere no registro se o dia não acabou de ser cumprido.
          const id = name.slice(2), { dados, m } = await ler(kv, id);
          const vez = avisoDaVez(m, agora), extra = extrasDaVez(m, agora)[0];
          // Um por rodada: se os dois vencem juntos, o outro sai na próxima, cinco minutos depois.
          const este = extra ?? vez;
          if (!este) continue;
          const { vivos, entregues } = await mandar(kv, dados.aparelhos, este.tipo, agora);
          // Serviço de aviso fora do ar: tenta na próxima rodada em vez de dar o dia por avisado.
          if (!entregues && vivos.length) continue;
          // O aluno pode ter mudado o horário ou ligado outro aparelho durante o envio: vale o que está guardado agora.
          const mortos = new Set(dados.aparelhos.filter((a) => !vivos.includes(a)).map((a) => a.endpoint)), atual = await ler(kv, id);
          await gravar(kv, id, { aparelhos: atual.dados.aparelhos.filter((a) => !mortos.has(a.endpoint)) }, extra ? { ...atual.m, ex: (atual.m.extras ?? []).map((_, i) => (i === extra.i ? extra.dia : atual.m.ex?.[i] ?? '')) } : { ...atual.m, enviado: vez.dia });
        } catch { /* tenta de novo daqui a cinco minutos */ }
      }
      cursor = pagina.list_complete ? null : pagina.cursor;
    } while (cursor);
  },
};
