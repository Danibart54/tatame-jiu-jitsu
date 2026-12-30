// Resumo da semana: um minuto para ver o que pegou e sair com uma prioridade. Tudo é calculado no aparelho.
import { base, guiasDefesa, tecnica } from '@tatame/nucleo/dados.js';
import { dataCurta, hoje, somarDias } from '@tatame/nucleo/datas.js';
import * as E from '@tatame/nucleo/estado.js';
import { comparar, resumoDaSemana, semanaDoResumo } from '@tatame/regras/semana.js';
import { useState } from 'react';
import { useEstado } from '../base/estado';
import { irPara } from '../base/rota';
import { Tela } from '../casca/Tela';
import { Icone } from '../pecas/Icone';
import { Atalho, Botao, Cabeca, ItemTecnica, LinhaPlacar, Peca } from '../pecas/pecas';
import { estudar } from '@tatame/nucleo/sessao.js';
import { abrirTreino } from './treino';

const vezes = (n: number) => `${n} ${n === 1 ? 'vez' : 'vezes'}`;
const horas = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}` : `${m} min`);

export default function Semana() {
  const estado: any = useEstado(), data = hoje(), ultima = semanaDoResumo(data), [seg, setSeg] = useState<string>(ultima);
  const r: any = resumoDaSemana(estado, base.tecnicas, seg, data), meta: any = E.resumoSemana(seg), p = r.prioridade, guia: any = p?.guiaId && (guiasDefesa(p.ataqueId ?? p.id) as any[]).find((g) => g.id === p.guiaId), alvo: any = p && tecnica(p.id), atual = seg === ultima, frase = comparar(r);
  const passar = (d: number) => <button type="button" aria-label={d < 0 ? 'Semana anterior' : 'Próxima semana'} disabled={d > 0 && atual} onClick={() => setSeg(somarDias(seg, d))} className="grid size-11 cursor-pointer place-items-center rounded-controle bg-peca disabled:opacity-40"><Icone nome={d < 0 ? 'voltar' : 'seta'} /></button>;
  return (
    <Tela estreita><Cabeca titulo="Sua semana" voltar={['#/hoje', 'Hoje']} />
      <div className="mb-4 flex items-center justify-between gap-3">{passar(-7)}<p className="m-0 text-lg font-bold" role="status">{dataCurta(seg)} a {dataCurta(r.fim)}</p>{passar(7)}</div>
      {r.vazia ? <Peca><p>Nenhum treino ou quiz registrado nesta semana{meta.pausa ? ', que ficou em pausa' : ''}.</p><Botao tom="sol" onClick={() => abrirTreino()}>Registrar treino</Botao></Peca>
        : <div className="grid gap-4">
          <Peca fundo="placa"><div className="mb-4 flex items-end gap-3"><span className="digito text-[6rem]">{r.n.treinos}</span><p className="mb-2">{r.n.treinos === 1 ? 'treino' : 'treinos'}{!!r.n.minutos && <><br /><span className="text-apoio">{horas(r.n.minutos)} de tatame</span></>}</p></div>
            <div className="grid gap-1.5"><LinhaPlacar nome="Dias de estudo" valor={meta.estudos} de={meta.metaEstudos} feito={meta.estudos >= meta.metaEstudos} />{!!r.n.perguntas && <LinhaPlacar nome="Acertos no quiz" valor={r.n.acertos} de={r.n.perguntas} />}{!!(r.n.fiz + r.n.sofri) && <><LinhaPlacar nome="A seu favor no rola" valor={r.n.fiz} /><LinhaPlacar nome="Contra você no rola" valor={r.n.sofri} /></>}</div>
            {(frase || meta.cumprida) && <p className="mt-3 mb-0 text-sm text-apoio">{meta.cumprida && 'Meta da semana cumprida. '}{frase}</p>}</Peca>
          {atual && p && (guia || alvo) && <Peca fundo="sol" titulo="Uma coisa só agora" id="prioridade"><p className="letreiro mb-2 text-[1.75rem]">{guia ? guia.nome : alvo.nome}</p><p>{p.motivo} {p.acao}</p>
            {guia ? <Atalho href={`#/guia/${guia.id}`}>Ler a defesa</Atalho> : <div className="flex flex-wrap gap-2"><Botao data-prioridade onClick={() => estudar('avulsa', { tecnicaId: alvo.id }, irPara)}>Fazer o quiz</Botao><Atalho tom="leve" href={`#/tecnica/${alvo.id}`}>Ver a ficha</Atalho></div>}</Peca>}
          {!!r.sofridas.length && <Peca titulo="O que mais pegou você"><ul className="lista">{r.sofridas.map((x: any) => <li key={x.id}><ItemTecnica t={tecnica(x.id)} meta={`${vezes(x.n)} nesta semana`} /></li>)}</ul></Peca>}
          {!!r.funcionou.length && <Peca titulo="O que funcionou"><ul className="lista">{r.funcionou.map((x: any) => <li key={x.id}><ItemTecnica t={tecnica(x.id)} meta={vezes(x.n)} /></li>)}</ul></Peca>}
          {!!r.fracas.length && <Peca titulo="O que escapou no quiz"><ul className="lista">{r.fracas.map((x: any) => <li key={x.id}><ItemTecnica t={tecnica(x.id)} meta={`${x.acertos} de ${x.total}${x.revisao ? ', na revisão' : ''}`} /></li>)}</ul></Peca>}
          {!!r.duvidas.length && <Peca titulo="Leve para o professor">{r.duvidas.map((d: any) => <p key={d.id} className="nota-texto">{d.texto}</p>)}<Atalho tom="texto" href="#/caderno">Abrir o caderno</Atalho></Peca>}
          {!(r.n.fiz + r.n.sofri) && !!r.n.treinos && <p className="apoio m-0">Marque o placar do rola no registro do treino e este resumo mostra o que pega você.</p>}
        </div>}</Tela>
  );
}
