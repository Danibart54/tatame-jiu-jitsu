// O dia em ordem: refeições, treino e estudo, com um toque para registrar cada um. Nada aqui é meta nova.
import * as E from '../../../prato/src/nucleo/estado.ts';
import { cardapioDeHoje, diaDaSemana, tipoDoDia } from '../../../prato/src/nucleo/contexto.ts';
import { n0 } from '../../../prato/src/nucleo/util.ts';
import { Icone } from '../../../prato/src/pecas/base.tsx';
import { toast } from '../../../prato/src/pecas/loja.ts';
import { HORA, horaCurta, horaDoDia } from '../../../prato/src/regras/agenda.ts';
import { refeicoesDoDia } from '../../../prato/src/regras/cardapio.ts';
import type { Dia, RefeicaoCardapio } from '../../../prato/src/tipos.ts';
import * as T from '../tatame.ts';
import { registrarTreino } from '../telas/Treino.tsx';

interface Passo { id: string; hora: number; fio: 'tatame' | 'prato'; rotulo: string; titulo: string; meta?: string; feito: boolean; fazer?: () => void; botao?: string; href?: string }
function comer(r: RefeicaoCardapio, h: Dia) {
  const nome = E.nomeRefeicao(r.id), ids = E.guardarVarios('comidas', r.itens.map(({ chave: _c, grupo: _g, opcoes: _o, ...i }) => ({ ...i, data: h, refeicao: r.id, origem: 'cardapio' })));
  if (ids.length) toast(`${nome} registrado.`, { texto: 'Desfazer', fazer: () => E.excluir('comidas', ids) });
}
export function LinhaDoDia({ h, recuperar }: { h: Dia; recuperar:boolean }) {
  const cardapio = cardapioDeHoje(), pf = E.obter().perfil;
  if (!cardapio) return null;
  const itens = E.comidasDoDia(h), agora = new Date().getHours() + new Date().getMinutes() / 60, treinos = T.treinosDoDia(h), meta = T.meta(), foco = T.foco(h);
  const passos: Passo[] = refeicoesDoDia(pf.refeicoesDia).map((id): Passo => {
    const l = itens.filter((i) => i.refeicao === id), r = cardapio.refeicoes.find((x) => x.id === id), nome = E.nomeRefeicao(id);
    return l.length ? { id, hora: HORA[id], fio: 'prato', rotulo: nome, titulo: l.map((i) => i.nome).join(', '), meta: `${n0(E.somar(l).kcal)} kcal`, feito: true }
      : r ? { id, hora: HORA[id], fio: 'prato', rotulo: `${nome}${r.treino ? `, ${r.treino} do treino` : ''}`, titulo: r.nome, meta: `${n0(E.somar(r.itens).kcal)} kcal`, feito: false, fazer: () => comer(r, h), botao: 'Comi isto' }
      : { id, hora: HORA[id], fio: 'prato', rotulo: nome, titulo: 'Sem registro', feito: false, href: '/prato/#/hoje', botao: 'Anotar' };
  });
  const ehTreino = tipoDoDia(h).tipo === 'treino';
  if (treinos.length || (ehTreino && !recuperar)) { const t = horaDoDia(pf, diaDaSemana(h)), min = treinos.reduce((s, x) => s + (Number(x.duracaoMin) || 0), 0); passos.push({ id: 'treino', hora: t ? +t.slice(0, 2) + +t.slice(3) / 60 : 18.5, fio: 'tatame', rotulo: `Treino${t ? ` às ${horaCurta(t)}` : ''}`, titulo: treinos.length ? `${min ? `${min} min` : 'Treino'} no tatame` : foco ? `Tente: ${foco.nome}` : 'Dia de tatame', feito: treinos.length > 0, fazer: () => registrarTreino(h), botao: 'Registrar' }); }
  passos.sort((a, b) => a.hora - b.hora);
  // O estudo cabe em qualquer hora: fica no fim, sem relógio.
  passos.push({ id: 'estudo', hora: 24, fio: 'tatame', rotulo: 'Estudo, a qualquer hora', titulo: meta.feitas >= meta.total ? 'Meta de análises cumprida' : `${meta.feitas} de ${meta.total} análises`, feito: meta.feitas >= meta.total, href: '/#/hoje', botao: 'Estudar' });
  const seguinte = passos.find((p) => !p.feito && p.hora >= agora - 1.5) ?? passos.find((p) => !p.feito), feitos = passos.filter((p) => p.feito).length;
  return <section className="cartao" aria-labelledby="t-linha"><div className="cartao-cabeca"><h3 id="t-linha">Seu dia</h3><span className="apoio">{feitos} de {passos.length}</span></div>
    <ol className="linha-dia">{passos.map((p) => <li key={p.id} data-passo={p.id} data-fio={p.fio} data-feito={p.feito ? '' : undefined} aria-current={p === seguinte ? 'step' : undefined}><i aria-hidden="true">{p.feito && <Icone n="check" />}</i><div><span className="apoio">{p.rotulo}{p.feito && <span className="visual-oculto">, feito</span>}</span><strong>{p.titulo}</strong>{p.meta && <span className="apoio"> {p.meta}</span>}
      {!p.feito && p === seguinte && (p.fazer ? <button type="button" className="botao" data-fazer={p.id} onClick={p.fazer}>{p.botao}</button> : <a className="botao" href={p.href}>{p.botao}</a>)}</div>
      {!p.feito && p !== seguinte && p.fazer && <button type="button" className="icone-botao" data-fazer={p.id} aria-label={`${p.botao}: ${p.rotulo}`} onClick={p.fazer}><Icone n="check" /></button>}</li>)}</ol></section>;
}
