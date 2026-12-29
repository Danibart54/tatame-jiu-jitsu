// "Na luta de verdade": o bloco da ficha e a lista das lutas aprovadas. O vídeo só carrega quando alguém toca.
import { base, lutasDaTecnica, nomePrincipio, tecnica } from '@tatame/nucleo/dados.js';
import { formatarTempo } from '@tatame/nucleo/video.js';
import { Fragment, useDeferredValue, useMemo, useState } from 'react';
import { Tela } from '../casca/Tela';
import { Dobra } from '../pecas/Dobra';
import { Icone } from '../pecas/Icone';
import { Atalho, Botao, Cabeca, Peca, Selo } from '../pecas/pecas';
import { Trecho } from '../pecas/Video';

const MODALIDADES: Record<string, string> = { gi: 'Kimono', nogi: 'Sem kimono' };
export const eventoCurto = (l: any) => String(l.evento ?? '').split(' - ')[0];
/** Outras grafias e apelidos vêm entre parênteses na base: ficam fora do título. */
const semNota = (nome: string) => nome.replace(/\s*\([^)]*\)/g, '');
const atletas = (l: any) => (l.atletas ?? []).map((a: any) => a.nome).join(' x ');

function BotaoTrecho({ l, m, inteira = 'Ver a luta desde o início' }: { l: any; m?: any; inteira?: string }) {
  const [aberto, setAberto] = useState(false);
  if (!l.video?.youtube_id) return null;
  const janela = m?.inicio_seg != null && !m.tempo_a_confirmar;
  const [video] = useState({ youtube_id: l.video.youtube_id, inicio_seg: janela ? m.inicio_seg : null, fim_seg: janela ? m.fim_seg ?? null : null });
  if (aberto) return <Trecho video={video} titulo={`Luta: ${atletas(l)}, ${l.ano}`} />;
  return <Botao tom="contorno" largo className="mt-2" data-abrir-trecho onClick={() => setAberto(true)}><Icone nome="tocar" className="size-4" />{janela ? `Ver o trecho da luta (${formatarTempo(m.inicio_seg)}${m.fim_seg != null ? ` a ${formatarTempo(m.fim_seg)}` : ''})` : inteira}</Botao>;
}

/** Os lances em ordem; o da técnica aberta fica marcado. */
function Cadeia({ l, id }: { l: any; id?: string }) {
  const cadeia = (l.cadeias ?? []).find((c: any) => id && c.ids?.includes(id));
  const ids: string[] = (cadeia ? cadeia.ids : (l.momentos ?? []).map((m: any) => m.tecnica_id).filter(Boolean)).filter(tecnica);
  if (ids.length < 2) return null;
  return <><p className="apoio mt-2 mb-0">Cadeia de lances</p><ol className="cadeia-linha">{ids.map((x, i) => <li key={i}>{x === id ? <strong aria-current="true">{tecnica(x).nome}</strong> : <a href={`#/tecnica/${tecnica(x).id}`}>{tecnica(x).nome}</a>}</li>)}</ol></>;
}
const Confirmar = ({ m }: { m: any }) => (m.tempo_a_confirmar ? <Selo className="confirmar">trecho a confirmar</Selo> : null);

export function NaLuta({ t }: { t: any }) {
  const itens: any[] = lutasDaTecnica(t);
  if (!itens.length) return null;
  return (
    <section className="na-luta" aria-label="Na luta de verdade"><h3>Na luta de verdade</h3>
      {itens.map(({ luta: l, momento: m }, i) => (
        <article className="luta-momento" key={i}>
          <p className="apoio m-0">{eventoCurto(l)} · {l.ano}</p><p className="luta-atletas">{atletas(l)}</p><p className="m-0">{m.descricao}</p>
          <div className="linha mt-2"><Selo>Princípio: {nomePrincipio(m.principio)}</Selo><Confirmar m={m} /></div>
          <Cadeia l={l} id={t.id} /><BotaoTrecho l={l} m={m} />
        </article>
      ))}
      <Atalho tom="texto" href="#/lutas">Ver todas as lutas</Atalho>
    </section>
  );
}

const normalizar = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export default function Lutas() {
  const lutas: any[] = base.lutas ?? [], [busca, setBusca] = useState(''), [modalidade, setModalidade] = useState(''), termo = useDeferredValue(busca);
  const textos = useMemo(() => lutas.map((l) => normalizar([atletas(l), l.evento, l.ano, l.resultado?.vencedor, l.resultado?.metodo, ...(l.licoes ?? []), ...(l.momentos ?? []).flatMap((m: any) => { const t = tecnica(m.tecnica_id); return [m.descricao, m.tecnica_id, t?.nome, t?.posicao_partida, t?.posicao_chegada, nomePrincipio(m.principio)]; })].join(' '))), []);
  const palavras = normalizar(termo.trim()).split(/\s+/);
  const vistas = lutas.filter((l, i) => (!modalidade || l.modalidade === modalidade) && palavras.every((p) => textos[i].includes(p)));
  return (
    <Tela>
      <Cabeca titulo="Lutas de verdade" voltar={['#/estudar', 'Estudar']}><p>Lutas analisadas lance a lance. Cada lance liga a uma técnica da base: toque no nome para abrir a ficha.</p></Cabeca>
      <div className="filtros"><label>Buscar luta<input type="search" data-busca-luta value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Atleta, evento, posição ou técnica" /></label>
        <label>Modalidade <select value={modalidade} onChange={(e) => setModalidade(e.target.value)}><option value="">Todas</option><option value="gi">Kimono</option><option value="nogi">Sem kimono</option></select></label></div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><p className="apoio m-0" role="status">{vistas.length === 1 ? '1 luta' : `${vistas.length} lutas`}</p><Atalho tom="leve" href="#/filme"><Icone nome="camera" />Analisar meu rola</Atalho></div>
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        {vistas.map((l) => (
          <Peca key={l.id ?? atletas(l) + l.ano} titulo={semNota(atletas(l))} ao_lado={<Selo>{MODALIDADES[l.modalidade] ?? l.modalidade}</Selo>} className="luta">
            {semNota(atletas(l)) !== atletas(l) && <p className="apoio mb-1">Nomes completos: {atletas(l)}</p>}<p className="apoio m-0">{l.evento} · {l.ano}</p>
            {l.resultado && <p className="mt-2 mb-0"><strong>Resultado:</strong> {l.resultado.vencedor}, {l.resultado.metodo}.</p>}
            {!!l.licoes?.length && <><h4 className="mt-3">Lições</h4><ul className="licoes">{l.licoes.map((x: string) => <li key={x}>{x}</li>)}</ul></>}
            {(l.cadeias ?? []).map((c: any) => <p key={c.descricao} className="apoio mt-2 mb-0">{c.descricao}</p>)}
            <Dobra titulo={`Lance a lance (${(l.momentos ?? []).length})`} className="mt-2">
              <ol className="lances">{(l.momentos ?? []).map((m: any, i: number) => {
                const t = m.tecnica_id && tecnica(m.tecnica_id);
                return <li key={i}><p className="m-0">{t ? <a href={`#/tecnica/${t.id}`}><strong>{t.nome}</strong></a> : <Fragment><strong>{m.tecnica_proposta ?? 'Lance'}</strong> <span className="apoio">(ainda fora da base)</span></Fragment>}</p>
                  <p className="m-0">{m.descricao}</p>
                  <div className="linha mt-1"><Selo>Princípio: {nomePrincipio(m.principio)}</Selo><Confirmar m={m} />{m.inicio_seg != null && <span className="apoio">{formatarTempo(m.inicio_seg)}{m.fim_seg != null && ` a ${formatarTempo(m.fim_seg)}`}</span>}</div>
                  {m.inicio_seg != null && !m.tempo_a_confirmar && <BotaoTrecho l={l} m={m} />}</li>;
              })}</ol>
            </Dobra>
            <BotaoTrecho l={l} inteira="Ver a luta" />
          </Peca>
        ))}
      </div>
    </Tela>
  );
}
