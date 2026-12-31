// Camada de armazenamento. Hoje: localStorage no próprio navegador.
// O estado do aluno vai numa chave só (carregar/salvar). O resto fica em chaves próprias,
// só deste aparelho e fora do que sincroniza: cópias de segurança, o detalhe das análises
// de anos encerrados (arquivo anual) e o registro de erros.
// Para trocar de armazenamento, basta criar outro adaptador com a mesma interface.

const CHAVE = 'tatame.progresso.v1';
const CHAVE_ARQUIVO = 'tatame.arquivo';                 // ano → [análises] (detalhe dos anos encerrados)
export const CHAVE_ARQUIVO_PENDENTE = 'tatame.arquivo.pendente'; // ano → true (falta enviar à nuvem)
const CHAVE_ERROS = 'tatame.erros';
export const MAX_ERROS = 30;

// ---------- registro de erros (item 23) ----------
// Guarda os últimos 30 erros só neste aparelho. Nada é enviado a servidor.
// Só mensagem, pilha, onde e a tela: nunca o estado (pode ter notas pessoais).
export function errosRegistrados() {
  try {
    const l = JSON.parse(localStorage.getItem(CHAVE_ERROS) ?? '[]');
    return Array.isArray(l) ? l : [];
  } catch {
    return [];
  }
}

export const ocultarDados = valor => String(valor)
  .replace(/(?:https?|postgres(?:ql)?):\/\/[^\s]+/gi, '[endereço]')
  .replace(/[^\s@]+@[^\s@]+/g, '[e-mail]')
  .replace(/(?:bearer\s+|(?:senha|token|password|api[_-]?key)\s*[:=]\s*)[^\s,]+|[a-z0-9_-]{32,}/gi, '[privado]');

export function registrarErro(erro, onde = '') {
  try {
    const e = erro instanceof Error ? erro : null;
    const msg = ocultarDados(e?.message ?? erro?.message ?? erro ?? 'erro sem mensagem').slice(0, 300);
    const pilha = ocultarDados(e?.stack ?? '').split('\n').slice(0, 6).join('\n').slice(0, 1200);
    const tela = typeof location !== 'undefined' ? location.hash.match(/^#\/[a-z-]+/)?.[0] ?? '' : '';
    const item = { em: new Date().toISOString(), onde: ocultarDados(onde).slice(0, 40), msg, ...(pilha ? { pilha } : {}), ...(e?.code ? { codigo: String(e.code) } : {}), ...(tela ? { tela } : {}) };
    const anteriores = errosRegistrados();
    const ultimo = anteriores.at(-1);
    // O mesmo erro repetido em seguida (ex.: a cada tentativa de sincronizar) vira um item só, com contador.
    if (ultimo && ultimo.msg === item.msg && ultimo.onde === item.onde) {
      anteriores[anteriores.length - 1] = { ...item, vezes: (ultimo.vezes ?? 1) + 1, primeiroEm: ultimo.primeiroEm ?? ultimo.em };
      localStorage.setItem(CHAVE_ERROS, JSON.stringify(anteriores));
      return;
    }
    const lista = [...anteriores, item].slice(-MAX_ERROS);
    localStorage.setItem(CHAVE_ERROS, JSON.stringify(lista));
  } catch {
    // Sem espaço ou sem localStorage: não há onde guardar; não pode virar outro erro.
  }
}

export function limparErros() {
  try { localStorage.removeItem(CHAVE_ERROS); } catch (e) { registrarErro(e, 'limpar-erros'); }
}

// ---------- chaves locais (fora da sincronização) ----------
export function lerLocal(chave) {
  try {
    const bruto = localStorage.getItem(chave);
    return bruto ? JSON.parse(bruto) : null;
  } catch (e) {
    registrarErro(e, `ler ${chave}`);
    return null;
  }
}
/** Grava JSON numa chave própria. Devolve false se não coube (o chamador decide o que fazer). */
export function gravarLocal(chave, valor) {
  try {
    if (valor == null) localStorage.removeItem(chave);
    else localStorage.setItem(chave, JSON.stringify(valor));
    return true;
  } catch (e) {
    registrarErro(e, `gravar ${chave}`);
    return false;
  }
}

// ---------- arquivo anual (detalhe das análises de anos encerrados) ----------
const unirPorId = (a = [], b = []) => {
  const m = new Map();
  for (const x of [...a, ...b]) if (x?.id) m.set(x.id, x);
  return [...m.values()].sort((x, y) => (x.ts ?? 0) - (y.ts ?? 0));
};

export const carregarArquivo = () => lerLocal(CHAVE_ARQUIVO) ?? {};

/**
 * Junta análises ao arquivo deste aparelho (união pelo id; nunca apaga).
 * `enviar`: marca os anos para a sincronização mandar à nuvem. Devolve false se não coube.
 */
export function guardarArquivo(detalhes, { enviar = true } = {}) {
  const atual = carregarArquivo();
  for (const [ano, lista] of Object.entries(detalhes ?? {})) atual[ano] = unirPorId(atual[ano], lista);
  if (!gravarLocal(CHAVE_ARQUIVO, atual)) return false;
  if (enviar) {
    const pend = lerLocal(CHAVE_ARQUIVO_PENDENTE) ?? {};
    for (const ano of Object.keys(detalhes ?? {})) pend[ano] = true;
    gravarLocal(CHAVE_ARQUIVO_PENDENTE, pend);
  }
  return true;
}

export const adaptadorLocal = {
  nome: 'local',
  carregar() {
    try {
      const bruto = localStorage.getItem(CHAVE);
      return bruto ? JSON.parse(bruto) : null;
    } catch (e) {
      registrarErro(e, 'carregar progresso');
      return null;
    }
  },
  salvar(estado) {
    try {
      localStorage.setItem(CHAVE, JSON.stringify(estado));
      return true;
    } catch (e) {
      registrarErro(e, 'salvar progresso');
      return false;
    }
  },
  lerLocal,
  gravarLocal,
  carregarArquivo,
  guardarArquivo,
};

export function criarArmazenamento() {
  // Pede ao navegador para não apagar os dados sob pressão de espaço.
  navigator.storage?.persist?.().catch((e) => registrarErro(e, 'storage.persist'));
  return adaptadorLocal;
}
