import { base, buscar, buscarGuias, nomeBloco, NOMES_FOCO, NOMES_MODALIDADE, serveNoFoco, tecnica } from '@tatame/nucleo/dados.js';
import * as E from '@tatame/nucleo/estado.js';
import { estudar } from '@tatame/nucleo/sessao.js';
import { useDeferredValue, useEffect, useRef, useState } from 'react';
import { useEstado } from '../base/estado';
import { irPara } from '../base/rota';
import { Tela } from '../casca/Tela';
import { Dobra } from '../pecas/Dobra';
import { Icone } from '../pecas/Icone';
import { Atalho, Botao, Chip, cx, ItemTecnica, Peca, Ponta, PontaTecnica } from '../pecas/pecas';
import { Capa3D, Galeria, temCapa } from './galeria';
import { ListaGuias } from './guias';
import type { Props } from './indice';
import { Pedidos } from './pedidos';

const feitas = (tr: any) => tr.ids.filter((id: string) => E.feita(id)).length;

/** Cada trilha é uma faixa: a cor cobre o que já foi aprovado. */
export function FaixaTrilha({ tr, atual }: { tr: any; atual?: boolean }) {
  const n = feitas(tr), parte = n / tr.ids.length;
  return (
    <a href={`#/trilha/${tr.id}`} className="group relative flex min-h-[76px] items-stretch overflow-hidden rounded-[4px] bg-peca text-tinta no-underline">
      <span aria-hidden="true" className="absolute inset-y-0 left-0 bg-sol-suave" style={{ width: `calc((100% - 58px) * ${parte})` }} />
      <span className="relative flex min-w-0 flex-1 flex-col justify-center px-4 py-2.5"><strong className="leading-tight font-bold group-hover:underline">{tr.nome}{atual && <span className="ml-2 rounded-[3px] bg-sol px-1.5 py-0.5 text-xs text-sobre-sol">Você está aqui</span>}</strong><span className="text-sm leading-snug text-apoio">{tr.descricao}</span></span>
      <span className="digito relative grid w-[58px] shrink-0 place-content-center bg-[#111] pt-1 text-center text-2xl text-white">{n}<span className="border-t border-white/50 text-base leading-5">{tr.ids.length}</span></span>
    </a>
  );
}

/** Ferramentas de estudo que abrem outra tela. */
const Porta = ({ href, icone, nome, desc }: { href: string; icone: string; nome: string; desc: string }) => (
  <a href={href} className="flex items-start gap-3 rounded-peca bg-peca p-4 text-tinta no-underline hover:bg-sol hover:text-sobre-sol [&:hover_*]:text-inherit"><Icone nome={icone} className="mt-0.5 size-7 text-elo" /><span><strong className="block text-lg leading-tight font-bold">{nome}</strong><span className="mt-1 block text-[.9375rem] leading-snug text-apoio">{desc}</span></span></a>
);

function Defesas({ aberta }: { aberta: boolean }) {
  const golpes: any[] = E.treinarDefesas();
  if (!golpes.length) return null;
  return (
    <Dobra id="defesas" aberta={aberta} titulo={<span className="text-xl">Treinar defesas</span>} resumo={tecnica(golpes[0].id).nome} className="rounded-peca bg-peca px-4 sm:px-5">
      <p className="apoio">Finalizações que você sofreu nos últimos 30 dias. Veja o movimento e teste a leitura da posição.</p>
      {golpes.map((g) => <div key={g.id}><h4>{tecnica(g.id).nome} · {g.vezes}×</h4>
        {g.defesas.map((id: string) => {
          const t = tecnica(id);
          return <div key={id} className="mb-4"><p className="mb-2">{t.nome}</p><div className="flex flex-wrap gap-2">
            <a className="chip" href={`#/tecnica/${id}`}>{t.videos.some((v: any) => !v.revisao) ? 'Ver vídeo' : t.videos.length ? 'Vídeo de revisão' : 'Ver ficha'}</a>
            {base.tecnicasComBoneco?.includes(id) && <a className="chip" href={`#/tecnica/${id}#movimento`}>Treinar em 3D</a>}
            {!E.descansaAte(id) && <Chip data-defesa={id} onClick={() => estudar('avulsa', { tecnicaId: id }, irPara)}>Quiz da defesa</Chip>}</div></div>;
        })}</div>)}
    </Dobra>
  );
}

let lembrado = ''; // a busca continua lá quando a pessoa volta da ficha
export default function Estudar({ ancora }: Props) {
  const estado = useEstado(), foco: string = estado.config.foco ?? 'todas', [texto, setTexto] = useState(lembrado), termo = useDeferredValue(texto.trim());
  const [aba, setAba] = useState<'sequencia' | 'principio' | 'bloco'>('sequencia'), [todas, setTodas] = useState(false), evolucao = useRef<HTMLHeadingElement>(null);
  lembrado = texto;
  const pend = E.revisoesPendentes().length, sorteio = base.tecnicas.filter((t: any) => E.estudada(t.id) && !E.descansaAte(t.id) && serveNoFoco(t, foco)).length, seq = estado.sequencia, tam = E.tamanhoSequencia();
  const atual: any = estado.trilhaAtual, trAtual: any = atual && base.trilhaPorId.get(atual.id), serve = (id: string) => serveNoFoco(tecnica(id), foco);
  // Trilha aparece se pelo menos metade das técnicas serve para o foco.
  const trilhas: any[] = (base.trilhas as any)[aba].filter((tr: any) => foco === 'todas' || tr.ids.filter(serve).length * 2 >= tr.ids.length);
  const noFoco = base.tecnicas.filter((t: any) => serveNoFoco(t, foco) && !E.descansaAte(t.id)).length, evo = E.resumoEvolucao(), pr = E.prontidaoExame();
  const achadas: any[] = termo ? buscar(termo, base.tecnicas.length, estado.videosCustom) : [], guias = termo ? buscarGuias(termo) : [];
  const dentro = achadas.filter((t) => serveNoFoco(t, foco)), vistas = [...dentro, ...achadas.filter((t) => !serveNoFoco(t, foco))].slice(0, 30);
  const videos = new Set(vistas.flatMap((t) => t.videos.map((v: any) => v.youtube_id))).size;
  const modo = (id: string) => estudar(id, {}, irPara);
  useEffect(() => { if (ancora === 'defesas') document.getElementById('defesas')?.scrollIntoView(); }, [ancora]);

  return (
    <>
      <section aria-label="Biblioteca de técnicas" className="bg-[#1440C4] text-white [--foco:#FFC72E]">
        <div className="mx-auto max-w-[calc(var(--largura)+2*var(--margem))] px-[var(--margem)] pt-6 pb-7 lg:pt-10 lg:pb-10">
          <h2 className="titulo-tela !mb-5">Estudar</h2>
          <label className="relative block"><Icone nome="busca" className="pointer-events-none absolute top-1/2 left-4 size-7 -translate-y-1/2 text-[#0B1E46]" grosso={2.6} />
            <input id="busca-bib" aria-label="Buscar técnica" type="search" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={`Buscar em ${base.tecnicas.length} técnicas`} maxLength={400} autoComplete="off"
              className="!h-16 !border-0 !bg-white !pl-14 !text-xl !font-semibold !text-[#0B1E46] placeholder:font-medium placeholder:text-[#4A5877]" /></label>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Foco do estudo">
            {Object.entries(NOMES_FOCO).map(([k, r]) => <button key={k} type="button" data-foco-estudo={k} aria-pressed={foco === k} onClick={() => E.definirConfig({ foco: k })} className={cx('min-h-11 cursor-pointer rounded-controle px-4 font-semibold', foco === k ? 'bg-sol text-sobre-sol' : 'bg-white/15 hover:bg-white/25')}>{r as string}</button>)}
          </div>
          {!termo && <p className="mt-4 mb-0 text-[.9375rem]">Descreva o que aconteceu no rola ou procure por nome, posição, código ou link do YouTube. Por exemplo: {['Defesa de single leg', 'Defesa de double leg', 'Ezequiel'].map((q, i) => <span key={q}>{i > 0 && ', '}<button type="button" data-busca-rapida className="inline-flex min-h-11 items-center cursor-pointer underline underline-offset-4" onClick={() => setTexto(q)}>{q}</button></span>)}.</p>}
        </div>
      </section>
      <Tela className="grid gap-8">
        {termo && (
          <Peca titulo="Resultados">
            <p className="apoio" role="status">{!vistas.length ? (guias.length ? 'Resultados em guias de estudo' : 'Nenhuma técnica encontrada.') : `${vistas.length === achadas.length ? vistas.length : `${vistas.length} de ${achadas.length}`} técnica${achadas.length === 1 ? '' : 's'} · ${videos} vídeo${videos === 1 ? '' : 's distintos'}`}</p>
            {!achadas.length && !guias.length && <Pedidos termo={termo} />}
            <ListaGuias guias={guias} limite={4} />
            <ul className="lista lg:grid lg:grid-cols-2 lg:gap-x-6" data-bib>{vistas.flatMap((t, i) => [
              i === dentro.length && <li key="fora" className="apoio mt-3 lg:col-span-2">Fora do foco “{(NOMES_FOCO as any)[foco]}”</li>,
              <li key={t.id} className="resultado-exame">{temCapa(t.id) && <Capa3D id={t.id} />}<ItemTecnica t={t} antes={<PontaTecnica p={E.progresso(t.id)} />} depois={<></>} meta={`${t.id} · ${nomeBloco(t.bloco)} · ${(NOMES_MODALIDADE as any)[t.modalidade]} · ${t.videos.length} vídeo${t.videos.length === 1 ? '' : 's'}`} /></li>,
            ])}</ul>
            <Botao tom="texto" data-perguntar onClick={() => irPara('#/professor', texto.trim())}>Perguntar ao professor</Botao>
          </Peca>
        )}

        <section aria-labelledby="t-quiz" className="grid gap-1 lg:grid-cols-4">
          <h3 id="t-quiz" className="col-span-full mb-2 text-2xl">Treinar com perguntas</h3>
          {trAtual && <button type="button" data-continuar onClick={() => estudar('trilha', { trilhaId: trAtual.id, indice: atual.indice < trAtual.ids.length ? atual.indice : 0 }, irPara)} className="encaixe col-span-full flex min-h-[96px] cursor-pointer items-center gap-4 rounded-peca bg-sol p-4 text-left text-sobre-sol sm:p-5">
            <Icone nome="tocar" className="size-9" grosso={2.6} /><span className="min-w-0"><strong className="letreiro block text-[1.375rem]">{atual.indice < trAtual.ids.length ? tecnica(trAtual.ids[atual.indice])?.nome : 'Recomeçar trilha'}</strong><span className="mt-1 block text-[.9375rem]">Continuar {trAtual.nome}, {Math.min(atual.indice + 1, trAtual.ids.length)} de {trAtual.ids.length}</span></span></button>}
          {([['revisoes', 'Revisões pendentes', pend ? `${pend} para hoje` : 'Nada para revisar agora', !pend], ['revisao-aleatoria', 'Sorteio de revisão', sorteio ? `${sorteio} ${sorteio === 1 ? 'técnica disponível' : 'técnicas disponíveis'} agora` : 'O que você passou descansa 30 dias', !sorteio],
            ['desafio', 'Desafio', foco === 'todas' ? `Entre ${noFoco} técnicas` : `Entre as ${noFoco} que servem para ${(NOMES_FOCO as any)[foco].toLowerCase()}`, false], ['desafio-evolucao', 'Desafio de evolução', `${evo.total} técnicas além do exame`, false]] as [string, string, string, boolean][]).map(([id, nome, meta, parado]) => (
            <button key={id} type="button" data-modo={id} disabled={parado} onClick={() => modo(id)} className="flex min-h-[84px] cursor-pointer flex-col justify-center rounded-peca bg-peca p-4 text-left text-tinta hover:bg-sol-suave disabled:cursor-default disabled:bg-peca-2"><strong className="text-lg leading-tight font-bold">{nome}</strong><span className="text-sm text-apoio">{meta}</span></button>))}
          <p className="col-span-full mt-2 mb-0 flex flex-wrap items-center gap-3 text-sm text-apoio"><Ponta graus={seq.progresso} total={tam} rotulo={`${seq.progresso} de ${tam} análises aprovadas`} />{seq.progresso} de {tam} análises aprovadas. {seq.completasNoNivel} de {E.SEQUENCIAS_PARA_SUBIR} sequências para subir de nível{seq.nivel === 2 ? ' (nível máximo)' : ''}.</p>
        </section>

        <section aria-labelledby="t-trilhas">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h3 id="t-trilhas" className="m-0 text-2xl">Trilhas</h3>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Tipo de trilha">{([['sequencia', 'Por sequência'], ['principio', 'Por princípio'], ['bloco', 'Por bloco']] as const).map(([k, r]) => <Chip key={k} data-aba-trilha={k} marcado={aba === k} onClick={() => setAba(k)}>{r}</Chip>)}</div></div>
          <div className="grid gap-1.5 lg:grid-cols-2">
            {(todas ? trilhas : trilhas.slice(0, 8)).flatMap((tr, i, l) => [
              todas && tr.fase && l[i - 1]?.fase !== tr.fase && <h4 key={`f-${tr.fase}`} ref={tr.fase === 'evolucao' ? evolucao : undefined} tabIndex={-1} className="col-span-full mt-4 mb-1">{base.fases.find((f: any) => f.id === tr.fase)?.nome}</h4>,
              <FaixaTrilha key={tr.id} tr={tr} atual={tr.id === atual?.id} />,
            ])}
          </div>
          {trilhas.length > 8 && <Botao tom="contorno" className="mt-3" onClick={() => setTodas(!todas)}>{todas ? 'Mostrar menos' : `Ver as ${trilhas.length} trilhas`}</Botao>}
        </section>

        <div className="grid gap-4"><Defesas aberta={ancora === 'defesas'} /><Galeria /></div>

        <nav aria-label="Explorar e praticar"><h3 className="mb-3 text-2xl">Explorar</h3>
          <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
            <Porta href="#/posicoes" icone="mapa" nome="Mapa de posições" desc="Diga onde você está e veja o que fazer dali." />
            <Porta href="#/arvore" icone="arvore" nome="Árvore de decisões" desc="Explore reações e defesas a partir de uma técnica." />
            <Porta href="#/laboratorio" icone="alvo" nome="Laboratório de posições" desc="Escolha uma posição e teste sua próxima ação." />
            <Porta href="#/simulado" icone="prancheta" nome="Exame simulado" desc="O app chama a técnica, você demonstra e confere." />
            <Porta href="#/ciclo" icone="alvo" nome="Ciclo de duas semanas" desc="Um tema por vez: o foco e as missões puxam para ele." />
            <Porta href="#/emcasa" icone="corpo" nome="Aula em casa" desc="15 minutos sozinho, com o boneco e o relógio." />
            <Porta href="#/folha" icone="prancheta" nome="Folha do exame" desc="O roteiro em uma lista, para imprimir ou levar à aula." />
            <Porta href="#/caderno" icone="caderno" nome="Caderno da aula" desc="O que o professor ensinou, ligado a cada técnica." />
            <Porta href="#/guias" icone="estudar" nome={`${base.guias.length} guias de estudo`} desc="Movimentos em três passos, para consulta rápida." />
            {!!base.lutas?.length && <Porta href="#/lutas" icone="trofeu" nome="Lutas de verdade" desc={`${base.lutas.length} lutas lance a lance, com as lições de cada uma.`} />}
            <Porta href="#/professor" icone="conversa" nome="Professor particular" desc="Tire uma dúvida com a base do app." />
          </div></nav>

        <Peca fundo="placa" titulo="Além do exame" ao_lado={<span className="digito text-3xl">{evo.feitas}<span className="text-[.6em] opacity-75">/{evo.total}</span></span>}>
          <p className="max-w-[60ch]">{evo.feitas} feitas e {evo.dominadas} dominadas. Cada técnica mostra a base do exame que ela pressupõe.{pr.estudadas / pr.total < 0.3 ? ' Avance antes na base do exame.' : ''}</p>
          <Atalho tom="contorno" href="#/estudar" data-trilhas-evo onClick={(e) => { e.preventDefault(); if (aba === 'principio') setAba('sequencia'); setTodas(true); setTimeout(() => { evolucao.current?.scrollIntoView({ block: 'center' }); evolucao.current?.focus({ preventScroll: true }); }, 60); }}>Ver trilhas de evolução</Atalho>
        </Peca>
      </Tela>
    </>
  );
}
