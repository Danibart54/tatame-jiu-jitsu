// Relatório do mês: uma folha para levar à consulta ou ao treino, para mandar, imprimir ou salvar em PDF.
import { useState } from 'react';
import { medidas, obter } from '../../../prato/src/nucleo/estado.ts';
import { Segmento } from '../../../prato/src/pecas/base.tsx';
import { toast } from '../../../prato/src/pecas/loja.ts';
import { serieGordura, serieMagra } from '../../../prato/src/regras/corpo.ts';
import { OBJETIVOS } from '../../../prato/src/regras/plano.ts';
import { dataCurta, hoje, somarDias } from '../../../public/js/nucleo/datas.js';
import { dias, pesagens, planoPronto } from '../dados.ts';
import { analisarEvolucao, analisarRecuperacao } from '../regras/agentes.ts';
import { mediaDe } from '../regras/dias.ts';
import { blocosDoMes, textoDoMes, type Mes, type Para } from '../regras/mes.ts';
import * as T from '../tatame.ts';

function juntar(): Mes {
  const fim = hoje(), inicio = somarDias(fim, -27), fimAntes = somarDias(inicio, -1), inicioAntes = somarDias(fimAntes, -27), d = dias(inicio, fim), plano = planoPronto();
  const pesos = pesagens(), gord = serieGordura(medidas(), obter().perfil).find((s) => s.metodo !== 'estimativa')?.pontos ?? [], magra = serieMagra(gord, pesos), em = <P extends { data: string }>(l: P[], a: string, b: string) => l.filter((x) => x.data >= a && x.data <= b);
  const peso = mediaDe(em(pesos, inicio, fim), (x) => x.peso), pesoAntes = mediaDe(em(pesos, inicioAntes, fimAntes), (x) => x.peso), g = em(gord, inicio, fim).at(-1)?.valor ?? null, gAntes = em(gord, inicioAntes, fimAntes).at(-1)?.valor ?? null, quiz = T.desempenho(inicio, fim), pr = T.prontidao(), golpe = (x: typeof quiz.fez) => (x.principal ? [`${x.principal.nome} (${x.principal.n}×)`] : []);
  return { inicio: dataCurta(inicio), fim: dataCurta(fim), evo: analisarEvolucao(d), antes: analisarEvolucao(dias(inicioAntes, fimAntes)), rec: analisarRecuperacao(d), peso, difPeso: peso != null && pesoAntes != null ? peso - pesoAntes : null, gordura: g, difGordura: g != null && gAntes != null ? g - gAntes : null, magra: em(magra, inicio, fim).at(-1)?.valor ?? null,
    objetivo: plano ? OBJETIVOS[plano.objetivo] : '', meta: plano && { kcal: plano.media.kcal, p: plano.media.p }, quiz, dominadas: T.novosDominios(inicio, fim), estudadas: `${pr.estudadas} de ${pr.total} técnicas, ${pr.obrigatorias.length - pr.faltam.length} de ${pr.obrigatorias.length} obrigatórias dominadas`, aplicou: golpe(quiz.fez), sofreu: golpe(quiz.sofreu), familias: quiz.grupos.filter((x) => x.total >= 5 && x.acertos < x.total * 0.8).slice(0, 2).map((x) => x.nome) };
}
export default function RelatorioDoMes() {
  const [para, setPara] = useState<Para>('nutri'), m = juntar(), blocos = blocosDoMes(m, para);
  const mandar = async () => { const text = textoDoMes(m, para); try { if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast('Relatório copiado.'); } } catch (e) { if ((e as Error).name !== 'AbortError') toast('Não consegui mandar. Tente imprimir.'); } };
  return <>
    <section className="palco" aria-labelledby="titulo"><div className="palco-dentro"><h2 className="titulo-tela" id="titulo" tabIndex={-1}>Relatório do mês</h2><p className="palco-frase">{m.inicio} a {m.fim}, comparado com os 28 dias anteriores.</p>
      <Segmento rotulo="Para quem" opcoes={[['nutri', 'Nutricionista'], ['professor', 'Professor']]} valor={para} aoEscolher={setPara} /></div></section>
    <div data-relatorio={para}>{blocos.map((b) => <section className="cartao folha-mes" key={b.titulo}><h3>{b.titulo}</h3><dl>{b.linhas.map(([n, v]) => <div key={n}><dt>{n}</dt><dd>{v}</dd></div>)}</dl></section>)}</div>
    <p className="apoio">Não leva seu nome, fotos nem o caderno. Você escolhe para quem mandar.</p>
    <div className="linha nao-imprime"><button type="button" className="botao" data-mandar onClick={mandar}>Mandar</button><button type="button" className="botao secundario" data-imprimir onClick={() => print()}>Imprimir ou PDF</button><a className="botao texto" href="#/evolucao">Voltar</a></div>
  </>;
}
