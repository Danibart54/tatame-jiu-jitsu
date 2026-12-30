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
    gravar({ verificada: null, versao: r.version, marca: enviado.marca, contou: { treinos: r.trainings, analises: r.attempts, daqui: enviado.daqui } });
  }

  // A contagem não detecta trocas de conteúdo. Releia a versão gravada, inclusive
  // ao atualizar clientes antigos, e faça nova prova de recuperação a cada dia.
  const agora = Date.now();
  const recente = (em) => em <= agora && agora - em < 86400000;
  const conferir = async (rota, versao, esperado) => {
    const r = await pedir(rota);
    return r.version === versao && !!r.body &&
      JSON.stringify(await desempacotar(r.body)) === JSON.stringify(esperado);
  };
  let integro = true;
  if (!recente(meu.verificadoEm) || meu.verificada !== meu.versao) {
    const local = obter(), antes = marca(JSON.stringify(local));
    integro = antes === meu.marca && await conferir('/me/state', meu.versao, local);
    if (integro) gravar({ verificada: meu.versao, verificadoEm: agora });
    else gravar({ verificada: null, versao: null });
  }
  const arquivos = {};
  for (const ano of new Set([...anos().map(String), ...la.archives.map((a) => String(a.year))])) {
    const caminho = `/me/state/archive/${ano}`, versao = la.archives.find((a) => String(a.year) === ano)?.version ?? 0, sabido = meu.arquivos?.[ano];
    let lista = (await arquivo(ano)) ?? [];
    if (versao && sabido?.versao === versao && recente(sabido.em) && sabido.marca === marca(JSON.stringify(lista))) {
      arquivos[ano] = lista.length;
      continue;
    }
    let dele = [];
    const trazer = async () => {
      const r = await pedir(caminho);
      dele = r.body ? await desempacotar(r.body) : [];
      const porId = new Map(dele.map(item => [item.id, item]));
      if (lista.some(item => porId.has(item.id) && JSON.stringify(item) !== JSON.stringify(porId.get(item.id)))) {
        // Nem uma resposta 409 deve sobrescrever uma análise arquivada divergente.
        throw Object.assign(Error('Conflito no arquivo anual'), { conflitoArquivo: true });
      }
      const junto = unirPorId(dele, lista);
      if (junto.length > lista.length) {
        if (guardarArquivo(ano, junto) === false) throw Error('Arquivo local indisponível');
        recebeu = true;
      }
      lista = junto;
      return r.version;
    };
    let v;
    try {
      v = versao > 0 ? await trazer() : 0;
      if (lista.length > dele.length) v = (await enviar(pedir, caminho, v, () => lista, trazer)).version;
    } catch (e) {
      if (!e.conflitoArquivo) throw e;
      integro = false;
      arquivos[ano] = dele.length;
      gravar({ arquivos: { ...meu.arquivos, [ano]: null } });
      continue;
    }
    arquivos[ano] = lista.length;
    const local = await arquivo(ano);
    if (!local?.length || !await conferir(caminho, v, local)) {
      integro = false;
      gravar({ arquivos: { ...meu.arquivos, [ano]: null } });
      continue;
    }
    gravar({ arquivos: { ...meu.arquivos, [ano]: { versao: v, marca: marca(JSON.stringify(local)), em: agora } } });
  }
  const { treinos, analises, daqui } = meu.contou;
  const conferido = integro && meu.marca === marca(JSON.stringify(obter())) && treinos === daqui[0] && analises === daqui[1];
  return { treinos, analises, arquivos, recebeu, conferido };
}
