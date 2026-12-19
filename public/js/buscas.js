import { explorar } from './explorador.js';

// Só termos escolhidos pelo aluno. A fila não faz parte do progresso sincronizado.
export function termoValido(termo) {
  return typeof termo === 'string' && termo.trim().length >= 3 && termo.length <= 120
    && /^[\p{L}\p{M}\d ?!,'’-]+$/u.test(termo) && !/(?:\d[ -]*){7}|[\w-]{28}|https?|www\b/i.test(termo);
}

export function agruparPedidos(buscas) {
  if (!Array.isArray(buscas) || buscas.length > 51 ||
      buscas.some(b => !termoValido(b?.termo) || !Number.isSafeInteger(b.vezes) || b.vezes < 1 || b.vezes > 9999)) {
    throw new Error('Revise os termos. Use apenas nomes de técnicas ou situações, sem links ou dados pessoais.');
  }
  const { pedidos } = explorar([], buscas);
  if (pedidos.length > 50) throw new Error('A lista está cheia. Baixe seus pedidos e remova os já enviados.');
  return pedidos.map(({termo, vezes}) => ({termo, vezes: Math.min(vezes, 9999)}));
}

export function arquivoPedidos(buscas) {
  return JSON.stringify({ app: 'tatame', tipo: 'pedidos-pesquisa', versao: 1, pedidos: agruparPedidos(buscas) }, null, 2);
}

export function lerPedidos(texto) {
  const dados = JSON.parse(texto);
  if (dados?.app !== 'tatame' || dados.tipo !== 'pedidos-pesquisa' || dados.versao !== 1) {
    throw new Error('Use um arquivo de pedidos do Tatame.');
  }
  return agruparPedidos(dados.pedidos);
}
