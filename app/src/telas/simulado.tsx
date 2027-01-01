// Exame simulado: o app chama a técnica, o aluno demonstra, confere os passos e diz como foi.
import { gravarLocal, lerLocal } from '@tatame/nucleo/armazenamento.js';
import { base, nomeBloco, tecnica } from '@tatame/nucleo/dados.js';
import { dataCurta, hoje, somarDias } from '@tatame/nucleo/datas.js';
import * as E from '@tatame/nucleo/estado.js';
import { estudar } from '@tatame/nucleo/sessao.js';
import { usuarioAtual } from '@tatame/nucleo/sincronizacao.js';
import { toast } from '@tatame/nucleo/ui.js';
import { MAX_TEXTO } from '@tatame/regras/caderno.js';
import { orientarAluno } from '@tatame/regras/treinador.js';
import * as S from '@tatame/regras/simulado.js';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { irPara } from '../base/rota';
import { n } from '../base/texto';
import { Tela } from '../casca/Tela';
import { Conferir } from '../pecas/Conferir';
import { TopoJogo } from '../pecas/Jogo';
import { Botao, ItemTecnica, Peca } from '../pecas/pecas';

type Aberto = { ids: string[]; itens: any[]; conferindo: '' | 'fez' | 'esqueceu' | 'escrevendo' | 'escrita'; em: number; texto?: string; lembrados?: number[] };
// O celular pode fechar a página no meio da demonstração: o simulado aberto fica só neste aparelho.
const chave = () => { const u: any = usuarioAtual(); return 'tatame.simulado.v1.' + (u?.uid ? 'conta.' + encodeURIComponent(u.uid) : 'visitante'); };
const VALE = 24 * 3600e3;
export function simuladoAberto(): Aberto | null {
  const x: any = lerLocal(chave());
  if (!x || !Array.isArray(x.ids) || !x.ids.length || !Array.isArray(x.itens) || x.itens.length >= x.ids.length || !(Date.now() - x.em < VALE) || x.ids.some((id: string) => !tecnica(id))) return null;
  return x;
}

export default function Simulado() {
  const [x, setX] = useState<Aberto | null>(null), [fim, setFim] = useState<any[] | null>(null), [anotado, setAnotado] = useState(false), [, refazer] = useState(0), casa = useRef<HTMLDivElement>(null), primeira = useRef(true);
  const [adaptar, setAdaptar] = useState(false);
  const feitos: any[] = E.obter().jogos.simulados;
  const guardar = (novo: Omit<Aberto, 'em'> | null) => { const y = novo && { ...novo, em: Date.now() }; gravarLocal(chave(), y); setX(y); };
  const comecar = (ids: string[]) => { setFim(null); setAnotado(false); guardar({ ids, itens: [], conferindo: '' }); };
  const encerrar = (itens: any[]) => { guardar(null); E.registrarSimulado(itens); setFim(itens); };
  useLayoutEffect(() => {
    if (primeira.current) { primeira.current = false; return; }
    const alvo = casa.current!.querySelector<HTMLElement>(x?.conferindo === 'escrevendo' ? '#de-memoria' : x?.conferindo ? '#t-conferir' : '[data-foco]');
    alvo?.focus({ preventScroll: true });
    if (x?.conferindo) alvo?.scrollIntoView({ block: 'nearest' }); else scrollTo(0, 0);
  }, [x?.itens.length, x?.conferindo, !!fim, !x]);
  const casca = (onde: string, c: ReactNode) => <Tela estreita><div ref={casa} className="simulado"><TopoJogo voltar={['#/planejamento/exame', 'Exame']} onde={onde} />{c}</div></Tela>;

  if (fim) {
    const de = (r: string) => fim.filter((i) => i.r === r).map((i) => tecnica(i.id)), falta = [...de('esqueceu'), ...de('travou')], ids = falta.map((t) => t.id), quiz = ids.filter((id) => !E.descansaAte(id));
    const grupo = (titulo: string, ts: any[]) => !!ts.length && <Peca titulo={titulo}><ul className="lista">{ts.map((t) => <li key={t.id}><ItemTecnica t={t} meta={`${nomeBloco(t.bloco)}${t.obrigatoria ? ' · obrigatória' : ''}`} /></li>)}</ul></Peca>;
    return casca('Fim do simulado', <div className="grid gap-4"><Peca fundo="sol"><h2 className="letreiro mb-3 text-[2rem]" tabIndex={-1} data-foco>{S.placar(fim)}</h2><p className="m-0">{falta.length ? `${n(falta.length, 'técnica precisa', 'técnicas precisam')} de treino. Leve a lista para a próxima aula.` : fim.some((i) => i.escrita) ? 'Os passos estão na memória. No tatame, demonstre as que você só escreveu.' : 'Tudo saiu do começo ao fim. No próximo, tente o tamanho maior.'}</p></Peca>
      {grupo('Esqueci', de('esqueceu'))}{grupo('Travei', de('travou'))}
      <div className="flex flex-wrap gap-2">{!!falta.length && <>{!!quiz.length && <Botao data-estudar onClick={() => estudar('simulado', { fila: quiz, tecnicaId: quiz[0] }, irPara)}>Fazer o quiz delas</Botao>}<Botao tom="contorno" data-refazer onClick={() => comecar(ids)}>Refazer só essas</Botao></>}<Botao tom="leve" data-outro onClick={() => setFim(null)}>Novo simulado</Botao></div>
      <p className="apoio m-0">O resultado não muda a meta do dia nem as revisões. Sem técnica nova para ver, o plano do exame reforça primeiro o que travou aqui.</p></div>);
  }
  if (!x) {
    const sinais = orientarAluno(E.obter(), base.tecnicas, hoje(), Infinity).sugestoes;
    const preparo = S.preparacao(base.tecnicas, feitos, sinais);
    preparo.reforcos = S.priorizarErros(preparo.reforcos, E.obter(), somarDias(hoje(), -29), hoje());
    const pessoal = adaptar && preparo.reforcos.length > 0;
    const fontes = ['simulado', 'treino', 'quiz'].map((origem) => {
      const total = preparo.reforcos.filter((r: any) => r.origem === origem).length;
      return total ? `${total} do ${origem}` : null;
    }).filter(Boolean).join(' · ');
    const semana = S.daSemana(E.obter(), base.tecnicas, hoje()), aberto = simuladoAberto(), falta: any[] = S.faltaram(feitos, base.tecnicas), ultimo: any = S.inteiros(feitos).at(-1);
    return casca('', <><h2 className="titulo-tela" tabIndex={-1} data-foco>Exame simulado</h2><p>O app chama uma técnica do roteiro. Você demonstra sem consultar, confere os passos e marca como foi.</p>
      <div className="grid gap-4">{aberto && <Peca fundo="sol" titulo="Simulado em andamento"><p>Você está na técnica {aberto.itens.length + 1} de {aberto.ids.length}.</p><div className="flex flex-wrap gap-2"><Botao data-continuar onClick={() => setX(aberto)}>Continuar</Botao><button type="button" className="botao texto !text-sobre-sol" data-descartar onClick={() => { guardar(null); refazer((k) => k + 1); }}>Descartar</button></div></Peca>}
        {semana && <Peca fundo={semana.feito || aberto ? undefined : 'sol'} titulo={semana.diario ? 'Simulado de hoje' : 'Simulado da semana'} ao_lado={semana.feito && <span className="selo certo">Feito</span>}><p>{semana.feito ? semana.diario ? 'O de hoje já foi. Amanhã vem outro, com as próximas da fila.' : 'O desta semana já foi. Na segunda vem outro.' : `${n(semana.ids.length, 'técnica', 'técnicas')} que você já passou no quiz, começando pelas que estão há mais tempo paradas.${semana.dias > 6 ? ` A mais antiga, há ${semana.dias} dias.` : ''}`}</p><Botao tom={semana.feito || aberto ? 'contorno' : 'acao'} data-semanal onClick={() => comecar(semana.ids)}>{semana.feito ? 'Fazer mais um' : 'Começar'}</Botao></Peca>}
        {(preparo.demonstradas > 0 || preparo.reforcos.length > 0) && <Peca titulo="Sua preparação">
          <div className="grid grid-cols-2 gap-3" data-preparo>
            <div><strong className="digito block text-3xl">{preparo.demonstradas ? `${preparo.completas} / ${preparo.demonstradas}` : '—'}</strong> demonstrações completas</div>
            <div><strong className="digito block text-3xl">{preparo.completasObrigatorias} / {preparo.obrigatorias}</strong> obrigatórias completas</div>
          </div>
          <p className="apoio mt-3">Você tentou demonstrar {preparo.demonstradas} de {preparo.total} técnicas. Só a última tentativa física de cada uma entra no placar.</p>
          {preparo.reforcos.length > 0 && <label className="flex min-h-11 cursor-pointer items-center gap-3">
            <input type="checkbox" data-personalizar checked={pessoal} onChange={e => setAdaptar(e.target.checked)} />
            <span><strong>Personalizar simulado</strong><span className="apoio block">Reforço · {fontes}. Erros em dias diferentes nos últimos 30 dias e técnicas ainda em estudo ganham prioridade.</span></span>
          </label>}
        </Peca>}
        <Peca titulo={aberto ? 'Ou comece outro' : 'Quantas técnicas?'}><div className="grid grid-cols-3 gap-1">{([['curto', 'Rápido'], ['medio', 'Médio'], ['longo', 'Completo']] as const).map(([k, nome]) => <button key={k} type="button" data-tamanho={k} onClick={() => comecar(pessoal ? S.personalizado(base.tecnicas, feitos, k, Date.now(), preparo.reforcos) : S.sortear(base.tecnicas, feitos, k, Date.now()) as any)} className="cursor-pointer rounded-[5px] bg-acao p-3 text-left text-sobre-acao"><span className="digito block pt-1 text-5xl">{(S.TAMANHOS as any)[k]}</span><span className="font-semibold">{nome}</span></button>)}</div>
          <p className="apoio mt-3">{pessoal ? 'Até metade das vagas é reservada para reforço. As demais seguem o sorteio do roteiro.' : 'Entram obrigatórias e técnicas de vários blocos, primeiro as que nunca caíram.'} O examinador pode pedir outras técnicas.</p><p className="apoio m-0"><strong>Com parceiro:</strong> combine o ritmo e solte ao primeiro sinal. <strong>Sozinho:</strong> faça devagar, no ar, e fale os passos em voz alta. Quedas, só no tatame e com parceiro.</p></Peca>
        {ultimo && <Peca titulo="Último simulado"><p>Em {dataCurta(ultimo.data)}: {S.placar(ultimo.itens)}.</p>{!!falta.length && <Botao tom="contorno" largo data-refazer onClick={() => comecar(falta.slice(0, S.TAMANHOS.medio).map((t) => t.id))}>Refazer {falta.length === 1 ? 'a que faltou' : `${Math.min(falta.length, S.TAMANHOS.medio)} que faltaram`}</Botao>}</Peca>}</div></>);
  }

  const t = tecnica(x.ids[x.itens.length]), texto = typeof x.texto === 'string' ? x.texto : '', lembrados = new Set((Array.isArray(x.lembrados) ? x.lembrados : []).filter((i) => t.passos[i])), antes: any = x.conferindo === 'escrita' && S.ultimaEscrita(feitos, t.id);
  const proxima = (item: any) => { const itens = [...x.itens, item]; setAnotado(false); if (itens.length === x.ids.length) encerrar(itens); else guardar({ ids: x.ids, itens, conferindo: '' }); };
  return casca(`${x.itens.length + 1} de ${x.ids.length}`, <>
    <p className="apoio m-0">{nomeBloco(t.bloco)}{t.obrigatoria && <> · <strong>obrigatória</strong></>}</p><h2 className="titulo-tela simulado-nome !mt-2" tabIndex={-1} data-foco>{t.nome}</h2><p>Começa em: <strong>{t.posicao_partida}</strong></p>{t.seguranca && <p className="simulado-cuidado"><strong>Cuidado:</strong> {t.seguranca}</p>}
    {x.conferindo === 'escrevendo' ? <><label htmlFor="de-memoria" className="font-bold">Escreva os passos, do começo ao fim</label><textarea id="de-memoria" rows={7} maxLength={MAX_TEXTO} aria-describedby="de-memoria-apoio" className="mt-2" value={texto} onChange={(e) => guardar({ ...x, texto: e.target.value })} />
      <p className="apoio mt-2" id="de-memoria-apoio">Pode ditar pelo teclado. O texto fica neste aparelho e some depois; o app guarda só quantos passos vieram.</p><Botao largo alto data-comparar disabled={!texto.trim()} onClick={() => guardar({ ...x, conferindo: 'escrita' })}>Comparar com a ficha</Botao><Botao tom="leve" largo className="mt-2" data-voltar onClick={() => guardar({ ...x, conferindo: '' })}>Prefiro demonstrar</Botao></>
      : x.conferindo === 'escrita' ? <div className="grid gap-4"><Peca titulo={<span id="t-conferir" tabIndex={-1}>O que você escreveu</span>}><p className="simulado-texto m-0">{texto}</p></Peca>
        <Peca titulo="Quais passos estavam aí?"><p className="apoio">Marque só o que você escreveu, mesmo com outras palavras. Sem marcar nenhum, conta como esquecida.{antes && ` Da última vez, vieram ${antes.passos[0]} de ${antes.passos[1]}.`}</p>
          {t.passos.map((p: string, i: number) => <label key={i} className="carta-linha"><input type="checkbox" data-lembrado={i} checked={lembrados.has(i)} onChange={(e) => { if (e.target.checked) lembrados.add(i); else lembrados.delete(i); setAnotado(false); guardar({ ...x, lembrados: [...lembrados] }); }} /><span className="corpo">{p}</span></label>)}<p className="mt-3 mb-0"><strong>Erro comum:</strong> {t.erro_comum}</p></Peca>
        <Botao largo alto data-guardar onClick={() => proxima(S.daEscrita(t.id, lembrados.size, t.passos.length))}>Próxima</Botao><Botao tom="contorno" largo data-anotar disabled={anotado} onClick={() => { E.salvarNota({ data: hoje(), texto: S.textoEscrita(t.passos, lembrados), tecnicaIds: [t.id] } as any); setAnotado(true); toast('Guardado no caderno.'); }}>Guardar no caderno o que faltou</Botao></div>
        : x.conferindo ? <><Conferir t={t} />{x.conferindo === 'esqueceu' ? <Botao largo alto className="mt-4" data-r="esqueceu" onClick={() => proxima({ id: t.id, r: 'esqueceu' })}>Próxima</Botao> : <><h3 id="q-como" className="mt-5">Como foi?</h3><div className="simulado-respostas" role="group" aria-labelledby="q-como">{Object.entries(S.RESULTADOS).map(([k, r]) => <Botao key={k} tom="contorno" alto data-r={k} onClick={() => proxima({ id: t.id, r: k })}>{r as string}</Botao>)}</div></>}</>
          : <><p>Demonstre do começo ao fim, sem consultar.</p><Botao largo alto data-conferir="fez" onClick={() => guardar({ ...x, conferindo: 'fez' })}>Já fiz, conferir</Botao><Botao tom="leve" largo className="mt-2" data-conferir="esqueceu" onClick={() => guardar({ ...x, conferindo: 'esqueceu' })}>Não lembro</Botao><Botao tom="texto" className="mt-2" data-escrever onClick={() => guardar({ ...x, conferindo: 'escrevendo' })}>Sem espaço? Escreva os passos</Botao></>}
    {!!x.itens.length && <div className="mt-4"><Botao tom="texto" data-encerrar onClick={() => encerrar(x.itens)}>Encerrar aqui e ver o resultado</Botao></div>}</>);
}
