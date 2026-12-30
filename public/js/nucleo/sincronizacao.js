// Progresso na nuvem com login: Firebase (entrar com Google + Firestore).
// Cada mudança é salva neste aparelho na hora e enviada à nuvem ~1 s depois.
// Mudanças feitas em outro aparelho chegam em tempo real. Antes de gravar, o app
// lê a versão da nuvem e junta com a daqui numa transação (nada se perde: E.mesclar).
// Depois de importar um backup, o progresso importado vence a mescla e sobrescreve a nuvem
// (E.venceImportacao, dentro de E.mesclar): importar é "voltar àquele ponto".
// O detalhe das análises de anos encerrados vai para usuarios/{uid}/arquivo/{ano} (ADR 006).
import * as E from './estado.js';
import { desempacotar, empacotar } from './pacote.js';
import { firebaseConfig } from './firebase-config.js';
import { registrarErro, lerLocal, gravarLocal, carregarArquivo, guardarArquivo, CHAVE_ARQUIVO_PENDENTE } from './armazenamento.js';

const VERSAO_SDK = '10.12.2';
const CHAVE_PENDENTE = 'tatame.nuvem.pendente';
const CHAVE_CONTA = 'tatame.conta'; // última conta usada neste aparelho
const CHAVE_TESTE = 'tatame.nuvem.teste'; // só no localhost: nuvem simulada para testes

let nuvem = null;        // backend: Firebase ou simulado
let usuario = null;      // { uid, nome, email }
let pararObservar = null;
let timerEnvio = null;
let enviando = null;
const situacao = { estado: 'desligado', detalhe: '', em: null };
const ouvintes = new Set();

export const obterSituacao = () => ({ ...situacao });
export const aoMudarSituacao = (fn) => ouvintes.add(fn);
export const usuarioAtual = () => usuario;
/** Prova de login de curta duração, só para o lembrete. */
export const cracha = async (renovar = false) => (usuario ? nuvem?.cracha(renovar) : null);
function mudar(estado, detalhe = '') {
  situacao.estado = estado;
  situacao.detalhe = detalhe;
  if (estado === 'sincronizado') situacao.em = new Date();
  ouvintes.forEach((fn) => fn(obterSituacao()));
}
const marcarPendente = (v) => { try { v ? localStorage.setItem(CHAVE_PENDENTE, '1') : localStorage.removeItem(CHAVE_PENDENTE); } catch (e) { registrarErro(e, 'marcar pendente'); } };

/** Texto que vai para a nuvem; recusa antes de enviar o que as regras do Firestore recusariam. */
async function paraNuvem(estado) {
  const texto = await empacotar(estado);
  if (texto.length >= E.LIMITE_NUVEM) {
    throw Object.assign(new Error(`o progresso passou de ${E.LIMITE_NUVEM / 1000} KB, o limite da nuvem. Exporte um backup e veja Progresso → Ajustes.`), { code: 'grande' });
  }
  return texto;
}
const daNuvem = (texto) => (texto ? desempacotar(texto) : null);
/** Entrega as versões da nuvem na ordem em que chegaram, porque abrir uma compactada leva tempo. Depois de parar, não entrega mais. */
function emOrdem(cb, erro) {
  let fila = Promise.resolve(), vivo = true;
  return { receber: (texto) => { fila = fila.then(() => (vivo ? daNuvem(texto) : null)).then((v) => { if (vivo) cb(v); }).catch(erro); }, parar: () => { vivo = false; } };
}
const unirPorId = (a = [], b = []) => {
  const m = new Map();
  for (const x of [...a, ...b]) if (x?.id) m.set(x.id, x);
  return [...m.values()].sort((x, y) => (x.ts ?? 0) - (y.ts ?? 0));
};

const emTeste = () => ['localhost', '127.0.0.1'].includes(location.hostname) && localStorage.getItem(CHAVE_TESTE) === '1';
/** A nuvem está configurada (firebase-config.js preenchido, ou modo de teste local)? */
export const configurada = () => !!firebaseConfig || emTeste();

// ---------- backends ----------
async function criarFirebase(cfg) {
  const base = `https://www.gstatic.com/firebasejs/${VERSAO_SDK}`;
  const [{ initializeApp }, A, F] = await Promise.all([
    import(`${base}/firebase-app.js`), import(`${base}/firebase-auth.js`), import(`${base}/firebase-firestore.js`),
  ]);
  const app = initializeApp(cfg);
  const auth = A.getAuth(app);
  const db = F.getFirestore(app);
  const ref = (uid) => F.doc(db, 'usuarios', uid);
  const refArquivo = (uid, ano) => F.doc(db, 'usuarios', uid, 'arquivo', String(ano));
  const ler = (snap) => daNuvem(snap.exists() ? snap.data().estado : null);
  const lerLista = (snap) => daNuvem(snap.exists() ? snap.data().analises : null);
  return {
    aoMudarUsuario: (cb) => A.onAuthStateChanged(auth, (u) => cb(u ? { uid: u.uid, nome: u.displayName, email: u.email } : null)),
    async entrar() {
      const provedor = new A.GoogleAuthProvider();
      try {
        await A.signInWithPopup(auth, provedor);
      } catch (e) {
        // App instalado ou navegador que bloqueia janela: entra redirecionando a página.
        if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment', 'auth/cancelled-popup-request'].includes(e.code)) return A.signInWithRedirect(auth, provedor);
        throw e;
      }
    },
    sair: () => A.signOut(auth),
    cracha: async (renovar) => auth.currentUser?.getIdToken(renovar),
    observar: (uid, cb, erro) => {
      const ordem = emOrdem(cb, erro);
      const parar = F.onSnapshot(ref(uid), (snap) => { if (!snap.metadata.hasPendingWrites) ordem.receber(snap.exists() ? snap.data().estado : null); }, erro);
      return () => { ordem.parar(); parar(); };
    },
    transacao: (uid, fn) => F.runTransaction(db, async (tx) => {
      const novo = fn(await ler(await tx.get(ref(uid))));
      tx.set(ref(uid), { app: 'tatame', estado: await paraNuvem(novo), atualizadoEm: novo.atualizadoEm ?? null });
      return novo;
    }),
    // Arquivo anual: une pelo id com o que já está lá (nunca apaga) e grava.
    gravarArquivo: (uid, ano, lista) => F.runTransaction(db, async (tx) => {
      const junto = unirPorId((await lerLista(await tx.get(refArquivo(uid, ano)))) ?? [], lista);
      tx.set(refArquivo(uid, ano), { app: 'tatame', ano: String(ano), analises: await paraNuvem(junto), atualizadoEm: new Date().toISOString() });
    }),
    lerArquivo: async (uid, ano) => lerLista(await F.getDoc(refArquivo(uid, ano))),
  };
}

/** Nuvem simulada no próprio navegador (só para testar no localhost, sem conta). */
function criarSimulada() {
  const DADOS = 'tatame.nuvem.teste.dados', LOGADO = 'tatame.nuvem.teste.logado';
  const u = () => (localStorage.getItem(LOGADO) ? { uid: 'teste', nome: 'Aluno de teste', email: 'teste@localhost' } : null);
  let cbUsuario = () => {};
  return {
    aoMudarUsuario: (cb) => { cbUsuario = cb; cb(u()); },
    entrar: async () => { localStorage.setItem(LOGADO, '1'); cbUsuario(u()); },
    sair: async () => { localStorage.removeItem(LOGADO); cbUsuario(null); },
    cracha: async () => (u() ? 'teste' : null),
    observar: (uid, cb, erro) => {
      const ordem = emOrdem(cb, erro);
      const f = (e) => { if (e.key === DADOS) ordem.receber(e.newValue); };
      window.addEventListener('storage', f);
      ordem.receber(localStorage.getItem(DADOS));
      return () => { ordem.parar(); window.removeEventListener('storage', f); };
    },
    transacao: async (uid, fn) => {
      if (!navigator.onLine) throw Object.assign(new Error('offline'), { code: 'unavailable' });
      const novo = fn(await daNuvem(localStorage.getItem(DADOS)));
      localStorage.setItem(DADOS, await paraNuvem(novo));
      return novo;
    },
    gravarArquivo: async (uid, ano, lista) => {
      if (!navigator.onLine) throw Object.assign(new Error('offline'), { code: 'unavailable' });
      const chave = `${DADOS}.arquivo.${ano}`;
      localStorage.setItem(chave, await paraNuvem(unirPorId((await daNuvem(localStorage.getItem(chave))) ?? [], lista)));
    },
    lerArquivo: async (uid, ano) => daNuvem(localStorage.getItem(`${DADOS}.arquivo.${ano}`)),
  };
}

// ---------- sincronizar ----------
function mensagemErro(e) {
  if (e?.code === 'unavailable' || !navigator.onLine) return ['offline', ''];
  if (e?.code === 'permission-denied') return ['erro', 'acesso negado pelas regras do Firestore'];
  if (e?.code === 'versao-nova' || e?.code === 'grande') return ['erro', e.message];
  return ['erro', e?.message ?? 'falha desconhecida'];
}

/** Junta a versão daqui com a da nuvem e grava o resultado nos dois lugares. */
export function sincronizar() {
  clearTimeout(timerEnvio);
  timerEnvio = null;
  if (!nuvem || !usuario) return Promise.resolve();
  const anterior = enviando ?? Promise.resolve();
  enviando = anterior.catch(() => {}).then(async () => {
    mudar('salvando');
    try {
      const junto = await nuvem.transacao(usuario.uid, (remoto) => (remoto ? E.mesclar(E.obter(), remoto) : JSON.parse(JSON.stringify(E.obter()))));
      E.receberDeFora(junto);
      marcarPendente(false);
      // Anos encerrados viram resumo (o detalhe fica aqui e vai para o arquivo na nuvem).
      E.fecharAnosEncerrados();
      await enviarArquivos();
      mudar('sincronizado');
    } catch (e) {
      const [estado, detalhe] = mensagemErro(e);
      if (estado === 'erro') registrarErro(e, 'sincronizar');
      mudar(estado, detalhe);
    }
  }).finally(() => { enviando = null; });
  return enviando;
}

/** Envia à nuvem os anos do arquivo anual que ainda não foram (união pelo id; nunca apaga). */
async function enviarArquivos() {
  const pendentes = Object.keys(lerLocal(CHAVE_ARQUIVO_PENDENTE) ?? {});
  if (!pendentes.length || !nuvem?.gravarArquivo || !usuario) return;
  const arquivo = carregarArquivo();
  for (const ano of pendentes) {
    await nuvem.gravarArquivo(usuario.uid, ano, arquivo[ano] ?? []);
    const pend = lerLocal(CHAVE_ARQUIVO_PENDENTE) ?? {};
    delete pend[ano];
    gravarLocal(CHAVE_ARQUIVO_PENDENTE, Object.keys(pend).length ? pend : null);
  }
}

/**
 * Traz da nuvem o detalhe dos anos arquivados que este aparelho não tem (para o backup exportado
 * levar tudo). Sem login ou sem internet, segue com o que houver aqui. Devolve os anos que faltaram.
 */
export async function baixarArquivos() {
  const locais = carregarArquivo();
  const faltam = E.anosArquivados().filter((ano) => !locais[ano]?.length);
  if (!faltam.length || !nuvem?.lerArquivo || !usuario) return faltam;
  const ainda = [];
  for (const ano of faltam) {
    try {
      const lista = await nuvem.lerArquivo(usuario.uid, ano);
      if (lista?.length) guardarArquivo({ [ano]: lista }, { enviar: false }); else ainda.push(ano);
    } catch (e) {
      registrarErro(e, 'baixar arquivo');
      ainda.push(ano);
    }
  }
  return ainda;
}

function agendarEnvio() {
  marcarPendente(true);
  if (!usuario) return;
  mudar('salvando');
  clearTimeout(timerEnvio);
  timerEnvio = setTimeout(sincronizar, 1000);
}

/** Envolve o armazenamento local: salva aqui na hora e agenda o envio à nuvem. */
export function comSincronizacao(local) {
  return {
    nome: 'local+nuvem',
    carregar: () => local.carregar(),
    salvar(estado) { const ok = local.salvar(estado); agendarEnvio(); return ok; },
    salvarLocal: (estado) => local.salvar(estado),
    // Chaves só deste aparelho (cópias de segurança, arquivo anual): não sincronizam.
    lerLocal: local.lerLocal,
    gravarLocal: local.gravarLocal,
    carregarArquivo: local.carregarArquivo,
    guardarArquivo: (detalhes, opcoes) => { const ok = local.guardarArquivo?.(detalhes, opcoes) ?? false; if (ok && opcoes?.enviar !== false) agendarEnvio(); return ok; },
  };
}

/** Aparelho com o progresso de outra conta: pergunta antes de juntar os dois na nuvem. */
function podeJuntar({ uid }) {
  const antes = lerLocal(CHAVE_CONTA);
  if (antes && antes !== uid && E.temRegistros() && !confirm('Este aparelho guarda o progresso de outra conta. Entrar com esta junta os dois progressos na nuvem. Continuar?')) return false;
  gravarLocal(CHAVE_CONTA, uid);
  return true;
}

async function carregarNuvem() {
  try {
    nuvem = emTeste() ? criarSimulada() : await criarFirebase(firebaseConfig);
  } catch (e) {
    if (navigator.onLine) registrarErro(e, 'carregar Firebase');
    mudar('offline');
    window.addEventListener('online', carregarNuvem, { once: true });
    return;
  }
  nuvem.aoMudarUsuario((u) => {
    if (u && !podeJuntar(u)) { nuvem.sair(); return; }
    usuario = u;
    pararObservar?.();
    pararObservar = null;
    if (!u) { mudar('saiu'); return; }
    // Mudanças de outro aparelho chegam aqui em tempo real.
    pararObservar = nuvem.observar(u.uid, (remoto) => { if (remoto) E.receberDeFora(remoto); }, (e) => { registrarErro(e, 'observar nuvem'); mudar(...mensagemErro(e)); });
    sincronizar();
  });
}

let iniciada = false;
export function iniciarSincronizacao() {
  if (!configurada()) { mudar('desligado'); return; }
  if (iniciada) return;
  iniciada = true;
  window.addEventListener('online', () => sincronizar());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && timerEnvio) sincronizar(); });
  carregarNuvem();
}

export async function entrar() {
  if (!nuvem) await carregarNuvem();
  if (!nuvem) throw new Error('Sem internet para entrar agora.');
  try {
    await nuvem.entrar();
  } catch (e) {
    if (e?.code === 'auth/popup-closed-by-user') throw new Error('Login cancelado.');
    if (e?.code === 'auth/unauthorized-domain') throw new Error('Este endereço não está autorizado no Firebase (Authentication → Configurações → Domínios autorizados).');
    registrarErro(e, 'entrar');
    throw new Error(e?.message ?? 'Não foi possível entrar.');
  }
}

export async function sair() {
  if (timerEnvio) await sincronizar();
  await nuvem?.sair();
}

export function textoSituacao(s = situacao) {
  const hora = s.em ? s.em.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '';
  return {
    desligado: 'Salvo só neste aparelho',
    saiu: 'Entre com o Google para salvar na nuvem',
    salvando: 'Salvando…',
    sincronizado: `Salvo na nuvem${hora ? ` às ${hora}` : ''}`,
    offline: 'Sem internet: salvo neste aparelho, envia quando voltar',
    erro: `Erro ao salvar na nuvem: ${s.detalhe}`,
  }[s.estado] ?? '';
}
