// Lembrete diário: o app pede ao Cloudflare um aviso no celular quando o dia ainda não contou.
// Vai só o endereço de aviso do aparelho, o horário e o dia cumprido. Precisa do login, que prova de quem é o pedido.
import { LEMBRETE_URL } from './lembrete-config.js';
import { hoje } from './datas.js';
import * as E from './estado.js';
import * as S from './sincronizacao.js';

const CHAVE = 'tatame.lembrete'; // por aparelho: { hora, avisado }
const ler = () => { try { return JSON.parse(localStorage.getItem(CHAVE) ?? 'null'); } catch { return null; } };
const gravar = (v) => { try { v ? localStorage.setItem(CHAVE, JSON.stringify(v)) : localStorage.removeItem(CHAVE); } catch { /* sem armazenamento, o lembrete só não lembra o horário */ } };

const noIphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const instalado = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

export const existe = () => !!LEMBRETE_URL;
export const horario = () => ler()?.hora ?? null;
/** Aviso do resumo aos domingos: ligado junto com o lembrete, e dá para tirar. */
export const temSemana = () => ler()?.semana === true;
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
export async function ligar(hora, semana = true) {
  if (await Notification.requestPermission() !== 'granted') throw Error('Sem a permissão de avisos o lembrete não chega.');
  const sw = await navigator.serviceWorker.ready, { chave } = await (await fetch(LEMBRETE_URL + '/chave')).json();
  let s = await sw.pushManager.getSubscription();
  const igual = (a, b) => a && b.length === a.byteLength && b.every((v, i) => v === new Uint8Array(a)[i]);
  if (s && !igual(s.options.applicationServerKey, deB64(chave))) { await s.unsubscribe(); s = null; }
  s ??= await sw.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: deB64(chave) });
  const { endpoint, keys } = s.toJSON();
  await pedir('/ligar', { hora, semana, fuso: Intl.DateTimeFormat().resolvedOptions().timeZone, aparelho: { endpoint, p256dh: keys.p256dh, auth: keys.auth } });
  gravar({ hora, semana });
  await avisarCumprido();
}
export async function desligar() {
  const s = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
  if (s) { await pedir('/desligar', { endpoint: s.endpoint }).catch(() => {}); await s.unsubscribe(); }
  gravar(null);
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
  } catch { /* sem internet: tenta na próxima abertura */ }
}
