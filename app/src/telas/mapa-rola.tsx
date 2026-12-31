// Seu jogo em um mapa: os lugares do rola, com o que deu certo e o que deu errado em cada um.
import { base, tecnica } from '@tatame/nucleo/dados.js';
import { hoje } from '@tatame/nucleo/datas.js';
import * as E from '@tatame/nucleo/estado.js';
import { temaDe } from '@tatame/regras/ciclo.js';
import { estudarDaqui, mapaDoRola, evolucaoLugar } from '@tatame/regras/mapa-posicoes.js';
import { useMemo, useState } from 'react';
import { useVersao } from '../base/estado';
import { Atalho, Chip, cx, Peca } from '../pecas/pecas';

const NOME: Record<string, string> = { forte: 'Seu forte', trava: 'Onde trava', disputa: 'Em disputa', vazio: 'Sem registro' };
const vezes = (n: number) => `${n} ${n === 1 ? 'vez' : 'vezes'}`;
function EvolucaoLugar({ dias, id }: { dias:number; id:string }) {
  const dados = evolucaoLugar(E.obter(), hoje(), dias, id);
  if (!dados) return <p className="apoio">Escolha 30 ou 90 dias para comparar períodos.</p>;
  const { atual, anterior, comparavel } = dados;
  const linhas = [['ataques','A favor'],['defesas','Defendi'],['sofridos','Contra mim']] as const;
  return <div className="my-4" data-evolucao-lugar>
    <h4 className="text-base">Treinos com registro nesta posição</h4>
    <p className="apoio">Últimos {dias} dias e os {dias} anteriores. Cada treino conta uma vez por linha.</p>
    <table className="w-full text-left text-sm">
      <thead><tr><th scope="col">Lances</th><th scope="col">Antes</th><th scope="col">Agora</th></tr></thead>
      <tbody>{linhas.map(([k,nome]) => <tr key={k}><th scope="row" className="py-2">{nome}</th>
        {[anterior,atual].map((x,i) => <td key={i}>{x.treinos ? x[k]+' / '+x.treinos : '—'}</td>)}</tr>)}</tbody>
    </table>
    <p className="apoio">{comparavel ? 'A defesa vem dos lances marcados como “Defendi” com técnica identificada.' : 'Com menos de cinco treinos em um período, a comparação ainda é preliminar.'} A falta de anotação não indica falha.</p>
  </div>;
}

export function MapaDoRola() {
  const v = useVersao(), [dias, setDias] = useState(90), [aberto, setAberto] = useState(''), m: any = useMemo(() => mapaDoRola(E.obter(), hoje(), dias), [v, dias]), maior = Math.max(1, ...m.lugares.map((x: any) => x.deu + x.contra)), l: any = m.lugares.find((x: any) => x.id === aberto);
  const Lista = ({ titulo, itens }: { titulo: string; itens: [string, number][] }) => <div><h4 className="mb-1 text-base">{titulo}</h4><ul className="m-0 list-none p-0">{itens.map(([id, n]) => <li key={id} className="py-1"><a className="font-semibold" href={`#/tecnica/${id}`}>{tecnica(id).nome}</a> <span className="apoio">{vezes(n)}</span></li>)}</ul></div>;
  return <Peca id="jogo-lugares" titulo="Onde o seu rola acontece"><div data-mapa-rola><p className="apoio">Sai do placar dos treinos e das posições em que você marcou dificuldade.</p>
    <div role="group" aria-label="Período" className="mb-3 flex flex-wrap gap-1.5">{([[30, '30 dias'], [90, '90 dias'], [0, 'Tudo']] as [number, string][]).map(([n, nome]) => <Chip key={n} marcado={dias === n} onClick={() => setDias(n)}>{nome}</Chip>)}</div>
    {m.pouco ? <p role="status" className="m-0">Com {m.total} {m.total === 1 ? 'lance' : 'lances'} neste período, ainda não dá para dizer onde você é forte. Conte o rola ao registrar o treino e o mapa se preenche.</p>
      : <p role="status" className="text-lg leading-snug font-bold">{m.forte ? `Você manda ${m.forte.onde}.` : 'Nenhum lugar é só seu ainda.'} {m.trava ? `Onde mais trava é ${m.trava.onde}: ${vezes(m.trava.contra)} contra você e ${m.trava.deu || 'nenhuma'} a favor.` : 'E nenhum lugar te trava com frequência.'}</p>}
    <ul className="m-0 grid list-none grid-cols-2 gap-1.5 p-0 md:grid-cols-4">{m.lugares.map((x: any) => <li key={x.id}><button type="button" data-lugar={x.id} aria-expanded={x.id === aberto} onClick={() => setAberto(x.id === aberto ? '' : x.id)} className={cx('flex h-full min-h-[104px] w-full cursor-pointer flex-col justify-between gap-2 rounded-[6px] p-3 text-left', x.id === aberto ? 'bg-sol-suave' : 'bg-peca-2', x.situacao === 'vazio' && 'opacity-70')}>
      <span><strong className="block leading-tight">{x.nome}</strong><span className="apoio">{m.pouco && x.situacao !== 'vazio' ? 'Poucos lances' : NOME[x.situacao]}</span></span>
      <span className="grid gap-1" aria-label={`${x.deu} a favor, ${x.contra} contra`}>{([['deu', 'bg-[#1440C4]'], ['contra', 'bg-sol']] as const).map(([k, cor]) => <span key={k} aria-hidden="true" className="flex items-center gap-1.5"><span className="h-2.5 flex-1 overflow-hidden rounded-[2px] bg-costura"><span className={cx('block h-full', cor)} style={{ width: `${100 * x[k] / maior}%` }} /></span><b className="num w-5 text-right text-sm">{x[k]}</b></span>)}</span></button></li>)}</ul>
    <p className="apoio mt-2 mb-0">Azul: a seu favor. Amarelo: contra você.</p>
    {l && <div className="mt-4 rounded-[6px] bg-peca-2 p-4" data-lugar-aberto={l.id}><h3 className="text-lg">{l.nome}</h3>
      {l.situacao === 'vazio' ? <p>Nada registrado aqui neste período.</p> : <p>{[l.deu && `${vezes(l.deu)} a seu favor`, l.levou && `${vezes(l.levou)} contra`, l.travou && `${l.travou} ${l.travou === 1 ? 'marcação' : 'marcações'} de dificuldade`].filter(Boolean).join(', ')}.</p>}
      <EvolucaoLugar dias={dias} id={l.id}/>
      <div className="grid gap-4 md:grid-cols-2">{!!l.seus.length && <Lista titulo="O que saiu" itens={l.seus} />}{!!l.dele.length && <Lista titulo="O que te pegou" itens={l.dele} />}
        {(() => { const t: any[] = estudarDaqui(E.obter(), base.posicoes, l.id, l.situacao); return t.length > 0 && <div><h4 className="mb-1 text-base">Para estudar daqui</h4><ul className="m-0 list-none p-0">{t.map((x) => <li key={x.id} className="py-1"><a className="font-semibold" href={`#/tecnica/${x.id}`}>{x.nome}</a></li>)}</ul></div>; })()}</div>
      <Atalho tom="contorno" className="mt-3" href={`#/ciclo/${l.tema}`}>Ciclo de {(temaDe(l.tema) as any).nome.toLowerCase()}</Atalho></div>}</div></Peca>;
}
