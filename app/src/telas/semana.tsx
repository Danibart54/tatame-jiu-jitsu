// Resumo da semana: um minuto para ver o que pegou e sair com uma prioridade. Tudo é calculado no aparelho.
import { base, guiasDefesa, tecnica } from '@tatame/nucleo/dados.js';
import { dataCurta, hoje, somarDias } from '@tatame/nucleo/datas.js';
import * as E from '@tatame/nucleo/estado.js';
import { comparar, planoDaSemana, resumoDaSemana, semanaDoResumo } from '@tatame/regras/semana.js';
import { useState } from 'react';
import { useEstado } from '../base/estado';
import { irPara } from '../base/rota';
import { Tela } from '../casca/Tela';
import { BotaoQuiz } from '../pecas/BotaoQuiz';
import { Icone } from '../pecas/Icone';
import { Atalho, Botao, Cabeca, ItemTecnica, LinhaPlacar, Peca } from '../pecas/pecas';
import { estudar } from '@tatame/nucleo/sessao.js';
import { abrirTreino } from './treino';

const vezes = (n: number) => `${n} ${n === 1 ? 'vez' : 'vezes'}`;
const horas = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}` : `${m} min`);

function ProximosDias({ estado, data }: { estado: any; data: string }) {
  const { plano, evolucao, exame, faltam, atrasadas } = planoDaSemana(estado, base.tecnicas, data);
  const tipos: Record<string, string> = { defesa: 'Defesa', orientacao: 'Ataque sofrido', revisao: 'Revisão', exame: 'Exame', dificuldade: 'Treino', quiz: 'Quiz' };
  return <div className="mt-4 grid gap-4" data-plano-semana>
    <Peca titulo="Próximos 7 dias">
      {exame && <p>Exame em {dataCurta(exame)} · {faltam} obrigatórias pendentes no seu foco.</p>}
      {!!atrasadas && <p className="apoio">Revisões atrasadas ({atrasadas}). Tente lembrar os passos antes de abrir a ficha.</p>}
      <ol className="lista">{plano.map((x: any) => {
        const guia = x.guiaId && (guiasDefesa(x.ataqueId) as any[]).find(g => g.id === x.guiaId);
        return <li key={x.id} className="py-3">
          <span className="text-sm font-bold text-apoio">{x.data === data ? 'Hoje' : dataCurta(x.data)} · {tipos[x.tipo]}</span>
          <a className="flex min-h-11 items-center text-lg font-bold" href={guia ? '#/guia/' + guia.id : '#/tecnica/' + x.id}>{guia?.nome ?? x.nome} →</a>
          <p className="m-0 text-sm">{x.motivo}</p>
        </li>;
      })}</ol>
      {!plano.length && <p className="apoio">{exame ? 'Sem sugestões nos dias de estudo até o exame.' : 'Registre treinos e quizzes para receber sugestões.'}</p>}
    </Peca>
    {!!evolucao.length && <Peca titulo="Acertos por posição">
      <p className="apoio">Últimos 30 dias comparados aos 30 anteriores. A variação aparece a partir de cinco respostas em cada período.</p>
      {evolucao.map((x: any) => <div key={x.nome} className="mb-3">
        <LinhaPlacar nome={x.nome} valor={x.acertos} de={x.total} />
        {x.variacao !== null && <span className="text-sm text-apoio">{x.variacao === 0 ? 'Mesmo aproveitamento' : (x.variacao > 0 ? '+' : '') + x.variacao + ' pontos percentuais'}</span>}
      </div>)}
    </Peca>}
  </div>;
}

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
            {guia ? <Atalho href={`#/guia/${guia.id}`}>Ler a defesa</Atalho> : <div className="flex flex-wrap gap-2"><BotaoQuiz id={alvo.id} data-prioridade>Fazer o quiz</BotaoQuiz><Atalho tom="leve" href={`#/tecnica/${alvo.id}`}>Ver a ficha</Atalho></div>}</Peca>}
          {!!r.sofridas.length && <Peca titulo="O que mais pegou você"><ul className="lista">{r.sofridas.map((x: any) => <li key={x.id}><ItemTecnica t={tecnica(x.id)} meta={`${vezes(x.n)} nesta semana`} /></li>)}</ul></Peca>}
          {!!r.funcionou.length && <Peca titulo="O que funcionou"><ul className="lista">{r.funcionou.map((x: any) => <li key={x.id}><ItemTecnica t={tecnica(x.id)} meta={vezes(x.n)} /></li>)}</ul></Peca>}
          {!!r.fracas.length && <Peca titulo="O que escapou no quiz"><ul className="lista">{r.fracas.map((x: any) => <li key={x.id}><ItemTecnica t={tecnica(x.id)} meta={`${x.acertos} de ${x.total}${x.revisao ? ', na revisão' : ''}`} /></li>)}</ul></Peca>}
          {!!r.duvidas.length && <Peca titulo="Leve para o professor">{r.duvidas.map((d: any) => <p key={d.id} className="nota-texto">{d.texto}</p>)}<Atalho tom="texto" href="#/caderno">Abrir o caderno</Atalho></Peca>}
          {!(r.n.fiz + r.n.sofri) && !!r.n.treinos && <p className="apoio m-0">Marque o placar do rola no registro do treino e este resumo mostra o que pega você.</p>}
        </div>}
      {atual && <ProximosDias estado={estado} data={data} />}
    </Tela>
  );
}
