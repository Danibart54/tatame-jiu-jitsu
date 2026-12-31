import {Integrar} from '../pecas/Integrar.tsx'
import {Quilo,Suplementos} from '../pecas/Rotina.tsx'
import {Nutricao} from '../pecas/Nutricao.tsx'
// Hoje: quanto falta, o que já entrou, água e o próximo passo.
import type { CSSProperties } from 'react';
import type { Dia, Melhora, Perfil, Porcao, RefeicaoCardapio } from '../tipos.ts';
import * as E from '../nucleo/estado.ts';
import { hoje, somarDias, dataLonga, dataCurta, deChave } from '../../../public/js/nucleo/datas.js';
import { n0, n1 } from '../nucleo/util.ts';
import { cardapioDeHoje, diaDaSemana, metaSalva, metasDoDia, planoAtual, tipoDoDia } from '../nucleo/contexto.ts';
import { horaDoCheckin } from '../regras/checkin.ts';
import { analisar } from '../regras/melhorar.ts';
import { conferirItem } from '../regras/nutricao.ts';
import { refeicoesDoDia } from '../regras/cardapio.ts';
import { emVolta, horaCurta, horaDoDia } from '../regras/agenda.ts';
import { folhaAgenda } from '../pecas/Agenda.tsx';
import { trocarRefeicao } from './Plano.tsx';
import { folhaEmCasa, folhaFora } from './Cozinha.tsx';
import { toast } from '../pecas/loja.ts';
import { confirmar, Icone, Item, Macro, MACROS, PratoDoDia, Redondo, Segmento, Trilho } from '../pecas/base.tsx';
import { editarComida, folhaBusca, folhaFoto, folhaPronta, incluirVarios, quantia, refeicaoAgora, valorDe } from './Comida.tsx';
import { falarDepois } from './Conversa.tsx';
import { CartaoCardio } from '../pecas/Cardio.tsx';

export const Ponto = ({ p }: { p: Melhora }) => <article className="ponto-melhora"><h4>{p.titulo}</h4><p>{p.motivo}</p><p className="acao"><Icone n="seta" /><span>{p.acao}</span></p>
  {p.usarGasto && <button type="button" className="botao secundario" onClick={async () => { if (await confirmar('Usar o gasto medido em você?', 'As metas são refeitas com este número. Só faça isso se anotou quase tudo o que comeu. Dá para voltar em Perfil.', 'Usar')) { E.definirPerfil({ gastoMedido: p.usarGasto }); toast('Metas refeitas.'); } }}>Usar {n0(p.usarGasto)} kcal de gasto</button>}
  {p.href && <a className="botao texto" href={p.href}>Fazer agora</a>}</article>;
export const ListaCurta = ({ itens }: { itens: Porcao[] }) => <ul className="lista-simples">{itens.map((i, k) => <li key={k}><span>{i.nome}</span><span className="meta">{quantia(i)}</span></li>)}</ul>;

/** A semana em sete pratinhos: cada borda enche com as calorias do dia. */
function Semana({ data, h, alvo }: { data: Dia; h: Dia; alvo: number }) {
  const fim = data > somarDias(h, -7) ? h : data;
  return <ol className="semana" aria-label="Últimos dias">{Array.from({ length: 7 }, (_, i) => somarDias(fim, i - 6)).map((d) => { const k = E.somar(E.comidasDoDia(d)).kcal; return <li key={d}><a href={`#/hoje/${d}`} aria-current={d === data ? 'date' : undefined} aria-label={`${dataLonga(d)}, ${n0(k)} kcal`}>{'DSTQQSS'[deChave(d).getDay()]}<span className="dia" style={{ '--f': Math.min(100, k / (metaSalva(d)?.kcal ?? alvo) * 100).toFixed(0) } as CSSProperties}>{+d.slice(-2)}</span></a></li>; })}</ol>;
}

/** O treino de hoje e as refeições em volta dele. */
export function FraseTreino({ pf }: { pf: Perfil }) {
  const hora = horaDoDia(pf, diaDaSemana(hoje())), v = emVolta(hora, refeicoesDoDia(pf.refeicoesDia)), nome = (id: string) => E.nomeRefeicao(id).toLowerCase();
  if (!v) return null;
  return <p className="apoio" data-treino-hora>Treino às {horaCurta(hora)}{v.antes && `, com ${nome(v.antes)} antes`}{v.depois && `${v.antes ? ' e' : ', com'} ${nome(v.depois)} depois`}.{v.longe && pf.refeicoesDia < 5 && ' São mais de 5 horas sem comer até lá: mais uma refeição no perfil ajuda.'}</p>;
}
export const EmVolta = ({ r }: { r: RefeicaoCardapio }) => (r.treino ? <span className="em-volta">{r.treino === 'antes' ? 'antes do treino' : 'depois do treino'}</span> : null);
/** Uma refeição do cardápio que ainda não foi comida: o prato, o tamanho e um toque para registrar. */
function Prevista({ r, dia, aberta, evitar }: { r: RefeicaoCardapio; dia: Dia; aberta: boolean; evitar: string[] }) {
  const s = E.somar(r.itens), nome = E.nomeRefeicao(r.id);
  return <details className="refeicao prevista" open={aberta} data-prevista={r.id}><summary><span className="corpo"><span className="apoio">{nome} <EmVolta r={r} /></span><br />{r.nome}</span><span className="apoio">{n0(s.kcal)} kcal</span></summary>
    <ListaCurta itens={r.itens} /><div className="linha acoes-refeicao"><button type="button" className="botao" data-comi={r.id} onClick={() => incluirVarios(r.itens.map(({ chave: _c, grupo: _g, opcoes: _o, ...i }) => ({ ...i, data: dia, refeicao: r.id, origem: 'cardapio' })), `${nome} registrado.`)}><Icone n="check" /> Comi isto</button><button type="button" className="botao texto" data-mais={r.id} onClick={() => folhaBusca({ data: dia, refeicao: r.id })}>Comi outra</button><button type="button" className="botao texto" data-trocar-refeicao={r.id} onClick={() => trocarRefeicao(r, evitar)}>Trocar</button></div></details>;
}

export default function Hoje({ param }: { param?: string }) {
  const h = hoje(), data = param && /^\d{4}-\d{2}-\d{2}$/.test(param) && param <= h ? param : h, ehHoje = data === h;
  const itens = E.comidasDoDia(data), t = E.somar(itens), plano = planoAtual(), metas = metasDoDia(data), tipo = tipoDoDia(data), agua = E.aguaDoDia(data), e = E.obter(), impedido = plano?.impedido, alvo = plano && !plano.impedido ? plano.media.kcal : 2000;
  const alertas = itens.flatMap(i=>{const aviso=conferirItem(i); return aviso ? [i.nome+' · '+aviso] : [];});
  const cardapio = ehHoje ? cardapioDeHoje() : null, agora = refeicaoAgora(), previstas = cardapio?.refeicoes ?? [], aberta = previstas.some((r) => r.id === agora) ? agora : previstas[0]?.id, noDia: string[] = metas ? refeicoesDoDia(e.perfil.refeicoesDia) : ['cafe', 'almoco', 'lanche2', 'jantar'];
  const leitura = ehHoje && plano && !impedido ? analisar(e, plano, h) : null, melhora = leitura?.pontos[0] ?? null;
  return <>
    <div className="cabeca-tela dia-nav"><div><h2 className="titulo-tela" tabIndex={-1}>{ehHoje ? 'Hoje' : dataCurta(data)}</h2><p className="data-hoje">{dataLonga(data)}</p></div><div className="linha"><Redondo icone="voltar" nome="Dia anterior" href={`#/hoje/${somarDias(data, -1)}`} />{!ehHoje && <Redondo icone="seta" nome="Dia seguinte" href={`#/hoje/${somarDias(data, 1)}`} />}</div></div>
    <Semana data={data} h={h} alvo={alvo} />
    <div className="colunas"><div>
      {metas ? <section className="cartao resumo-dia" aria-label="Metas do dia"><div className="mesa"><PratoDoDia tem={t} metas={metas} /></div><div className="macros">{MACROS.map(([k, n]) => <Macro key={k} k={k} nome={n} tem={t[k]} meta={metas[k]} />)}</div>
        <div className="tipo-dia"><p className="apoio">{n0(t.kcal)} de {n0(metas.kcal)} kcal, com {n0(t.fibra)} de {metas.fibra} g de fibra.{metas.cardio > 0 && ` A meta já inclui ${n0(metas.cardio)} kcal do cardio.`}</p>{!ehHoje && <p className="apoio">{metaSalva(data) ? `Meta guardada naquele dia · ${tipo.tipo} · ${metaSalva(data)?.peso} kg` : 'Meta estimada com o perfil atual.'}</p>}{!metaSalva(data) && <Segmento rotulo="Tipo do dia" dado="tipo" opcoes={[['treino', 'Dia de treino'], ['descanso', 'Descanso']]} valor={tipo.tipo} aoEscolher={(v) => E.guardar('dias', { tipo: v }, data)} />}{tipo.origem === 'tatame' && <p className="apoio">Treino registrado no Tatame.</p>}{ehHoje && tipo.tipo === 'treino' && <FraseTreino pf={e.perfil} />}</div></section>
        : <section className="cartao painel-plano"><h3>{impedido ? 'O app só registra' : 'Comece pelo seu perfil'}</h3>{impedido ? <>{impedido.map((x) => <p key={x}>{x}</p>)}<p className="apoio">Hoje: {n0(t.kcal)} kcal, {n0(t.p)} g de proteína. O diário, as fotos e o peso funcionam normalmente.</p></> : <p>Com altura, peso, idade e objetivo, o Prato calcula suas metas e monta o cardápio da semana. Leva um minuto.</p>}<a className="botao" href="#/perfil">{impedido ? 'Ver perfil' : 'Preencher perfil'}</a></section>}
      <Integrar/><Nutricao itens={itens}/>
      <Quilo data={data} key={data}/>{ehHoje&&<Suplementos/>}
      {ehHoje && plano && !impedido && <details className="cartao"><summary>Como está meu gasto energético?</summary><p>Plano · {n0(plano.gasto)} kcal/dia. {leitura?.gasto.kcal ? "Estimativa pelo histórico · "+n0(leitura?.gasto.kcal!)+" kcal/dia." : "Aguardando registros suficientes de alimentação e peso."} A meta só muda quando você aceita um ajuste.</p></details>}
      <form className="barra-chat" onSubmit={(ev) => { ev.preventDefault(); const v = valorDe(ev, 'falar').trim(); if (v) { falarDepois(v, data); location.hash = '#/conversa'; } }}><label className="visual-oculto" htmlFor="falar">O que você comeu?</label><input id="falar" type="text" autoComplete="off" enterKeyHint="send" placeholder="O que você comeu?" /><Redondo icone="camera" nome="Ler foto do prato" data-foto onClick={() => folhaFoto({ data })} /><button className="icone-botao enviar" aria-label="Enviar"><Icone n="enviar" /></button></form>
      {ehHoje && metas && !e.perfil.diasTreino.length && e.perfil.treinosSemana > 0 && <section className="cartao"><h3>Em que dias você treina?</h3><p>Hoje o app só supõe. Marque uma vez, e a comida aumenta no dia certo.</p><button type="button" className="botao secundario" data-agenda-abrir onClick={folhaAgenda}>Marcar os dias</button></section>}
      {E.REFEICOES.filter(([id]) => itens.some((i) => i.refeicao === id) || noDia.includes(id)).map(([id, nome]) => { const l = itens.filter((i) => i.refeicao === id), s = E.somar(l), p = l.length ? undefined : previstas.find((r) => r.id === id); return p ? <Prevista key={id} r={p} dia={h} aberta={id === aberta} evitar={e.perfil.evitar} /> : <section className="refeicao" key={id}><div className="refeicao-topo"><h3>{nome}{l.length > 0 && <span className="apoio">{n0(s.kcal)} kcal, {n0(s.p)} g de proteína</span>}</h3><Redondo icone="mais" nome={`Incluir em ${nome}`} data-mais={id} onClick={() => folhaBusca({ data, refeicao: id })} /></div>
        {l.length > 0 && <ul className="lista">{l.map((i) => <li key={i.id}><Item nome={i.nome} meta={quantia(i) + ' · ' + (i.origem === 'foto' || i.origem === 'ia' ? 'Estimativa por IA' : i.origem === 'fora' ? 'Comi fora, estimado' : i.estimada ? 'Porção estimada' : i.origem === 'cardapio' ? 'Porção do plano' : i.origem === 'pronta' ? 'Refeição salva' : i.origem === 'repetida' ? 'Igual a antes' : 'Quantidade informada')} fim={<span className="num kcal">{n0(i.kcal)}</span>} data-editar={i.id} onClick={() => editarComida(i.id)} /></li>)}</ul>}{l.length > 1 && <button type="button" className="botao texto pequeno" onClick={() => folhaPronta(l)}>Salvar como refeição pronta</button>}</section>; })}
      {cardapio && previstas.length > 0 && <p className="apoio" data-resto>{itens.length > 0 ? `Seguindo o que falta, o dia fica ${Math.abs(cardapio.diferenca) < 50 ? 'na meta' : `${n0(Math.abs(cardapio.diferenca))} kcal ${cardapio.diferenca > 0 ? 'abaixo' : 'acima'} da meta`}. Não pule refeição para compensar.` : 'Só entra no diário o que você confirmar.'} <a href="#/plano">Ver a semana</a></p>}
      {ehHoje && metas && <div className="linha fora-casa"><button type="button" className="botao texto" data-fora onClick={() => folhaFora()}>Vou comer fora</button><button type="button" className="botao texto" data-em-casa onClick={() => folhaEmCasa()}>O que tenho em casa</button></div>}
    </div><div>
      <section className="cartao agua"><div className="linha entre"><h3><Icone n="agua" /> Água</h3><p className="sem-margem"><strong>{n1(agua / 1000)}</strong>{metas && ` de ${n1(metas.agua / 1000)}`} L</p></div>{metas && <Trilho f={agua / metas.agua} />}<div className="linha mt-3"><button type="button" className="botao secundario" data-agua="250" onClick={() => E.beber(250, data)}>+ 250 ml</button><button type="button" className="botao secundario" onClick={() => E.beber(500, data)}>+ 500 ml</button>{agua > 0 && <button type="button" className="botao texto" onClick={() => E.beber(-250, data)}>− 250</button>}</div></section>
      <CartaoCardio data={data} />
      {alertas.length>0 && <details className="cartao"><summary>Conferir registros ({alertas.length})</summary>
        <p className="apoio">O diário mantém os valores originais. Toque no alimento para conferir.</p>
        <ul>{alertas.map((a,i)=><li key={i}>{a}</li>)}</ul></details>}
      {ehHoje && horaDoCheckin(E.medidas(), h) && <a className="entrada" href="#/checkin"><span className="marca-ic"><Icone n="corpo" /></span><span><strong>Hora do check-in</strong><span className="desc">Medidas e fotos em uns três minutos.</span></span><Icone n="seta" /></a>}
      {melhora && <section className="cartao"><h3>O que melhorar</h3><Ponto p={melhora} /><a className="botao texto" href="#/evolucao">Ver tudo</a></section>}
      <a className="entrada" href="../#/hoje"><span className="marca-ic"><Icone n="pessoa" /></span><span><strong>Tatame</strong><span className="desc">Seus treinos e estudos de jiu-jitsu.</span></span><Icone n="seta" /></a>
    </div></div></>;
}
