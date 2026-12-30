// Leva o progresso inteiro para o PostgreSQL do Tatame e traz o que outro aparelho enviou (ADR 018).
// Sem tela e sem internet própria: quem chama entrega `pedir`, o progresso e onde lembrar o que já foi.
// O servidor numera cada versão. Quem envia sobre uma versão velha recebe 409, junta e tenta de novo: nada é gravado por cima.
import { desempacotar, empacotar } from './pacote.js';

/** Impressão curta de um texto, só para saber se mudou. */
export function marca(texto) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < texto.length; i++) { const c = texto.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  return `${texto.length}-${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`;
}
export const unirPorId = (a = [], b = []) => {
  const m = new Map();
  for (const x of [...a, ...b]) if (x?.id) m.set(x.id, x);
  return [...m.values()].sort((x, y) => (x.ts ?? 0) - (y.ts ?? 0));
};
const TENTATIVAS = 4;

/** Envia; se outro aparelho enviou antes, `juntar()` traz o dele, devolve a versão nova, e tenta de novo. */
async function enviar(pedir, caminho, base, montar, juntar) {
  for (let i = 0; ; i++) {
    try { return await pedir(caminho, { method: 'PUT', body: { base, body: await empacotar(montar()) } }); } catch (e) {
      if (e.status !== 409 || i >= TENTATIVAS) throw e;
      base = await juntar();
    }
  }
}

/**
 * Uma passada completa. Devolve { treinos, analises, arquivos, recebeu, conferido }.
 * `obter()` dá o progresso daqui; `receber(remoto)` junta e diz se algo mudou; `arquivo(ano)` dá o detalhe do ano ou null.
 * `lembrar.ler()` / `lembrar.gravar(x)` guardam { versao, marca, contou, arquivos } entre uma visita e outra.
 */
export async function espelhar({ pedir, obter, receber, anos = () => [], arquivo = async () => null, guardarArquivo = () => {}, lembrar }) {
  let meu = lembrar.ler() ?? {}, recebeu = false;
  const gravar = (x) => { meu = { ...meu, ...x }; lembrar.gravar(meu); };
  const la = await pedir('/me/state/version');

  const puxar = async () => {
    const r = await pedir('/me/state');
    if (r.body && receber(await desempacotar(r.body))) recebeu = true;
    return r.version;
  };
  // Outro aparelho enviou desde a última visita: traz antes de mandar.
  const base = la.version > 0 && la.version !== meu.versao ? await puxar() : la.version;
  let enviado = null;
  const atual = () => { const e = obter(); enviado = { marca: marca(JSON.stringify(e)), daqui: [e.treinos.length, e.analises.length] }; return e; };
  atual();
  if (base === 0 || base !== meu.versao || enviado.marca !== meu.marca) {
    const r = await enviar(pedir, '/me/state', base, atual, puxar);
    gravar({ versao: r.version, marca: enviado.marca, contou: { treinos: r.trainings, analises: r.attempts, daqui: enviado.daqui } });
  }

  // Anos encerrados: o detalhe vai uma vez por ano, e só de novo se crescer aqui ou lá.
  const arquivos = {};
  for (const ano of new Set([...anos(), ...la.archives.map((a) => String(a.year))])) {
    const caminho = `/me/state/archive/${ano}`, versao = la.archives.find((a) => String(a.year) === ano)?.version ?? 0, sabido = meu.arquivos?.[ano];
    let lista = (await arquivo(ano)) ?? [];
    if (sabido && sabido.versao === versao && lista.length <= sabido.n) { arquivos[ano] = sabido.n; continue; }
    let remotos = 0;
    const trazer = async () => {
      const r = await pedir(caminho), dele = r.body ? await desempacotar(r.body) : [], junto = unirPorId(dele, lista);
      if (junto.length > lista.length) guardarArquivo(ano, junto);
      remotos = dele.length; lista = junto;
      return r.version;
    };
    let v = versao > 0 ? await trazer() : 0;
    if (lista.length > remotos) v = (await enviar(pedir, caminho, v, () => lista, trazer)).version;
    if (lista.length) { arquivos[ano] = lista.length; gravar({ arquivos: { ...meu.arquivos, [ano]: { versao: v, n: lista.length } } }); }
  }
  const { treinos, analises, daqui } = meu.contou;
  return { treinos, analises, arquivos, recebeu, conferido: treinos === daqui[0] && analises === daqui[1] };
}
