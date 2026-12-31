// Prato na nuvem: o mesmo login do Tatame (Firebase, conta Google), em um documento só dele: usuarios/{uid}/apps/prato.
// Salva no aparelho na hora e envia 1,5 s depois. Antes de gravar, junta com o que está lá (E.mesclar).
import * as E from './estado.ts';
import type { Estado } from '../tipos.ts';
import { empacotar, desempacotar, LIMITE_NUVEM } from '../../../public/js/nucleo/pacote.js';
import { registrarErro } from '../../../public/js/nucleo/armazenamento.js';

import { chaveLocal, CONTA, contaInicial, contaValida, selecionarConta } from './privacidade.ts';
const TESTE = 'prato.nuvem.teste'; // só no localhost: nuvem de mentira, para os testes
export interface Usuario { uid: string; nome: string | null; email: string | null }
export type SituacaoId = 'desligado' | 'saiu' | 'salvando' | 'sincronizado' | 'offline' | 'erro';
export interface Situacao { estado: SituacaoId; detalhe: string }
/** O que o Firestore devolve de um documento (só o que usamos). */
interface Papel { exists(): boolean; data(): { estado: string }; metadata: { hasPendingWrites: boolean } }
interface Nuvem {
  aoMudarUsuario(cb: (u: Usuario | null) => void): void; entrar(): Promise<unknown>; sair(): Promise<void>; cracha(): Promise<string | undefined>;
  observar(uid: string, cb: (estado: unknown) => void, erro: (e: unknown) => void): () => void; transacao(uid: string, fn: (la: unknown) => Estado): Promise<Estado>;
}
const codigo = (e: unknown) => (e as { code?: string } | null)?.code;
let nuvem: Nuvem | null = null, usuario: Usuario | null = null, parar: (() => void) | null = null, timer: ReturnType<typeof setTimeout> | undefined, fila: Promise<void> = Promise.resolve();
const situacao: Situacao = { estado: 'desligado', detalhe: '' }, ouvintes = new Set<(s: Situacao) => void>();
export const usuarioAtual = () => usuario;
export const obterSituacao = () => ({ ...situacao });
export const aoMudarSituacao = (f: (s: Situacao) => void) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; };
export const cracha = async () => (usuario ? nuvem!.cracha() : null);
const mudar = (estado: SituacaoId, detalhe = '') => { Object.assign(situacao, { estado, detalhe }); ouvintes.forEach((f) => f(obterSituacao())); };
const emTeste = () => ['localhost', '127.0.0.1'].includes(location.hostname) && localStorage.getItem(TESTE);

async function texto(estado: Estado): Promise<string> {
  const t = await empacotar(estado);
  if (t.length >= LIMITE_NUVEM) throw Object.assign(Error('os registros passaram do limite da nuvem. Exporte um backup em Perfil.'), { code: 'grande' });
  return t;
}
async function criarFirebase(): Promise<Nuvem> {
  // A configuração é a mesma do Tatame e fica fora do pacote: um lugar só para mudar.
  const CONFIG = '/js/nucleo/firebase-config.js', { firebaseConfig } = await import(/* @vite-ignore */ CONFIG);
  const [{ initializeApp }, A, F] = await Promise.all(['app', 'auth', 'firestore'].map((x) => import(/* @vite-ignore */ `https://www.gstatic.com/firebasejs/10.12.2/firebase-${x}.js`)));
  const app = initializeApp(firebaseConfig), auth = A.getAuth(app), db = F.getFirestore(app), ref = (uid: string) => F.doc(db, 'usuarios', uid, 'apps', 'prato');
  return {
    aoMudarUsuario: (cb) => A.onAuthStateChanged(auth, (u: { uid: string; displayName: string | null; email: string | null } | null) => cb(u ? { uid: u.uid, nome: u.displayName, email: u.email } : null)),
    async entrar() {
      const p = new A.GoogleAuthProvider();
      try { await A.signInWithPopup(auth, p); } catch (e) {
        if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment', 'auth/cancelled-popup-request'].includes(codigo(e) ?? '')) return A.signInWithRedirect(auth, p);
        throw e;
      }
    },
    sair: () => A.signOut(auth), cracha: () => auth.currentUser?.getIdToken(),
    observar: (uid, cb, erro) => F.onSnapshot(ref(uid), (s: Papel) => { if (!s.metadata.hasPendingWrites && s.exists()) desempacotar(s.data().estado).then(cb).catch(erro); }, erro),
    transacao: (uid, fn) => F.runTransaction(db, async (tx: { get(r: unknown): Promise<Papel>; set(r: unknown, d: unknown): void }) => {
      const s = await tx.get(ref(uid)), novo = fn(s.exists() ? await desempacotar(s.data().estado) : null);
      tx.set(ref(uid), { app: 'prato', estado: await texto(novo), atualizadoEm: novo.atualizadoEm || new Date().toISOString() });
      return novo;
    }),
  };
}
function criarDeMentira(): Nuvem {
  const D = `${TESTE}.dados`;
  return {
    aoMudarUsuario: (cb) => cb({ uid: 'teste', nome: 'Aluno de teste', email: '' }), entrar: async () => {}, sair: async () => {}, cracha: async () => 'teste',
    observar: (uid, cb) => { const f = (e: StorageEvent) => { if (e.key === D && e.newValue) desempacotar(e.newValue).then(cb); }; addEventListener('storage', f); return () => removeEventListener('storage', f); },
    transacao: async (uid, fn) => { const t = localStorage.getItem(D), novo = fn(t ? await desempacotar(t) : null); localStorage.setItem(D, await texto(novo)); return novo; },
  };
}
const recado = (e: unknown): [SituacaoId, string?] => (codigo(e) === 'unavailable' || !navigator.onLine ? ['offline'] : codigo(e) === 'permission-denied' ? ['erro', 'as regras do Firestore ainda não têm a parte do Prato'] : ['erro', (e as Error)?.message ?? 'falha desconhecida']);

export function sincronizar() {
  clearTimeout(timer); timer = undefined;
  if (!nuvem || !usuario) return Promise.resolve();
  const conta = usuario;
  fila = fila.then(async () => {
    if (conta !== usuario || !contaValida()) return;
    mudar('salvando');
    try {
      const junto = await nuvem!.transacao(conta.uid, (la) => {
        if (usuario !== conta || !contaValida()) throw Error('A conta mudou.');
        return la ? E.mesclar(E.obter(), la) : E.limpar(E.obter());
      });
      if (usuario !== conta || !contaValida()) return;
      E.receberDeFora(junto);
      mudar('sincronizado');
    } catch (e) { const m = recado(e); if (m[0] === 'erro') registrarErro(e, 'prato: sincronizar'); mudar(...m); }
  });
  return fila;
}
async function carregar() {
  try { nuvem = emTeste() ? criarDeMentira() : await criarFirebase(); } catch (e) {
    if (navigator.onLine) registrarErro(e, 'prato: carregar Firebase');
    mudar('offline');
    addEventListener('online', carregar, { once: true });
    return;
  }
  const n = nuvem;
  n.aoMudarUsuario((u) => {
    parar?.(); parar = null; clearTimeout(timer); usuario = null;
    const assumir = !!u && !contaInicial && !localStorage.getItem('prato.donoLegado') &&
      (!!emTeste() || (!E.obter().atualizadoEm && !localStorage.getItem('prato.conversa')) ||
       confirm('Vincular os dados locais do Prato a esta conta e sincronizar o diário? Cancelar mantém os dados no modo visitante.'));
    if (!selecionarConta(u?.uid ?? '', assumir)) { location.reload(); return; }
    usuario = u;
    if (!u) { mudar('saiu'); return; }
    parar = n.observar(u.uid, dados => { if (usuario === u && contaValida()) E.receberDeFora(dados); }, (e) => { registrarErro(e, 'prato: observar nuvem'); mudar(...recado(e)); });
    sincronizar();
  });
}
export function iniciar() {
  addEventListener('storage', e => { if ((e.key === CONTA || !e.key) && !contaValida()) location.reload(); });
  addEventListener('pageshow', () => { if (!contaValida()) location.reload(); });
  E.aoEnviar(() => { if (usuario) { mudar('salvando'); clearTimeout(timer); timer = setTimeout(sincronizar, 1500); } });
  addEventListener('online', () => sincronizar());
  document.addEventListener('visibilitychange', () => { if (document.hidden && timer) sincronizar(); });
  carregar();
}
export async function entrar() {
  if (!nuvem) await carregar();
  if (!nuvem) throw Error('Sem internet para entrar agora.');
  try { await nuvem.entrar(); } catch (e) {
    if (codigo(e) === 'auth/popup-closed-by-user') throw Error('Login cancelado.');
    registrarErro(e, 'prato: entrar');
    throw Error((e as Error)?.message ?? 'Não foi possível entrar.');
  }
}
export async function apagarLocal() {
  clearTimeout(timer);
  parar?.(); parar = null;
  const sairDaConta = !!usuario;
  usuario = null;
  for (const nome of ['esforco','marco','experimento','rotulos','suplementos','relogio','relogio-conta','precos']) {
    localStorage.removeItem(chaveLocal('prato.'+nome+'.v1'));
  }
  localStorage.removeItem(E.CHAVE);
  if (sairDaConta) await nuvem?.sair();
  location.reload();
}
export async function sair() { if (timer) await sincronizar(); await nuvem?.sair(); }
export const textoSituacao = ({ estado, detalhe } = situacao) => ({ desligado: 'Salvo só neste aparelho', saiu: 'Salvo só neste aparelho. Entre com o Google para guardar na nuvem.', salvando: 'Salvando…', sincronizado: 'Salvo na nuvem', offline: 'Sem internet: salvo neste aparelho, envia quando voltar', erro: `Não salvou na nuvem: ${detalhe}` }[estado] ?? '');
