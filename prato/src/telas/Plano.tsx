import {refeicoesDaAula} from '../regras/orcamento.ts';
import {horaDoDia} from '../regras/agenda.ts';
import {Orcamento} from '../pecas/Orcamento.tsx';
// Plano: as metas, o cardápio da semana, a lista de compras, a conta aberta e as fontes.
import { useState, type ReactNode } from 'react';
import type { DiaSemana, ItemCardapio, Metas, RefeicaoCardapio } from '../tipos.ts';
import * as E from '../nucleo/estado.ts';
import { hoje } from '../../../public/js/nucleo/datas.js';
import { n0, n1 } from '../nucleo/util.ts';
import { metasDoDia, diaDaSemana, planoAtual, semanaDoCardapio } from '../nucleo/contexto.ts';
import { equivalente, revisarTabela } from '../regras/nutricao.ts';
import { alimento, catalogoAtual } from '../regras/alimentos.ts';
import { montarSemana, DIAS, listaDeCompras, minhasRefeicoes, NOME_GRUPO, refeicoesPara } from '../regras/cardapio.ts';
import { OBJETIVOS, semanasAteMeta } from '../regras/plano.ts';
import { fonte, FONTES } from '../regras/fontes.ts';
import { abrirFolha, fecharFolha, toast, useRegistros } from '../pecas/loja.ts';
import { folhaAgenda } from '../pecas/Agenda.tsx';
import { diasDaSemana, horasEmTexto, listaDeDias } from '../regras/agenda.ts';
import { Aviso, Icone, Item, Redondo } from '../pecas/base.tsx';
import { incluirVarios, quantia, refeicaoAgora } from './Comida.tsx';
import { marqueiEmCasa } from '../regras/emcasa.ts';
import { Atalhos } from './Cozinha.tsx';
import { Aprendidos } from './Aprendido.tsx';
import { EntradaRever, tirarDoCardapio } from './Rever.tsx';
import { EmVolta } from './Hoje.tsx';

const F = ({ id }: { id: string }) => <a href="#/fontes">{fonte(id)!.tema.toLowerCase()}</a>;

/** Troca a refeição inteira: a lista já vem só com o que serve para aquela hora e para a pessoa. */
export const trocarRefeicao = (r: RefeicaoCardapio, evitar: string[], dia = DIAS[diaDaSemana(hoje())][0]) => abrirFolha(`Outra ideia para ${E.nomeRefeicao(r.id).toLowerCase()}`, <><p className="apoio">O tamanho se ajusta para o dia continuar fechando.</p>{minhasRefeicoes().length > 0 && <><h3 className="grupo-titulo">Suas</h3><ul className="lista">{minhasRefeicoes().map((m) => <li key={m.id}><Item nome={m.nome} meta={`${n0(E.somar(m.itens).kcal)} kcal e ${n0(E.somar(m.itens).p)} g de proteína por porção`} fim={<Icone n={m.id === r.modelo ? 'check' : 'seta'} />} data-modelo={m.id} aria-current={m.id === r.modelo ? 'true' : undefined} onClick={() => { fecharFolha(); E.trocarNoCardapio(`${dia}.${r.id}.refeicao`, m.id); }} /></li>)}</ul><h3 className="grupo-titulo">Do Prato</h3></>}<ul className="lista">{refeicoesPara(r.id, evitar).map((m) => <li key={m.id}><Item nome={m.titulo} meta={m.como.split('. ')[0].replace(/\.$/, '') + '.'} fim={<Icone n={m.id === r.modelo ? 'check' : 'seta'} />} data-modelo={m.id} aria-current={m.id === r.modelo ? 'true' : undefined} onClick={() => { fecharFolha(); E.trocarNoCardapio(`${dia}.${r.id}.refeicao`, m.id); }} /></li>)}</ul><p className="apoio mt-3">{minhasRefeicoes().length ? 'A troca vale para este dia da semana, toda semana.' : 'Quer usar um prato seu? Em Hoje, salve uma refeição pronta ou crie uma receita, e ela aparece aqui.'}</p></>);
function comparacao(i:ItemCardapio,id:string){
  const outra=equivalente(i.kcal,alimento(id)!);
  return outra ? n0(outra.gramas)+' g · '+n0(outra.kcal)+' kcal · '+n1(outra.p)+' g de proteína' : 'Sem equivalência direta';
}
const trocar = (i: ItemCardapio) => abrirFolha(`Trocar ${NOME_GRUPO[i.grupo].toLowerCase()}`, <><p className="apoio">A comparação usa as mesmas calorias. Ao trocar, o plano reajusta as porções do dia.</p><ul className="lista">{i.opcoes.map((id) => <li key={id}><Item nome={alimento(id)!.n} meta={comparacao(i,id)} fim={<Icone n={id === i.alimentoId ? 'check' : 'seta'} />} data-id={id} aria-current={id === i.alimentoId ? 'true' : undefined} onClick={() => { fecharFolha(); E.trocarNoCardapio(i.chave, id); }} /></li>)}</ul>{i.grupo !== 'gordura' && i.grupo !== 'extra' && <button type="button" className="botao texto" data-nao-quero onClick={() => { fecharFolha(); tirarDoCardapio(i.alimentoId); }}>Não quero mais {i.nome.toLowerCase()} no cardápio</button>}</>);
/** A lista guarda o que já está no carrinho. Seis dias depois do último toque, começa outra. */
const NO_CARRINHO = 'atual', SEIS_DIAS = 6 * 864e5;
function Compras({ semana }: { semana: DiaSemana[] }) {
  useRegistros();
  const emCasa = marqueiEmCasa(E.lista('compras').find((c) => c.id === 'casa')?.marcados ?? []), tudo = listaDeCompras(semana, E.lista('alimentos')), jaTem = tudo.flatMap((x) => x.itens.filter((i) => i.ids.some((id) => emCasa.has(id))));
  // O que já tem em casa sai da conta e da mensagem, mas fica à vista: pode ter pouco.
  const l = tudo.map((x) => ({ ...x, itens: x.itens.filter((i) => !jaTem.includes(i)) })).filter((x) => x.itens.length), todos = l.flatMap((x) => x.itens.map((i) => i.nome)), salvo = E.lista('compras').find((c) => c.id === NO_CARRINHO), pegos = salvo && Date.now() - Date.parse(salvo.editadoEm) < SEIS_DIAS ? salvo.marcados.filter((n) => todos.includes(n)) : [];
  const guardar = (marcados: string[]) => E.guardar('compras', { marcados }, NO_CARRINHO);
  const texto = l.map((x) => ({ ...x, itens: x.itens.filter((i) => !pegos.includes(i.nome)) })).filter((x) => x.itens.length).map((x) => `${x.secao}\n${x.itens.map((i) => `- ${i.nome}: ${i.texto}`).join('\n')}`).join('\n\n');
  const copiar = async () => { try { if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ text: texto }); else { await navigator.clipboard.writeText(texto); toast('Lista copiada.'); } } catch (e) { if ((e as Error).name !== 'AbortError') toast('Não consegui copiar.'); } };
  return <><Orcamento itens={tudo.flatMap(x=>x.itens)} casa={jaTem}/><p className="apoio">Uma pessoa, sete dias. Carnes e grãos já em peso cru.</p><div className="linha entre" role="status"><strong data-carrinho>{pegos.length} de {todos.length} no carrinho</strong>{pegos.length > 0 && <button type="button" className="botao texto" data-limpar-lista onClick={() => { guardar([]); toast('Lista nova.', { texto: 'Desfazer', fazer: () => guardar(pegos) }); }}>Desmarcar tudo</button>}</div>
    {l.map((x) => <section key={x.secao}><h3 className="grupo-titulo">{x.secao}</h3><ul className="compras">{x.itens.map((i) => <li key={i.nome}><label><input type="checkbox" checked={pegos.includes(i.nome)} onChange={(e) => guardar(e.target.checked ? [...pegos, i.nome] : pegos.filter((n) => n !== i.nome))} /><span>{i.nome}</span><span className="meta">{i.texto}</span></label></li>)}</ul></section>)}
    {jaTem.length > 0 && <details className="cartao ja-tem" data-ja-tem><summary>Já tem em casa<span className="apoio">{jaTem.length}</span></summary><p className="apoio">Confira se dá para a semana.</p><ul className="lista-simples">{jaTem.map((i) => <li key={i.nome}><span>{i.nome}</span><span className="meta">precisa de {i.texto}</span></li>)}</ul></details>}
    {pegos.length < todos.length && <button type="button" className="botao largo mt-3" onClick={copiar}>{pegos.length ? 'Mandar o que falta' : 'Mandar a lista'}</button>}</>;
}
const compras = (semana: DiaSemana[]) => abrirFolha('Compras da semana', <Compras semana={semana} />);

export default function Plano({ param }: { param?: string }) {
  const [simular,mostrar] = useState(false);
  const p = planoAtual(), pf = E.obter().perfil, peso = E.ultima('peso')?.peso;
  if (!p || p.impedido) return <><h2 className="titulo-tela" tabIndex={-1}>Plano</h2><section className="cartao painel-plano"><h3>{p ? 'Este plano precisa de um profissional' : 'Falta o seu perfil'}</h3>{p ? <>{p.impedido.map((x) => <p key={x}>{x}</p>)}<p>O Prato continua anotando comida, água, peso e fotos. Leve esses registros para a consulta.</p></> : <p>O cardápio sai da sua altura, peso, idade, rotina e objetivo.</p>}<a className="botao" href="#/perfil">Abrir perfil</a></section></>;
  const pedido = DIAS.findIndex(([id]) => id === param), d = pedido >= 0 ? pedido : diaDaSemana(hoje()), semana = semanaDoCardapio(), s = semana[d], sem = semanasAteMeta(p, peso, pf.metaPeso);
  const tabela = catalogoAtual(), alertas = revisarTabela(tabela);
  const normal = s.treino ? p.treino : p.descanso;
  const meta = d===diaDaSemana(hoje()) ? metasDoDia(hoje()) ?? normal : normal;
  const outro = simular ? montarSemana(p,pf,E.obter().cardapio.trocas,{dia:d,treino:!s.treino,metas:s.treino?p.descanso:p.treino})[d] : null;
  // Abre só a refeição da hora: no celular, a lista inteira aberta dá sete telas de rolagem.
  const agora = refeicaoAgora(), aberta = s.refeicoes.some((r) => r.id === agora) ? agora : 'almoco', falta = s.falta.p > (s.treino ? p.treino : p.descanso).p * 0.12;
  const soma: [string, number][] = [['Corpo parado', p.estimado.repouso], ['Rotina do dia', p.estimado.semTreino - p.estimado.repouso], [`Treino: ${pf.treinosSemana} por semana`, p.estimado.media - p.estimado.semTreino], ...(p.medido ? [['Ajuste pelos seus registros', p.gasto - p.estimado.media] as [string, number]] : []), ...(p.mudanca ? [[p.mudanca < 0 ? 'Corte para perder gordura' : p.objetivo === 'ganhar' ? 'Sobra para ganhar músculo' : 'Arredondamento', p.mudanca] as [string, number]] : [])].filter(([, v]) => Math.abs(v as number) >= 6) as [string, number][];
  const Linha = ({ nome, m }: { nome: string; m: Metas }) => <tr><th scope="row">{nome}</th><td>{n0(m.kcal)}</td><td>{n0(m.p)} g</td><td>{n0(m.c)} g</td><td>{n0(m.g)} g</td></tr>;
  return <><h2 className="titulo-tela" tabIndex={-1}>Plano</h2><div className="colunas"><div>
    <section className="cartao painel-plano"><p className="rotulo">{OBJETIVOS[p.objetivo]}</p><h3 className="nome-plano">{n0(p.media.kcal)} <small>kcal por dia, em média</small></h3>
      <p>{p.porSemana < -0.05 ? `Ritmo esperado: perto de ${n1(-p.porSemana)} kg a menos por semana.` : p.porSemana > 0.05 ? `Ritmo esperado: perto de ${n1(p.porSemana)} kg a mais por semana.` : 'Seu peso deve ficar parecido.'}{sem && ` Faltam cerca de ${sem} semanas para ${n1(pf.metaPeso)} kg.`}</p>
      <div className="tabela-rolavel"><table className="tabela-metas"><thead><tr><th><span className="visual-oculto">Dia</span></th><th>kcal</th><th>Proteína</th><th>Carbo.</th><th>Gordura</th></tr></thead><tbody><Linha nome="Treino" m={p.treino} /><Linha nome="Descanso" m={p.descanso} /></tbody></table></div>
      <details className="auditoria-tabela"><summary>Conferência de {tabela.length} alimentos · {alertas.length} com aviso</summary>
        <p>Triagem por 100 g e por medida caseira. Fibras e arredondamentos podem explicar diferenças. Os valores originais foram preservados.</p>
        {alertas.map(a=><p key={a.id}><strong>{a.nome}</strong> · {a.avisos.join(' ')}</p>)}
      </details>
      <details className="conta-aberta"><summary>Como cheguei nisso</summary><p className="apoio">Calorias por dia, na média da semana.</p><dl className="soma">{soma.map(([nome, v], i) => <div key={nome}><dt>{nome}</dt><dd>{i ? `${v < 0 ? '−' : '+'} ${n0(Math.abs(v))}` : n0(v)}</dd></div>)}</dl><p className="apoio">{p.magra && peso ? `Contei ${n1(p.magra)} kg de massa magra e ${n1(peso - p.magra)} kg de gordura.` : 'Sem a gordura do corpo, contei só peso, altura e idade.'}{pf.treinosSemana > 0 && ` Cada treino de ${pf.minutosTreino} min gasta perto de ${n0(p.estimado.treino)} kcal; ${pf.treinosSemana === 1 ? 'o' : 'os'} ${pf.treinosSemana} da semana ${pf.treinosSemana === 1 ? 'foi dividido' : 'foram divididos'} pelos 7 dias.`} <a href="#/perfil">Mudar rotina, treino ou gordura</a></p></details></section>
    {p.avisos.map((a) => <Aviso key={a}>{a}</Aviso>)}{p.faltaFita && <a className="botao secundario largo" href="#/corpo">Medir cintura e pescoço</a>}
    <section className="cardapio"><div className="cartao-cabeca"><h3>Cardápio</h3><button type="button" className="botao texto" data-compras onClick={() => compras(semana)}><Icone n="compras" /> Lista de compras</button></div>
      <div className="chips rolavel" role="group" aria-label="Dia da semana">{semana.map((x, i) => <a key={x.id} className="chip" href={`#/plano/${x.id}`} aria-current={i === d ? 'true' : undefined}>{x.nome.slice(0, 3)}{x.treino && <><span className="ponto-treino" title="treino" /><span className="visual-oculto"> treino</span></>}</a>)}</div>
      <Atalhos semana={semana} />
      <p className="semana-treino"><span>{pf.diasTreino.length ? <>Treino: {listaDeDias(diasDaSemana(pf))}{horasEmTexto(pf) && `, ${horasEmTexto(pf)}`}.</> : 'Os dias de treino são uma suposição.'}</span><button type="button" className="botao texto" data-agenda-abrir onClick={folhaAgenda}>{pf.diasTreino.length ? 'Mudar' : 'Marcar os dias'}</button></p>
      <p className="apoio">{s.nome}, {s.treino ? 'dia de treino' : 'descanso'}: {n0(s.total.kcal)} kcal, {n0(s.total.p)} g de proteína e {n0(s.total.fibra)} g de fibra. Pesos de comida já pronta.</p>
      <details className="conta-aberta" data-previsao><summary>Comparar cardápio com a meta de {s.treino?'treino':'descanso'}</summary>
        <p>Previsão para {s.nome}. O consumo real aparece em Hoje.</p>
        {([['kcal','Energia'],['p','Proteína'],['c','Carboidratos'],['g','Gorduras']] as const).map(([k,nome])=>{
          const delta=Math.round(s.total[k]-meta[k]), u=k==='kcal'?' kcal':' g';
          return <p key={k}>{nome} · {n0(s.total[k])} de {n0(meta[k])}{u} ({delta>0?'+':''}{delta}{u})</p>;
        })}
        <button type="button" className="chip" aria-expanded={simular} onClick={()=>mostrar(!simular)}>{simular?'Fechar simulação':'Simular dia de '+(s.treino?'descanso':'treino')}</button>
        {outro && <div><p><b>{outro.treino?'Treino':'Descanso'}</b> · {n0(outro.total.kcal)} kcal · {n0(outro.total.p)} g de proteína</p>
          {outro.refeicoes.map(r=><p key={r.id}><strong>{E.nomeRefeicao(r.id)}</strong> · {r.itens.map(i=>n0(i.gramas)+' g de '+i.nome).join(', ')}</p>)}
          <p>Simulação com as metas padrão, sem ajuste de cardio. Sua agenda e seus registros continuam iguais.</p>
        </div>}
      </details>
      {s.treino && refeicoesDaAula(horaDoDia(pf,d),s.refeicoes).map(x=><p className="apoio" key={x.turno}><b>{x.turno==='antes'?'Antes':'Depois'} da aula das {x.hora}</b> · {x.nome} · {n0(x.kcal)} kcal e {n0(x.p)} g de proteína, já no plano.</p>)}
      <p className="apoio">Meta do cardápio · {n0(s.total.kcal+s.falta.kcal)} kcal · {s.falta.kcal === 0 ? 'na meta' : n0(Math.abs(s.falta.kcal))+' kcal '+(s.falta.kcal>0?'abaixo':'acima')}. O diário soma apenas o que você registrar.</p>
      {s.falta.kcal < -0.06*(s.total.kcal+s.falta.kcal) && <Aviso>As porções mínimas ultrapassam a meta. Experimente outra combinação.</Aviso>}
      {s.falta.kcal > (s.total.kcal+s.falta.kcal) * 0.06 && <Aviso>Faltam {n0(s.falta.kcal)} kcal neste dia: caberiam em porções grandes demais. {pf.refeicoesDia < 5 ? 'Aumente o número de refeições no perfil.' : 'Junte uma vitamina ou uma fruta com castanhas.'}</Aviso>}
      {falta && <Aviso>Com o que você não come, faltam {n0(s.falta.p)} g de proteína para a meta deste dia. {pf.refeicoesDia < 5 ? 'Aumente o número de refeições no perfil' : 'Repita a fonte de proteína no lanche'} ou inclua uma proteína em pó que sirva para você.</Aviso>}
      {s.refeicoes.map((r) => <details className="refeicao" key={s.id + r.id} open={r.id === aberta}><summary><span className="corpo"><span className="apoio">{E.nomeRefeicao(r.id)} <EmVolta r={r} /></span><br />{r.nome}</span><span className="apoio">{n0(E.somar(r.itens).kcal)} kcal</span></summary><p className="apoio">{r.como}</p><ul className="lista">{r.itens.map((i) => <li key={i.chave} className="linha sem-quebra item-plano"><span className="corpo"><span className="nome">{i.nome}</span><br /><span className="meta">{quantia(i)}</span></span>{i.opcoes.length > 0 && <Redondo icone="trocar" nome={`Trocar ${i.nome}`} data-trocar={i.chave} onClick={() => trocar(i)} />}</li>)}</ul><button type="button" className="botao texto" data-trocar-refeicao={r.id} onClick={() => trocarRefeicao(r, pf.evitar, s.id)}><Icone n="trocar" /> Trocar a refeição inteira</button><button type="button" className="botao secundario largo" data-comi={r.id} onClick={() => incluirVarios(r.itens.map((i) => ({ ...i, data: hoje(), refeicao: r.id, origem: 'cardapio' })), `${E.nomeRefeicao(r.id)} entrou em Hoje.`)}>Comi isto hoje</button></details>)}
      {Object.keys(E.obter().cardapio.trocas).length > 0 && <button type="button" className="botao texto" onClick={() => { E.limparTrocas(); toast('Cardápio original de volta.'); }}>Desfazer todas as trocas</button>}</section>
    <Aprendidos semana={semana} />
    <EntradaRever />
  </div><div>
    <details className="cartao"><summary>Como deixar fácil</summary><ul className="dicas"><li>Cozinhe duas vezes por semana, domingo e quarta: um tipo de carne ou frango, arroz e um legume.</li><li>Congele feijão em potes de uma concha.</li><li>Lave e seque as folhas de uma vez; guarde com papel-toalha.</li><li>Almoço e jantar são o mesmo prato montado com proteínas trocadas. Sobrou? Vira a próxima refeição.</li><li>Comeu fora do cardápio? Anote e siga na próxima refeição. Não pule nem compense.</li></ul></details>
    <details className="cartao"><summary>De onde saem os números</summary><ol className="conta">
      <li>Parado, seu corpo gasta cerca de <strong>{n0(p.estimado.repouso)} kcal</strong>{p.magra ? <>, pela sua massa magra de {n1(p.magra)} kg (<F id="cunningham" />)</> : <>, por peso, altura e idade (<F id="mifflin" />). Com a gordura medida, a conta passa a usar a massa magra</>}.</li>
      <li>Com a sua rotina, {n0(p.estimado.semTreino)}. Cada treino soma {n0(p.estimado.treino)} (<F id="compendio" />, <F id="careau" />). O total foi comparado com a <F id="dri" />. Média da semana: <strong>{n0(p.estimado.media)}</strong>.</li>{p.medido && <li>Você escolheu usar o gasto medido pelos seus registros: <strong>{n0(p.gasto)}</strong>.</li>}
      <li>{p.mudanca < 0 ? <>O objetivo tira {n0(-p.mudanca)} kcal por dia (<F id="garthe" />, <F id="murphy" />).</> : p.mudanca > 0 ? <>O objetivo soma {n0(p.mudanca)} kcal por dia (<F id="iraki" />).</> : 'O objetivo é manter: nada a tirar nem somar.'} O piso é {n0(p.piso)} (<F id="reds" />).</li>
      <li>Cardio não entra nesta média: ele aumenta a meta só no dia em que você registra (<F id="compendio" />). Se o objetivo é perder gordura, parte do gasto vira perda, até o corte seguro. A meta de minutos segue a <F id="oms-mov" />.</li>
      <li>Proteína: {p.media.p} g, {p.magra ? `ou ${n1(p.media.p / p.magra)} g por kg de massa magra` : `ou ${n1(p.media.p / (peso ?? 1))} g por kg`} (<F id="jager" />). Gordura: {p.media.g} g. O resto é carboidrato, com {n1(p.carboPorKg.treino)} g por kg no treino e {n1(p.carboPorKg.descanso)} no descanso (<F id="acsm" />).</li>
      <li>Fibra: pelo menos {p.fibra} g (<F id="oms" />). Bebida: {n1(p.agua.descanso / 1000)} L, e {n1(p.agua.treino / 1000)} no treino (<F id="agua" />).</li></ol>
      <p className="apoio">São estimativas para adulto saudável e não substituem consulta. Com 14 dias de registro, a Evolução compara a conta com o que aconteceu de verdade.</p><a className="botao texto" href="#/fontes">Ver as fontes</a></details>
  </div></div></>;
}
const Fora = ({ href, children }: { href: string; children: ReactNode }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
export const Fontes = () => <><a className="voltar" href="#/plano"><Icone n="voltar" /> Plano</a><h2 className="titulo-tela" tabIndex={-1}>De onde vem o plano</h2><p>Cada regra tem uma fonte, o que o app tirou dela e o que ela não garante.</p>
  <div className="entradas">{FONTES.map((f) => <article className="cartao" key={f.id}><p className="apoio sem-margem">{f.tema}</p><h3>{f.titulo}</h3><p>{f.usa}</p>{f.limite && <p className="apoio"><strong>Limite:</strong> {f.limite}</p>}<p className="apoio sem-margem"><Fora href={f.url}>{f.onde}</Fora></p></article>)}</div>
  <section className="cartao mt-4"><h3>Alimentos</h3><p>Valores da TACO, a tabela brasileira feita pela Unicamp (4ª edição, 2011), com medidas caseiras do IBGE. O que falta nela vem da tabela pública do governo dos Estados Unidos (USDA). Pratos como moqueca, x-salada e brigadeiro são calculados pelos ingredientes de uma receita comum: use como aproximação. Produtos com código de barras vêm do <Fora href="https://br.openfoodfacts.org">Open Food Facts</Fora>, sob licença ODbL.</p></section></>;
