// A semana fechada: treino, comida e corpo em uma tela, com um só ajuste para a próxima.
import { obter } from '../../../prato/src/nucleo/estado.ts';
import { folhaAgenda } from '../../../prato/src/pecas/Agenda.tsx';
import { Icone } from '../../../prato/src/pecas/base.tsx';
import { diasDaSemana } from '../../../prato/src/regras/agenda.ts';
import { dataCurta, hoje, somarDias } from '../../../public/js/nucleo/datas.js';
import { dias, ligacoes, pesagens, planoPronto } from '../dados.ts';
import { AmostraFio } from '../pecas/Tranca.tsx';
import { fecharSemana, frases, semanaFechada } from '../regras/fechamento.ts';
import * as T from '../tatame.ts';
import { usarAjuste } from './Hoje.tsx';

export default function Semana() {
  const seg = semanaFechada(hoje()), fim = somarDias(seg, 6), pf = obter().perfil;
  const f = fecharSemana({ semana: dias(seg, fim), antes: dias(somarDias(seg, -7), somarDias(seg, -1)), marcados: diasDaSemana(pf).length, agendaMarcada: pf.diasTreino.length > 0, pesos: pesagens(), ligacoes: ligacoes(), temPlano: !!planoPronto() });
  const t = frases(f), quiz = T.desempenho(seg, fim), novas = T.novosDominios(seg, fim), a = f.ajuste;
  return <>
    <section className="palco" aria-labelledby="titulo"><div className="palco-dentro"><h2 className="titulo-tela" id="titulo" tabIndex={-1}>Semana fechada</h2><p className="palco-frase">{dataCurta(seg)} a {dataCurta(fim)}</p>
      {!f.vazia && <dl className="placas"><div><dt>{f.feitos === 1 ? 'treino' : 'treinos'}</dt><dd>{f.feitos}</dd></div><div><dt>{f.anotados === 1 ? 'dia de comida' : 'dias de comida'}</dt><dd>{f.anotados}</dd></div><div><dt>{novas === 1 ? 'técnica dominada' : 'técnicas dominadas'}</dt><dd>{novas}</dd></div></dl>}</div></section>
    {f.vazia ? <section className="cartao"><h3>Semana sem registros</h3><p>Sem problema. Um treino ou um dia de comida anotado já dá o que mostrar aqui no próximo domingo.</p></section> : <>
      <section className="cartao destaque" aria-labelledby="t-ajuste" data-ajuste-semana><p className="apoio sem-margem">Um ajuste para a próxima semana</p><h3 id="t-ajuste">{a.titulo}</h3><p>{a.motivo}</p><p><strong>{a.acao}</strong></p>
        {a.ligacao?.ajuste ? <button type="button" className="botao" onClick={() => usarAjuste(a.ligacao!)}>{a.ligacao.ajuste.texto}</button> : a.agenda ? <button type="button" className="botao" onClick={folhaAgenda}>Mudar os dias</button> : (a.ligacao?.href ?? a.href) && <a className="botao" href={a.ligacao?.href ?? a.href}>Abrir no Prato</a>}</section>
      <section className="cartao lado-tatame"><h3><AmostraFio fio="tatame" /> Treino</h3>{t.treino.map((x) => <p key={x}>{x}</p>)}{quiz.total > 0 && <p>{quiz.acertos} de {quiz.total} respostas certas no quiz.</p>}<a className="atalho" href="/#/semana"><span><strong>Resumo do Tatame</strong><span className="apoio">O que pegou, o que sofreu e a prioridade de estudo.</span></span><Icone n="seta" /></a></section>
      <section className="cartao lado-prato"><h3><AmostraFio fio="prato" /> Comida</h3>{t.comida.map((x) => <p key={x}>{x}</p>)}</section>
      <section className="cartao"><h3>Corpo</h3>{t.corpo.map((x) => <p key={x}>{x}</p>)}</section></>}
    <p className="linha"><a className="botao texto" href="#/hoje">Voltar para Hoje</a><a className="botao texto" href="#/evolucao">Ver a evolução</a></p>
  </>;
}
