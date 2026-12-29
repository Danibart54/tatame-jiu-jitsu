import { base, tecnica } from '@tatame/nucleo/dados.js';
import * as E from '@tatame/nucleo/estado.js';
import { estudar, percursosDe } from '@tatame/nucleo/sessao.js';
import { useEffect } from 'react';
import { useEstado } from '../base/estado';
import { irPara } from '../base/rota';
import { Tela } from '../casca/Tela';
import { Botao, Cabeca, cx, Nivel, PontaTecnica } from '../pecas/pecas';
import type { Props } from './indice';

const RELACOES: Record<string, string> = { continuacao: 'Continuação', defesa: 'Defesa do parceiro', variacao: 'Variação', vizinho: 'Técnica relacionada' };

export default function Trilha({ param }: Props) {
  const estado = useEstado(), tr: any = base.trilhaPorId.get(param!);
  useEffect(() => { if (!tr) irPara('#/estudar'); }, [tr]);
  if (!tr) return null;
  const atual: any = estado.trilhaAtual, percursos: string[][] = percursosDe(tr), ligados = percursos.filter((p) => p.length > 1), individuais = percursos.filter((p) => p.length === 1).flat(), ordem = percursos.flat();
  const retomar = tr.ids[atual?.id === tr.id ? atual.indice : -1], inicio = tr.ids.indexOf(retomar ?? ordem.find((x) => !E.progresso(x).aprovacoes) ?? ordem[0]);
  const ir = (indice: number) => estudar('trilha', { trilhaId: tr.id, indice }, irPara);
  // A trilha é um caminho: os passos ficam presos à mesma linha, e o próximo é o que está aceso.
  const lista = (ids: string[], avulsas = false) => ids.map((id, passo) => {
    const t = tecnica(id), i = tr.ids.indexOf(id), aqui = i === inicio, p = E.progresso(id), antes = !avulsas && passo > 0 && tecnica(ids[passo - 1]);
    const tipo = antes && antes.ligacoes?.find((l: any) => l.id === id && RELACOES[l.tipo])?.tipo;
    return (
      <li key={id} className="relative pl-14">
        {!avulsas && passo < ids.length - 1 && <span aria-hidden="true" className={cx('absolute top-8 bottom-[-20px] left-[19px] w-1.5', p.aprovacoes ? 'bg-sol' : 'bg-costura')} />}
        <span aria-hidden="true" className={cx('digito absolute top-3 left-0 grid size-11 place-items-center rounded-[4px] pt-1 text-2xl', p.aprovacoes ? 'bg-sol text-sobre-sol' : aqui ? 'bg-fita text-white' : 'bg-costura text-tinta')}>{avulsas ? '•' : passo + 1}</span>
        <button type="button" data-i={i} onClick={() => ir(i)} className={cx('mb-1.5 flex w-full cursor-pointer flex-wrap items-center gap-x-4 gap-y-1 rounded-peca p-4 text-left text-tinta hover:bg-sol-suave', aqui ? 'bg-peca shadow-[inset_0_0_0_3px_var(--fita)]' : 'bg-peca')}>
          <span className="min-w-0 flex-[1_1_220px]">{tipo && <span className="block text-sm text-apoio">{RELACOES[tipo]}</span>}<strong className="block text-lg leading-tight font-bold">{t.nome}</strong><span className="text-sm text-apoio">{t.posicao_partida} → {t.posicao_chegada}</span></span>
          <Nivel n={t.nivel} /><PontaTecnica p={p} atual={aqui} />
        </button>
      </li>
    );
  });
  return (
    <Tela estreita>
      <Cabeca titulo={tr.nome} voltar={['#/estudar', 'Estudar']}><p>{tr.descricao}{tr.tipo !== 'sequencia' && ' Escolha um percurso para treinar posições relacionadas. No fim, volte aqui para escolher o próximo.'}</p></Cabeca>
      <Botao tom="sol" largo alto data-iniciar onClick={() => ir(inicio)}>{retomar ? 'Continuar' : 'Começar'}: {tecnica(tr.ids[inicio]).nome}</Botao>
      {ligados.map((p, i) => <section key={i} className="mt-8"><div className="mb-3 flex items-baseline justify-between"><h3 className="m-0">Percurso {i + 1}</h3><span className="text-sm text-apoio">{p.filter((id) => E.progresso(id).aprovacoes).length} de {p.length} aprovadas</span></div><ol className="m-0 list-none p-0">{lista(p)}</ol></section>)}
      {!!individuais.length && <section className="mt-8"><h3 className="mb-3">Estudos individuais</h3><ul className="m-0 list-none p-0">{lista(individuais, true)}</ul></section>}
    </Tela>
  );
}
