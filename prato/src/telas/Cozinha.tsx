// Ajuda na vida real: o dia de cozinhar, o que dá para fazer com o que tem em casa e o que pedir comendo fora.
import { useState } from 'react';
import type { DiaSemana, RefeicaoId } from '../tipos.ts';
import * as E from '../nucleo/estado.ts';
import { cardapioDeHoje, diaDaSemana, metasDoDia } from '../nucleo/contexto.ts';
import { hoje } from '../../../public/js/nucleo/datas.js';
import { n0 } from '../nucleo/util.ts';
import { alimento } from '../regras/alimentos.ts';
import { DIAS, refeicoesDoDia, sugerir } from '../regras/cardapio.ts';
import { DESPENSA, ideiasDeCasa, type Ideia } from '../regras/emcasa.ts';
import { LUGARES, pedirEm } from '../regras/fora.ts';
import { planejarPreparo } from '../regras/preparo.ts';
import { temNele } from '../regras/refeicoes.ts';
import { abrirFolha, fecharFolha, toast, useRegistros } from '../pecas/loja.ts';
import { Icone, Segmento } from '../pecas/base.tsx';
import { incluirVarios, quantia, refeicaoAgora } from './Comida.tsx';

const curto = (nome: string) => nome.replace(/ (cozid|assad|refogad)[oa]$/, '');
const nomeCurto = (r: RefeicaoId) => E.nomeRefeicao(r).replace(/ da (manhã|tarde)/, '');
const peso = (g: number) => (g >= 1000 ? `${(g / 1000).toLocaleString('pt-BR')} kg` : `${n0(g)} g`);

function Preparo({ semana }: { semana: DiaSemana[] }) {
  const sessoes = planejarPreparo(semana), d = diaDaSemana(hoje()), [id, setId] = useState<string>(d >= 2 && d <= 3 ? 'quarta' : 'domingo'), s = sessoes.find((x) => x.id === id)!;
  return <><Segmento rotulo="Dia de cozinhar" opcoes={sessoes.map((x) => [x.id, x.quando] as [string, string])} valor={id} aoEscolher={setId} />
    <p className="mt-3">Uma ida ao fogão para almoço e jantar de <strong>{s.dias.toLowerCase()}</strong>. Salada e ovo ficam para a hora.</p>
    <h3 className="grupo-titulo">Faça</h3><ul className="lista-simples" data-panelas>{s.panelas.map((p) => <li key={p.alimentoId}><span>{p.cru?.nome ?? curto(p.nome)}</span><span className="meta">{p.cru ? `${peso(p.cru.gramas)} cru, rende ${peso(p.gramas)}` : `${peso(p.gramas)} pronto`}</span></li>)}</ul>
    <h3 className="grupo-titulo">Separe em potes</h3>{s.potes.map((p) => <details className="refeicao" key={p.dia + p.refeicao}><summary><span className="corpo"><span className="apoio">{p.dia}, {E.nomeRefeicao(p.refeicao).toLowerCase()}{p.congelar && <span className="em-volta">congelar</span>}</span><br />{p.nome}</span></summary><ul className="lista-simples">{p.itens.map((i) => <li key={i.chave}><span>{i.nome}</span><span className="meta">{quantia(i)}</span></li>)}</ul></details>)}
    <p className="apoio mt-3">Guarde em potes rasos, ainda no mesmo dia. Na geladeira, até 3 dias; o resto vai para o congelador. Esquente até sair fumaça do meio, e só a porção que vai comer. <a href="#/fontes" onClick={fecharFolha}>De onde vem</a></p></>;
}
export const folhaPreparo = (semana: DiaSemana[]) => abrirFolha('Dia de cozinhar', <Preparo semana={semana} />);

/** A ideia no tamanho que cabe hoje. Não mexe no cardápio da semana: o que tem em casa muda todo dia. */
function folhaIdeia({ modelo, refeicao, escolhas, falta }: Ideia) {
  const h = hoje(), dia = diaDaSemana(h), base = `${DIAS[dia][0]}.${refeicao}`, metas = metasDoDia(h), pf = E.obter().perfil;
  if (!metas) { toast('Preencha o perfil para eu calcular o tamanho.'); return; }
  const s = sugerir({ metas, comido: E.somar(E.comidasDoDia(h)), refeicao, dia, perfil: pf, trocas: { [`${base}.refeicao`]: modelo.id, ...Object.fromEntries(escolhas.map(([g, id]) => [`${base}.${g}`, id])) }, inteira: true }), t = E.somar(s.itens);
  abrirFolha(modelo.titulo, <><p>{modelo.como}</p>{falta && <p className="nutri">Falta só: {curto(falta).toLowerCase()}.</p>}<ul className="lista-simples">{s.itens.map((i) => <li key={i.alimentoId}><span>{i.nome}</span><span className="meta">{quantia(i)}</span></li>)}</ul><p className="apoio">{n0(t.kcal)} kcal e {n0(t.p)} g de proteína.</p>
    <button type="button" className="botao largo" data-comi-ideia onClick={() => { fecharFolha(); incluirVarios(s.itens.map((i) => ({ ...i, data: h, refeicao, origem: 'cardapio' })), `${s.nome} em ${E.nomeRefeicao(refeicao).toLowerCase()}.`); }}>Comi isto</button><button type="button" className="botao texto" onClick={() => folhaEmCasa(refeicao)}>Voltar às ideias</button></>);
}
const EM_CASA = 'casa';
function EmCasa({ inicial }: { inicial: RefeicaoId }) {
  useRegistros();
  const pf = E.obter().perfil, ids = refeicoesDoDia(pf.refeicoesDia), [refeicao, setRefeicao] = useState<RefeicaoId>(ids.includes(inicial) ? inicial : ids[0]), tenho = E.lista('compras').find((c) => c.id === EM_CASA)?.marcados ?? [];
  const pode = (id: string) => !pf.evitar.includes(id) && !temNele(id).some((x) => pf.evitar.includes(x)), ideias = ideiasDeCasa(tenho, refeicao, pf).slice(0, 6), prontas = ideias.filter((i) => !i.falta);
  return <><Segmento rotulo="Refeição" opcoes={ids.map((r) => [r, nomeCurto(r)] as [RefeicaoId, string])} valor={refeicao} aoEscolher={setRefeicao} />
    {tenho.length > 0 && <section aria-live="polite" data-ideias><h3 className="grupo-titulo">{prontas.length ? 'Dá para fazer' : ideias.length ? 'Quase dá' : 'Ainda não fecha'}</h3>{ideias.length ? <ul className="lista">{ideias.map((i) => <li key={i.modelo.id}><button type="button" className="item" data-ideia={i.modelo.id} onClick={() => folhaIdeia(i)}><span className="corpo"><span className="nome">{i.modelo.titulo}</span><br /><span className="meta">{i.falta ? `Falta só: ${curto(i.falta).toLowerCase()}` : i.modelo.como.split('. ')[0].replace(/\.$/, '') + '.'}</span></span><Icone n={i.falta ? 'compras' : 'seta'} /></button></li>)}</ul> : <p className="apoio">Marque mais algumas coisas: uma base, uma proteína e uma verdura ou fruta costumam bastar.</p>}</section>}
    <h3 className="grupo-titulo">O que tem em casa</h3><p className="apoio">Fica guardado para a próxima vez. Sal, alho, óleo e molho de tomate já contam.</p>
    {DESPENSA.map(([nome, l]) => { const vale = l.filter((id) => alimento(id) && pode(id)); return vale.length > 0 && <fieldset key={nome}><legend>{nome}</legend><div className="chips">{vale.map((id) => <button key={id} type="button" className="chip" data-tenho={id} aria-pressed={tenho.includes(id)} onClick={() => E.guardar('compras', { marcados: tenho.includes(id) ? tenho.filter((x) => x !== id) : [...tenho, id] }, EM_CASA)}>{id === 'u41' ? 'Ovos' : curto(alimento(id)!.n)}</button>)}</div></fieldset>; })}</>;
}
export const folhaEmCasa = (refeicao: RefeicaoId = refeicaoAgora()) => abrirFolha('O que tenho em casa', <EmCasa inicial={refeicao} />);

function Fora({ inicial }: { inicial: RefeicaoId }) {
  const pf = E.obter().perfil, ids = refeicoesDoDia(pf.refeicoesDia), [lugar, setLugar] = useState(''), [refeicao, setRefeicao] = useState<RefeicaoId>(inicial), h = hoje(), metas = metasDoDia(h), comido = E.somar(E.comidasDoDia(h)), depois = E.somar((cardapioDeHoje()?.refeicoes ?? []).filter((r) => r.id !== refeicao).flatMap((r) => r.itens));
  // O que sobra para esta refeição, contando que as outras do dia ainda vêm.
  const falta = metas ? { kcal: Math.max(0, metas.kcal - comido.kcal - depois.kcal), p: Math.max(0, metas.p - comido.p - depois.p) } : { kcal: 700, p: 35 }, l = LUGARES.find((x) => x.id === lugar), opcoes = l ? pedirEm(l.id, falta, pf.evitar) : [];
  return <><Segmento rotulo="Refeição" opcoes={(ids.includes(inicial) ? ids : [inicial, ...ids]).map((r) => [r, nomeCurto(r)] as [RefeicaoId, string])} valor={refeicao} aoEscolher={setRefeicao} /><p className="mt-3">{metas ? <>Cabem perto de <strong>{n0(falta.kcal)} kcal</strong> nesta refeição, deixando lugar para o resto do dia.</> : 'Sem o perfil, mostro os pedidos em ordem de proteína.'}</p>
    <fieldset><legend>Onde você vai?</legend><div className="chips">{LUGARES.map((x) => <button key={x.id} type="button" className="chip" data-lugar={x.id} aria-pressed={x.id === lugar} onClick={() => setLugar(x.id)}>{x.nome}</button>)}</div></fieldset>
    {l && <section aria-live="polite"><p className="nutri mt-3">{l.dica}</p>{opcoes.length ? opcoes.map((o) => <article className="proposta pedido" key={o.nome} data-pedido><h4>{o.nome}</h4><p className="apoio">{n0(o.kcal)} kcal e {n0(o.p)} g de proteína{!o.cabe && `, ${n0(o.kcal - falta.kcal)} a mais do que cabe`}</p><button type="button" className="botao secundario" onClick={() => { fecharFolha(); incluirVarios(o.itens.map((i) => ({ ...i, estimada: true, data: h, refeicao, origem: 'fora' })), `${o.nome} em ${E.nomeRefeicao(refeicao).toLowerCase()}.`); }}>Comi isto</button></article>) : <p className="vazio">Nenhum pedido daqui combina com o que você não come. Veja o cardápio do lugar e anote pela conversa.</p>}<p className="apoio">Porção comum de restaurante, sempre estimativa. Passou da conta? Anote e siga na próxima refeição.</p></section>}</>;
}
export const folhaFora = (refeicao: RefeicaoId = refeicaoAgora()) => abrirFolha('Comer fora', <Fora inicial={refeicao} />);

/** Os três atalhos, no Plano. */
export const Atalhos = ({ semana }: { semana: DiaSemana[] }) => <div className="atalhos-cozinha"><button type="button" data-preparo onClick={() => folhaPreparo(semana)}><Icone n="panela" />Dia de cozinhar</button><button type="button" data-em-casa onClick={() => folhaEmCasa()}><Icone n="casa" />Tenho em casa</button><button type="button" data-fora onClick={() => folhaFora()}><Icone n="talheres" />Comer fora</button></div>;
