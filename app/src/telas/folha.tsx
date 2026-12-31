// Folha do exame: o roteiro para imprimir, mandar ou marcar na aula.
import { base, nomeBloco } from '@tatame/nucleo/dados.js';
import * as E from '@tatame/nucleo/estado.js';
import { toast } from '@tatame/nucleo/ui.js';
import { FILTROS, folhaDoExame, SITUACOES, textoDaFolha } from '@tatame/regras/folha.js';
import { useState } from 'react';
import { useEstado } from '../base/estado';
import { n } from '../base/texto';
import { Tela } from '../casca/Tela';
import { Icone } from '../pecas/Icone';
import { Botao, Cabeca, Chip, cx, Peca, Selo } from '../pecas/pecas';

export default function Folha() {
  useEstado();
  const [filtro, setFiltro] = useState('tudo'), blocos: any[] = folhaDoExame(base.tecnicas, (E.obter() as any).progresso, filtro), itens = blocos.flatMap((b) => b.itens), prontas = itens.filter((t) => t.situacao === 'dominada').length;
  const mandar = async () => {
    const text = textoDaFolha(blocos, nomeBloco);
    try { if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast('Folha copiada.'); } } catch (e) { if ((e as Error).name !== 'AbortError') toast('Não consegui mandar. Tente imprimir.'); }
  };
  return <Tela><Cabeca titulo="Folha do exame" voltar={['#/estudar', 'Estudar']}><p>O roteiro inteiro em uma lista, para levar ao treino ou pedir ao professor o que falta.</p></Cabeca>
    <div className="nao-imprime mb-4 grid gap-3"><div className="chips" role="group" aria-label="O que mostrar">{Object.entries(FILTROS).map(([k, nome]) => <Chip key={k} marcado={k === filtro} data-filtro={k} onClick={() => setFiltro(k)}>{nome}</Chip>)}</div>
      <div className="flex flex-wrap gap-2"><Botao data-imprimir onClick={() => print()}>Imprimir ou PDF</Botao><Botao tom="contorno" data-mandar onClick={mandar}>Mandar a lista</Botao></div></div>
    <p role="status" className="font-semibold">{itens.length ? `${n(itens.length, 'técnica', 'técnicas')}, ${n(prontas, 'dominada', 'dominadas')}.` : 'Nada nesta lista: tudo dominado.'}</p>
    <div className="folha-exame grid gap-4">{blocos.map((b) => <Peca key={b.bloco} titulo={nomeBloco(b.bloco)} ao_lado={<span className="text-sm text-apoio">{b.itens.filter((t: any) => t.situacao === 'dominada').length} de {b.itens.length}</span>}>
      <ul className="m-0 list-none p-0 sm:columns-2 sm:gap-6">{b.itens.map((t: any) => <li key={t.id} className="break-inside-avoid border-t border-costura"><a href={`#/tecnica/${t.id}`} className="flex min-h-11 items-center gap-3 py-1.5 text-tinta no-underline hover:underline">
        <span aria-hidden="true" className={cx('grid size-5 shrink-0 place-items-center rounded-[3px] border-2', t.situacao === 'dominada' ? 'border-sol bg-sol text-sobre-sol' : 'border-apoio')}>{t.situacao === 'dominada' && <Icone nome="check" className="size-4" grosso={4} />}</span>
        <span className="min-w-0 flex-1">{t.nome}{t.obrigatoria && <> <Selo tom="obrigatoria">obrigatória</Selo></>}</span><span className="text-sm text-apoio">{SITUACOES[t.situacao as keyof typeof SITUACOES]}</span></a></li>)}</ul></Peca>)}</div></Tela>;
}
