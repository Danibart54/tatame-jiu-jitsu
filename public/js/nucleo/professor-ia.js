// Conversa com o Professor com IA. Só depois que o aluno liga, neste aparelho, e com login. O que vai está em regras/professor-ia.js.
import { PROFESSOR_URL } from './professor-config.js';
import { conferirResposta } from '../regras/professor-ia.js';
import * as S from './sincronizacao.js';

const CHAVE = 'tatame.professor-ia';
const endereco = () => (['localhost', '127.0.0.1'].includes(location.hostname) ? localStorage.getItem('tatame.professor.teste') ?? '' : PROFESSOR_URL);
export const existe = () => !!endereco();
export const ligada = () => { try { return localStorage.getItem(CHAVE) === '1'; } catch { return false; } };
export const definir = (v) => { try { v ? localStorage.setItem(CHAVE, '1') : localStorage.removeItem(CHAVE); } catch { /* sem armazenamento, vale só nesta tela */ } };

/** Resposta conferida, ou erro com o texto pronto para mostrar. Nunca tenta sozinha de novo: cada pedido gasta a cota do dia. */
export async function perguntar(pedido) {
  const cracha = await S.cracha();
  if (!cracha) throw Error('Entre com o Google em Ajustes para usar a IA.');
  if (!navigator.onLine) throw Error('Sem internet, vale a resposta das fichas.');
  let r;
  try { r = await fetch(`${endereco()}/perguntar`, { method: 'POST', credentials: 'omit', signal: AbortSignal.timeout(45000), headers: { Authorization: `Bearer ${cracha}`, 'Content-Type': 'application/json' }, body: JSON.stringify(pedido) }); } catch { throw Error('A IA não respondeu. Vale a resposta das fichas.'); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Error(typeof d.erro === 'string' ? d.erro.slice(0, 160) : 'A IA não respondeu. Vale a resposta das fichas.');
  const boa = conferirResposta(d, pedido);
  if (!boa) throw Error('A IA saiu das fichas, então descartei a resposta dela. Vale a de cima.');
  return boa;
}
