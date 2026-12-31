import {Passaporte} from '../pecas/Competir'
import {MapaDor} from '../pecas/Preparacao';
import { base } from '@tatame/nucleo/dados.js';
import { dataCurta, hoje } from '@tatame/nucleo/datas.js';
import * as E from '@tatame/nucleo/estado.js';
import { desenharGrafico } from '@tatame/nucleo/graficos.js';
import { pct, toast } from '@tatame/nucleo/ui.js';
import { calcularDNA } from '@tatame/regras/dna.js';
import { faixaAtual, FAIXAS_ESTUDO, jornada } from '@tatame/regras/faixas.js';
import { useEffect, useState } from 'react';
import { useEstado } from '../base/estado';
import { Ilha } from '../base/Ilha';
import { maiuscula, n } from '../base/texto';
import { Tela } from '../casca/Tela';
import { Dobra } from '../pecas/Dobra';
import { Icone } from '../pecas/Icone';
import { Atalho, Barra, Botao, cx, LinhaPlacar, Peca, Ponta } from '../pecas/pecas';
import { Ajustes } from './ajustes';
import { Mensal } from './balanco';
import { SeteDias } from './hoje';
import type { Props } from './indice';
import { MeuJogo } from './meu-jogo';
import { abrirTreino } from './treino';

const SECOES = [['resumo', 'Resumo'], ['meu-jogo', 'Meu jogo'], ['jogo-medalhas', 'Conquistas'], ['ajustes', 'Ajustes']];

/** A faixa de estudo, do tamanho da tela: a cor e os graus vêm das técnicas dominadas. */
function FaixaDeEstudo() {
  const { cor, grau, atual, seguinte }: any = faixaAtual(E.obter(), base.tecnicas), metas = FAIXAS_ESTUDO.find((f) => f.cor === cor)!.metas.slice(1), faltam = seguinte ? seguinte.meta - atual : 0;
  return <section aria-label="Faixa de estudo"><div className="bg-[#0B1E46] text-white"><div className="mx-auto flex max-w-[calc(var(--largura)+2*var(--margem))] flex-wrap items-end justify-between gap-4 px-[var(--margem)] pt-6 pb-5 lg:pt-9">
    <div><h2 className="titulo-tela">Progresso</h2><p className="m-0 text-lg">Faixa de estudo: <strong>{cor}, {grau === 1 ? '1 grau' : `${grau} graus`}</strong></p></div>
    <p className="m-0 max-w-[38ch] text-[.9375rem]"><strong>{atual === 1 ? '1 técnica dominada' : `${atual} técnicas dominadas`}.</strong> {seguinte ? `${faltam === 1 ? 'Falta 1' : `Faltam ${faltam}`} para ${seguinte.grau ? `o ${seguinte.grau}º grau` : `a faixa ${seguinte.cor}`}.` : 'Todos os graus de estudo conquistados.'} A graduação no tatame é definida pelo professor.</p></div></div>
    <div className="faixa !h-[72px]" data-cor={cor} aria-hidden="true"><div className="relative mx-auto flex w-full max-w-[calc(var(--largura)+2*var(--margem))] justify-end px-[var(--margem)]"><div className="faixa-ponta !gap-3 !px-6">{metas.map((_: number, i: number) => <span key={i} className="faixa-grau !w-4" data-feito={i < grau || undefined} />)}</div></div></div></section>;
}

// No computador cabe tudo aberto. No celular, o que se olha de vez em quando fica em uma linha, com o número à vista.
const LARGO = matchMedia('(min-width: 1024px)').matches;
const Recolhida = ({ titulo, ...x }: Parameters<typeof Dobra>[0]) => <Dobra aberta={LARGO} titulo={<span className="text-xl">{titulo}</span>} className="rounded-peca bg-peca px-4 sm:px-5" {...x} />;

const RADAR = (i: number, r: number) => [144 + Math.sin((i * Math.PI) / 3) * r, 126 - Math.cos((i * Math.PI) / 3) * r];
const poligono = (v: number[]) => v.map((x, i) => RADAR(i, x).join()).join(' ');
function DNA({ abrirJogo }: { abrirJogo: () => void }) {
  const { eixos, perfil }: any = calcularDNA(E.obter(), base.tecnicas, hoje()), inicio = eixos.findIndex((e: any) => e.perguntas || e.relatos), [i, setI] = useState(Math.max(0, inicio)), e = eixos[i], valor = (x: number | null) => (x === null ? <span aria-label="Sem dados">—</span> : `${x}%`);
  const curva = (tipo: 'teoria' | 'pratica') => { const v: (number | null)[] = eixos.map((x: any) => x[tipo]); return <g className={`dna-${tipo}`}>{!v.includes(null) && <polygon fillOpacity=".12" points={poligono(v as number[])} />}{v.map((x, k) => { if (x === null) return null; const [a, b] = RADAR(k, x), y = v[(k + 1) % 6], [c, d] = RADAR(k + 1, y ?? 0); return <g key={k}>{y !== null && <line x1={a} y1={b} x2={c} y2={d} />}{tipo === 'teoria' ? <circle cx={a} cy={b} r="4" /> : <rect x={a - 3} y={b - 3} width="6" height="6" />}</g>; })}</g>; };
  return <Peca id="jogo-dna" className="dna" titulo={perfil.nome} ao_lado={<span className="text-sm text-apoio">{perfil.amostra}, últimos 90 dias</span>}>
    <p className="apoio">{perfil.sessoes < 3 ? `Registre ações bem-sucedidas em mais ${3 - perfil.sessoes} ${perfil.sessoes === 2 ? 'treino' : 'treinos'} para estimar seu estilo.` : `${perfil.motivo ? `${perfil.n} das ${perfil.total} ações foram ${perfil.motivo}.` : `Sem predominância entre ${perfil.total} ações.`} Amostra de ${perfil.sessoes} treinos.`}</p>
    {perfil.passagens && <p className="apoio">Passagens por família: {perfil.passagens.pressao} de pressão, {perfil.passagens.movimento} de movimento e {perfil.passagens.outras} sem classificação.</p>}
    <div className="flex flex-wrap gap-2"><Botao tom="contorno" data-registrar onClick={() => abrirTreino()}>Registrar treino</Botao><Botao tom="texto" data-abrir-jogo onClick={abrirJogo}>Ver mapa de conhecimento</Botao></div>
    <Dobra className="mt-2" aberta={LARGO && inicio >= 0} titulo="DNA do lutador"><div className="dna-mapa">{inicio >= 0 && <svg viewBox="0 0 288 252" aria-hidden="true">{[25, 50, 75, 100].map((v) => <polygon key={v} fill="none" stroke="var(--costura)" points={poligono(Array(6).fill(v))} />)}{eixos.map((_: any, k: number) => { const [x, y] = RADAR(k, 100), [a, b] = RADAR(k, 118); return <g key={k}><line x1="144" y1="126" x2={x} y2={y} style={{ stroke: 'var(--borda-campo)', strokeWidth: 1, strokeDasharray: '2 4' }} /><circle cx={a} cy={b} r="8" fill={k === i ? 'var(--primaria)' : 'var(--superficie-2)'} /><text x={a} y={b + 4} textAnchor="middle" fill={k === i ? 'var(--sobre-primaria)' : 'var(--texto)'}>{k + 1}</text></g>; })}{curva('teoria')}{curva('pratica')}</svg>}
      <div role="group" aria-label="Escolha uma área para conferir a amostra"><div className="dna-linha apoio" aria-hidden="true"><span>Área</span><span className="dna-teoria">● Quiz</span><span className="dna-pratica">■ Treino</span></div>{eixos.map((x: any, k: number) => <button key={k} type="button" className="dna-linha" aria-pressed={k === i} onClick={() => setI(k)}><span>{k + 1} · {x.nome}</span><span><span className="visual-oculto">Quiz </span>{valor(x.teoria)}</span><span><span className="visual-oculto">Treino </span>{valor(x.pratica)}</span></button>)}</div></div>
      <p id="dna-amostra" className="apoio" role="status">{e.nome}: {e.perguntas ? `${e.acertos} de ${e.perguntas} no quiz` : 'sem quiz'}, {e.relatos ? `${e.pontos.toLocaleString('pt-BR')} de ${e.relatos} na prática` : 'sem execução registrada'}.</p>
      <Dobra titulo="Como ler o radar"><p className="apoio">Cada anel vale 25 pontos. O centro representa 0% e a borda, 100%. Traços na lista indicam falta de dados.</p><p className="apoio">Quiz mostra acertos de todo o histórico. Treino estima a execução nos últimos 90 dias. Vale um ponto se saiu, meio se quase saiu e zero na falha. Sem tentativa registrada, o placar pode destacar apenas os acertos.</p><p className="apoio">Por técnica e treino, usamos primeiro o total de tentativas com o placar, depois os eventos detalhados, o plano, a falha marcada ou o placar simples. Controles entram em transições. Sofrer um golpe não reduz a nota de ataque.</p><p className="apoio">O estilo estima a ação mais frequente a partir de três treinos. Empate ou liderança abaixo de 40% indica jogo versátil. Entre três e sete treinos o perfil é preliminar. A partir de oito, indica uma tendência recorrente.</p><p className="apoio">O subtipo de passador exige técnicas identificáveis em pelo menos três treinos e 60% das passagens na mesma família. O toreando conta como movimento e o body lock como pressão. A classificação usa a técnica registrada e não mede a velocidade real.</p></Dobra></Dobra></Peca>;
}

/** Recado curto que leva ao Prato, o app de nutrição que mora em /prato/ (ADR 014). */
const RecadoPrato = () => <aside aria-label="Prato, app de alimentação" className="flex flex-wrap items-center gap-3 rounded-peca bg-tapete p-3 text-white [--foco:#FFC72E]"><svg viewBox="0 0 100 100" aria-hidden="true" className="w-11 shrink-0"><circle cx="50" cy="50" r="48" fill="#FFFFFF" /><g stroke="#FFFFFF" strokeWidth="3"><path d="M50 50V14a36 36 0 0 1 31.2 54z" fill="#B01E63" /><path d="M50 50l31.2 18a36 36 0 0 1-62.4 0z" fill="#D79E0B" /><path d="M50 50L18.8 68A36 36 0 0 1 50 14z" fill="#4A5FC1" /></g><circle cx="50" cy="50" r="13" fill="#FFFFFF" /></svg><p className="m-0 min-w-[140px] flex-1 text-lg leading-tight font-bold">O próximo rola começa no prato.</p><Atalho tom="sol" href="prato/#/hoje">Bora comer bem</Atalho><a className="-mt-1 flex min-h-11 basis-full items-center text-white underline underline-offset-4" href="jornada/#/hoje">Ver treino e comida juntos</a></aside>;

const Grafico = ({ titulo, ...cfg }: any) => <div className="grafico-celula min-w-0"><h4>{titulo}</h4><Ilha chave={JSON.stringify(cfg.valores)} montar={(el) => { desenharGrafico(el, { titulo, ...cfg }); }} /></div>;
const inteiro = (v: number) => String(Math.round(v)), decimal = (v: number, u: string) => `${(+v.toFixed(1)).toLocaleString('pt-BR')} ${u}`;

function Resumo({ abrirJogo }: { abrirJogo: () => void }) {
  const estado: any = E.obter(), dias: any = E.sequenciaDias(), s: any = E.resumoSemana(), meta = E.metaAnalisesDoDia(), feitas = E.analisesFeitasNoDia(), falta = meta - feitas, pr: any = E.prontidaoExame(), evo: any = E.resumoEvolucao(), mod: any = E.resumoModalidades(), dom: any[] = E.dominioPorBloco(), series: any[] = E.seriesSemanais(12), semanas = series.map((x) => dataCurta(x.seg)), pesos = estado.pesos.slice(-20), [peso, setPeso] = useState(''), [verTempo, setVerTempo] = useState(LARGO);
  const dominadas = pr.obrigatorias.length - pr.faltam.length;
  return (
    <div className="grid gap-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <Peca fundo="placa" id="ritmo" titulo="Seu ritmo"><div className="mb-3 flex items-end gap-4"><span className="digito text-[6rem]">{dias.atual}</span><p className="mb-1">{dias.atual === 1 ? 'dia seguido' : 'dias seguidos'}<br /><span className="text-apoio">Recorde de {dias.recorde} {dias.recorde === 1 ? 'dia' : 'dias'}</span></p></div><SeteDias semTexto claro />
          <p className="mt-3">{dias.hojeFeito ? 'Hoje já conta para a sequência.' : `Registre um treino ou complete ${falta} ${falta === 1 ? 'análise' : 'análises'} para hoje contar.`}</p><div className="grid gap-1.5"><LinhaPlacar nome="Análises hoje" valor={feitas} de={meta} feito={feitas >= meta} /><LinhaPlacar nome="Treinos na semana" valor={s.treinos} de={s.metaTreinos} feito={s.treinos >= s.metaTreinos} /></div></Peca>
        <Peca titulo="Prontidão para o exame" ao_lado={<span className={cx('selo', pr.pronto ? 'certo' : 'sol')}>{pr.pronto ? 'Pronto pela regra' : 'Em preparação'}</span>}>
          <div className="mb-4 grid grid-cols-2 gap-4"><div><span className="digito block pt-1 text-5xl">{pr.perguntas ? pct(pr.acerto) : '—'}</span><span className="apoio">acerto geral (meta 85%)</span><Barra parte={(pr.acerto ?? 0) / E.META_EXAME} /></div><div><span className="digito block pt-1 text-5xl">{dominadas}<span className="text-[.55em]">/{pr.obrigatorias.length}</span></span><span className="apoio block">obrigatórias dominadas</span><Ponta graus={dominadas} total={pr.obrigatorias.length} rotulo={`${dominadas} de ${pr.obrigatorias.length} obrigatórias dominadas`} /></div></div>
          {pr.pronto ? <p>Você atingiu a regra do roteiro. O professor decide a data do exame.</p> : <><h4>O que falta</h4><ul className="mt-0 pl-5">{(!pr.perguntas || pr.acerto < E.META_EXAME) && <li>Subir o acerto geral para 85%{pr.perguntas ? ` (hoje ${pct(pr.acerto)})` : ''}.</li>}{pr.faltam.map((t: any) => { const p: any = E.progresso(t.id); return <li key={t.id}>Dominar <a href={`#/tecnica/${t.id}`}>{t.nome}</a> ({p.revisao ? `revisão ${p.revisao.etapa} de 3` : E.estudada(t.id) ? 'estudada' : 'não estudada'})</li>; })}</ul></>}
          <p className="apoio">{pr.estudadas} de {pr.total} técnicas do exame já estudadas. A fase de evolução não entra nesta conta.</p><div className="flex flex-wrap gap-2"><Atalho tom="contorno" href="#/planejamento/exame">Plano até o exame</Atalho><Atalho tom="leve" href="#/simulado">Exame simulado</Atalho></div></Peca>
      </div>
      <RecadoPrato />
      <Mensal treinos={estado.treinos} dia={hoje()} />
      <Recolhida titulo="Domínio por bloco" resumo={`${dom.filter((d) => d.dominadas === d.total).length} de ${dom.length} blocos completos`}><p className="apoio">Cada peça é um bloco. Ela enche conforme você estuda e fica dourada quando tudo está dominado.</p>
        {base.fases.map((f: any) => { const bl = dom.filter((d) => d.bloco.fase === f.id), soma = (k: string) => bl.reduce((x, d) => x + d[k], 0); return <Dobra key={f.id} aberta={f.id === 'exame'} titulo={f.nome} resumo={`${soma('estudadas')} de ${soma('total')} estudadas`} className="border-t border-costura"><div className="grid grid-cols-2 gap-[3px] sm:grid-cols-3 lg:grid-cols-5">{bl.map((d) => { const parte = d.estudadas / d.total, ouro = d.dominadas === d.total; return (
          <a key={d.bloco.id} href={`#/trilha/blo-${d.bloco.id}`} className="group relative flex min-h-[132px] flex-col justify-between overflow-hidden rounded-[3px] bg-peca-2 p-3 text-tinta no-underline"><span aria-hidden="true" className={cx('absolute inset-x-0 bottom-0', ouro ? 'bg-sol' : 'bg-sol-suave')} style={{ height: `${100 * parte}%` }} /><strong className={cx('relative leading-tight font-bold group-hover:underline', ouro && 'text-sobre-sol')}>{d.bloco.nome}</strong><span className={cx('relative text-sm leading-snug', ouro && 'text-sobre-sol')}><span className="digito block pt-1 text-3xl">{d.estudadas}<span className="text-[.6em]">/{d.total}</span></span>{n(d.dominadas, 'dominada', 'dominadas')}{d.acerto != null && `, ${pct(d.acerto)} certo`}</span></a>); })}</div></Dobra>; })}</Recolhida>
      <MapaDor treinos={E.obter().treinos}/>
      <Passaporte/>
      <div className="grid gap-4 lg:grid-cols-2"><DNA abrirJogo={abrirJogo} />
        <Recolhida titulo="Kimono e sem kimono" resumo={`${mod.treinos.gi.n} com, ${mod.treinos.nogi.n} sem`}><div className="mb-3 grid grid-cols-2 gap-4">{[['gi', 'com kimono'], ['nogi', 'sem kimono']].map(([k, r]) => <div key={k}><span className="digito block pt-1 text-5xl">{mod.treinos[k].n}</span><span className="apoio">treinos {r}, {decimal(mod.treinos[k].horas, 'h')}</span></div>)}</div>
          {[['gi', 'Técnicas de kimono'], ['nogi', 'Técnicas sem kimono'], ['ambos', 'Servem para os dois']].map(([k, r]) => { const d = mod.tecnicas[k]; return <div key={k} className="border-t border-costura py-3"><div className="mb-1 flex justify-between gap-3"><strong>{r}</strong><span className="apoio">{d.estudadas} de {d.total} estudadas</span></div><Barra parte={d.estudadas / d.total} /><p className="apoio mt-1 mb-0">{pct(d.acerto)} de acerto, {d.dominadas} dominadas</p></div>; })}
          <p className="apoio m-0">Além do exame, você estudou {evo.estudadas} de {evo.total} técnicas e dominou {evo.dominadas}.</p></Recolhida></div>
      <Recolhida titulo="Ao longo do tempo" resumo="Gráficos e peso" aoMudar={setVerTempo}>{verTempo && <div className="grid gap-6 lg:grid-cols-2">
        <Grafico titulo="Acerto por semana" colunaValor="Acerto" tipo="linha" rotulos={semanas} valores={series.map((x) => x.acerto)} formato={(v: number) => `${Math.round(v * 100)}%`} max={1} /><Grafico titulo="Posições dominadas" colunaValor="Dominadas" tipo="linha" rotulos={semanas} valores={series.map((x) => x.dominadas)} formato={inteiro} />
        <Grafico titulo="Treinos por semana" colunaValor="Treinos" tipo="barra" rotulos={semanas} valores={series.map((x) => x.treinos)} formato={inteiro} /><Grafico titulo="Horas de tatame por semana" colunaValor="Horas" tipo="barra" rotulos={semanas} valores={series.map((x) => x.horas)} formato={(v: number) => decimal(v, 'h')} />
        <Grafico titulo="Mobilidade por semana" colunaValor="Sessões" tipo="barra" rotulos={semanas} valores={series.map((x) => x.mobilidade)} formato={inteiro} />
        <div><Grafico titulo="Peso" colunaValor="Peso" tipo="linha" rotulos={pesos.map((p: any) => dataCurta(p.data))} valores={pesos.map((p: any) => p.kg)} formato={(v: number) => decimal(v, 'kg')} max={pesos.length ? Math.ceil(Math.max(...pesos.map((p: any) => p.kg)) / 10) * 10 + 10 : undefined} />
          <form className="mt-2 flex gap-2" data-peso onSubmit={(e) => { e.preventDefault(); const kg = parseFloat(peso.replace(',', '.')); if (!(kg > 20 && kg < 250)) { toast('Digite um peso entre 20 e 250 kg.'); return; } E.adicionarPeso(hoje(), kg); setPeso(''); toast('Peso salvo.'); }}><label className="visual-oculto" htmlFor="peso-kg">Peso de hoje em kg</label><input id="peso-kg" type="text" inputMode="decimal" placeholder="Peso de hoje (kg)" value={peso} onChange={(e) => setPeso(e.target.value)} className="min-h-11 min-w-0 flex-1" /><Botao type="submit">Salvar</Botao></form></div></div>}</Recolhida>
    </div>
  );
}

function Conquistas() {
  const estado: any = E.obter(), todas: any[] = E.definicoesConquistas(), dadas = estado.conquistas, ganhas = todas.filter((c) => dadas[c.id]).length, jogo = todas.filter((c) => c.grupo === 'jogo'), outras = todas.filter((c) => !['dominio', 'bloco', 'jogo'].includes(c.grupo)), { marcos }: any = faixaAtual(estado, base.tecnicas), eventos: any[] = jornada(estado, base.tecnicas, todas);
  const historico = (l: any[]) => <ol className="m-0 list-none divide-y divide-costura p-0">{l.map((e, i) => <li key={i} className="flex gap-4 py-2"><time dateTime={e.data} className="apoio w-24 shrink-0">{dataCurta(e.data)} {e.data.slice(0, 4)}</time><span>{e.id ? <>Dominou <a href={`#/tecnica/${encodeURIComponent(e.id)}`}>{e.nome}</a></> : e.nome}</span></li>)}</ol>;
  const Patch = ({ c, parte }: { c: any; parte?: number }) => { const g = dadas[c.id]; return <div className={cx('flex flex-col justify-between gap-3 rounded-[5px] p-3', g ? 'bg-sol text-sobre-sol' : 'bg-peca-2')}><div><strong className="flex items-start gap-1.5 leading-tight font-bold">{g && <Icone nome="check" className="size-5" grosso={3.4} />}{c.nome}</strong><p className="mt-1 mb-0 text-sm leading-snug">{c.descricao}</p></div><span className="text-sm">{g ? dataCurta(g) : parte != null && <><Barra parte={parte} />{Math.min(c.atual, c.meta)} de {c.meta}</>}</span></div>; };
  return (
    <div className="grid gap-4"><Peca titulo="Conquistas" ao_lado={<span className="digito text-3xl">{ganhas}<span className="text-[.6em] text-apoio">/{todas.length}</span></span>}><h4>Minha jornada</h4>{eventos.length ? <>{historico(eventos.slice(0, 4))}{eventos.length > 4 && <Dobra titulo={`Ver mais ${eventos.length - 4} ${eventos.length === 5 ? 'registro' : 'registros'}`}>{historico(eventos.slice(4))}</Dobra>}</> : <p>Faça uma análise ou registre um treino para começar sua jornada.</p>}</Peca>
      <Peca titulo="Faixas de estudo"><p>Conclua as três revisões de uma técnica para dominá-la. Os números indicam quantas técnicas devem estar dominadas ao mesmo tempo. Se uma voltar para revisão, os graus conquistados ficam com você.</p>
        <ul className="m-0 grid list-none gap-1.5 p-0">{FAIXAS_ESTUDO.map((f) => <li key={f.cor} className="faixa !h-12" data-cor={f.cor}><span className="relative flex-1 self-center px-3 font-bold">{maiuscula(f.cor)}</span><span className="faixa-ponta !gap-1 !px-2">{f.metas.map((m, i) => { const marco = marcos.find((x: any) => x.meta === m), feita = !m || marco?.teste() || dadas[marco?.id]; return <span key={m} className={cx('digito grid w-10 place-items-center pt-1 text-xl', feita ? 'bg-white text-[#111]' : 'bg-white/15 text-white')}><span className="visual-oculto">{i ? `${i}º grau` : 'Faixa'}, {feita ? 'conquistado' : 'meta'}, </span>{m}</span>; })}</span></li>)}</ul></Peca>
      <Peca titulo="No tatame e no simulador"><p className="apoio">Marque as ações em Rolas e tentativas. Identifique a técnica para acompanhar variedade e retomadas. Respeite o sinal de desistência e encerre o movimento imediatamente.</p><div className="grid grid-cols-2 gap-1.5 lg:grid-cols-4">{jogo.map((c) => <Patch key={c.id} c={c} parte={c.atual / c.meta} />)}</div></Peca>
      <Peca titulo="Frequência e estudo"><div className="grid grid-cols-2 gap-1.5 lg:grid-cols-4">{outras.map((c) => <Patch key={c.id} c={c} />)}</div></Peca>
      <Peca titulo="Blocos: estudou, levou ao tatame, dominou"><p className="apoio">Levou ao tatame são as técnicas do bloco que você marcou como testadas no registro do treino (3 por bloco; 1 em Defesa pessoal e Quedas).</p>
        {base.fases.map((f: any) => <Dobra key={f.id} aberta={f.id === 'exame'} titulo={f.nome} className="border-t border-costura"><div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">{base.blocos.filter((b: any) => b.fase === f.id).map((b: any) => { const et = todas.filter((c) => c.bloco === b.id).sort((x, y) => x.etapa - y.etapa), e: any = E.etapasBloco(b.id), det = [`${e.aprovadas}/${e.total} aprovadas`, `${Math.min(e.tentadas, e.metaTatame)}/${e.metaTatame} no rola`, `${e.dominadas}/${e.total} dominadas`]; return (
          <div key={b.id} className="rounded-[5px] bg-peca-2 p-3"><strong className="leading-tight font-bold">{b.nome}</strong><div className="mt-2 grid grid-cols-3 gap-[3px]">{et.map((c, i) => { const g = dadas[c.id]; return <span key={c.id} className={cx('rounded-[3px] p-2 text-xs leading-tight', g ? 'bg-sol text-sobre-sol' : 'bg-peca')}><span className="visual-oculto">{g ? 'Feita: ' : 'Falta: '}</span><strong className="block">{['Estudou', 'Levou ao tatame', 'Dominou'][i]}</strong>{g ? dataCurta(g) : det[i]}</span>; })}</div></div>); })}</div></Dobra>)}</Peca></div>
  );
}

export default function Progresso({ ancora }: Props) {
  useEstado();
  const da = (x: string) => (SECOES.some(([id]) => id === x) ? x : 'resumo'), [secao, setSecao] = useState(() => da(ancora)), [saber, setSaber] = useState(false);
  useEffect(() => { setSecao(da(ancora)); }, [ancora]);
  useEffect(() => { if (!saber) return; setSaber(false); const alvo = document.getElementById('jogo-saber'); if (alvo) { alvo.tabIndex = -1; alvo.scrollIntoView(); alvo.focus({ preventScroll: true }); } }, [saber]);
  const abrir = (id: string) => { setSecao(id); history.replaceState(history.state, '', `#/progresso${id === 'resumo' ? '' : `#${id}`}`); };
  return (
    <><FaixaDeEstudo /><Tela>
      <nav aria-label="Seções de progresso" className="mb-4 grid grid-cols-4 gap-1">{SECOES.map(([id, nome]) => <button key={id} type="button" aria-controls={id} aria-pressed={id === secao} onClick={() => abrir(id)} className={cx('min-h-12 cursor-pointer rounded-controle px-0.5 text-[.875rem] font-bold max-[359px]:text-[.75rem] sm:text-base', id === secao ? 'bg-sol text-sobre-sol' : 'bg-peca text-tinta hover:bg-sol-suave')}>{nome}</button>)}</nav>
      <h3 className="visual-oculto">{SECOES.find(([id]) => id === secao)![1]}</h3>
      <div id={secao} className="scroll-mt-36 lg:scroll-mt-20">{secao === 'resumo' ? <Resumo abrirJogo={() => { abrir('meu-jogo'); setSaber(true); }} /> : secao === 'meu-jogo' ? <MeuJogo /> : secao === 'jogo-medalhas' ? <Conquistas /> : <Ajustes />}</div>
    </Tela></>
  );
}
