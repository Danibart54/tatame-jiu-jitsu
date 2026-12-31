import { useState, useSyncExternalStore, type FormEvent } from 'react';
import * as E from '../../../prato/src/nucleo/estado.ts';
import { diaDaSemana, metasDoDia, planoAtual, tipoDoDia } from '../../../prato/src/nucleo/contexto.ts';
import { n0, n1 } from '../../../prato/src/nucleo/util.ts';
import { Icone, MACROS, Redondo, Segmento, Trilho } from '../../../prato/src/pecas/base.tsx';
import { CartaoCardio } from '../../../prato/src/pecas/Cardio.tsx';
import { toast } from '../../../prato/src/pecas/loja.ts';
import { folhaAgenda } from '../../../prato/src/pecas/Agenda.tsx';
import { diasDaSemana, horaCurta, horaDoDia, NOME_DIA } from '../../../prato/src/regras/agenda.ts';
import type { Dia } from '../../../prato/src/tipos.ts';
import { dataLonga, diferencaDias, hoje, inicioSemana, somarDias } from '../../../public/js/nucleo/datas.js';
import { PERGUNTAS_CORPO, leituraDoCorpo } from '../../../public/js/regras/alem.js';
import { anotar, dias as juntarOsDias, ligacoes } from '../dados.ts';
import { AmostraFio, Tranca, resumoDoDia } from '../pecas/Tranca.tsx';
import { trancados } from '../regras/dias.ts';
import type { Ligacao } from '../regras/ligacoes.ts';
import { horaDeFechar } from '../regras/fechamento.ts';
import { faltaPouco } from '../regras/reta.ts';
import * as T from '../tatame.ts';
import { registrarTreino } from './Treino.tsx';
import { LinhaDoDia } from '../pecas/LinhaDoDia.tsx';
import { PrimeirosPassos } from '../pecas/PrimeirosPassos.tsx';
import { BotaoFalar } from '../../../prato/src/pecas/Voz.tsx';

const LARGO = matchMedia('(min-width: 600px)');
const useLargo = () => useSyncExternalStore((f) => { LARGO.addEventListener('change', f); return () => LARGO.removeEventListener('change', f); }, () => LARGO.matches);
const plural = (n: number, um: string, muitos: string) => `${n0(n)} ${n === 1 ? um : muitos}`;
const duracao = (min: number) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, '0') : ''}`);
const FORCA: Record<string, string> = { leve: 'leve', media: 'médio', forte: 'forte' };

function CartaoTatame({ dia, agora }: { dia: Dia; agora: boolean }) {
  const treinos = T.treinosDoDia(dia), min = treinos.reduce((s, t) => s + (Number(t.duracaoMin) || 0), 0), m = T.meta(), s = T.sequencia(), foco = agora ? T.foco(dia) : null, exame = agora ? T.exame() : null, n = agora ? m.feitas : T.analisesDoDia(dia);
  return <section className="cartao lado-tatame" aria-labelledby="t-tatame">
    <div className="cartao-cabeca"><h3 id="t-tatame"><AmostraFio fio="tatame" />Tatame</h3>{agora && s.atual > 0 && <span className="apoio">{plural(s.atual, 'dia seguido', 'dias seguidos')}</span>}</div>
    {treinos.length ? <><p className="num">{min ? duracao(min) : plural(treinos.length, 'treino', 'treinos')} <span className="de">de treino{treinos.length === 1 && FORCA[treinos[0].intensidade ?? ''] ? ` ${FORCA[treinos[0].intensidade!]}` : ''}</span></p><button type="button" className="botao texto" data-treino onClick={() => registrarTreino(dia)}>Registrar outro</button></>
      : <><p className="num vago">Sem treino <span className="de">{agora ? 'até agora' : 'neste dia'}</span></p><button type="button" className="botao" data-treino onClick={() => registrarTreino(dia)}><Icone n="mais" />Registrar treino</button></>}
    <div className="medidor"><div className="linha entre"><span>Análises</span><span><strong>{n}</strong>{agora && ` de ${m.total}`}</span></div>{agora && <Trilho f={m.feitas / m.total} />}</div>
    {foco && <a className="atalho" href={`/#/tecnica/${foco.id}`}><span><strong>{foco.nome}</strong><span className="apoio">{foco.motivo}</span></span><Icone n="seta" /></a>}
    {exame && <p className="apoio">{exame.data === dia ? 'O exame é hoje.' : `Exame em ${plural(diferencaDias(dia, exame.data), 'dia', 'dias')}.`} {(() => { const p = T.prontidao(); return `${p.obrigatorias.length - p.faltam.length} de ${p.obrigatorias.length} obrigatórias dominadas.`; })()}</p>}
  </section>;
}

function Anotar() {
  const [texto, setTexto] = useState('');
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    if (!texto.trim()) return;
    const r = anotar(texto);
    toast(r.texto, r.href ? { texto: 'Abrir o Prato', fazer: () => { location.href = r.href!; } } : r.desfazer && { texto: 'Desfazer', fazer: r.desfazer });
    setTexto('');
  };
  return <form className="barra-anotar" onSubmit={enviar}><input id="comi" type="text" autoComplete="off" enterKeyHint="send" aria-label="Conte o que você fez ou comeu" placeholder="Ex.: treinei 90 min, dormi bem" value={texto} onChange={(e) => setTexto(e.target.value)} /><BotaoFalar aoOuvir={setTexto} /><button className="icone-botao enviar" aria-label="Anotar"><Icone n="enviar" /></button></form>;
}
function CartaoPrato({ dia, agora }: { dia: Dia; agora: boolean }) {
  const itens = E.comidasDoDia(dia), tem = E.somar(itens), metas = metasDoDia(dia), plano = planoAtual(), agua = E.aguaDoDia(dia);
  return <section className="cartao lado-prato" aria-labelledby="t-prato">
    <div className="cartao-cabeca"><h3 id="t-prato"><AmostraFio fio="prato" />Prato</h3>{metas && <span className="apoio">{tipoDoDia(dia).tipo === 'treino' ? 'metas de treino' : 'metas de descanso'}</span>}</div>
    <p className={itens.length ? 'num' : 'num vago'}>{itens.length ? n0(tem.kcal) : 'Nada anotado'} <span className="de">{metas ? `de ${n0(metas.kcal)} kcal` : itens.length ? 'kcal' : agora ? 'ainda' : 'neste dia'}</span></p>
    {metas && MACROS.map(([k, nome]) => <div className="medidor" key={k}><div className="linha entre"><span>{nome}</span><span><strong>{n0(tem[k])}</strong> de {n0(metas[k])} g</span></div><Trilho f={tem[k] / metas[k]} /></div>)}
    <div className="medidor"><div className="linha entre sem-quebra"><span>Água</span><span className="linha sem-quebra"><span><strong>{n1(agua / 1000)}</strong>{metas && ` de ${n1(metas.agua / 1000)}`} L</span>{agora && <button type="button" className="chip" data-agua onClick={() => { E.beber(250); toast('Mais 250 ml de água.', { texto: 'Desfazer', fazer: () => { E.beber(-250); } }); }}>+ 250 ml</button>}</span></div></div>
    {!plano && <a className="atalho" href="/prato/#/perfil"><span><strong>Falta o seu perfil no Prato</strong><span className="apoio">Com ele, as metas do dia aparecem aqui.</span></span><Icone n="seta" /></a>}
  </section>;
}

/** A semana de treino: o que está marcado, o que já foi e a comida em volta da aula de hoje. */
function SuaSemana({ h }: { h: Dia }) {
  const pf = E.obter().perfil, previstos = diasDaSemana(pf), inicio = inicioSemana(h), marcada = pf.diasTreino.length > 0;
  if (!pf.sexo) return null;
  const dias = NOME_DIA.map((nome, i) => { const data = somarDias(inicio, i), feito = T.treinosDoDia(data).length > 0, previsto = previstos.includes(i); return { nome, data, feito, previsto, passou: data < h }; }), feitos = dias.filter((d) => d.feito).length;
  const situacao = (d: typeof dias[number]) => (d.feito ? 'treino feito' : d.previsto ? (d.passou ? 'sem registro' : 'treino marcado') : 'descanso');
  const deHoje = tipoDoDia(h).tipo === 'treino';
  return <section className="cartao" aria-labelledby="t-semana"><div className="cartao-cabeca"><h3 id="t-semana">Sua semana</h3><span className="apoio">{plural(feitos, 'feito', 'feitos')}, {plural(previstos.length, 'marcado', 'marcados')}</span></div>
    <ol className="agenda">{dias.map((d) => <li key={d.data} data-situacao={d.feito ? 'feito' : d.previsto ? (d.passou ? 'vago' : 'marcado') : 'livre'} aria-current={d.data === h ? 'date' : undefined} aria-label={`${d.nome}, ${situacao(d)}`}><span aria-hidden="true">{d.nome.slice(0, 3)}</span><i aria-hidden="true">{d.feito && <Icone n="check" />}</i></li>)}</ol>
    <p>{deHoje ? `Hoje é dia de treino${horaDoDia(pf, diaDaSemana(h)) ? `, às ${horaCurta(horaDoDia(pf, diaDaSemana(h)))}` : ''}.` : 'Hoje é dia de descanso.'}{!marcada && ' É só uma suposição: marque os seus dias.'}{dias.some((d) => d.previsto && d.passou && !d.feito) && ' O círculo tracejado é um dia sem treino registrado.'}</p>
    <div className="linha"><button type="button" className={marcada ? 'botao texto' : 'botao secundario'} data-agenda-abrir onClick={folhaAgenda}>{marcada ? 'Mudar os dias' : 'Marcar os dias'}</button><a className="botao texto" href="/prato/#/hoje">Ver as porções</a></div></section>;
}

function ComoEstou({ dia }: { dia: Dia }) {
  const c = T.corpoDoDia(dia), r = leituraDoCorpo(c) as { titulo: string; texto: string } | null, [aberto, abrir] = useState(false);
  return <section className="cartao" aria-labelledby="t-corpo"><div className="cartao-cabeca"><h3 id="t-corpo">Como você está?</h3>{r && <button type="button" className="botao texto" onClick={() => abrir(!aberto)}>{aberto ? 'Pronto' : 'Mudar'}</button>}</div>
    {r && <p><strong>{r.titulo}.</strong> {r.texto}</p>}
    {(!r || aberto) && <div className="perguntas">{(PERGUNTAS_CORPO as [keyof T.Corpo, string, string[]][]).map(([k, pergunta, op]) => <fieldset key={k}><legend>{pergunta}</legend><Segmento rotulo={pergunta} opcoes={op.map((o, i) => [i, o] as [number, string])} valor={c[k] ?? -1} aoEscolher={(v) => { if (!r && [...PERGUNTAS_CORPO].every(([q]) => q === k || c[q as keyof T.Corpo] != null)) abrir(false); T.responderCorpo(dia, { [k]: v }); }} /></fieldset>)}</div>}
  </section>;
}

export function usarAjuste(l: Ligacao) {
  const antes = E.obter().perfil, volta = 'objetivo' in l.ajuste!.aplicar ? { objetivo: antes.objetivo } : { treinosSemana: antes.treinosSemana };
  E.definirPerfil(l.ajuste!.aplicar);
  toast('Plano do Prato atualizado.', { texto: 'Desfazer', fazer: () => { E.definirPerfil(volta); } });
}
function Ligacoes() {
  const l = ligacoes();
  return <section className="ligacoes" aria-labelledby="t-lig"><h3 id="t-lig">O que os dois mostram juntos</h3>
    {l.length ? l.map((x) => <article className={`cartao${x.boa ? ' boa' : ''}`} key={x.id} data-ligacao={x.id}><h4><Icone n={x.boa ? 'check' : 'alerta'} />{x.titulo}</h4><p>{x.motivo}</p><p className="acao">{x.acao}</p>{x.ajuste ? <button type="button" className="botao secundario" onClick={() => usarAjuste(x)}>{x.ajuste.texto}</button> : x.href && <a className="botao secundario" href={x.href}>Ver no Prato</a>}</article>)
      : <p className="cartao">Nada pedindo mudança agora. Com treino e comida anotados por umas duas semanas, as ligações aparecem aqui.</p>}
  </section>;
}

export default function Hoje() {
  const h = hoje(), n = useLargo() ? 14 : 7, [escolhido, escolher] = useState<Dia>(''), lista = juntarOsDias(somarDias(h, 1 - n), h), dia = lista.some((d) => d.data === escolhido) ? escolhido : h, agora = dia === h, t = trancados(lista), atual = lista.find((d) => d.data === dia)!;
  return <>
    <section className="palco" aria-labelledby="titulo">
      <div className="palco-dentro"><div className="palco-topo"><h2 className="titulo-tela" id="titulo" tabIndex={-1}>{agora ? 'Hoje' : dataLonga(dia).split(',')[0]}</h2>{!agora && <Redondo icone="x" nome="Voltar para hoje" onClick={() => escolher('')} />}</div>
        <p className="palco-frase" role="status">{agora ? <><strong>{t} de {n} dias</strong> com treino ou estudo e comida anotada.</> : <>{dataLonga(dia)}: {resumoDoDia(atual)}.</>}</p>
        <Tranca dias={lista} dia={dia} aoEscolher={escolher} />
        <p className="legenda"><span><AmostraFio fio="tatame" />Tatame</span><span><AmostraFio fio="prato" />Prato</span><span>Cruzou: os dois no mesmo dia</span></p></div>
    </section>
    {agora && faltaPouco(T.exame()?.data ?? null, h) != null && <a className="atalho fechar-semana reta" href="#/exame" data-reta-abrir><span><strong>{faltaPouco(T.exame()!.data, h) ? 'Semana do exame' : 'O exame é hoje'}</strong><span className="apoio">O que fazer hoje e o que levar.</span></span><Icone n="seta" /></a>}
    {agora && horaDeFechar(h) && <a className="atalho fechar-semana" href="#/semana" data-fechar-semana><span><strong>Sua semana fechou</strong><span className="apoio">Treino, comida e corpo, com um ajuste para a próxima.</span></span><Icone n="seta" /></a>}
    {agora && <Anotar />}
    {agora && <PrimeirosPassos />}
    {agora && <LinhaDoDia h={h} />}
    {agora && <SuaSemana h={h} />}
    <div className="dupla"><CartaoTatame dia={dia} agora={agora} /><CartaoPrato dia={dia} agora={agora} /></div>
    {agora ? <div className="dupla larga"><div><CartaoCardio data={dia} /><ComoEstou dia={dia} /></div><Ligacoes /></div> : <CartaoCardio data={dia} />}
  </>;
}
