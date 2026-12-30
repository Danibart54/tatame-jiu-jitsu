// O servidor do Tatame como segunda nuvem (ADR 018): o Firestore continua sendo a principal e o aparelho, a primeira cópia.
// Tudo corre por trás. O servidor dorme quando ninguém usa e pode levar um minuto para acordar; nenhuma tela espera por ele.
import { SERVIDOR_URL } from './servidor-config.js';
import { registrarErro, lerLocal, gravarLocal, carregarArquivo, guardarArquivo } from './armazenamento.js';
import { espelhar } from './espelho.js';
import * as E from './estado.js';
import * as S from './sincronizacao.js';

const CHAVE = 'tatame.servidor'; // { uid, versao, marca, contou, arquivos }: o que este aparelho já enviou
const CALMA = 12000, ESPERA_MAXIMA = 30 * 60000;
const local = () => ['localhost', '127.0.0.1'].includes(location.hostname);
/** No site, o endereço de verdade. No computador de testes, só o que o teste indicar, para nunca gravar no banco real. */
const endereco = () => (local() ? localStorage.getItem('tatame.servidor.teste') ?? '' : SERVIDOR_URL);

const situacao = { estado: 'desligado', em: null, contou: null };
const ouvintes = new Set();
export const obterSituacao = () => ({ ...situacao });
export const aoMudarSituacao = (fn) => { ouvintes.add(fn); return () => ouvintes.delete(fn); };
const mudar = (x) => { Object.assign(situacao, x); ouvintes.forEach((fn) => fn(obterSituacao())); };

async function pedir(caminho, { method = 'GET', body } = {}) {
  const cracha = await S.cracha();
  if (!cracha) throw Object.assign(Error('sem login'), { status: 401 });
  const r = await fetch(`${endereco()}/api/v1${caminho}`, {
    method, credentials: 'omit', cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(90000),
    headers: { Authorization: `Bearer ${cracha}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body),
  });
  if (!r.ok) throw Object.assign(Error(`servidor respondeu ${r.status}`), { status: r.status });
  return r.json();
}

let relogio = null, rodando = null, falhas = 0;
function agendar(ms = CALMA) { clearTimeout(relogio); relogio = setTimeout(sincronizar, ms); }

export function sincronizar() {
  clearTimeout(relogio); relogio = null;
  const quem = S.usuarioAtual();
  if (!endereco() || !quem || rodando) return rodando ?? Promise.resolve();
  if (!navigator.onLine) { mudar({ estado: 'esperando' }); return Promise.resolve(); }
  mudar({ estado: 'enviando' });
  const mesmaConta = () => { if (S.usuarioAtual()?.uid !== quem.uid) throw Object.assign(Error('a conta mudou'), { status: 0 }); };
  const lembrar = {
    ler: () => { const x = lerLocal(CHAVE); return x?.uid === quem.uid ? x : null; },
    gravar: (x) => { mesmaConta(); gravarLocal(CHAVE, { ...x, uid: quem.uid }); },
  };
  rodando = S.baixarArquivos().then(() => espelhar({
    pedir: async (...a) => { mesmaConta(); return pedir(...a); },
    obter: () => { mesmaConta(); return E.obter(); }, receber: (remoto) => { mesmaConta(); return E.receberDeFora(remoto); },
    anos: E.anosArquivados, arquivo: async (ano) => carregarArquivo()[ano] ?? null, guardarArquivo: (ano, lista) => guardarArquivo({ [ano]: lista }, { enviar: false }), lembrar,
  })).then((r) => {
    falhas = 0;
    mudar({ estado: r.conferido ? 'igual' : 'diferente', em: new Date(), contou: r });
    if (r.recebeu) S.sincronizar(); // o que veio de lá também vai para o Firestore
  }).catch((e) => {
    // Sem internet, servidor dormindo ou em manutenção não é erro do app: espera e tenta de novo.
    falhas += 1;
    const passageiro = !e.status || e.status >= 500 || e.status === 429;
    if (!passageiro) registrarErro(e, 'servidor');
    mudar({ estado: passageiro ? 'esperando' : 'recusado' });
    if (passageiro) agendar(Math.min(ESPERA_MAXIMA, 60000 * 2 ** (falhas - 1)));
  }).finally(() => { rodando = null; });
  return rodando;
}

let iniciada = false;
/** Só o Tatame chama. Jornada e Prato gravam no aparelho e no Firestore; daqui sai o conjunto. */
export function iniciarServidor() {
  if (iniciada || !endereco()) return;
  iniciada = true;
  S.aoMudarSituacao(({ estado }) => {
    if (estado === 'saiu') { clearTimeout(relogio); mudar({ estado: 'desligado', em: null, contou: null }); return; }
    if (estado === 'sincronizado' || estado === 'erro') agendar();
  });
  window.addEventListener('online', () => { falhas = 0; agendar(2000); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && relogio && !falhas) sincronizar(); });
  if (S.usuarioAtual()) agendar();
}

export function textoServidor(s = situacao) {
  const n = (x, um, varios) => `${x} ${x === 1 ? um : varios}`, c = s.contou;
  const total = c ? `${n(c.treinos, 'treino', 'treinos')} e ${n(c.analises + Object.values(c.arquivos).reduce((a, b) => a + b, 0), 'análise', 'análises')}` : '';
  return {
    desligado: '', enviando: 'Enviando uma cópia para o servidor do Tatame…',
    esperando: 'O servidor do Tatame não respondeu. O app tenta de novo sozinho; seu progresso está salvo.',
    igual: `Cópia no servidor do Tatame: ${total}. Confere com este aparelho.`,
    diferente: `Cópia no servidor do Tatame: ${total}. O número não bate com este aparelho; nada foi apagado.`,
    recusado: 'O servidor do Tatame recusou o login. Saia e entre de novo; seu progresso está salvo.',
  }[s.estado] ?? '';
}
