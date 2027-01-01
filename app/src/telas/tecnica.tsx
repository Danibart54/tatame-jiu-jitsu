import {Comparar} from '../pecas/Comparar'
import { carregarBonecos } from '@tatame/jogos/acervo.js';
import { base, baseDoExame, faseDe, nomeBloco, tecnica } from '@tatame/nucleo/dados.js';
import * as E from '@tatame/nucleo/estado.js';
import { estudar } from '@tatame/nucleo/sessao.js';
import { montarMovimento } from '@tatame/jogos/movimento.js';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useEstado } from '../base/estado';
import { Ilha } from '../base/Ilha';
import { irPara } from '../base/rota';
import { Tela } from '../casca/Tela';
import { BotaoQuiz } from '../pecas/BotaoQuiz';
import { Icone } from '../pecas/Icone';
import { Botao, ItemTecnica, Modalidade, Nivel, Peca, PontaTecnica, Selo } from '../pecas/pecas';
import { Video } from '../pecas/Video';
import { NotasDaTecnica } from './caderno';
import { Ficha } from './ficha';
import { ListaGuias } from './guias';
import type { Props } from './indice';
import { daParaSentir } from './sentir';
import { abrirModoTatame } from './treino';

/** O nome da técnica em letreiro, sobre a placa marinho. Abre a ficha e cada etapa do quiz. */
export function PlacaTecnica({ t, topo, children }: { t: any; topo: ReactNode; children?: ReactNode }) {
  return (
    <section className="placa-nova bg-[#0B1E46] text-white [--foco:#FFC72E]">
      <div className="mx-auto max-w-[calc(var(--largura)+2*var(--margem))] px-[var(--margem)] pt-2 pb-5 lg:pt-5 lg:pb-7">
        {topo}
        <h2 className="letreiro mt-1 mb-3 text-[clamp(1.75rem,7.4vw,3.25rem)] text-balance [overflow-wrap:anywhere]">{t.nome}</h2>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[.9375rem] [&_.nivel]:text-white [&_.selo:not(.sol,.certo)]:bg-white/15 [&_.selo:not(.sol,.certo)]:text-white [&_.selo:not(.sol,.certo)]:shadow-none">
          <Nivel n={t.nivel} /><span>{nomeBloco(t.bloco)}</span><Modalidade t={t} />
          {t.obrigatoria && <Selo tom="sol">Obrigatória do exame</Selo>}{E.feita(t.id) && <Selo tom="certo">{E.dominada(t.id) ? 'Dominada' : 'Feita'}</Selo>}
        </div>
        {children}
      </div>
    </section>
  );
}

/** Técnica de evolução mostra a base do exame em que se apoia. */
function Base({ t }: { t: any }) {
  if (faseDe(t) === 'exame') return null;
  const bases: any[] = baseDoExame(t), prontas = bases.filter((b) => E.progresso(b.id).aprovacoes > 0).length;
  return <Peca titulo="Base do exame para esta técnica" ao_lado={<span className="text-sm text-apoio">{prontas} de {bases.length} aprovadas</span>}>
    <p className="apoio">{prontas === bases.length ? 'Você já passou na base. Bom momento para evoluir.' : 'Vale estudar antes a base que ainda falta: a técnica avançada parte dela.'}</p>
    <ul className="lista">{bases.map((b) => <li key={b.id}><ItemTecnica t={b} antes={<PontaTecnica p={E.progresso(b.id)} />} meta={nomeBloco(b.bloco)} depois={<Nivel n={b.nivel} />} /></li>)}</ul></Peca>;
}

function Movimento({ t, chegar }: { t: any; chegar: boolean }) {
  const [vez, setVez] = useState(0), [erro, setErro] = useState(false), area = useRef<HTMLElement>(null);
  useEffect(() => { if (chegar) { area.current!.scrollIntoView({ block: 'center' }); area.current!.focus({ preventScroll: true }); } }, [chegar]);
  return (
    <section ref={area} id="movimento" tabIndex={-1} aria-label="Bonecos articulados" className="cartao mov m-0">
      {erro ? <><p>Não foi possível carregar a animação.</p><Botao tom="contorno" onClick={() => { setErro(false); setVez(vez + 1); }}>Tentar novamente</Botao></>
        : <Ilha chave={vez} montar={async (el) => {
          el.textContent = 'Carregando movimento…';
          try {
            const banco = await carregarBonecos(t.bloco);
            // O painel troca a classe da própria área (modo espelho), por isso recebe a seção.
            if (el.isConnected) montarMovimento(el, t, banco, async (id: string) => { const outra = tecnica(id); return [outra, await carregarBonecos(outra.bloco)]; });
          } catch { if (el.isConnected) setErro(true); }
        }} />}
    </section>
  );
}

export default function Tecnica({ param, ancora }: Props) {
  useEstado();
  const t = tecnica(param), youtube = useRef<string | null>(null);
  useEffect(() => { if (!t) irPara('#/estudar'); }, [t]);
  if (!t) return null;
  const p: any = E.progresso(t.id), boneco = base.tecnicasComBoneco?.includes(t.id), guias = base.guias.filter((g: any) => g.tecnica_id === t.id || g.defende?.includes(t.id));
  const praticas = [['arvore', 'arvore', 'Árvore de decisões'], ['laboratorio', 'alvo', 'Laboratório'], ['filmar', 'camera', 'Filme-se e compare'], ...(daParaSentir(t) ? [['sinta', 'coracao', 'Assista e sinta']] : [])];
  return (
    <>
      <PlacaTecnica t={t} topo={<button type="button" className="voltar !m-0 !text-white" data-voltar onClick={() => irPara('voltar')}><Icone nome="voltar" />Voltar</button>}>
        {!!t.apelidos?.length && <p className="mt-3 mb-0 text-[.9375rem] text-[#C9D5F2]">Também chamada de {t.apelidos.slice(0, 4).join(', ')}</p>}
        <div className="mt-5 flex flex-wrap gap-2">
          <BotaoQuiz id={t.id} refazer opcoes={() => ({ youtubeId: youtube.current })} tom="sol" alto className="flex-[1_1_260px] lg:flex-none lg:px-8" data-analisar>Analisar esta posição, 5 perguntas</BotaoQuiz>
          {boneco && <button type="button" data-ver-movimento className="botao alto flex-1 !bg-white/15 !text-white lg:flex-none" onClick={() => { const m = document.getElementById('movimento')!; m.scrollIntoView({ block: 'start' }); m.focus({ preventScroll: true }); }}><Icone nome="expandir" className="size-5" />Ver em 3D</button>}
          <button type="button" data-na-aula className="botao alto flex-1 !bg-white/15 !text-white lg:flex-none" onClick={() => abrirModoTatame(t)}><Icone nome="corpo" className="size-5" />Na aula</button>
        </div>
      </PlacaTecnica>
      <Tela className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-start lg:gap-6">
        <div className="grid min-w-0 gap-5">
          <Video t={t} aoSelecionar={(id) => { youtube.current = id; }} />
          {boneco && <Movimento t={t} chegar={ancora === 'movimento'} />}
          {boneco && faseDe(t)==="exame" && <Comparar key={t.id} tecnica={t}/>}
        </div>
        <div className="grid min-w-0 gap-4">
          <div className="flex items-center gap-3 rounded-peca bg-peca p-4"><PontaTecnica p={p} tamanho="m" /><p className="m-0 text-[.9375rem] leading-snug">{p.tentativas ? `${p.tentativas} ${p.tentativas === 1 ? 'análise' : 'análises'}, ${p.perguntas ? Math.round((p.acertos / p.perguntas) * 100) : 0}% de acerto.` : 'Ainda não estudada.'}{p.revisao && ` ${E.feita(t.id) && p.revisao.etapa > 1 ? 'Feita. O quiz volta' : 'Para refazer'} em ${p.revisao.proxima.split('-').reverse().join('/')}.`}</p></div>
          <Ficha t={t} aberta links />
          <NotasDaTecnica id={t.id} editavel />
          <nav aria-label="Praticar esta técnica" className="grid grid-cols-2 gap-1.5">{praticas.map(([rota, icone, nome]) => <a key={rota} href={`#/${rota}/${t.id}`} className="flex min-h-[76px] flex-col justify-between rounded-peca bg-peca p-3.5 font-semibold text-tinta no-underline hover:bg-sol hover:text-sobre-sol"><Icone nome={icone} /><span className="leading-tight">{nome}</span></a>)}</nav>
          <Base t={t} />
          {!!guias.length && <Peca titulo="Guias relacionados"><ListaGuias guias={guias} limite={4} /></Peca>}
        </div>
      </Tela>
    </>
  );
}
