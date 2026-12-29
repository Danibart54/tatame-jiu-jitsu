// Além do tatame: tudo que ajuda o jiu-jitsu fora do treino. Uma entrada (#/alem) e uma tela por assunto (#/alem/<id>).
import { tecnica } from '@tatame/nucleo/dados.js';
import { hoje, somarDias } from '@tatame/nucleo/datas.js';
import * as E from '@tatame/nucleo/estado.js';
import { avisar } from '@tatame/nucleo/leitor.js';
import { sorteador } from '@tatame/nucleo/sorteio.js';
import { toast } from '@tatame/nucleo/ui.js';
import * as A from '@tatame/regras/alem.js';
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useEstado } from '../base/estado';
import { Tela } from '../casca/Tela';
import { Dobra } from '../pecas/Dobra';
import { Icone } from '../pecas/Icone';
import { Retorno, useEtapa } from '../pecas/Jogo';
import { Botao, Cabeca, Chip, cx, Oculto, Peca, Selo } from '../pecas/pecas';
import { duracao, Relogio, type Fase } from '../pecas/Relogio';
import type { Props } from './indice';

const alem = (): any => E.obter().alem;
const Topo = ({ titulo, children }: { titulo: string; children?: ReactNode }) => <Cabeca titulo={<span tabIndex={-1} data-foco>{titulo}</span>} voltar={['#/alem', 'Além do tatame']}>{children && <p>{children}</p>}</Cabeca>;
const Lista = ({ itens }: { itens: string[] }) => <ul className="alem-lista">{itens.map((x) => <li key={x}>{x}</li>)}</ul>;
const LinkTecnica = ({ id }: { id: string }) => { const t = tecnica(id); return t ? <a className="chip" href={`#/tecnica/${id}`}>{t.nome}</a> : null; };
const diasDaSemana = () => { const h = hoje(), n = (new Date(`${h}T12:00`).getDay() + 6) % 7; return Array.from({ length: 7 }, (_, i) => somarDias(h, i - n)); };
const feitos = () => diasDaSemana().filter((d) => alem().dias[d]?.habito === alem().habito?.id).length;

function Entrada() {
  const corpo: any = A.leituraDoCorpo(alem().dias[hoje()]), habito: any = A.HABITOS.find((h: any) => h.id === alem().habito?.id), s: any = E.resumoSemana(), planos = alem().planos.lista.length;
  const Porta = ({ href, icone, nome, desc, selo }: any) => <a href={href} className="flex gap-3 rounded-peca bg-peca p-4 text-tinta no-underline hover:bg-sol-suave"><Icone nome={icone} className="size-7 text-elo" /><span><strong className="block text-lg leading-tight font-bold">{nome}</strong><span className="mt-1 block text-[.9375rem] leading-snug text-apoio">{desc}</span>{selo && <Selo tom="sol" className="mt-2">{selo}</Selo>}</span></a>;
  const Grupo = ({ nome, children }: { nome: string; children: ReactNode }) => <section className="mt-7"><h3 className="mb-3 text-2xl">{nome}</h3><div className="grid gap-1.5 sm:grid-cols-2">{children}</div></section>;
  return <><Cabeca titulo="Além do tatame"><p>Corpo, cabeça e cultura para o jiu-jitsu render mais. É apoio: não conta para a meta do dia nem para as sequências.</p></Cabeca>
    <a href="#/alem/corpo" className="flex items-center gap-4 rounded-peca bg-tapete p-5 text-white no-underline"><Icone nome="coracao" className="size-9" /><span className="flex-1"><strong className="letreiro block text-[1.5rem]">{corpo ? corpo.titulo : 'Como você está hoje?'}</strong><span className="mt-1.5 block text-[.9375rem]">{corpo ? 'Toque para mudar as respostas.' : 'Três toques e o app sugere se é dia de apertar ou de pegar leve.'}</span></span><Icone nome="seta" /></a>
    <Grupo nome="Corpo"><Porta href="#/mobilidade" icone="corpo" nome="Mobilidade" desc="Rotina guiada de 1 a 2 vezes por semana." selo={s.metaMobilidade ? `${s.mobilidade} de ${s.metaMobilidade} na semana` : ''} /><Porta href="#/alem/forca" icone="raio" nome="Força em casa" desc="Quatro circuitos curtos com relógio, sem academia." /><Porta href="#/alem/habito" icone="check" nome="Hábito da semana" desc={habito ? habito.nome : 'Escolha um só e marque os dias.'} selo={habito ? `${feitos()} de 7` : ''} /><Porta href="#/alem/rounds" icone="relogio" nome="Cronômetro e placar" desc="Rounds, descanso e pontos para usar no rola." /></Grupo>
    <Grupo nome="Cabeça"><Porta href="#/alem/respirar" icone="olho" nome="Respirar" desc="Para acalmar, dormir ou focar antes do treino." /><Porta href="#/alem/mente" icone="ideia" nome="Se acontecer, eu faço" desc="Planos prontos para a hora em que dá branco." selo={planos ? `${planos} ${planos === 1 ? 'plano' : 'planos'}` : ''} /></Grupo>
    <Grupo nome="Outras lutas e cultura"><Porta href="#/alem/lutas" icone="elos" nome="Outras lutas" desc="Judô, wrestling, sambo, MMA: o que você já leva e o que pegar." /><Porta href="#/alem/nomes" icone="pergunta" nome="Decifre o nome" desc="O japonês das técnicas, peça por peça." /><Porta href="#/alem/cultura" icone="mapa" nome="História, etiqueta e higiene" desc="De onde veio e como se comportar no tatame." /></Grupo></>;
}

const LINKS: Record<string, [string, string][]> = { parar: [['#/estudar', 'Estudar'], ['#/alem/respirar', 'Respirar']], leve: [['#/mobilidade', 'Mobilidade'], ['#/jogar', 'Jogar']], normal: [['#/pretreino', 'Ler antes do treino'], ['#/mobilidade', 'Mobilidade']], forte: [['#/pretreino', 'Ler antes do treino'], ['#/alem/forca', 'Força em casa']] };
function Corpo() {
  const dia = hoje(), d = alem().dias[dia] ?? {}, r: any = A.leituraDoCorpo(d), dias = Array.from({ length: 7 }, (_, i) => somarDias(dia, i - 6)).map((x): [string, any] => [x, A.leituraDoCorpo(alem().dias[x])]);
  return <><Topo titulo="Como você está hoje?">Só você vê. Serve para escolher o tamanho do treino.</Topo>
    {A.PERGUNTAS_CORPO.map(([k, pergunta, ops]: any) => <fieldset key={k} className="!mb-2 rounded-peca bg-peca !p-4"><legend className="float-left mb-3 w-full text-lg font-bold">{pergunta}</legend><div className="clear-both grid grid-cols-3 gap-2">{ops.map((o: string, i: number) => <Chip key={o} className="justify-center !px-1 text-center text-[.9375rem]" data-k={k} data-v={i} marcado={d[k] === i} onClick={() => E.marcarDiaAlem(dia, { [k]: i })}>{o}</Chip>)}</div></fieldset>)}
    <div role="status">{r && <section className={cx('alem-resposta', r.tipo)}><h3>{r.titulo}</h3><p>{r.texto}</p><div className="chips">{LINKS[r.tipo].map(([h, n]) => <a key={h} className="chip" href={h}>{n}</a>)}</div></section>}</div>
    {dias.filter(([, x]) => x).length > 1 && <><h3 className="mt-5">Últimos 7 dias</h3><ol className="alem-dias">{dias.map(([x, l]) => <li key={x} className={l?.tipo ?? 'vazio'}><Oculto>{x.split('-').reverse().slice(0, 2).join('/')}: {l ? l.titulo : 'sem resposta'}</Oculto><i aria-hidden="true" /><small aria-hidden="true">{'DSTQQSS'[new Date(`${x}T12:00`).getDay()]}</small></li>)}</ol><p className="alem-chave sutil"><span className="forte">Apertar</span><span className="normal">Normal</span><span className="leve">Leve</span><span className="parar">Cuidar</span></p></>}
    <p className="apoio mt-4">É uma ajuda simples, não um exame. Dor forte, tontura ou lesão são assunto para um profissional de saúde.</p></>;
}

/** O relógio e a tela de fim, com volta para quem abriu. */
function ComRelogio({ nome, fases, respirar, fim, voltar, children }: { nome: string; fases: Fase[]; respirar?: boolean; fim: string; voltar: () => void; children?: ReactNode }) {
  const [acabou, setAcabou] = useState(false), titulo = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => { scrollTo(0, 0); }, []);
  useEffect(() => { if (acabou) titulo.current!.focus(); }, [acabou]);
  return <><h2 className="titulo-tela">{nome}</h2>{acabou ? <Peca fundo="sol"><h3 ref={titulo} tabIndex={-1} className="letreiro text-[2rem]">Terminou</h3><p>{fim}</p><Botao largo onClick={voltar}>Voltar</Botao></Peca> : <Relogio fases={fases} respirar={respirar} aoFim={() => setAcabou(true)} aoSair={voltar} />}{children}</>;
}

function Respirar() {
  const [minutos, setMinutos] = useState(3), [r, setR] = useState<any>(null);
  if (r) return <ComRelogio nome={r.nome} fases={A.fasesRespiracao(r, minutos) as any} respirar fim="Pronto. Repare como o corpo está agora." voltar={() => setR(null)} />;
  return <><Topo titulo="Respirar">Sentado ou deitado, ombros soltos. Se ficar tonto, pare e respire normal.</Topo>
    <div className="chips" role="group" aria-label="Duração">{[1, 3, 5].map((m) => <Chip key={m} marcado={m === minutos} onClick={() => setMinutos(m)}>{m} min</Chip>)}</div>
    <div className="mt-4 grid gap-4 sm:grid-cols-2">{A.RESPIRACOES.map((x: any) => <Peca key={x.id} titulo={x.nome} className="flex flex-col"><p className="mb-1 font-semibold">{x.quando}</p><p>{x.como}</p><p className="apoio">{x.partes.map((p: any) => `${p[0].toLowerCase()} ${p[1]}\u00a0s`).join(' · ')}</p><Botao largo className="mt-auto" onClick={() => setR(x)}>Começar</Botao></Peca>)}</div>
    <p className="apoio mt-4">Em um estudo com 111 pessoas, 5 minutos por dia de suspiro duplo melhoraram o humor mais do que meditar pelo mesmo tempo.</p></>;
}

function Forca() {
  const [ritmo, setRitmo] = useState('normal'), [c, setC] = useState<any>(null);
  if (c) return <ComRelogio nome={c.nome} fases={A.fasesCircuito(c, ritmo) as any} fim="Circuito completo. Beba água e solte os ombros." voltar={() => setC(null)} />;
  return <><Topo titulo="Força em casa">Duas vezes por semana já é o recomendado para adultos. Melhor em dia sem treino pesado.</Topo>
    <div className="chips" role="group" aria-label="Ritmo">{A.RITMOS.map((r: any) => <Chip key={r.id} marcado={r.id === ritmo} onClick={() => setRitmo(r.id)}>{r.nome}: {r.faz} s por {r.para} s</Chip>)}</div>
    <div className="mt-4 grid gap-4 sm:grid-cols-2">{A.CIRCUITOS.map((x: any) => <Peca key={x.id} titulo={x.nome} ao_lado={<Selo>{duracao(A.fasesCircuito(x, ritmo) as any)}</Selo>}><p className="apoio">{x.para}</p><ol className="alem-exercicios">{x.itens.map(([n, d]: any) => <li key={n}><strong>{n}</strong><span>{d}</span></li>)}</ol><Botao largo onClick={() => setC(x)}>Começar</Botao></Peca>)}</div>
    <p className="apoio mt-4">Aqueça antes. Dor na articulação é sinal para parar. Se você tem lesão ou problema de saúde, fale com um profissional.</p></>;
}

function Habito() {
  const h: any = A.HABITOS.find((x: any) => x.id === alem().habito?.id), dia = hoje();
  return <><Topo titulo="Hábito da semana">Um só de cada vez. Falhar um dia não zera nada.</Topo>
    {h && <Peca titulo={h.nome} className="mb-5"><p>{h.porque}</p><div className="grid grid-cols-7 gap-1" role="group" aria-label="Dias da semana">{diasDaSemana().map((d, i) => { const f = alem().dias[d]?.habito === h.id; return <button key={d} type="button" data-dia={d} aria-pressed={f} disabled={d > dia} aria-label={`${['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'][i]}${d === dia ? ', hoje' : ''}`} onClick={() => E.marcarDiaAlem(d, { habito: f ? null : h.id })} className={cx('grid min-h-16 cursor-pointer place-items-center content-center gap-1 rounded-[4px] text-sm font-semibold disabled:cursor-default disabled:opacity-60', f ? 'bg-sol text-sobre-sol' : 'bg-peca-2', d === dia && !f && 'outline-2 -outline-offset-2 outline-dashed')}><span aria-hidden="true">{'STQQSSD'[i]}</span><span className="h-5">{f && <Icone nome="check" className="size-5" grosso={3.4} />}</span></button>; })}</div></Peca>}
    <h3>{h ? 'Trocar de hábito' : 'Escolha o seu'}</h3><div className="grid gap-1.5 sm:grid-cols-2">{A.HABITOS.filter((x: any) => x.id !== h?.id).map((x: any) => <button key={x.id} type="button" className="cursor-pointer rounded-peca bg-peca p-4 text-left text-tinta hover:bg-sol-suave" onClick={() => { E.escolherHabito(x.id); scrollTo(0, 0); toast('Hábito escolhido. Marque o dia quando fizer.'); }}><strong className="block text-lg leading-tight font-bold">{x.nome}</strong><span className="mt-1 block text-[.9375rem] text-apoio">{x.porque}</span></button>)}</div></>;
}

const SUGESTOES = [['eu ficar nervoso na fila do exame', 'solto o ar devagar três vezes e penso só no primeiro passo'], ['ele amassar e eu não conseguir respirar', 'viro de lado, monto a moldura e respiro curto'], ['eu esquecer o próximo passo', 'volto para a base e recomeço do passo anterior'], ['eu me irritar no rola', 'bato na mão dele, ajeito a faixa e recomeço mais leve']];
function Mente() {
  const planos: any[] = alem().planos.lista, [se, setSe] = useState(''), [entao, setEntao] = useState(''), campo = useRef<HTMLInputElement>(null), limpar = (s: string) => s.trim().replace(/[.,;]+$/, '');
  const guardar = (e: FormEvent) => { e.preventDefault(); E.salvarPlanos([...planos, { se: limpar(se).replace(/^se /i, ''), entao: limpar(entao).replace(/^eu /i, '') }]); toast('Plano guardado.'); setSe(''); setEntao(''); };
  return <><Topo titulo="Se acontecer, eu faço">Decidir antes evita decidir no susto. Estudos com atletas viram que planos assim ajudam a manter o foco quando bate o nervosismo.</Topo>
    {!!planos.length && <ul className="alem-planos">{planos.map((p, i) => <li key={i}><p><b>Se</b> {p.se},<br /><b>eu</b> {p.entao}.</p><button type="button" className="icone-botao" aria-label="Apagar este plano" onClick={() => E.salvarPlanos(planos.filter((_, k) => k !== i))}><Icone nome="x" /></button></li>)}</ul>}
    {planos.length < 5 ? <><form className="rounded-peca bg-peca p-4" onSubmit={guardar}><h3>{planos.length ? 'Outro plano' : 'Seu primeiro plano'}</h3>
      <label className="campo" htmlFor="p-se">Se acontecer</label><input type="text" id="p-se" maxLength={120} required placeholder="ele grudar na minha gola" value={se} onChange={(e) => setSe(e.target.value)} />
      <label className="campo" htmlFor="p-en">Eu faço</label><input ref={campo} type="text" id="p-en" maxLength={120} required placeholder="quebro a pegada antes de andar" value={entao} onChange={(e) => setEntao(e.target.value)} /><Botao type="submit" largo className="mt-4">Guardar plano</Botao></form>
      <h3 className="mt-6">Ideias para começar</h3><div className="grid gap-1.5">{SUGESTOES.filter(([x]) => !planos.some((p) => p.se === x)).map(([a, b]) => <button key={a} type="button" className="cursor-pointer rounded-peca bg-peca p-4 text-left text-tinta hover:bg-sol-suave" onClick={() => { setSe(a); setEntao(b); campo.current!.scrollIntoView({ block: 'center' }); campo.current!.focus(); }}><b>Se</b> {a}, <b>eu</b> {b}.</button>)}</div></> : <p>Cinco planos é o bastante para lembrar. Apague um para trocar.</p>}
    <p className="apoio mt-4">Seus planos aparecem no cartão pré-treino.</p></>;
}

const Lutas = () => <><Topo titulo="Outras lutas">O que muda na regra, o que você já leva pronto e o que vale trazer para o seu jogo.</Topo>
  <div className="grid gap-1.5">{A.LUTAS.map((l: any, i: number) => <Dobra key={l.nome} aberta={!i} titulo={<span className="text-xl">{l.nome}</span>} className="rounded-peca bg-peca px-4"><p><strong>{l.resumo}</strong></p><Lista itens={l.regra} /><h3 className="mt-3 text-base">Você já leva</h3><div className="chips">{l.leva.map((id: string) => <LinkTecnica key={id} id={id} />)}</div><h3 className="mt-3 text-base">Vale estudar</h3><div className="chips">{l.pega.map((id: string) => <LinkTecnica key={id} id={id} />)}</div><p className="alem-roube"><strong>Traga para cá:</strong> {l.roube}</p></Dobra>)}</div>
  <p className="apoio mt-4">Regras resumidas. Para competir, leia o regulamento do evento.</p></>;

const Cultura = () => <><Topo titulo="História, etiqueta e higiene" /><Peca titulo="De onde veio"><ol className="alem-historia">{A.HISTORIA.map(([d, t]: any) => <li key={d}><b>{d}</b><span>{t}</span></li>)}</ol><p className="apoio m-0">As datas do começo no Brasil variam de um pesquisador para outro.</p></Peca>
  <div className="mt-4 grid gap-4 sm:grid-cols-2"><Peca titulo="Etiqueta"><Lista itens={A.ETIQUETA} /></Peca><Peca titulo="Higiene"><Lista itens={A.HIGIENE} /></Peca></div></>;

function Nomes() {
  const [rodada, setRodada] = useState<any[]>(() => A.rodadaNomes(sorteador(Date.now()))), [i, setI] = useState(0), [certas, setCertas] = useState(0), [escolha, setEscolha] = useState(''), casa = useRef<HTMLDivElement>(null), n = rodada[i];
  useEtapa(`${i} ${escolha}`, casa, { seguir: !!escolha });
  return <div ref={casa}><Topo titulo="Decifre o nome" />{!n ? <Peca fundo="sol"><h3 className="letreiro text-[2rem]">{certas} de {rodada.length} decifrados</h3><p>As mesmas peças voltam em quase todo nome: com umas vinte palavras você lê o resto sozinho.</p><Botao largo onClick={() => { setRodada(A.rodadaNomes(sorteador(Date.now()))); setI(0); setCertas(0); }}>Outra rodada</Botao></Peca>
    : <><p className="apoio">{i + 1} de {rodada.length}</p><p className="alem-nome" lang="ja-Latn">{n.nome}</p><h3 id="q-nome">O que ele diz, palavra por palavra?</h3>
      <div className="alem-respostas" role="group" aria-labelledby="q-nome">{n.opcoes.map((o: string) => <Botao key={o} tom="leve" disabled={!!escolha} className={cx(escolha && (o === n.certa ? 'certo' : o === escolha && 'errado'))} onClick={() => { setEscolha(o); if (o === n.certa) setCertas(certas + 1); }}>{o}</Botao>)}</div>
      {escolha && <><Retorno certo={escolha === n.certa} titulo={escolha === n.certa ? 'Isso' : 'Quase'}>{n.partes.map(([p, t]: any, k: number) => <span key={p}>{k > 0 && ' · '}<b>{p}</b> = {t}</span>)}. Na academia, é {n.uso}.</Retorno><Botao largo alto className="mt-3" data-seguir onClick={() => { setI(i + 1); setEscolha(''); }}>{i < rodada.length - 1 ? 'Próximo' : 'Ver resultado'}</Botao></>}</>}</div>;
}

type Quem = 'eu' | 'ele';
function Placar() {
  const [jogadas, setJogadas] = useState<[Quem, string, number][]>([]), soma = (q: Quem, l = jogadas) => l.filter((j) => j[0] === q).reduce((s, j) => s + j[2], 0);
  const mudar = (l: typeof jogadas) => { setJogadas(l); avisar(`Você ${soma('eu', l)}, parceiro ${soma('ele', l)}`); };
  return <section aria-label="Placar" className="mt-5 overflow-hidden rounded-peca"><div className="grid grid-cols-2">{([['eu', 'Você'], ['ele', 'Parceiro']] as [Quem, string][]).map(([q, nome]) => <div key={q} className={cx('p-3', q === 'eu' ? 'bg-[#1440C4] text-white [--foco:#FFC72E]' : 'bg-sol text-[#0B1E46]')}><div className="flex items-end justify-between"><span className="font-bold">{nome}</span><b className="digito text-[5rem]">{soma(q)}</b></div>
    <div role="group" aria-label={q === 'eu' ? 'Pontos seus' : 'Pontos dele'} className="mt-2 grid gap-1">{A.PONTOS.map(([n, v]: any) => <button key={n} type="button" onClick={() => mudar([...jogadas, [q, n, v]])} className="flex min-h-11 cursor-pointer items-center justify-between rounded-[4px] bg-black/15 px-3 text-left text-[.9375rem] font-semibold hover:bg-black/25">{n}<b className="digito pt-0.5 text-xl whitespace-nowrap">+{v}</b></button>)}</div></div>)}</div>
    <div className="bg-peca p-3">{jogadas.length ? <Botao tom="texto" onClick={() => mudar(jogadas.slice(0, -1))}>Desfazer: {jogadas.at(-1)![1]}</Botao> : <p className="apoio m-0">Pontos do jiu-jitsu esportivo com kimono. A posição precisa ficar firme por 3 segundos.</p>}</div></section>;
}
let ajuste: any = { rounds: 5, minutos: 5, descanso: 60 };
function Rounds() {
  const [a, setA] = useState(ajuste), [andando, setAndando] = useState(false);
  ajuste = a;
  if (andando) return <ComRelogio nome="Rola" fases={A.fasesRola(a) as any} fim="Acabou. Agradeça o parceiro e registre o treino." voltar={() => setAndando(false)}><Placar /></ComRelogio>;
  const escolhas: [string, string, number[], (v: number) => string][] = [['rounds', 'Rounds', [1, 3, 5, 8, 10], String], ['minutos', 'Duração', [2, 3, 5, 6, 8, 10], (v) => `${v} min`], ['descanso', 'Descanso', [0, 30, 60, 120], (v) => (v ? (v < 60 ? `${v} s` : `${v / 60} min`) : 'Sem')]];
  return <><Topo titulo="Cronômetro e placar">Apita no começo, no fim e quando faltam 10 segundos. A tela fica acesa.</Topo>{escolhas.map(([k, nome, vs, f]) => <fieldset key={k} className="!mb-5"><legend className="text-lg">{nome}</legend><div className="chips">{vs.map((v) => <Chip key={v} marcado={a[k] === v} onClick={() => setA({ ...a, [k]: v })}>{f(v)}</Chip>)}</div></fieldset>)}<Botao largo alto onClick={() => setAndando(true)}>Começar</Botao></>;
}

const TELAS: Record<string, () => ReactNode> = { corpo: Corpo, respirar: Respirar, forca: Forca, habito: Habito, mente: Mente, lutas: Lutas, cultura: Cultura, nomes: Nomes, rounds: Rounds };
export default function Alem({ param = '' }: Props) { useEstado(); const Assunto = Object.hasOwn(TELAS, param) ? TELAS[param] : Entrada; return <Tela estreita><div className="alem"><Assunto /></div></Tela>; }
