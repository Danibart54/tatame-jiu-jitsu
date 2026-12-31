// Aula em casa: cinco movimentos sozinho, com o boneco mostrando e o relógio marcando.
import { tecnica } from '@tatame/nucleo/dados.js';
import { hoje } from '@tatame/nucleo/datas.js';
import { fasesDaAula, montarAula } from '@tatame/regras/em-casa.js';
import { useMemo, useState } from 'react';
import { useEstado } from '../base/estado';
import { Tela } from '../casca/Tela';
import { PalcoVivo } from '../pecas/PalcoVivo';
import { Botao, Cabeca, Peca } from '../pecas/pecas';
import { duracao, Relogio, type Fase } from '../pecas/Relogio';

export default function EmCasa() {
  const estado: any = useEstado(), [colchonete, setColchonete] = useState(true), [etapa, setEtapa] = useState<'lista' | 'aula' | 'fim'>('lista'), [fase, setFase] = useState(0), aula: any = useMemo(() => montarAula(estado, hoje(), { colchonete }), [colchonete]);
  const nome = (id: string) => tecnica(id).nome, fases = useMemo(() => fasesDaAula(aula.itens, nome, (id: string, v: number) => (v === 1 ? tecnica(id).passos[0] : tecnica(id).erro_comum ? `Evite: ${tecnica(id).erro_comum[0].toLowerCase()}${tecnica(id).erro_comum.slice(1)}` : tecnica(id).passos.at(-1))) as (Fase & { item: number })[], [aula]);
  if (etapa === 'fim') return <Tela estreita><Cabeca titulo="Aula feita" voltar={['#/estudar', 'Estudar']} /><Peca fundo="sol"><p className="text-lg">Quinze minutos bem usados. No próximo treino, repare em qual deles apareceu sozinho.</p><Botao largo onClick={() => { setFase(0); setEtapa('lista'); }}>Voltar</Botao></Peca></Tela>;
  if (etapa === 'aula') { const item = fases[fase]?.item ?? -1, t = item >= 0 ? tecnica(aula.itens[item].id) : null; return <Tela estreita><h2 className="titulo-tela">Aula em casa</h2><div className="alem">{t && <PalcoVivo key={t.id} t={t} className="mb-6" proporcao={0.6} />}<Relogio fases={fases} aoFase={setFase} aoFim={() => setEtapa('fim')} aoSair={() => { setFase(0); setEtapa('lista'); }} /></div>
    {t && <Peca titulo={t.nome} className="mt-4"><ol className="m-0 pl-5">{t.passos.map((p: string) => <li key={p}>{p}</li>)}</ol></Peca>}</Tela>; }
  return <Tela estreita><Cabeca titulo="Aula em casa" voltar={['#/estudar', 'Estudar']}><p>{duracao(fases)} sozinho: dois de aquecimento e cinco movimentos, devagar e depois no ritmo.</p></Cabeca>
    {aula.dor && <p role="note" className="exame-aviso">Você marcou dor nos últimos dias. Descanse ou faça só o aquecimento, e pare se doer.</p>}
    <Peca titulo="Hoje"><ol className="m-0 list-none divide-y divide-costura p-0">{aula.itens.map((x: any) => <li key={x.id} className="py-2.5"><a className="font-semibold" href={`#/tecnica/${x.id}`}>{nome(x.id)}</a><span className="apoio block">{x.motivo}</span></li>)}</ol>
      <label className="mt-2 flex min-h-11 cursor-pointer items-center gap-3"><input type="checkbox" data-colchonete checked={colchonete} onChange={(e) => setColchonete(e.target.checked)} />Tenho tatame ou colchonete</label><p className="apoio">Sem ele, tiro rolamentos e quedas.</p>
      <Botao largo alto data-comecar onClick={() => setEtapa('aula')}>Começar</Botao></Peca><p className="apoio mt-3">Treino livre: não conta para a meta do dia nem para as sequências.</p></Tela>;
}
