// O servidor do Tatame como segunda nuvem (ADR 018): o Firestore continua sendo a principal e o aparelho, a primeira cópia.
// Tudo corre por trás. O servidor dorme quando ninguém usa e pode levar um minuto para acordar; nenhuma tela espera por ele.
import { SERVIDOR_URL, PRIORIDADE_POSTGRES } from './servidor-config.js';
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

async function pedir(checar, caminho, { method = 'GET', body } = {}, renovar = false) {
  const cracha = await S.cracha(renovar);
  checar();
  if (!cracha) throw Object.assign(Error('sem login'), { status: 401 });
  const r = await fetch(`${endereco()}/api/v1${caminho}`, {
    method, credentials: 'omit', cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(120000),
    headers: { Authorization: `Bearer ${cracha}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body),
  });
  checar();
  if (r.status === 401 && !renovar) return pedir(checar, caminho, { method, body }, true);
  if (!r.ok) throw Object.assign(Error(`servidor respondeu ${r.status}`), { status: r.status });
  const dados = await r.json();
  checar();
  return dados;
}

export const temServidor = () => !!endereco();
/** Um pedido solto da conta que está aberta. Se ela mudar no meio, a resposta é descartada. */
export function pedirLogado(caminho, opcoes) {
  const quem = S.usuarioAtual()?.uid;
  return pedir(() => { if (!quem || S.usuarioAtual()?.uid !== quem) throw Object.assign(Error('a conta mudou'), { status: 0 }); }, caminho, opcoes);
}

let sessao = 0, repetir = false;
let relogio = null, rodando = null, falhas = 0;
function agendar(ms = CALMA) { clearTimeout(relogio); relogio = setTimeout(sincronizar, ms); }

export function sincronizar() {
  clearTimeout(relogio); relogio = null;
  const quem = S.usuarioAtual();
  if (!endereco() || !quem) return Promise.resolve();
  if (rodando) { repetir = true; return rodando; }
  if (!navigator.onLine) { mudar({ estado: 'esperando' }); return Promise.resolve(); }
  const inicio = Date.now(), geracao = sessao;
  const ativa = () => sessao === geracao && S.usuarioAtual()?.uid === quem.uid;
  const aviso = setTimeout(() => { if (ativa()) mudar({ estado: 'acordando' }); }, 8000);
  mudar({ estado: 'enviando' });
  const mesmaConta = () => { if (!ativa()) throw Object.assign(Error('a conta mudou'), { status: 0 }); };
  const lembrar = {
    ler: () => { const x = lerLocal(CHAVE); return x?.uid === quem.uid ? x : null; },
    gravar: (x) => { mesmaConta(); gravarLocal(CHAVE, { ...x, uid: quem.uid }); },
  };
  const memoria = lembrar.ler();
  const preferir = PRIORIDADE_POSTGRES && !!memoria?.pronto;
  rodando = (preferir ? Promise.resolve() : S.baixarArquivos()).then(() => espelhar({
    pedir: async (...a) => { mesmaConta(); return pedir(mesmaConta, ...a); },
    obter: () => { mesmaConta(); return E.obter(); }, receber: (remoto) => { mesmaConta(); return E.receberDeFora(remoto); },
    anos: E.anosArquivados, arquivo: async (ano) => carregarArquivo()[ano] ?? null, guardarArquivo: (ano, lista) => { mesmaConta(); return guardarArquivo({ [ano]: lista }, { enviar: true }); }, lembrar,
  })).then((r) => {
    mesmaConta();
    falhas = 0;
    const registro = lembrar.ler();
    const desde = r.conferido ? (registro?.desde ?? inicio) : null;
    const pronto = r.conferido && registro?.verificadoEm - desde >= 86400000;
    lembrar.gravar({ ...registro, desde, pronto });
    mudar({ ms: Date.now() - inicio, preferir: !!preferir, estado: r.conferido ? 'igual' : 'diferente', em: new Date(), contou: r });
    if (r.recebeu) S.sincronizar(); // o que veio de lá também vai para o Firestore
  }).catch((e) => {
    if (!ativa()) return;
    // Sem internet, servidor dormindo ou em manutenção não é erro do app: espera e tenta de novo.
    falhas += 1;
    const passageiro = !e.status || e.status >= 500 || [408, 409, 429].includes(e.status);
    if (!passageiro) {
      falhas = 0;
      registrarErro(e, 'servidor');
    }
    mudar({ ms: Date.now() - inicio, estado: passageiro ? 'esperando' : [401, 403].includes(e.status) ? 'recusado' : 'invalido' });
    if (passageiro) agendar(Math.min(ESPERA_MAXIMA, (15000 + Math.random() * 5000) * 2 ** Math.min(falhas - 1, 7)));
  }).finally(() => {
    clearTimeout(aviso);
    rodando = null;
    if (repetir && S.usuarioAtual() && !falhas) agendar(1500);
    repetir = false;
  });
  return rodando;
}

let iniciada = false;
/** Só o Tatame chama. Jornada e Prato gravam no aparelho e no Firestore; daqui sai o conjunto. */
export function iniciarServidor() {
  if (iniciada || !endereco()) return;
  iniciada = true;
  S.aoMudarSituacao(({ estado }) => {
    if (estado === 'saiu') { sessao++; falhas = 0; repetir = false; clearTimeout(relogio); mudar({ estado: 'desligado', em: null, contou: null }); return; }
    const x = lerLocal(CHAVE);
    const prioridade = PRIORIDADE_POSTGRES && x?.pronto && x.uid === S.usuarioAtual()?.uid;
    // Depois de duas conferências em dias distintos, não dependa da resposta do Firestore.
    if (prioridade && estado === 'salvando' && !falhas) agendar(500);
    if (estado === 'sincronizado' || estado === 'erro' || estado === 'offline') {
      if (!relogio && !falhas) agendar(prioridade ? 500 : CALMA);
    }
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
    acordando: 'Aguardando o servidor do Tatame. Você pode continuar treinando.',
    invalido: 'O servidor não aceitou a cópia. Preserve os dados deste aparelho e exporte um backup.',
    esperando: 'O servidor do Tatame não respondeu. O app tenta de novo sozinho; seu progresso está salvo.',
    igual: `Cópia no servidor do Tatame: ${total}. Confere com este aparelho.${s.preferir ? ' PostgreSQL prioritário.' : ''} Verificação em ${(s.ms / 1000).toFixed(1)} s.`,
    diferente: `Cópia no servidor do Tatame: ${total}. Há diferenças no conteúdo. Confira o backup antes de trocar de aparelho.`,
    recusado: 'O servidor do Tatame recusou o login. Saia e entre de novo; seu progresso está salvo.',
  }[s.estado] ?? '';
}
