// "Estou em…": o mapa de posições e o que fazer a partir de cada uma.
import { carregarAtlas, nomeContato, posicaoNoAtlas } from '@tatame/jogos/atlas.js';
import { montarVista } from '@tatame/jogos/vista3d.js';
import { base, defesasContra, FAIXAS_MAPA, GRUPOS_POSICAO, posicao, posicaoDoTexto, posicoesPorFaixa, tecnicasDaPosicao, tecnicasPartindo } from '@tatame/nucleo/dados.js';
import * as E from '@tatame/nucleo/estado.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import { irPara } from '../base/rota';
import { Tela } from '../casca/Tela';
import { Desenho } from '../pecas/Desenho';
import { Atalho, Cabeca, cx, ItemTecnica, Peca, PontaTecnica } from '../pecas/pecas';
import type { Props } from './indice';

const aprovada = (id: string) => E.progresso(id).aprovacoes > 0;
let faixaAberta = 'guarda'; // a volta da posição encontra o mapa como estava

export default function Posicoes() {
  const [faixa, setFaixa] = useState(faixaAberta);
  faixaAberta = faixa;
  const contagens = useMemo(() => {
    const m = new Map<string, { aprovadas: number; total: number }>(base.posicoes.map((p: any) => [p.id, { aprovadas: 0, total: 0 }]));
    for (const t of base.tecnicas as any[]) { const c = m.get((posicaoDoTexto(t.posicao_partida) as any)?.id); if (c) { c.total++; if (aprovada(t.id)) c.aprovadas++; } }
    return m;
  }, []);
  const cabeca = <Cabeca titulo="Estou em…" voltar={['#/estudar', 'Estudar']}><p>Escolha onde você está, ou onde ficou preso no rola, para ver o que fazer dali. O número mostra quantas técnicas daquela posição você já aprovou.</p></Cabeca>;
  if (!base.posicoes.length) return <Tela>{cabeca}<Peca><p className="m-0">O mapa de posições não carregou. Confira a conexão e tente de novo.</p></Peca></Tela>;
  const faixas: any[] = posicoesPorFaixa(), atual = faixas.find((f) => f.id === faixa) ?? faixas[0];
  return (
    <Tela>{cabeca}
      <div role="group" aria-label="Parte do mapa" className="mb-4 flex flex-wrap gap-1">{faixas.map((f) => <button key={f.id} type="button" data-faixa={f.id} aria-pressed={f === atual} onClick={() => setFaixa(f.id)} className={cx('min-h-12 flex-[1_1_150px] cursor-pointer rounded-peca px-4 py-2 text-left leading-tight font-bold', f === atual ? 'bg-sol text-sobre-sol' : 'bg-peca text-tinta')}>{f.nome}<span className="block text-sm font-medium">{f.posicoes.filter((p: any) => contagens.get(p.id)!.aprovadas).length} de {f.posicoes.length} com técnica aprovada</span></button>)}</div>
      <h3 className="visual-oculto">{atual.nome}</h3>
      <ul className="m-0 grid list-none grid-cols-2 gap-1 p-0 md:grid-cols-3 xl:grid-cols-4">
        {atual.posicoes.map((p: any) => { const c = contagens.get(p.id)!; return (
          <li key={p.id}><a href={`#/posicao/${p.id}`} aria-label={`${p.nome}: ${c.aprovadas} de ${c.total} técnicas aprovadas`} className="flex h-full min-h-[190px] flex-col justify-between gap-2 rounded-peca bg-peca p-3 text-tinta no-underline hover:bg-sol-suave">
            <Desenho pos={p.id} mudo className="!m-0 !w-full" /><span className="flex items-end justify-between gap-2"><strong className="leading-tight font-bold">{p.nome}</strong><span aria-hidden="true" className={cx('digito rounded-[3px] px-1.5 pt-1 text-2xl', c.aprovadas ? 'bg-sol text-sobre-sol' : 'text-apoio')}>{c.aprovadas}<span className="text-[.6em]">/{c.total}</span></span></span></a></li>); })}
      </ul>
    </Tela>
  );
}

/** Boneco que gira, os contatos que seguram a posição e o trabalho de cada um. */
function EmTresD({ p }: { p: any }) {
  const ref = useRef<HTMLDivElement>(null), vista = useRef<any>(null), [a, setA] = useState<any>(undefined), [atual, setAtual] = useState(-1);
  const escolher = (i: number) => setAtual((x) => (x === i ? -1 : i));
  useEffect(() => { let vivo = true; carregarAtlas().then((x: any) => vivo && setA(posicaoNoAtlas(x, p.id) ?? null)).catch(() => vivo && setA('erro')); return () => { vivo = false; }; }, [p.id]);
  useEffect(() => {
    if (!a || a === 'erro') return;
    vista.current = montarVista(ref.current!, { pose: a.pose, camera: a.camera, contatos: a.contatos, rotulo: `${p.nome}: ${a.resumo}`, aoTocar: escolher, proporcao: 0.78 } as any);
  }, [a]);
  useEffect(() => { vista.current?.marcar(a.contatos, atual); }, [atual, a]);
  if (a === null) return null;
  if (a === undefined || a === 'erro') return <Peca><p role="status" className="m-0 text-apoio">{a ? 'Não deu para montar a posição em 3D. Confira a internet e abra de novo.' : 'Montando a posição…'}</p></Peca>;
  return (
    <section aria-label="A posição em 3D" className="posicao-3d rounded-peca bg-peca p-4 sm:p-5"><div ref={ref} />
      <div><p className="m-0 text-lg leading-snug font-bold">{a.resumo}</p>
        <dl className="papeis"><div><dt>Seu trabalho (azul)</dt><dd>{a.papeis.voce}</dd></div><div><dt>O trabalho dele (amarelo)</dt><dd>{a.papeis.parceiro}</dd></div></dl>
        <h3 className="mt-4">O que segura a posição</h3>
        <ol className="contatos">{a.contatos.map((c: any, i: number) => <li key={i}><button type="button" className={c.ponto.startsWith('voce') ? 'eu' : 'par'} data-contato={i} aria-pressed={i === atual} onClick={() => escolher(i)}><b aria-hidden="true">{i + 1}</b><span><small>{nomeContato(c.ponto)}</small>{c.texto}</span></button></li>)}</ol></div>
    </section>
  );
}

export function Posicao({ param }: Props) {
  const p: any = posicao(param!), falta = !p || p.especial;
  useEffect(() => { if (falta) irPara('#/posicoes'); else faixaAberta = p.faixa_mapa; }, [param]);
  if (falta) return null;
  const grupos: any = tecnicasDaPosicao(p.id), outro: any = p.par && p.par !== p.id ? posicao(p.par) : null, daqui: any[] = tecnicasPartindo(p.id), cheios = GRUPOS_POSICAO.filter((g: any) => grupos[g.id].length);
  const item = (t: any, meta: string) => <li key={t.id}><ItemTecnica t={t} meta={meta} antes={<PontaTecnica p={E.progresso(t.id)} />} /></li>;
  const chegada = (t: any) => ((posicaoDoTexto(t.posicao_chegada) as any)?.id === p.id ? 'continua aqui' : `leva a ${t.posicao_chegada}`);
  const porDefesa = new Map<string, { d: any; contra: string[] }>(), lacunas: any[] = [], ataques: any[] = p.par ? defesasContra(p.id) : [];
  for (const { ataque, defesas } of ataques) {
    if (!defesas.length) lacunas.push(ataque);
    for (const d of defesas) { if (!porDefesa.has(d.id)) porDefesa.set(d.id, { d, contra: [] }); porDefesa.get(d.id)!.contra.push(ataque.nome); }
  }
  return (
    <Tela>
      <Cabeca titulo={p.nome} voltar={['#/posicoes', 'Mapa de posições']}><p>{FAIXAS_MAPA.find((f: any) => f.id === p.faixa_mapa)?.nome}. {daqui.filter((t) => aprovada(t.id)).length} de {daqui.length} técnicas daqui aprovadas.</p></Cabeca>
      <div className="grid gap-4">
        <EmTresD key={p.id} p={p} />
        {outro && <Atalho tom="contorno" href={`#/posicao/${outro.id}`}>Ver o outro lado: {outro.nome}</Atalho>}
        {cheios.length ? cheios.map((g: any) => <Peca key={g.id} titulo={g.nome} ao_lado={<span className="text-sm text-apoio">{grupos[g.id].filter((t: any) => aprovada(t.id)).length} de {grupos[g.id].length} aprovadas</span>}><ul className="lista lg:grid lg:grid-cols-2 lg:gap-x-6">{grupos[g.id].map((t: any) => item(t, chegada(t)))}</ul></Peca>)
          : <Peca><p className="m-0"><strong>Daqui ainda não parte nenhuma técnica.</strong></p></Peca>}
        {p.par && <Peca titulo="Se ele te atacar daqui: como defender">{ataques.length ? <ul className="lista lg:grid lg:grid-cols-2 lg:gap-x-6">{[...porDefesa.values()].map(({ d, contra }) => item(d, `contra ${contra.join(', ')}`))}{lacunas.map((a) => <li key={a.id} className="lacuna"><span className="corpo"><span className="nome">Contra {a.nome}</span><br /><span className="meta">Ainda sem defesa na base</span></span></li>)}</ul> : <p className="apoio m-0">A base ainda não tem ataques do outro lado desta posição.</p>}</Peca>}
      </div>
    </Tela>
  );
}
