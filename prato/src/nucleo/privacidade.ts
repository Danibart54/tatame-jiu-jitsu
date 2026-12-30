// O espaço fica fixo até recarregar, inclusive para callbacks assíncronos.
export const CONTA = 'prato.conta';
const DONO = 'prato.donoLegado';
function ler(chave:string) {
  try { return globalThis.localStorage?.getItem(chave) || ''; } catch { return ''; }
}
export const contaInicial = ler(CONTA);
const dono = ler(DONO) || contaInicial;
export function sufixo(uid:string, legado:string) {
  if (uid === legado) return '';
  return uid ? ':uid:' + encodeURIComponent(uid) : ':visitante';
}
const espaco = sufixo(contaInicial, dono);
export const chaveLocal = (nome:string) => nome + espaco;
export const contaValida = () => ler(CONTA) === contaInicial;
export function selecionarConta(uid:string, assumir:boolean) {
  if (!contaValida()) return false;
  const legado = dono || (assumir ? uid : '');
  if (legado) localStorage.setItem(DONO, legado);
  if (uid) localStorage.setItem(CONTA,uid);
  else localStorage.removeItem(CONTA);
  return uid === contaInicial && sufixo(uid,legado) === espaco;
}
