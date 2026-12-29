import { base, buscarGuias, guiasDefesa, tecnica } from '@tatame/nucleo/dados.js';
import { formatarTempo } from '@tatame/nucleo/video.js';
import { Fragment, useEffect, useState } from 'react';
import { irPara } from '../base/rota';
import { Tela } from '../casca/Tela';
import { Alternativas } from '../pecas/Alternativas';
import { Dobra } from '../pecas/Dobra';
import { Icone } from '../pecas/Icone';
import { Atalho, Botao, Cabeca, Chip, ItemTecnica, Peca } from '../pecas/pecas';
import { Trecho } from '../pecas/Video';
import type { Props } from './indice';

const Item = ({ g }: { g: any }) => <li><a className="item" href={`#/guia/${g.id}`}><span className="corpo"><span className="nome">{g.nome}</span><br /><span className="meta">{g.id} · {g.grupo} · {g.aula ? 'Vídeo e quiz' : 'Guia em texto'}</span></span><Icone nome="seta" className="size-5 text-apoio" /></a></li>;
export function ListaGuias({ guias, limite = guias.length }: { guias: any[]; limite?: number }) {
  if (!guias.length) return null;
  const lista = (xs: any[]) => <ul className="lista lista-guias">{xs.map((g) => <Item key={g.id} g={g} />)}</ul>;
  return <>{lista(guias.slice(0, limite))}{guias.length > limite && <Dobra titulo={`Mais ${guias.length - limite} guias`}>{lista(guias.slice(limite))}</Dobra>}</>;
}
/** Links dos guias que ensinam a defender um ataque (nada quando não há). */
export const LinksGuias = ({ id }: { id: string }) => guiasDefesa(id).map((g: any, i: number) => <Fragment key={g.id}>{i > 0 && ', '}<a href={`#/guia/${g.id}`}>{g.nome}</a></Fragment>);

const POR_VEZ = 24;
export default function Guias({ param }: Props) {
  const grupos: string[] = [...new Set<string>(base.guias.map((g: any) => g.grupo))];
  const [grupo, setGrupo] = useState<string | undefined>(() => base.guias.find((g: any) => g.id === param)?.grupo), [filtro, setFiltro] = useState(''), [visiveis, setVisiveis] = useState(POR_VEZ);
  const itens: any[] = buscarGuias(filtro).filter((g: any) => !grupo || g.grupo === grupo), faltam = itens.length - visiveis;
  return (
    <Tela>
      <Cabeca titulo="Guias de estudo" voltar={['#/estudar', 'Estudar']}><p>Estude os movimentos em três passos. Os guias com vídeo incluem um quiz de prática livre, sem alterar sua nota.</p></Cabeca>
      <label htmlFor="filtro-guia" className="font-semibold">Buscar por técnica, posição ou código</label>
      <input type="search" id="filtro-guia" maxLength={120} placeholder="Ex. borboleta" value={filtro} onChange={(e) => { setFiltro(e.target.value); setVisiveis(POR_VEZ); }} />
      <div className="chips rolavel mt-3" role="group" aria-label="Grupo">{[undefined, ...grupos].map((g) => <Chip key={g ?? ''} marcado={g === grupo} onClick={() => { setGrupo(g); setVisiveis(POR_VEZ); }}>{g ?? 'Todos'}</Chip>)}</div>
      <p className="apoio mt-3" role="status">{itens.length ? `${itens.length} ${itens.length === 1 ? 'guia' : 'guias'}` : 'Nenhum guia encontrado. Tente outro nome ou grupo.'}</p>
      {!!itens.length && <Peca><ListaGuias guias={itens.slice(0, visiveis)} />{faltam > 0 && <Botao tom="leve" largo className="mt-3" onClick={() => setVisiveis(visiveis + POR_VEZ)}>Mostrar mais {Math.min(POR_VEZ, faltam)} de {faltam}</Botao>}</Peca>}
    </Tela>
  );
}

function Aula({ g }: { g: any }) {
  const { videos, perguntas } = g.aula, [n, setN] = useState(-1), [i, setI] = useState(0), [escolha, setEscolha] = useState<number | null>(null);
  const v = videos[n], itens = v ? perguntas.filter((p: any) => !p.youtube_id || p.youtube_id === v.youtube_id) : [], p = itens[i];
  return (
    <Peca titulo="Demonstração">
      <div className="chips">{videos.map((x: any, k: number) => <Chip key={k} marcado={k === n} onClick={() => { setN(k); setI(0); setEscolha(null); }}>Ver vídeo {k + 1} · {formatarTempo(x.inicio_seg)}</Chip>)}</div>
      {v && <div className="mt-3"><Trecho video={v} titulo={g.nome} /></div>}
      {v && <div className="mt-4" aria-live="polite">{p ? <>
        <h4 className="mb-3">{i + 1}/{itens.length} · {p.enunciado}</h4>
        <Alternativas titulo="Respostas" certa={String(p.correta)} escolha={escolha == null ? null : String(escolha)} opcoes={p.alternativas.map((texto: string, id: number) => ({ id: String(id), texto }))} aoEscolher={(id) => setEscolha(Number(id))} />
        {escolha != null && <><p className="mt-3"><strong>{escolha === p.correta ? 'Acertou! ' : 'Revise o movimento. '}</strong>{p.explicacoes[escolha]}</p><Botao onClick={() => { setI(i + 1); setEscolha(null); }}>{i + 1 === itens.length ? 'Concluir' : 'Próxima'}</Botao></>}
      </> : <><p>Prática concluída.</p><Botao tom="contorno" onClick={() => setI(0)}>Praticar novamente</Botao></>}</div>}
    </Peca>
  );
}

export function Guia({ param }: Props) {
  const g: any = base.guias.find((x: any) => x.id === param);
  useEffect(() => { if (!g) irPara('#/guias'); }, [g]);
  if (!g) return null;
  const ligada = g.tecnica_id && tecnica(g.tecnica_id), ataques = (g.defende ?? []).filter((x: string) => x !== ligada?.id).map(tecnica).filter(Boolean);
  const proximos = base.guias.filter((x: any) => x.id !== g.id && x.posicao_partida.toLowerCase() === g.posicao_chegada.toLowerCase());
  return (
    <Tela>
      <Cabeca titulo={g.nome} voltar={[`#/guias/${g.id}`, g.grupo]}><p>{g.posicao_partida} → {g.posicao_chegada}</p></Cabeca>
      <div className="grid gap-4">
        {g.aula && <Aula g={g} />}
        <div className="guia-corpo grid gap-4">
          <Peca titulo="Sequência"><ol className="mapa-passos">{g.passos.map((p: string) => <li key={p}>{p}</li>)}</ol></Peca>
          <Peca titulo="Ponto de atenção"><p>{g.cuidado}</p><p className="apoio">Pratique devagar com supervisão. Pare ao sinal do parceiro, diante de dor ou se a posição já estiver encaixada.</p><Atalho tom="contorno" largo href="#/progresso#meu-jogo">Abrir meu jogo</Atalho></Peca>
        </div>
        {ligada && <Peca titulo="Técnica relacionada"><ItemTecnica t={ligada} meta={`${ligada.id} · Com vídeo e quiz`} /></Peca>}
        {!!ataques.length && <Peca titulo="Também defende"><ul className="lista">{ataques.map((t: any) => <li key={t.id}><ItemTecnica t={t} /></li>)}</ul></Peca>}
        {!!proximos.length && <Peca titulo="Outros guias que partem dessa posição"><ListaGuias guias={proximos} limite={4} /></Peca>}
        <p className="apoio m-0">{g.aula ? 'Quiz de prática livre · Não altera sua nota.' : 'Guia em texto · Sem vídeo validado ou nota de quiz.'}</p>
      </div>
    </Tela>
  );
}
