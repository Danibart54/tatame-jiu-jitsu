// Rever o plano: o que incomodou, o que tirar do cardápio e as propostas. Só muda o que a pessoa aceitar, e tudo tem desfazer.
import { useState } from 'react';
import type { Perfil, PontoRevisto } from '../tipos.ts';
import * as E from '../nucleo/estado.ts';
import * as IA from '../nucleo/ia.ts';
import { dataCurta, diferencaDias, hoje } from '../../../public/js/nucleo/datas.js';
import { n0 } from '../nucleo/util.ts';
import { gorduraAtual, planoAtual } from '../nucleo/contexto.ts';
import { alimento } from '../regras/alimentos.ts';
import { EVITAR, montarSemana, opcoes } from '../regras/cardapio.ts';
import { analisar } from '../regras/melhorar.ts';
import { montarPlano } from '../regras/plano.ts';
import { PONTOS, propor, type Proposta } from '../regras/rever.ts';
import { abrirFolha, fecharFolha, toast, useRegistros } from '../pecas/loja.ts';
import { Icone } from '../pecas/base.tsx';

/** De quanto para quanto vão as calorias, se mudarem. */
function efeito(mudar: Partial<Perfil>) {
  const h = hoje(), conta = (pf: Perfil) => { const p = montarPlano(pf, { peso: E.ultima('peso')?.peso ?? 0, gordura: gorduraAtual(), data: h }); return p && !p.impedido ? p.media.kcal : 0; };
  const antes = conta(E.obter().perfil), depois = conta({ ...E.obter().perfil, ...mudar });
  return Math.abs(depois - antes) >= 10 ? `De ${n0(antes)} para ${n0(depois)} kcal por dia.` : 'As calorias do dia continuam iguais.';
}
/** Tira ou devolve um alimento do cardápio. Ele continua valendo no diário. */
export function tirarDoCardapio(id: string) {
  const pf = E.obter().perfil, nome = alimento(id)?.n ?? 'O alimento', grupos = (['prato', 'manha', 'tarde', 'carbo', 'pao', 'feijao', 'legume', 'folha', 'fruta', 'lanchinho'] as const).filter((g) => opcoes(g, pf.evitar).some((o) => o[0] === id));
  if (grupos.some((g) => opcoes(g, pf.evitar).length <= 3)) { toast('Restam poucas opções deste tipo. Devolva alguma antes de tirar esta.'); return; }
  E.definirPerfil({ evitar: [...pf.evitar, id] });
  toast(`${nome} saiu do cardápio.`, { texto: 'Desfazer', fazer: () => devolver(id) });
}
const devolver = (id: string) => E.definirPerfil({ evitar: E.obter().perfil.evitar.filter((x) => x !== id) });

function Rever() {
  useRegistros();
  const [pontos, setPontos] = useState<PontoRevisto[]>([]), [texto, setTexto] = useState(''), [feitas, setFeitas] = useState<string[]>([]), [ideia, setIdeia] = useState(''), [pensando, setPensando] = useState(false);
  const e = E.obter(), pf = e.perfil, h = hoje(), p = planoAtual();
  // As propostas saem do plano de quando a folha abriu; senão, aceitar uma faria a seguinte aparecer no lugar.
  const [base] = useState(() => { const q = planoAtual(); if (!q || q.impedido) return null; const a = analisar(e, q, h); return { perfil: pf, plano: q, gasto: a.gasto, ritmo: a.ritmo }; });
  if (!p || p.impedido || !base) return null;
  const lista = propor(pontos, base), fora = pf.evitar.filter((x) => !EVITAR[x] && alimento(x));
  const daSemana = [...new Map(montarSemana(p, pf, e.cardapio.trocas).flatMap((d) => d.refeicoes.flatMap((r) => r.itens)).filter((i) => i.grupo !== 'gordura' && i.grupo !== 'extra').map((i) => [i.alimentoId, i.nome])).entries()];
  const aceitar = (x: Proposta) => {
    // Jeito é uma lista: soma ao que já foi aceito agora, em vez de trocar.
    const antes = E.obter().perfil, trocas = E.obter().cardapio.trocas, m: Partial<Perfil> = x.mudar!.jeito ? { jeito: [...antes.jeito.filter((j) => x.mudar!.jeito!.includes(j) || !base.perfil.jeito.includes(j)), ...x.mudar!.jeito.filter((j) => !antes.jeito.includes(j))] } : x.mudar!;
    const volta = Object.fromEntries(Object.keys(m).map((k) => [k, antes[k as keyof Perfil]])) as Partial<Perfil>;
    if (x.id === 'variar') E.limparTrocas();
    E.definirPerfil(m); setFeitas((l) => [...l, x.id]);
    toast('Plano atualizado.', { texto: 'Desfazer', fazer: () => { E.definirPerfil(volta); if (x.id === 'variar') for (const [k, v] of Object.entries(trocas)) E.trocarNoCardapio(k, v); setFeitas((l) => l.filter((y) => y !== x.id)); } });
  };
  const guardar = () => {
    if (!pontos.length && !texto.trim() && !feitas.length) { toast('Marque o que incomodou ou escreva o que quer melhorar.'); return; }
    E.guardar('revisoes', { data: h, pontos, texto: texto.trim(), mudancas: lista.filter((x) => feitas.includes(x.id)).map((x) => x.titulo) });
    fecharFolha(); toast('Revisão guardada. Olhe de novo em duas semanas.');
  };
  const pedirIdeia = async () => {
    setPensando(true); setIdeia('');
    try { setIdeia((await IA.perguntar(`Quero melhorar o meu plano alimentar. O que me incomoda: ${[...pontos.map((x) => PONTOS[x]), texto.trim()].filter(Boolean).join('; ')}. Dê até 3 ideias práticas, sem mudar as calorias do plano.`, { objetivo: pf.objetivo, refeicoesPorDia: pf.refeicoesDia, evita: pf.evitar.map((x) => EVITAR[x] ?? alimento(x)?.n ?? '').filter(Boolean), metas: { kcal: p.media.kcal, proteina: p.media.p } })).resposta); } catch (er) { toast((er as Error).message); } finally { setPensando(false); }
  };
  return <div className="rever">
    <fieldset><legend>O que não está bom?</legend><div className="chips">{(Object.keys(PONTOS) as PontoRevisto[]).map((k) => <button key={k} type="button" className="chip" data-ponto={k} aria-pressed={pontos.includes(k)} onClick={() => setPontos((l) => (l.includes(k) ? l.filter((x) => x !== k) : [...l, k]))}>{PONTOS[k]}</button>)}</div></fieldset>
    {lista.length > 0 && <section className="propostas" aria-live="polite"><h3>O que dá para mudar</h3>{lista.map((x) => <article className="proposta" key={x.id} data-proposta={x.id}><h4>{x.titulo}</h4><p>{x.motivo}</p>{x.mudar && !feitas.includes(x.id) && <p className="apoio">{efeito(x.mudar)}</p>}{x.mudar ? feitas.includes(x.id) ? <p className="feito"><Icone n="check" /> Mudou no plano</p> : <button type="button" className="botao secundario" onClick={() => aceitar(x)}>Usar isto</button> : <a className="botao texto" href={x.href} onClick={() => fecharFolha()}>Ir para lá</a>}</article>)}</section>}
    <details><summary>Tirar uma comida do cardápio</summary><p className="apoio">Toque no que você não quer mais. Outra entra no lugar, e você ainda pode anotar esta no diário.</p><div className="chips">{daSemana.map(([id, nome]) => <button key={id} type="button" className="chip" data-tirar={id} aria-label={`Tirar ${nome}`} onClick={() => tirarDoCardapio(id)}>{nome} <Icone n="x" /></button>)}</div>
      {fora.length > 0 && <><p className="mt-3"><strong>Fora do cardápio</strong></p><div className="chips">{fora.map((id) => <button key={id} type="button" className="chip" data-devolver={id} aria-label={`Devolver ${alimento(id)!.n}`} onClick={() => devolver(id)}>{alimento(id)!.n} <Icone n="mais" /></button>)}</div></>}</details>
    <label className="campo" htmlFor="melhorar">Outra coisa para melhorar</label><textarea id="melhorar" rows={3} maxLength={400} value={texto} onChange={(ev) => setTexto(ev.target.value)} placeholder="Ex.: não consigo comer carne no café" />
    {(pontos.length > 0 || texto.trim()) && <button type="button" className="botao texto" data-ideia disabled={pensando} onClick={pedirIdeia}>{pensando ? 'Pensando…' : 'Pedir ideias à IA'}</button>}
    {ideia && <div className="nutri"><p>{ideia}</p><p className="apoio sem-margem">Resposta da IA. Pode ter erro, e ela não muda o plano.</p></div>}
    <button type="button" className="botao largo mt-3" data-guardar-revisao onClick={guardar}>Guardar revisão</button></div>;
}
export const folhaRever = () => abrirFolha('Rever o plano', <Rever />);

/** A entrada no Plano: a última revisão e, depois de duas semanas, o convite para olhar de novo. */
export function EntradaRever() {
  const u = E.lista('revisoes').sort((a, b) => (a.data === b.data ? (a.editadoEm < b.editadoEm ? 1 : -1) : a.data < b.data ? 1 : -1))[0], dias = u ? diferencaDias(u.data, hoje()) : 0;
  return <section className="cartao" aria-labelledby="t-rever"><h3 id="t-rever">{u && dias >= 14 ? 'Melhorou desde a última revisão?' : 'O plano está bom para você?'}</h3>
    <p className="apoio">{u ? `Em ${dataCurta(u.data)} você marcou: ${[...u.pontos.map((x) => PONTOS[x].toLowerCase()), u.texto && `“${u.texto}”`].filter(Boolean).join(', ') || 'nada'}.${u.mudancas.length ? ` Mudou: ${u.mudancas.join('; ')}.` : ''}` : 'Diga o que não gostou ou quer melhorar, e o plano se ajusta sem perder as metas.'}</p>
    <button type="button" className="botao secundario" data-rever onClick={folhaRever}>Rever o plano</button></section>;
}
