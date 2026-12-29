// Prato na nuvem: o mesmo login do Tatame (Firebase, conta Google), em um documento só dele: usuarios/{uid}/apps/prato.
// Salva no aparelho na hora e envia 1,5 s depois. Antes de gravar, junta com o que está lá (E.mesclar).
import * as E from './estado.js';
import { empacotar, desempacotar, LIMITE_NUVEM } from '../../../public/js/nucleo/pacote.js';
import { registrarErro } from '../../../public/js/nucleo/armazenamento.js';

const CONTA = 'prato.conta';
const TESTE = 'prato.nuvem.teste'; // só no localhost: nuvem de mentira, para os testes
let nuvem = null, usuario = null, parar = null, timer = null, fila = Promise.resolve();
const situacao = { estado: 'desligado', detalhe: '' }, ouvintes = new Set();
export const usuarioAtual = () => usuario;
export const obterSituacao = () => ({ ...situacao });
export const aoMudarSituacao = (f) => { ouvintes.add(f); return () => ouvintes.delete(f); };
export const cracha = async () => (usuario ? nuvem.cracha() : null);
const mudar = (estado, detalhe = '') => { Object.assign(situacao, { estado, detalhe }); ouvintes.forEach((f) => f(obterSituacao())); };
const emTeste = () => ['localhost', '127.0.0.1'].includes(location.hostname) && localStorage.getItem(TESTE);

async function texto(estado) {
  const t = await empacotar(estado);
  if (t.length >= LIMITE_NUVEM) throw Object.assign(Error('os registros passaram do limite da nuvem. Exporte um backup em Perfil.'), { code: 'grande' });
  return t;
}
async function criarFirebase() {
  // A configuração é a mesma do Tatame e fica fora do pacote: um lugar só para mudar.
  const { firebaseConfig } = await import(/* @vite-ignore */ '/js/nucleo/firebase-config.js');
  const [{ initializeApp }, A, F] = await Promise.all(['app', 'auth', 'firestore'].map((x) => import(/* @vite-ignore */ `https://www.gstatic.com/firebasejs/10.12.2/firebase-${x}.js`)));
  const app = initializeApp(firebaseConfig), auth = A.getAuth(app), db = F.getFirestore(app), ref = (uid) => F.doc(db, 'usuarios', uid, 'apps', 'prato');
  return {
    aoMudarUsuario: (cb) => A.onAuthStateChanged(auth, (u) => cb(u ? { uid: u.uid, nome: u.displayName, email: u.email } : null)),
    async entrar() {
      const p = new A.GoogleAuthProvider();
      try { await A.signInWithPopup(auth, p); } catch (e) {
        if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment', 'auth/cancelled-popup-request'].includes(e.code)) return A.signInWithRedirect(auth, p);
        throw e;
      }
    },
    sair: () => A.signOut(auth), cracha: () => auth.currentUser?.getIdToken(),
    observar: (uid, cb, erro) => F.onSnapshot(ref(uid), (s) => { if (!s.metadata.hasPendingWrites && s.exists()) desempacotar(s.data().estado).then(cb).catch(erro); }, erro),
    transacao: (uid, fn) => F.runTransaction(db, async (tx) => {
      const s = await tx.get(ref(uid)), novo = fn(s.exists() ? await desempacotar(s.data().estado) : null);
      tx.set(ref(uid), { app: 'prato', estado: await texto(novo), atualizadoEm: novo.atualizadoEm || new Date().toISOString() });
      return novo;
    }),
  };
}
function criarDeMentira() {
  const D = `${TESTE}.dados`;
  return {
    aoMudarUsuario: (cb) => cb({ uid: 'teste', nome: 'Aluno de teste', email: '' }), entrar: async () => {}, sair: async () => {}, cracha: async () => 'teste',
    observar: (uid, cb) => { const f = (e) => { if (e.key === D && e.newValue) desempacotar(e.newValue).then(cb); }; addEventListener('storage', f); return () => removeEventListener('storage', f); },
    transacao: async (uid, fn) => { const t = localStorage.getItem(D), novo = fn(t ? await desempacotar(t) : null); localStorage.setItem(D, await texto(novo)); return novo; },
  };
}
const recado = (e) => (e?.code === 'unavailable' || !navigator.onLine ? ['offline'] : e?.code === 'permission-denied' ? ['erro', 'as regras do Firestore ainda não têm a parte do Prato'] : ['erro', e?.message ?? 'falha desconhecida']);

export function sincronizar() {
  clearTimeout(timer); timer = null;
  if (!nuvem || !usuario) return Promise.resolve();
  fila = fila.then(async () => {
    mudar('salvando');
    try {
      E.receberDeFora(await nuvem.transacao(usuario.uid, (la) => (la ? E.mesclar(E.obter(), la) : E.limpar(E.obter()))));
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
  nuvem.aoMudarUsuario((u) => {
    const antes = localStorage.getItem(CONTA);
    if (u && antes && antes !== u.uid && E.obter().atualizadoEm && !confirm('Este aparelho guarda os registros de outra conta. Entrar com esta junta os dois. Continuar?')) { nuvem.sair(); return; }
    if (u) localStorage.setItem(CONTA, u.uid);
    usuario = u; parar?.(); parar = null;
    if (!u) { mudar('saiu'); return; }
    parar = nuvem.observar(u.uid, E.receberDeFora, (e) => { registrarErro(e, 'prato: observar nuvem'); mudar(...recado(e)); });
    sincronizar();
  });
}
export function iniciar() {
  E.aoEnviar(() => { if (usuario) { mudar('salvando'); clearTimeout(timer); timer = setTimeout(sincronizar, 1500); } });
  addEventListener('online', () => sincronizar());
  document.addEventListener('visibilitychange', () => { if (document.hidden && timer) sincronizar(); });
  carregar();
}
export async function entrar() {
  if (!nuvem) await carregar();
  if (!nuvem) throw Error('Sem internet para entrar agora.');
  try { await nuvem.entrar(); } catch (e) {
    if (e?.code === 'auth/popup-closed-by-user') throw Error('Login cancelado.');
    registrarErro(e, 'prato: entrar');
    throw Error(e?.message ?? 'Não foi possível entrar.');
  }
}
export async function sair() { if (timer) await sincronizar(); await nuvem?.sair(); }
export const textoSituacao = ({ estado, detalhe } = situacao) => ({ desligado: 'Salvo só neste aparelho', saiu: 'Salvo só neste aparelho. Entre com o Google para guardar na nuvem.', salvando: 'Salvando…', sincronizado: 'Salvo na nuvem', offline: 'Sem internet: salvo neste aparelho, envia quando voltar', erro: `Não salvou na nuvem: ${detalhe}` }[estado] ?? '');
