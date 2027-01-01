import {Sequencia} from '../pecas/Sequencia';
// Progresso → Meu jogo: o plano que o aluno monta, o que os registros dizem dele e os mapas.
import { base, buscar, buscarGuias, posicaoDoTexto, tecnica } from '@tatame/nucleo/dados.js';
import { hoje, somarDias } from '@tatame/nucleo/datas.js';
import * as E from '@tatame/nucleo/estado.js';
import { toast } from '@tatame/nucleo/ui.js';
import { caminhoJogo, consultar, lerJogo, LIMITE, orientarJogo, retirarRamo } from '@tatame/regras/criador.js';
import { MapaDoRola } from './mapa-rola';
import { grafoJogo, partidas } from '@tatame/regras/mapa-jogo.js';
import { historicoRolas, lerPadroes, padroesPositivos } from '@tatame/regras/padroes.js';
import { EVENTOS_ROLA, FAIXAS, resumoRolas } from '@tatame/regras/rolas.js';
import { useDeferredValue, useMemo, useState, type ReactNode } from 'react';
import { abrirFolha, fecharFolha } from '../base/folha';
import { enumerar, vezes } from '../base/texto';
import { Dobra } from '../pecas/Dobra';
import { Icone } from '../pecas/Icone';
import { Atalho, Barra, Botao, cx, LinhaPlacar, Peca, Selo } from '../pecas/pecas';
import { LinksGuias } from './guias';
import { RESULTADOS } from './placar';
import { RevisarRola } from './revisar-rola';

const EV = EVENTOS_ROLA as Record<string, string>, link = (id: string) => `#/${tecnica(id) ? 'tecnica' : 'guia'}/${encodeURIComponent(id)}`;
const LinkT = ({ id }: { id: string }) => <a href={`#/tecnica/${id}`}>{tecnica(id)?.nome ?? id}</a>;
const Links = ({ ids }: { ids: string[] }) => <>{ids.map((id, i) => <span key={id}>{i > 0 && ', '}<LinkT id={id} /></span>)}</>;

// ---------- plano de jogo ----------
function EscolherPasso({ escolher }: { escolher: (id: string) => void }) {
  const [texto, setTexto] = useState(''), termo = useDeferredValue(texto), tecnicas: any[] = buscar(termo, base.tecnicas.length, E.obter().videosCustom), guias: any[] = buscarGuias(termo);
  const grupo = (nome: string, l: any[]) => !!l.length && <section key={nome}><h3 className="mt-4">{nome} · {l.length}</h3><ul className="lista">{l.slice(0, 60).map((t) => <li key={t.id}><button type="button" className="item" data-id={t.id} onClick={() => { fecharFolha(); escolher(t.id); }}><span className="corpo"><span className="nome">{t.nome}</span><br /><span className="meta">{t.id} · {t.posicao_partida}</span></span></button></li>)}</ul>{l.length > 60 && <p className="apoio">Escreva um pouco mais para ver as outras {l.length - 60}.</p>}</section>, a = grupo('Técnicas', tecnicas), b = grupo('Guias de estudo', guias);
  return <><label htmlFor="busca-passo" className="campo !mt-0">Buscar técnica ou guia por nome, posição ou código</label><input type="search" id="busca-passo" autoFocus autoComplete="off" maxLength={100} value={texto} onChange={(e) => setTexto(e.target.value)} />{guias.length && guias.length < tecnicas.length ? [b, a] : [a, b]}{!tecnicas.length && !guias.length && <p role="status">Nenhum passo encontrado.</p>}</>;
}
function Criador() {
  const nos: any[] = lerJogo((E.obter() as any).config.jogoPessoal), [escolhido, setAtual] = useState<number>(nos[0]?.id ?? 0), atual = nos.some((n) => n.id === escolhido) ? escolhido : nos[0]?.id ?? 0, no = nos.find((n) => n.id === atual), t: any = no && consultar(no.tecnicaId), caminho: any[] = caminhoJogo(nos, atual), nome = (n: any) => (consultar(n.tecnicaId) as any).nome, filhos = (pai: number) => nos.filter((n) => n.pai === pai);
  const { defesa, revisar, sugestoes, reacao, coberta }: any = orientarJogo(nos, atual, E.obter(), hoje());
  const salvar = (novos: any[], id: number) => {
    const bruto: any = (E.obter() as any).config.jogoPessoal, salvo = lerJogo(bruto);
    if (bruto != null && (!Array.isArray(bruto) || bruto.length !== salvo.length)) { toast('Há passos indisponíveis. Atualize o catálogo antes de editar para preservar seu plano.'); return; }
    setAtual(id); E.definirConfig({ jogoPessoal: novos });
  };
  const editar = (id: string, pai: number, trocar?: number) => {
    const agora: any[] = lerJogo((E.obter() as any).config.jogoPessoal);
    if (!consultar(id)) return;
    if (agora.some((n) => n.pai === pai && n.tecnicaId === id && n.id !== trocar)) { toast('Essa técnica já está nessa bifurcação.'); return; }
    if (trocar) { salvar(agora.map((n) => (n.id === trocar ? { ...n, tecnicaId: id } : n)), trocar); return; }
    if (agora.length >= LIMITE) { toast(`Seu plano já tem ${LIMITE} passos.`); return; }
    const novo = (agora.at(-1)?.id ?? 0) + 1;
    salvar([...agora, { id: novo, pai, tecnicaId: id }], novo);
  };
  const pedir = (titulo: string, fn: (id: string) => void) => { abrirFolha(titulo, <EscolherPasso escolher={fn} />); };
  const Ramo = ({ pai }: { pai: number }): ReactNode => { const l = filhos(pai); return l.length ? <ul className={cx('m-0 list-none p-0', !!pai && 'mt-1 ml-3 border-l-4 border-sol pl-3')}>{l.map((n) => <li key={n.id} className="mt-1"><button type="button" data-no={n.id} aria-pressed={n.id === atual} onClick={() => setAtual(n.id)} className={cx('min-h-11 w-full cursor-pointer rounded-[4px] px-3 py-2 text-left leading-tight font-semibold', n.id === atual ? 'bg-sol text-sobre-sol' : 'bg-peca-2 hover:bg-sol-suave')}>{nome(n)}</button><Ramo pai={n.id} /></li>)}</ul> : null; };
  const excluir = () => { const resto = retirarRamo(nos, no.id), n = nos.length - resto.length; abrirFolha('Excluir ramo?', <><p>Excluir “{nome(no)}”{n > 1 && ` e todas as continuações (${n} passos no total)`}? Seu histórico de treino será mantido.</p><div className="flex gap-2"><Botao tom="leve" onClick={fecharFolha}>Cancelar</Botao><Botao tom="perigo" data-confirmar onClick={() => { fecharFolha(); salvar(resto, no.pai || resto[0]?.id || 0); }}>Excluir ramo</Botao></div></>); };
  return (
    <Peca titulo="Meu plano de jogo" ao_lado={no && <Botao tom="contorno" data-raiz onClick={() => pedir('Escolher entrada', (id) => editar(id, 0))}><Icone nome="mais" className="size-5" />Nova entrada</Botao>}>
      <p className="apoio">{no ? 'Selecione um passo para conectar alternativas de ataque ou defesa. Cada escolha é salva com seu progresso.' : 'Comece por uma técnica que você usa no treino. Depois, adicione opções para cada reação do parceiro.'}</p>
      {!no && <Botao data-raiz onClick={() => pedir('Escolher entrada', (id) => editar(id, 0))}><Icone nome="mais" className="size-5" />Escolher primeira técnica</Botao>}
      {(defesa || revisar) && <section className="mt-3 rounded-[6px] bg-sol-suave p-4"><h4>Prioridades dos últimos 30 dias</h4>
        {defesa && <><p>Você sofreu <strong>{defesa.ataque.nome}</strong> {vezes(defesa.vezes)}.</p>{defesa.alvo ? <><p>Defesa para estudar: <a href={link(defesa.alvo.id)}>{defesa.alvo.nome}</a>, nível {defesa.alvo.nivel}.</p><Botao tom="contorno" data-defesa onClick={() => (defesa.no ? setAtual(defesa.no) : editar(defesa.alvo.id, 0))}>{defesa.no ? 'Localizar no plano' : 'Incluir como entrada defensiva'}</Botao></> : <p>Sem defesa confirmada para este nível e foco. Consulte seu professor sobre o primeiro sinal do ataque.</p>}</>}
        {revisar && <><p className="mt-3">Você registrou dificuldade em <strong>{nome(revisar)}</strong> em {revisar.vezes} {revisar.vezes === 1 ? 'treino' : 'treinos'}.</p><Botao tom="leve" data-revisar-passo onClick={() => setAtual(revisar.id)}>Revisar passo no plano</Botao></>}</section>}
      {no && <div className="mt-4 grid gap-5 lg:grid-cols-2"><div><Ramo pai={0} /></div>
        <div><p className="apoio m-0">Passo {caminho.length} · {t.id}</p><h4 className="text-xl">{t.nome}</h4><p className="apoio">{t.posicao_partida} → {t.posicao_chegada}</p><Botao largo data-continuacao onClick={() => pedir(`Continuar após ${t.nome}`, (id) => editar(id, no.id))}><Icone nome="mais" className="size-5" />Adicionar continuação</Botao>
          {reacao && <p className="mt-3"><strong>Se o parceiro reagir</strong><br />{reacao}</p>}{coberta && <p className="apoio">Resposta já no plano: {coberta.nome}</p>}
          {sugestoes.map((s: any) => <div key={s.tecnica.id + s.pai} className="mt-3"><p className="apoio mb-1">{s.motivo}, nível {s.tecnica.nivel}{s.estudada && ', já estudada'}</p><Botao tom="leve" largo data-sugerida onClick={() => editar(s.tecnica.id, s.pai)}><Icone nome="mais" className="size-5" />{s.tecnica.nome}</Botao></div>)}
          {!sugestoes.length && !coberta && <p className="apoio mt-2">Sem novas opções confirmadas para este passo. Combine a próxima ação com seu professor.</p>}
          {revisar?.id === atual && <p className="mt-3"><strong>Na próxima prática</strong><br />{t.dica_drill || t.pontos_atencao?.[0] || t.cuidado || t.passos?.[0]}<span className="apoio mt-1 block">Com supervisão, registre se saiu ou quase saiu. Pare ao primeiro sinal de dor ou desistência.</span></p>}
          <div className="mt-2 flex flex-wrap gap-x-4"><Atalho tom="texto" href={link(t.id)}>Estudar</Atalho><Botao tom="texto" data-trocar onClick={() => pedir('Substituir e manter continuações', (id) => editar(id, no.pai, no.id))}>Trocar técnica</Botao><Botao tom="texto" data-remover onClick={excluir}>Excluir ramo</Botao></div>
          {caminho.length > 1 && <Dobra titulo="Estudar caminho até aqui"><Sequencia key={caminho.map(n=>n.tecnicaId).join()} lista={caminho.map(n=>tecnica(n.tecnicaId)).filter(Boolean)}/><ol>{caminho.map((n) => <li key={n.id}><a href={link(n.tecnicaId)}>{nome(n)}</a></li>)}</ol></Dobra>}</div></div>}
    </Peca>
  );
}

// ---------- o que os registros dizem ----------
const TIPO_JOGO: Record<string, string> = { guardeiro: 'de guardeiro', passador: 'de passador', quedista: 'de quedista', misto: 'misto' };
function Leitura() {
  const j: any = E.meuJogo(), perfil: any = E.obter().perfil, R = RESULTADOS, comInicio = j.inicio.baixo + j.inicio.cima + j.inicio.pe, s = j.n > 1 ? 's' : '', evid: string[] = [];
  if (comInicio) evid.push(`Dos ${j.n} rola${s} com placar, ${enumerar(([['baixo', 'por baixo'], ['cima', 'por cima'], ['pe', 'em pé']] as const).filter(([k]) => j.inicio[k]).sort((a, b) => j.inicio[b[0]] - j.inicio[a[0]]).map(([k, r]) => `${j.inicio[k]} ${j.inicio[k] === 1 ? 'começou' : 'começaram'} ${r}`))}.`);
  else if (j.n) evid.push(`${j.n} rola${s} com placar, sem o começo marcado.`);
  const maiores = (x: any, n: number) => (Object.entries(x) as [string, number][]).filter(([, v]) => v).sort((a, b) => b[1] - a[1]).slice(0, n), top = maiores(j.eu, 3), sofri = maiores(j.sofri, 2);
  if (top.length) evid.push(`No que deu certo: ${enumerar(top.map(([r, n]) => `${R[r].eu.toLowerCase()} ${vezes(n)}`))}.`);
  if (!j.preliminar && j.declarado && j.calculado && j.declarado !== j.calculado) evid.push(`Você se declarou ${(E.ESTILOS as any)[j.declarado].toLowerCase()}, mas o placar mostra outro jogo.`);
  return (
    <Peca fundo="placa" titulo="O que o placar diz" ao_lado={j.preliminar && <Selo>Preliminar</Selo>}>
      <p className="letreiro text-[1.625rem] text-balance">{j.tipo ? `Hoje seu jogo é ${TIPO_JOGO[j.tipo]}.` : 'Ainda não dá para dizer qual é o seu jogo.'}</p>{evid.map((x) => <p key={x} className="mb-1">{x}</p>)}
      <p className="mt-2 text-sm text-apoio">{j.preliminar ? `Leitura preliminar: ${j.n} de ${E.JOGO_PRELIMINAR} rolas com placar${j.origem === 'declarado' ? '; por enquanto vale o estilo que você declarou' : ''}.` : `Leitura pelos ${j.n} rolas com placar.`}{!j.n && ' Marque o placar do rola no registro de treino.'}{!perfil.estilo && ' Declare seu estilo em Ajustes.'}</p>
      <div className="grid gap-5 lg:grid-cols-2"><div><h4>Entram no seu jogo</h4>{j.entram.length ? <ul className="lista-jogo">{j.entram.map((c: any) => <li key={c.id}><LinkT id={c.id} /><span className="apoio">{c.tipo === 'familia' ? 'mesma família de' : 'continua de'} {tecnica(c.de)?.nome}</span></li>)}</ul> : <p className="text-sm">Marque a técnica no que deu certo ou escolha suas guardas preferidas para ver o que encaixa.</p>}</div>
        <div><h4>Complicam seu jogo</h4>{j.complicam.length ? <ul className="lista-jogo">{j.complicam.map((c: any) => <li key={c.id}><span><strong>{tecnica(c.id)?.nome ?? c.id}</strong>, {vezes(c.vezes)}</span><span className="apoio">{c.defesas.length ? <>Defesa: <Links ids={c.defesas} /></> : 'Ainda sem defesa na base'}</span></li>)}</ul> : sofri.length ? <><p>Mais frequente em “Fizeram comigo”: {enumerar(sofri.map(([r, n]) => `${R[r].sofri.toLowerCase()} ${vezes(n)}`))}.</p><p className="text-sm">Marque a técnica para o app achar a defesa.</p></> : <p className="text-sm">Nada marcado em “Fizeram comigo” ainda.</p>}</div></div>
    </Peca>
  );
}

function Finalizacoes() {
  const { eu, sofri }: any = E.finalizacoes();
  const coluna = ({ total, golpes, posicoes }: any, titulo: string, defesa: boolean) => <div><h4>{titulo}: {total}</h4>{!!posicoes.length && <p className="apoio">{posicoes.map(([nome, n]: any) => `${nome} × ${n}`).join(' · ')}</p>}
    <ul className="lista-jogo">{golpes.map(([id, n]: any) => { const d: string[] = defesa && id ? E.defesasDe(id) : []; return <li key={id || 'x'}><span>{id ? <LinkT id={id} /> : 'Golpe não informado'}, {vezes(n)}</span>{defesa && id && <span className="apoio">{d.length ? <>Treine a defesa: <Links ids={d} /></> : LinksGuias({ id }).length ? <>Leia a defesa: <LinksGuias id={id} /></> : 'Sem defesa vinculada. Consulte seu professor.'}</span>}</li>; })}</ul></div>;
  return <Peca titulo="Finalizações">{eu.total + sofri.total ? <><div className="grid gap-5 lg:grid-cols-2">{coluna(eu, 'Apliquei', false)}{coluna(sofri, 'Sofri', true)}</div><p className="apoio mt-3 mb-0">Frequência em todos os treinos registrados. As tentativas sem finalização não entram na conta.</p></> : <p className="apoio m-0">Marque Rola no treino de hoje e registre as finalizações para ver seus golpes mais usados e as defesas para treinar.</p>}</Peca>;
}

function Desempenho() {
  const r: any = resumoRolas(E.obter().treinos), contar = (titulo: string, l: any[]) => !!l.length && <p className="apoio"><strong>{titulo}</strong><br />{l.map(([p, n]) => `${p}: ${n}`).join(' · ')}</p>;
  return <Dobra className="estatistica-rola rounded-peca bg-peca px-4 sm:px-5" titulo={<span className="text-xl">Desempenho nos rolas</span>} resumo={r.quantidade ? `${r.quantidade} ${r.quantidade === 1 ? 'registrado' : 'registrados'}` : undefined}>
    {!!r.comPlacar && <table><caption>Placar acumulado em {r.comPlacar} {r.comPlacar === 1 ? 'treino' : 'treinos'}</caption><thead><tr><th scope="col">Resultado</th><th scope="col">Fiz</th><th scope="col">Sofri</th></tr></thead><tbody>{[['raspagem', 'Raspagens'], ['passagem', 'Passagens'], ['finalizacao', 'Finalizações']].map(([k, nome]) => <tr key={k}><th scope="row">{nome}</th><td>{r.placar.eu[k] ?? 0}</td><td>{r.placar.sofri[k] ?? 0}</td></tr>)}</tbody></table>}
    {contar('Rolas por faixa do parceiro', r.faixas.map(([f, n]: any) => [(FAIXAS as any)[f] ?? 'Sem informação', n]))}{contar('Treinos com dificuldade por posição', r.dificuldades)}
    {r.eficiencia.length ? <><h4>Acertos por tentativa</h4>{r.eficiencia.map((x: any) => { const q: any = (E.obter() as any).progresso[x.tecnicaId], quiz = q?.perguntas ? Math.round((100 * q.acertos) / q.perguntas) : null, nome = tecnica(x.tecnicaId)?.nome ?? x.tecnicaId; return <div key={x.tecnicaId} className="taxa-rola"><span>{nome}</span><strong>{x.sucessos}/{x.tentativas} · {x.percentual}%</strong><progress value={x.sucessos} max={x.tentativas} aria-label={`Taxa de sucesso em ${nome}`} />
      <div className="apoio amostra">Prática em {x.treinos} treino{x.treinos !== 1 && 's'}{x.tentativas < 5 && ', amostra pequena'}. Quiz: {quiz == null ? 'sem dados' : `${q.acertos}/${q.perguntas} (${quiz}%)`} {x.tentativas >= 5 && x.percentual < 50 && q?.perguntas >= 5 && quiz! >= 80 && tecnica(x.tecnicaId) && <a href={`#/laboratorio/${x.tecnicaId}`}>Levar a teoria ao treino</a>}</div></div>; })}<p className="apoio">Cada taxa considera apenas os treinos com tentativas registradas para aquele golpe.</p></>
      : <p className="apoio">Em Registrar treino, abra Rolas e tentativas para acompanhar sua eficiência por golpe.</p>}</Dobra>;
}

const CONSELHO: Record<string, string> = { perda: 'Combine com o professor um exercício de manutenção da posição que você perdeu.', passagem_sofrida: 'Comece o próximo exercício na guarda. Treine a reposição antes de o parceiro consolidar a passagem.', controle_sofrido: 'Reveja com o professor a entrada no controle e treine uma saída com resistência leve.', isolamento: 'Treine com o professor como reconhecer o início do isolamento e interromper o ataque cedo.' };
function Padroes() {
  const data = hoje(), todos: any[] = useMemo(() => historicoRolas(E.obter().treinos, data), []), [parceiro, setParceiro] = useState(''), [periodo, setPeriodo] = useState(''), [vistos, setVistos] = useState(10);
  const parceiros = new Map<string, string>(); for (const r of todos) if (r.chave && !parceiros.has(r.chave)) parceiros.set(r.chave, r.apelido);
  const inicio = periodo ? somarDias(data, 1 - Number(periodo)) : '', rolas = todos.filter((r) => r.data >= inicio && (!parceiro || r.chave === parceiro)), r: any = rolas.length ? lerPadroes(rolas) : null, principal = r?.dificuldades[0], bons: any[] = r ? padroesPositivos(rolas).slice(0, 3) : [];
  const defesaDe = (id: string) => { const g = tecnica(id), l = g?.ligacoes?.find((x: any) => x.tipo === 'defesa' && x.id !== id && tecnica(x.id)); return l && tecnica(l.id); };
  return <Dobra id="jogo-padroes" className="padroes-rola rounded-peca bg-peca px-4 sm:px-5" titulo={<span className="text-xl">Parceiros e padrões do jogo</span>}><p className="apoio">No registro de treino, adicione os eventos de cada rola na ordem em que aconteceram. Use um apelido diferente para cada parceiro e evite nomes reais.</p>
    {!!todos.length && <><div className="padrao-filtros"><label>Parceiro<select value={parceiro} onChange={(e) => setParceiro(e.target.value)}><option value="">Todos os rolas</option>{[...parceiros].sort((a, b) => a[1].localeCompare(b[1], 'pt-BR')).map(([k, nome]) => <option key={k} value={k}>{nome}</option>)}</select></label><label>Período<select value={periodo} onChange={(e) => setPeriodo(e.target.value)}><option value="">Todo o histórico</option><option value="30">Últimos 30 dias</option><option value="90">Últimos 90 dias</option></select></label></div>
      <div aria-live="polite">{!r ? <p className="mt-3">Nenhum rola neste período. Tente ampliar o intervalo.</p> : <>
        <div className="destaque mt-3 grid gap-1.5 rounded-[6px] p-3"><LinhaPlacar nome="Rolas" valor={rolas.length} /><LinhaPlacar nome="Finalizei" valor={r.feitas} feito={!!r.feitas} /><LinhaPlacar nome="Sofri" valor={r.sofridas} /></div><p className="apoio mt-2">{r.comEventos} de {rolas.length} com eventos. Só entram os detalhes dos rolas, sem somar o placar diário.</p>
        {principal && <><h4>Dificuldades registradas</h4><p>{r.dificuldades.map(([t, n]: any) => `${EV[t]}: ${n}×`).join(' · ')}</p>{!r.ataques.some((a: any) => a.padrao?.serie[0] === principal[0]) && <p>{CONSELHO[principal[0]]}</p>}</>}
        <h4>Sequências que deram certo</h4>{bons.length ? bons.map(({ serie, n }, i) => <p key={i}><strong>{n} rolas:</strong> {serie.map(([t, id]: any) => [EV[t], tecnica(id)?.nome].filter(Boolean).join(' · ')).join(' → ')}</p>) : <p className="apoio">Registre a mesma sequência de ações antes de finalizar em dois rolas diferentes para ver um padrão aqui.</p>}
        <h4>Antes das finalizações sofridas</h4>{r.ataques.length ? r.ataques.map((a: any, i: number) => { const d = defesaDe(a.id); return <div key={i} className="padrao-golpe"><strong>{tecnica(a.id)?.nome ?? (a.id || 'Golpe sem identificação')}, {a.total}×</strong>{a.padrao && <><p>Em {a.padrao.n} de {a.total} registros, esta sequência apareceu antes da finalização.</p><ol>{a.padrao.serie.map((t: string, k: number) => <li key={k}>{EV[t]}</li>)}</ol><p>{CONSELHO[a.padrao.serie[0]]}</p></>}{d && <a href={`#/tecnica/${d.id}`}>Estudar defesa: {d.nome}</a>}</div>; }) : <p>Nenhuma finalização sofrida nos detalhes dos rolas deste filtro.</p>}
        <p className="apoio">Procuramos repetições em até quatro lances de dificuldade consecutivos antes de cada finalização sofrida. Duas ocorrências já geram uma pista para investigar com o professor. A ordem dos registros não comprova a causa.</p>
        <Dobra titulo="Histórico do mais recente ao mais antigo"><ul className="m-0 list-none divide-y divide-costura p-0">{rolas.slice(0, vistos).map((x, i) => <li key={i} className="py-2"><strong>{x.data.split('-').reverse().join('/')}, rola {x.numero}</strong><div>{x.apelido || 'Sem apelido'}{x.faixa && `, faixa ${(FAIXAS as any)[x.faixa]}`}</div><div className="apoio">{x.eventos.map((e: any) => [EV[e.tipo], tecnica(e.tecnicaId)?.nome, e.posicao].filter(Boolean).join(' · ')).join(' → ') || 'Sem eventos registrados'}</div></li>)}</ul>{vistos < rolas.length && <Botao tom="leve" largo onClick={() => setVistos(vistos + 10)}>Mostrar mais rolas</Botao>}</Dobra></>}</div></>}</Dobra>;
}

// ---------- mapas ----------
const NOTA: Record<string, string> = { reforcar: 'Reforçar', curso: 'Em evolução', forte: 'Ponto forte', novo: 'Sem quiz' };
const TOM: Record<string, string> = { reforcar: 'bg-fita text-white', curso: 'bg-sol text-sobre-sol', forte: 'bg-[#12683A] text-white', novo: 'bg-peca-2 text-apoio' };
function MapaJogo() {
  const data = hoje(), nos: Map<string, any> = useMemo(() => grafoJogo(E.mapaConhecimento(data), E.obter().treinos, data, tecnica), []), [lado, setLado] = useState('todos'), lista: any[] = partidas(nos, lado), [caminho, setCaminho] = useState<{ id: string; tipo?: string }[]>([]), trilha: { id: string; tipo?: string }[] = caminho.length && lista.some((x) => x.tecnica.id === caminho[0].id) ? caminho : lista.length ? [{ id: lista[0].tecnica.id }] : [], no = nos.get(trilha.at(-1)?.id as string);
  const placar = (x: any) => [x.eu && `Apliquei ${x.eu}×`, x.sofri && `Sofri ${x.sofri}×`].filter(Boolean).join(' · '), nota = (x: any) => <span className={cx('rounded-[3px] px-1.5 py-0.5 text-xs font-semibold', TOM[x.faixa])}>{NOTA[x.faixa]}{x.nota !== null && ` ${x.nota}%`}</span>;
  const ir = (id: string, tipo: string) => { const k = trilha.findIndex((x) => x.id === id); setCaminho(k >= 0 ? trilha.slice(0, k + 1) : [...trilha, { id, tipo }]); };
  return <Peca id="jogo-mapa" titulo="Mapa do meu jogo"><p className="apoio">Explore sequências da base a partir do seu placar. As porcentagens estimam o domínio pelo mapa de conhecimento.</p>
    <div className="padrao-filtros"><label>Filtrar início<select value={lado} onChange={(e) => { setLado(e.target.value); setCaminho([]); }}><option value="todos">Todas as técnicas</option><option value="eu">Apliquei no treino</option><option value="sofri">Sofri no treino</option></select></label><label>Começar por<select value={trilha[0]?.id ?? ''} disabled={!lista.length} onChange={(e) => setCaminho([{ id: e.target.value }])}>{lista.map((x) => <option key={x.tecnica.id} value={x.tecnica.id}>{x.tecnica.nome}{placar(x) && ` · ${placar(x)}`}</option>)}{!lista.length && <option value="">Sem registros</option>}</select></label></div>
    {!no ? <p role="status" className="mt-3">Registre a técnica no placar do treino para explorar este filtro.</p> : <div className="mt-4">{trilha.length > 1 && <div className="mb-3 flex flex-wrap items-center gap-2">{trilha.slice(0, -1).map((x, i) => <span key={x.id} className="flex items-center gap-2"><button type="button" className="min-h-11 cursor-pointer font-semibold text-elo underline underline-offset-4" onClick={() => setCaminho(trilha.slice(0, i + 1))}>{nos.get(x.id).tecnica.nome}</button><span className="apoio">{trilha[i + 1].tipo === 'defesa' ? 'defesa' : 'continuação'} ›</span></span>)}</div>}
      <div className="rounded-[6px] bg-placa p-4 text-white"><p className="mb-1 text-sm">{no.tecnica.posicao_partida}</p><p className="letreiro mb-2 text-2xl">{no.tecnica.nome}</p>{nota(no)}{no.revisar && <span className="ml-2 text-sm">Revisar</span>}{placar(no) && <p className="mt-2 mb-0 text-sm">{placar(no)}</p>}<a className="mt-1 flex min-h-11 w-fit items-center font-semibold text-white" href={`#/tecnica/${no.tecnica.id}`}>Estudar técnica</a></div>
      <div className="mt-3 grid gap-4 md:grid-cols-2">{(lado === 'sofri' ? ['defesa', 'continuacao'] : ['continuacao', 'defesa']).map((tipo) => <div key={tipo}><h4>{tipo === 'defesa' ? 'Defesas contra a técnica' : 'Continuações'}</h4><div className="grid gap-1">{no[tipo].map((id: string) => { const x = nos.get(id); return <button key={id} type="button" className="flex min-h-14 cursor-pointer items-center gap-2 rounded-[5px] bg-peca-2 p-3 text-left hover:bg-sol-suave" onClick={() => ir(id, tipo)}><span className="flex-1 leading-tight font-semibold">{x.tecnica.nome}</span>{nota(x)}</button>; })}{!no[tipo].length && <p className="apoio">Nenhuma ligação cadastrada.</p>}</div></div>)}</div></div>}</Peca>;
}

const semAcento = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
function MapaSaber() {
  const itens: any[] = useMemo(() => (E.mapaConhecimento() as any[]).map((x) => { const t = x.tecnica, grupo = (posicaoDoTexto(t.posicao_partida) as any)?.nome || t.posicao_partida || 'Outras técnicas'; return { ...x, grupo, busca: semAcento(`${grupo} ${t.nome} ${t.id}`) }; }).sort((a, b) => (a.nota ?? 101) - (b.nota ?? 101) || a.tecnica.nome.localeCompare(b.tecnica.nome, 'pt-BR')), []);
  const [aberto, setAberto] = useState(false), [texto, setTexto] = useState(''), [filtro, setFiltro] = useState(''), termos = semAcento(useDeferredValue(texto).trim()).split(/\s+/), quantos = (f: string) => itens.filter((x) => x.faixa === f).length;
  const sel = aberto ? itens.filter((x) => (filtro === 'revisar' ? x.revisar : !filtro || x.faixa === filtro) && termos.every((s) => x.busca.includes(s))) : [], grupos = new Map<string, any[]>(); for (const x of sel) grupos.set(x.grupo, [...(grupos.get(x.grupo) ?? []), x]);
  return <Peca id="jogo-saber" titulo="Mapa de conhecimento"><p className="apoio">{itens.filter((x) => x.nota !== null).length} de {itens.length} técnicas com estimativa. Abra uma posição para ver o que reforçar primeiro.</p>
    {/* As 500 técnicas em uma barra só: quanto já é forte, quanto falta. */}
    <div className="mb-2 flex h-8 overflow-hidden rounded-[4px]" aria-hidden="true">{['forte', 'curso', 'reforcar', 'novo'].map((f) => <span key={f} className={TOM[f]} style={{ width: `${(100 * quantos(f)) / itens.length}%` }} />)}</div>
    <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">{['forte', 'curso', 'reforcar', 'novo'].map((f) => <span key={f} className="inline-flex items-center gap-1.5"><i className={cx('size-3 rounded-[2px]', TOM[f])} />{NOTA[f]}: {quantos(f)}</span>)}</p>
    <Dobra titulo="Explorar por posição" aoMudar={setAberto}><label className="campo" htmlFor="saber-busca">Posição ou técnica</label><input type="search" id="saber-busca" placeholder="Guarda fechada, triângulo…" autoComplete="off" value={texto} onChange={(e) => setTexto(e.target.value)} />
      <label className="campo" htmlFor="saber-filtro">Mostrar</label><select id="saber-filtro" value={filtro} onChange={(e) => setFiltro(e.target.value)}><option value="">Todas as técnicas</option><option value="revisar">Revisões pendentes</option>{Object.entries(NOTA).map(([id, nome]) => <option key={id} value={id}>{nome} ({quantos(id)})</option>)}</select>
      <Dobra className="mt-2" titulo="Como a estimativa funciona?"><p className="apoio">O quiz vale 50 pontos pela proporção de acertos. Passar no quiz vale mais 10, e passar de novo, 30 dias depois, 25. O último estudo vale 10 por uma semana e perde um ponto a cada três dias até zerar.</p><p className="apoio">A prática vale 15 pela média dos treinos. Cada técnica conta uma vez por treino. Vale 1 se saiu, meio se quase saiu e 0 se falhou. O plano tem prioridade sobre as falhas marcadas e o placar. Sofrer um golpe não diminui a nota de ataque.</p><p className="apoio">Sem prática registrada, os 85 pontos de estudo equivalem a 100%. Sem quiz, a técnica fica sem nota. Abaixo de 60% vale reforçar, de 60% a 84% está em evolução e a partir de 85% é ponto forte. A regra do exame continua a mesma.</p></Dobra>
      <p className="apoio" role="status">{sel.length ? `${sel.length} técnica${sel.length === 1 ? '' : 's'} em ${grupos.size} ${grupos.size === 1 ? 'posição' : 'posições'}` : aberto ? 'Nenhuma técnica encontrada. Tente outro filtro ou busca.' : ''}</p>
      {[...grupos].sort(([a], [b]) => a.localeCompare(b, 'pt-BR')).map(([nome, l]) => <Dobra key={`${nome}-${grupos.size <= 3}`} aberta={grupos.size <= 3} titulo={nome} resumo={l.length} className="border-t border-costura"><ul className="m-0 list-none p-0">{l.map((x) => <li key={x.tecnica.id}><a className="item" href={`#/tecnica/${x.tecnica.id}`}><span className="corpo"><span className="nome">{x.tecnica.nome}</span>{x.nota !== null && <Barra parte={x.nota / 100} />}<span className="meta">{[x.perguntas && `${x.acertos}/${x.perguntas} acertos${x.confirmada ? ', dominada' : ''}`, x.perguntas && x.dias !== null && (x.dias === 0 ? 'estudada hoje' : `há ${x.dias} dia${x.dias === 1 ? '' : 's'}`), x.treinos && `${x.pontos.toLocaleString('pt-BR')}/${x.treinos} no treino`, x.revisar && 'revisão pendente'].filter(Boolean).join(' · ')}</span></span><span className={cx('rounded-[3px] px-1.5 py-0.5 text-sm font-semibold', TOM[x.faixa])}>{x.nota === null ? 'Sem quiz' : `${x.nota}%`}</span></a></li>)}</ul></Dobra>)}</Dobra></Peca>;
}

export function MeuJogo() {
  return <div className="grid gap-4"><MapaDoRola /><Leitura /><Criador />
    <nav aria-label="Aprofundar meu jogo" className="grid gap-1.5 sm:grid-cols-3">{[['#/professor/lacunas', 'conversa', 'Minhas lacunas técnicas'], ['#/arvore', 'arvore', 'Árvore de decisões'], ['#/laboratorio', 'alvo', 'Laboratório de posições']].map(([href, icone, nome]) => <a key={href} href={href} className="flex min-h-14 items-center gap-3 rounded-peca bg-peca p-4 font-semibold text-tinta no-underline hover:bg-sol hover:text-sobre-sol"><Icone nome={icone} />{nome}</a>)}</nav>
    <Desempenho /><Padroes /><Finalizacoes /><MapaJogo /><MapaSaber /><RevisarRola /></div>;
}
