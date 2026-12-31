// Lembrete diário: o app pede ao Cloudflare um aviso no celular quando o dia ainda não contou.
// Vai só o endereço de aviso do aparelho, os horários e dias dos avisos e o dia cumprido. Precisa do login, que prova de quem é o pedido.
import { LEMBRETE_URL } from './lembrete-config.js';
import { hoje } from './datas.js';
import * as E from './estado.js';
import * as S from './sincronizacao.js';

const CHAVE = 'tatame.lembrete'; // por aparelho: { hora, semana, calado, extras, avisado }
const ler = () => { try { return JSON.parse(localStorage.getItem(CHAVE) ?? 'null'); } catch { return null; } };
const gravar = (v) => { try { v ? localStorage.setItem(CHAVE, JSON.stringify(v)) : localStorage.removeItem(CHAVE); } catch { /* sem armazenamento, o lembrete só não lembra o horário */ } };

const noIphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const instalado = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

export const existe = () => !!LEMBRETE_URL;
export const horario = () => ler()?.hora ?? null;
/** Aviso do resumo aos domingos: ligado junto com o lembrete, e dá para tirar. */
export const temSemana = () => ler()?.semana === true;
/** O aviso de “o dia ainda não contou”. Quem quer só os outros pode calar este. */
export const temDia = () => !!ler() && ler().calado !== true;
/** Avisos a mais ligados neste aparelho: { antes, cozinhar, pesar }, cada um com a hora ou true. */
export const extrasLigados = () => ler()?.extras ?? {};
/** O que falta para ligar: null, 'instalar', 'navegador', 'login' ou 'bloqueado'. */
export function falta() {
  if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) return noIphone() && !instalado() ? 'instalar' : 'navegador';
  if (Notification.permission === 'denied') return 'bloqueado';
  return S.usuarioAtual() ? null : 'login';
}

async function pedir(caminho, corpo) {
  const cracha = await S.cracha();
  if (!cracha) throw Error('Entre com o Google primeiro.');
  const r = await fetch(LEMBRETE_URL + caminho, { method: 'POST', headers: { Authorization: `Bearer ${cracha}`, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
  const dados = await r.json().catch(() => ({}));
  if (!r.ok) throw Error(dados.erro ?? 'O lembrete não respondeu.');
  return dados;
}
const deB64 = (s) => Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));

/** Liga ou muda o horário. Chame a partir de um toque: o iPhone só pede permissão assim. */
export async function ligar(hora, semana = true, calado = ler()?.calado === true) {
  if (await Notification.requestPermission() !== 'granted') throw Error('Sem a permissão de avisos o lembrete não chega.');
  const sw = await navigator.serviceWorker.ready, { chave } = await (await fetch(LEMBRETE_URL + '/chave')).json();
  let s = await sw.pushManager.getSubscription();
  const igual = (a, b) => a && b.length === a.byteLength && b.every((v, i) => v === new Uint8Array(a)[i]);
  if (s && !igual(s.options.applicationServerKey, deB64(chave))) { await s.unsubscribe(); s = null; }
  s ??= await sw.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: deB64(chave) });
  const { endpoint, keys } = s.toJSON();
  await pedir('/ligar', { hora, semana, calado, fuso: Intl.DateTimeFormat().resolvedOptions().timeZone, aparelho: { endpoint, p256dh: keys.p256dh, auth: keys.auth } });
  gravar({ ...(ler()?.extras ? { extras: ler().extras } : {}), hora, semana, ...(calado ? { calado } : {}) });
  await avisarCumprido();
}
export async function desligar() {
  const s = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
  if (s) { await pedir('/desligar', { endpoint: s.endpoint }).catch(() => {}); await s.unsubscribe(); }
  gravar(null);
}
/** Os dias e a hora da aula ficam no Prato; daqui só se lê. */
export function agendaDoPrato() {
  try {
    const conta = localStorage.getItem('prato.conta') ?? '', dono = localStorage.getItem('prato.donoLegado') || conta, fim = conta === dono ? '' : conta ? `:uid:${encodeURIComponent(conta)}` : ':visitante';
    const p = JSON.parse(localStorage.getItem(`prato.dados.v1${fim}`) ?? 'null')?.perfil, certa = (h) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(h ?? '') ? h : '');
    return (Array.isArray(p?.diasTreino) ? p.diasTreino : []).filter((d) => Number.isInteger(d) && d >= 0 && d < 7).map((d) => ({ dia: d, hora: certa(p.horasDia?.[d]) || certa(p.horaTreino) })).filter((x) => x.hora);
  } catch { return []; }
}
const DUAS_HORAS_E_MEIA = 150, dias = (l) => Array.from({ length: 7 }, (_, i) => (l.includes(i) ? '1' : '0')).join('');
/** { antes: true, cozinhar: '10:00', pesar: '07:00' } → o que o servidor entende. Dias com a mesma hora viram um aviso só. */
export function montarExtras(q, agenda = agendaDoPrato()) {
  const l = [];
  if (q.antes) {
    const por = new Map();
    for (const { dia, hora } of agenda) { const m = +hora.slice(0, 2) * 60 + +hora.slice(3) - DUAS_HORAS_E_MEIA; if (m < 300) continue; const h = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; por.set(h, [...(por.get(h) ?? []), dia]); }
    for (const [h, ds] of por) l.push({ t: 'antes', h, d: dias(ds) });
  }
  if (q.cozinhar) l.push({ t: 'cozinhar', h: q.cozinhar, d: dias([2, 6]) });
  if (q.pesar) l.push({ t: 'pesar', h: q.pesar, d: dias([0]) });
  return l;
}
export async function definirExtras(q) {
  await pedir('/extras', { extras: montarExtras(q) });
  gravar({ ...ler(), extras: q, agenda: JSON.stringify(agendaDoPrato()) });
}
export const testar = () => pedir('/testar', {});

let avisando = false;
/** O dia já conta: o aviso de hoje não sai. Falhou (sem internet)? Tenta de novo na próxima mudança. */
export async function avisarCumprido() {
  const meu = ler(), dia = hoje();
  if (!LEMBRETE_URL || !meu || avisando || meu.avisado === dia || !S.usuarioAtual() || !E.sequenciaDias().hojeFeito) return;
  avisando = true;
  try { await pedir('/cumprido', { dia }); gravar({ ...ler(), avisado: dia }); } catch { /* fica para a próxima */ } finally { avisando = false; }
}

/** Ao abrir: refaz a inscrição que o aparelho perdeu e avisa se o dia já conta. */
export async function manter() {
  const meu = ler();
  if (!LEMBRETE_URL || !meu || falta()) return;
  try {
    if (Notification.permission === 'granted' && !await (await navigator.serviceWorker.ready).pushManager.getSubscription()) await ligar(meu.hora, meu.semana === true);
    else await avisarCumprido();
    // Mudou os dias ou a hora da aula no Prato? O aviso de comer antes acompanha.
    if (meu.extras?.antes && meu.agenda !== JSON.stringify(agendaDoPrato())) await definirExtras(meu.extras);
  } catch { /* sem internet: tenta na próxima abertura */ }
}
