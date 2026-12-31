import * as E from '../../../prato/src/nucleo/estado.ts';
import { gorduraAtual, planoAtual } from '../../../prato/src/nucleo/contexto.ts';
import { folhaAgenda } from '../../../prato/src/pecas/Agenda.tsx';
import { Redondo } from '../../../prato/src/pecas/base.tsx';
import { toast } from '../../../prato/src/pecas/loja.ts';
import { hoje } from '../../../public/js/nucleo/datas.js';
import { passosQueFaltam } from '../regras/passos.ts';
import * as T from '../tatame.ts';
import { registrarTreino } from '../telas/Treino.tsx';

/** Guardado junto das outras listas de marcar do Prato, para valer nos outros aparelhos também. */
const ID = 'passos', marcados = () => E.lista('compras').find((c) => c.id === ID)?.marcados ?? [];
export const marcarPasso = (id: string) => E.guardar('compras', { marcados: [...new Set([...marcados(), id])] }, ID);
const guardado = (k: string) => { try { return !!localStorage.getItem(k); } catch { return false; } };

export function PrimeirosPassos() {
  const h = hoje(), p = planoAtual(), l = passosQueFaltam({ conta: !!T.conta() || guardado('tatame.conta'), perfil: !!p, fita: !!(p && p.impedido) || gorduraAtual() != null, dias: E.obter().perfil.diasTreino.length > 0, treino: T.treinos().length > 0, comida: E.lista('comidas').length > 0, avisos: guardado('tatame.lembrete'), dispensados: marcados() });
  if (!l.length) return null;
  const fazer: Record<string, () => void> = { conta: () => { T.entrar().catch((e) => toast((e as Error).message)); }, dias: folhaAgenda, treino: () => registrarTreino(h) };
  return <section className="cartao" aria-labelledby="t-passos" data-passos={l.length}><div className="cartao-cabeca"><h3 id="t-passos">Para deixar pronto</h3><span className="apoio">{l.length === 1 ? 'falta 1' : `faltam ${l.length}`}</span></div>
    <ul className="passos-lista">{l.slice(0, 3).map((x) => { const miolo = <><strong>{x.titulo}</strong><span className="apoio">{x.texto}</span></>; return <li key={x.id} data-passo-falta={x.id}>{x.href ? <a href={x.href}>{miolo}</a> : <button type="button" onClick={fazer[x.id]}>{miolo}</button>}<Redondo icone="x" nome={`Não preciso: ${x.titulo}`} onClick={() => { const antes = marcados(); marcarPasso(x.id); toast('Tirei da lista.', { texto: 'Desfazer', fazer: () => E.guardar('compras', { marcados: antes }, ID) }); }} /></li>; })}</ul></section>;
}
