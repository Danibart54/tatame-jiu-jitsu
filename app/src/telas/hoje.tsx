import { base, guiasDefesa, tecnica } from '@tatame/nucleo/dados.js';
import { dataCurta, dataLonga, deChave, hoje, somarDias } from '@tatame/nucleo/datas.js';
import * as E from '@tatame/nucleo/estado.js';
import { estudar } from '@tatame/nucleo/sessao.js';
import { escolherTecnica, toast } from '@tatame/nucleo/ui.js';
import { fechamentoDoCiclo } from '@tatame/regras/ciclo.js';
import { filaPreAula, selecaoDoDia } from '@tatame/regras/dia.js';
import { contextualizar } from '@tatame/regras/evolucao.js';
import { daSemana } from '@tatame/regras/simulado.js';
import { planoExame } from '@tatame/regras/exame.js';
import { focoDoDia, prioridadeAtual } from '@tatame/regras/foco.js';
import { professorSemanal } from '@tatame/regras/professor.js';
import { rascunhoNovo } from '@tatame/regras/rascunho-treino.js';
import { resumoDaSemana, semanaDoResumo } from '@tatame/regras/semana.js';
import { useState } from 'react';
import { useEstado } from '../base/estado';
import { irPara } from '../base/rota';
import { entrarComGoogle, useConta } from '../casca/Casca';
import { Dobra } from '../pecas/Dobra';
import { BotaoQuiz } from '../pecas/BotaoQuiz';
import { Icone } from '../pecas/Icone';
import { PalcoVivo } from '../pecas/PalcoVivo';
import { Atalho, Botao, Chip, cx, ItemTecnica, LinhaPlacar, Oculto, Peca } from '../pecas/pecas';
import { BotaoExame, prazo, resumoHoje } from './exame';
import { Missoes } from './missoes';
import { RegraDoDia } from './regra';
import { SugestaoDoTime } from './agentes';
import { abrirModoTatame, abrirTreino } from './treino';

const LETRAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const ATALHOS = [['#/caderno', 'caderno', 'Caderno da aula'], ['#/simulado', 'prancheta', 'Exame simulado'], ['#/professor', 'conversa', 'Professor particular'],
  ['#/filme', 'camera', 'Analisar meu rola'], ['#/planejamento', 'agenda', 'Planejar semana'], ['#/alem', 'coracao', 'Além do tatame']];
const TIPOS_NOVIDADE: Record<string, string> = { nova: 'Técnica nova', ajuste: 'Ajuste', variacao: 'Variação', uniao: 'União' };
const posicoes = (n: number) => (n === 1 ? '1 posição' : `${n} posições`);

const TextoRitmo = ({ className }: { className?: string }) => {
  const r: any = E.sequenciaDias();
  return <p className={cx('m-0 text-sm leading-tight', className)}><strong className="block text-base font-bold">{r.atual} {r.atual === 1 ? 'dia' : 'dias'} de ofensiva</strong>{r.hojeFeito ? 'Hoje já conta' : !r.atual ? 'Comece hoje' : r.perdidos ? `${r.perdidos === 1 ? 'Um dia perdido' : `${r.perdidos} dias perdidos`}. Faça hoje` : 'Falta contar hoje'}</p>;
};

/** Os últimos sete dias como sete peças de tatame. */
export function SeteDias({ claro, semTexto }: { claro?: boolean; semTexto?: boolean }) {
  const r = E.sequenciaDias();
  return (
    <section aria-label="Ofensiva" className="flex flex-wrap items-center gap-x-4 gap-y-2">
      {!semTexto && <TextoRitmo />}
      <ol className="m-0 flex list-none gap-[3px] p-0">
        {r.semana.map((d: any, i: number) => (
          <li key={d.data} className={cx('grid h-11 w-9 place-items-center content-center rounded-[3px] text-[.6875rem] leading-none font-semibold', d.feito ? 'bg-sol text-sobre-sol' : claro ? 'bg-white/16' : 'bg-peca-2 text-apoio', i === 6 && !d.feito && 'outline-2 -outline-offset-2 outline-dashed outline-current')}>
            <span>{i === 6 ? 'hoje' : LETRAS[new Date(`${d.data}T12:00`).getDay()]}</span>
            <span className="mt-1">{d.feito ? <Icone nome="check" className="size-4" grosso={3.6} /> : <span className="digito text-lg leading-4">{Number(d.data.slice(-2))}</span>}<Oculto>{d.feito ? 'Contou' : 'Não contou'}</Oculto></span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** A meta do dia é uma faixa amarrada de ponta a ponta: cada análise acende um grau. */
function FaixaDaMeta({ feitas, meta, treinou }: { feitas: number; meta: number; treinou: boolean }) {
  const cor = E.obter().perfil.faixa || 'branca', falta = Math.max(0, meta - feitas);
  const frase = falta ? `Falta${falta > 1 ? 'm' : ''} ${falta} análise${falta > 1 ? 's' : ''}` : 'Meta do dia cumprida';
  return (
    <div className="faixa" data-cor={cor}>
      <div className="relative mx-auto flex w-full max-w-[calc(var(--largura)+2*var(--margem))] items-stretch justify-between gap-3 px-[var(--margem)]">
        <h3 id="t-meta" className="m-0 self-center truncate text-[1.0625rem] sm:text-xl">{frase}{!!falta && <span className="hidden md:inline"> para a meta do dia</span>}{treinou && <span className="hidden font-medium lg:inline"> · treino registrado</span>}</h3>
        <div className="faixa-ponta" role="img" aria-label={`${Math.min(feitas, meta)} de ${meta} análises`}>
          {Array.from({ length: meta }, (_, i) => <span key={i} className="faixa-grau" data-feito={i < feitas || undefined} data-agora={i === feitas || undefined} />)}
        </div>
      </div>
    </div>
  );
}

function EtapasDaDefesa({ foco, luta }: { foco: any; luta: any }) {
  const { jogo, missao } = foco, exemplo: any = luta && base.lutaPorId.get(luta.lutaId), feito = (x: unknown) => (x ? 'Feito' : 'A fazer');
  return (
    <Dobra titulo="Etapas da defesa" resumo={<span className="text-white">{missao.concluida ? 'concluídas' : `${Number(missao.quiz) + Number(missao.pratica)} de 2`}</span>} className="mt-3 max-w-xl [&>summary::after]:border-white">
      <ol className="m-0 grid gap-1 pl-5">
        <li><strong>{feito(missao.quiz)}</strong> · Acerte pelo menos 4 de 5 perguntas sobre a defesa.</li>
        <li><strong>{feito(missao.pratica)}</strong> · Com a defesa no plano do dia, teste com orientação e registre “Saiu” ou “Quase” no treino.</li>
      </ol>
      {exemplo && <><p className="mt-3 mb-1 font-semibold">Exemplo de {luta.tecnicaId === jogo.defesaId ? 'defesa' : 'ataque'} em luta: {exemplo.atletas.map((a: any) => a.nome).join(' × ')}, {exemplo.ano}</p>
        <p className="mb-1">{exemplo.momentos.find((m: any) => m.ordem === luta.ordem).descricao}</p>
        <a className="text-white" href={`#/tecnica/${luta.tecnicaId}`}>Ver ficha com a luta</a></>}
    </Dobra>
  );
}

/** Pausa por lesão, viagem ou descanso, na semana atual ou na anterior. */
function Pausa({ semana, data }: { semana: any; data: string }) {
  const passada: any = E.resumoSemana(somarDias(data, -7));
  const pausar = (s: any, motivo: string | null) => { E.pausarSemana(motivo, s.seg); toast(motivo ? 'Semana em pausa. A sequência fica guardada.' : 'Pausa retirada.'); };
  const linha = (s: any, nome: string) => s.pausa
    ? <p key={nome} className="m-0 text-sm">{nome} em pausa · {(E.MOTIVOS_PAUSA as any)[s.pausa]} <Botao tom="texto" data-pausa="" onClick={() => pausar(s, null)}>Retirar pausa</Botao></p>
    : s.cumprida ? null : <div key={nome} className="mb-2"><p className="mb-1 text-sm">{nome}</p><div className="flex flex-wrap gap-2">{Object.entries(E.MOTIVOS_PAUSA).map(([k, r]) => <Chip key={k} data-pausa={k} onClick={() => pausar(s, k)}>{r}</Chip>)}</div></div>;
  const linhas = [linha(semana, 'Esta semana'), linha(passada, 'Semana passada')].filter(Boolean);
  if (!linhas.length) return null;
  return <Dobra titulo={semana.pausa ? 'Semana em pausa' : 'Pausar a semana'} aberta={!!semana.pausa} className="mt-1"><p className="apoio">A semana em pausa não soma nem zera as semanas seguidas. Na ofensiva, cada dia sem treino nem estudo continua tirando um.</p>{linhas}</Dobra>;
}

export default function Hoje() {
  const estado = useEstado(), conta = useConta(), [vistas, setVistas] = useState(0);
  const data = hoje(), plano: any = E.plano(data) ?? {}, planejada = plano.tecnicaId && tecnica(plano.tecnicaId);
  const pend = E.revisoesPendentes(), semana: any = E.resumoSemana(), semanas = E.sequenciaSemanas(), treinou = E.treinosDoDia(data).length > 0;
  // Um foco só: plano escolhido, golpe sofrido, ciclo, dificuldade, quiz ou revisão. A mesma técnica não fica dois dias seguidos.
  const foco: any = focoDoDia(estado, base.tecnicas, data), guia: any = foco?.guiaId && guiasDefesa(foco.ataqueId)[0];
  const luta = foco?.tipo === 'defesa' ? contextualizar(foco.jogo, base.tecnicas, base.lutas) : null;
  const meta = E.metaAnalisesDoDia(data), feitas = E.analisesFeitasNoDia(data), faltam = Math.max(0, meta - feitas), tamanho = faltam || meta;
  const alvo = plano.tecnicaId ?? (foco?.guiaId ? undefined : foco?.id);
  const { destaque, sugestoes }: any = selecaoDoDia(alvo, data);
  const semanal = daSemana(estado, base.tecnicas, data), exame: any = planoExame(estado, base.tecnicas, data), exameAgora = !!exame?.hoje.fila.length;
  const porque = foco ? `${foco.motivo} ${foco.acao}` : exame?.hoje.fila.includes(destaque.id) ? 'Esta técnica vem do seu plano do exame.'
    : !estado.treinos.length && !estado.analises.length ? 'Esta técnica vem do rodízio do dia. Faça um quiz ou registre um treino para o foco ser seu.'
      : prioridadeAtual(estado, base.tecnicas, data) ? 'Esta técnica é nova para você e vem do rodízio. O que você já fez descansa 30 dias.'
        : 'Nada pendente nos seus registros. Esta técnica vem do rodízio do dia.';
  const professor: any = professorSemanal(estado, base.tecnicas, data), golpe = tecnica(professor.jogo?.ataqueId);
  const novidades: any[] = E.novidadesParaHoje({ data });

  const escolherPlano = () => escolherTecnica('Técnica que vou treinar', (id: string) => { E.definirPlano(data, { tecnicaId: id }); toast('Plano do dia definido.'); });
  const preAula = () => {
    const fila = filaPreAula(alvo, tamanho, data);
    if (!fila.length) return toast('Você já analisou todas as posições deste foco hoje.');
    estudar('pre-aula', { fila, data, tecnicaId: fila[0] }, irPara);
  };
  const treino = () => abrirTreino(data);
  const fechou: any = fechamentoDoCiclo(estado, base.tecnicas, data);
  // Domingo e segunda: a semana acabou de fechar.
  const resumoPronto = [0, 1].includes(deChave(data).getDay()) && !(resumoDaSemana(E.obter(), base.tecnicas, semanaDoResumo(data), data) as any).vazia;

  return (
    <div data-dia-hoje={data}>
      <section aria-labelledby="t-foco" className="relative overflow-hidden bg-tapete text-white [--foco:#FFC72E]">
        <div className="mx-auto grid max-w-[calc(var(--largura)+2*var(--margem))] px-[var(--margem)] pt-5 pb-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-8 lg:pt-8 lg:pb-9">
          <div className="lg:col-start-1 lg:row-start-1">
            <div className="mb-3 flex flex-wrap items-end justify-between gap-x-3 gap-y-2.5 lg:mb-5 lg:justify-start lg:gap-x-10 [&>p]:lg:text-left">
              <div><h2 className="m-0 text-xl">Hoje</h2><p className="m-0 text-sm">{dataLonga(data)}</p></div>
              <TextoRitmo className="text-right" /><div className="basis-full"><SeteDias claro semTexto /></div>
            </div>
            <h3 id="t-foco" className="mb-1 flex min-h-11 items-center justify-between gap-3 text-base font-bold">{planejada ? 'Plano do dia' : 'Foco de hoje'}
              <button type="button" data-escolher-plano onClick={escolherPlano} className="min-h-11 cursor-pointer text-[.9375rem] font-semibold underline underline-offset-4">{planejada ? 'Trocar' : 'Escolher técnica'}</button></h3>
            {guia && <div className="mb-3"><h4 className="letreiro mb-2 text-[clamp(1.5rem,6vw,2.25rem)]"><a className="text-inherit no-underline hover:underline" href={`#/guia/${guia.id}`}>{guia.nome}</a></h4>
              <p className="mb-2 text-[.9375rem]">{porque}</p><a className="font-semibold text-white" href={`#/guia/${guia.id}`}>Ler a defesa</a><p className="mt-3 mb-0 text-sm">Para o quiz de hoje</p></div>}
            <h4 className="letreiro m-0 text-[clamp(2rem,9.2vw,3.75rem)] text-balance [overflow-wrap:anywhere] lg:text-[clamp(2.5rem,4.2vw,3.75rem)]"><a className="text-inherit no-underline hover:underline" href={`#/tecnica/${destaque.id}`}>{destaque.nome}</a></h4>
            <p className="mt-3 mb-0 flex flex-wrap items-center gap-x-2 font-semibold">{destaque.posicao_partida}<span role="img" aria-label="leva a"><Icone nome="seta" className="size-5 text-sol" grosso={3.4} /></span>{destaque.posicao_chegada}</p>
          </div>
          <PalcoVivo t={destaque} className="mx-auto mt-1 mb-7 w-full max-w-[560px] lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-0 lg:mb-auto lg:mr-0 lg:ml-10 lg:w-[calc(100%-2.5rem)] lg:max-w-none lg:self-center" />
          <div className="relative lg:col-start-1 lg:row-start-2 lg:self-end">
            {!guia && <p className="mt-0 mb-4 max-w-xl text-[.9375rem]">{porque}</p>}
            <div className="flex flex-wrap gap-2">
              <BotaoQuiz id={destaque.id} tom="sol" alto className="flex-[1_1_260px]" data-quiz-dia>Iniciar quiz, 5 perguntas</BotaoQuiz>
              <a className="botao alto flex-[1_1_130px] !bg-white !text-[#0B1E46]" href={`#/tecnica/${destaque.id}`}><Icone nome="tocar" className="size-5" />Ver a aula</a>
            </div>
            {foco?.tipo === 'defesa' && <EtapasDaDefesa foco={foco} luta={luta} />}
            {foco?.tipo === 'defesa' && !planejada && <button type="button" data-plano-defesa className="mt-2 min-h-11 cursor-pointer font-semibold underline underline-offset-4" onClick={() => { E.definirPlano(data, { tecnicaId: foco.id }); toast('Defesa adicionada ao plano de hoje.'); }}>Usar no plano de hoje</button>}
            {planejada && <div className="mt-4 grid gap-2">
              {planejada.ancora_memoria && <p className="m-0"><span className="block text-sm">Para lembrar no treino</span><strong className="text-lg leading-snug">{planejada.ancora_memoria}</strong></p>}
              {planejada.dica_drill && <Dobra titulo="Drill de 1 minuto" className="[&>summary::after]:border-white"><p className="m-0">{planejada.dica_drill}</p></Dobra>}
              <button type="button" data-na-aula onClick={() => abrirModoTatame(planejada)} className="flex min-h-11 cursor-pointer items-center gap-2 justify-self-start font-semibold underline underline-offset-4"><Icone nome="expandir" className="size-5" />Na aula: passo a passo</button>
            </div>}
          </div>
        </div>
      </section>
      <FaixaDaMeta feitas={feitas} meta={meta} treinou={treinou} />

      <div className="mx-auto grid max-w-[calc(var(--largura)+2*var(--margem))] grid-cols-2 gap-1 px-[var(--margem)] pt-5 lg:grid-cols-6 lg:pt-7">
        <button type="button" data-treino onClick={treino} className={cx('encaixe group col-span-2 flex min-h-[124px] lg:after:hidden cursor-pointer flex-col justify-between rounded-peca p-4 text-left sm:p-5 lg:col-span-2 lg:row-span-2', treinou ? 'bg-peca text-tinta' : 'bg-sol text-sobre-sol')}>
          <Icone nome={rascunhoNovo(data) ? 'agenda' : 'mais'} className="size-9 transition-transform group-hover:rotate-90" grosso={3} />
          <span><strong className="letreiro block text-[1.75rem]">{rascunhoNovo(data) ? 'Continuar treino não terminado' : treinou ? 'Registrar outro treino' : 'Registrar treino de hoje'}</strong>
            <span className="mt-2 block text-[.9375rem] font-medium">{treinou ? 'O de hoje está salvo e já conta na sequência.' : 'Leva 30 segundos. Conta o dia.'}</span></span>
        </button>
        <a href="#/pretreino" className="encaixe flex min-h-[124px] flex-col justify-between rounded-peca bg-[#1440C4] p-4 text-white no-underline [--foco:#FFC72E] lg:col-span-2"><Icone nome="raio" className="size-7" grosso={2.4} /><span><strong className="block text-lg leading-tight font-bold">Ler antes do treino</strong><span className="text-sm">1 minuto</span></span></a>
        <button type="button" data-revisar disabled={!pend.length} onClick={() => estudar('revisoes', {}, irPara)} className="encaixe flex min-h-[124px] cursor-pointer flex-col justify-between rounded-peca bg-peca p-4 text-left text-tinta disabled:cursor-default lg:col-span-2">
          <span className={cx('digito pt-1 text-[3.25rem]', pend.length ? 'text-[var(--coral-texto)]' : 'text-apoio')}>{pend.length}</span><span><strong className="block text-lg leading-tight font-bold">{pend.length === 1 ? 'Revisão' : 'Revisões'}</strong><span className="text-sm text-apoio">{pend.length ? 'Fazer agora' : 'Nada para hoje'}</span></span></button>
        <button type="button" data-pre-aula onClick={preAula} className="col-span-2 flex min-h-[84px] cursor-pointer items-center gap-4 rounded-peca bg-peca p-4 text-left text-tinta lg:col-span-4">
          <Icone nome="estudar" className="size-8 text-elo" /><span className="min-w-0 flex-1"><strong className="block text-lg leading-tight font-bold">{faltam ? 'Completar a meta' : 'Quiz pré-aula'}</strong><span className="text-sm text-apoio">{faltam ? `Quiz de ${posicoes(tamanho)}` : `Mais ${posicoes(tamanho)}, se quiser`}</span></span><Icone nome="seta" className="size-6 text-apoio" /></button>
      </div>

      <div className="mx-auto grid max-w-[calc(var(--largura)+2*var(--margem))] gap-4 px-[var(--margem)] pt-5 lg:grid-cols-6">
        {fechou && <a href="#/ciclo" data-ciclo-fechou className="flex min-h-[72px] items-center gap-4 rounded-peca bg-sol p-4 text-sobre-sol no-underline lg:col-span-6"><Icone nome="alvo" className="size-8" /><span className="flex-1"><strong className="block text-lg leading-tight">Seu ciclo fechou</strong><span className="text-sm">{fechou.tema.nome}: o que saiu e o próximo tema</span></span><Icone nome="seta" className="size-5" /></a>}
        <SugestaoDoTime />
        {resumoPronto && <a href="#/semana" data-resumo-semana className="flex min-h-[72px] items-center gap-4 rounded-peca bg-sol p-4 text-sobre-sol no-underline lg:col-span-6"><Icone nome="progresso" className="size-8" /><span className="flex-1"><strong className="block text-lg leading-tight">Sua semana em um minuto</strong><span className="text-sm">O que pegou e a prioridade agora</span></span><Icone nome="seta" className="size-6" grosso={3} /></a>}
        <Peca fundo="placa" titulo="Semana" className="lg:col-span-2" ao_lado={<span className="text-sm font-semibold text-sol">{semanas} {semanas === 1 ? 'semana seguida' : 'semanas seguidas'}</span>}>
          <div className="grid gap-1.5">
            <LinhaPlacar nome="Treinos" valor={semana.treinos} de={semana.metaTreinos} feito={semana.treinos >= semana.metaTreinos} />
            <LinhaPlacar nome="Dias de estudo" valor={semana.estudos} de={semana.metaEstudos} feito={semana.estudos >= semana.metaEstudos} />
            {!!semana.metaMobilidade && <LinhaPlacar nome={<a className="inline-flex min-h-11 items-center text-inherit" href="#/mobilidade">Mobilidade</a>} valor={semana.mobilidade} de={semana.metaMobilidade} feito={semana.mobilidade >= semana.metaMobilidade} />}
          </div>
          <p className="mt-3 mb-0 text-sm text-apoio">{semana.cumprida ? 'Meta cumprida nesta semana!' : semana.pausa ? 'Semana em pausa. A sequência está guardada.' : 'A sequência conta semanas cumpridas, não a ofensiva de dias.'}</p>
          {golpe ? <p className="mt-2 mb-0 text-sm text-apoio">{golpe.nome} apareceu em {professor.participacao}% das finalizações sofridas na semana ({professor.jogo.vezes} de {professor.sofridas}). {!!E.treinarDefesas().length && <a href="#/estudar#defesas">Treinar defesas</a>}</p>
            : !!professor.sofridas && <p className="mt-2 mb-0 text-sm text-apoio">Identifique o golpe no placar do treino para receber a defesa certa.</p>}
          <div className="mt-2 flex flex-wrap gap-x-5"><a className="inline-flex min-h-11 items-center" href="#/semana">Resumo da semana</a><a className="inline-flex min-h-11 items-center" href="#/progresso#ajustes">Ajustar meta</a></div>
          <Pausa semana={semana} data={data} />
        </Peca>
        <div className="grid content-start gap-4 lg:col-span-4 lg:grid-cols-2">
          <Peca titulo="Exame de faixa" className="lg:col-span-2">
            {exame ? <><p className="mb-3"><strong>{prazo(exame)}{exame.prazo > 1 ? ' para o exame' : ''}.</strong> {resumoHoje(exame)}</p>
              <div className="grid gap-x-3 sm:grid-cols-[1fr_auto] sm:items-center">{exameAgora ? <BotaoExame p={exame} /> : <span />}<Atalho tom="texto" href="#/planejamento/exame">Ver o plano do exame</Atalho></div>
              {semanal && !semanal.feito && exame.prazo > 0 && <a href="#/simulado" data-simulado-semana className="mt-3 flex min-h-[64px] items-center gap-3 rounded-[5px] bg-peca-2 p-3 text-tinta no-underline"><Icone nome="prancheta" className="size-7 text-elo" /><span className="min-w-0 flex-1"><strong className="block leading-tight">{semanal.diario ? 'Simulado de hoje' : 'Simulado da semana'}</strong><span className="text-sm text-apoio">{semanal.ids.length} técnicas já feitas, para ver se ainda lembra</span></span><Icone nome="seta" className="size-5 text-apoio" /></a>}</>
              : <div className="flex flex-wrap items-center gap-x-4 gap-y-2"><p className="m-0 flex-[1_1_240px]">Com a data marcada, o app divide o roteiro pelas semanas que faltam.</p><Atalho tom="contorno" href="#/planejamento/exame">Marcar a data do exame</Atalho></div>}
          </Peca>
          <Missoes /><div className="grid content-start gap-4"><RegraDoDia />
            {planejada && <Peca><label className="flex cursor-pointer items-center gap-3"><input type="checkbox" data-marco="tentar3" checked={!!plano.tentar3} onChange={(e) => E.definirPlano(data, { tentar3: e.target.checked })} className="size-7 shrink-0 accent-[var(--fita)]" /><span className={cx(plano.tentar3 && 'text-apoio line-through')}>Tentar {planejada.nome} 3 vezes no rola</span></label></Peca>}</div>
        </div>

        <nav aria-label="Atalhos" className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:col-span-6 lg:grid-cols-6">
          {ATALHOS.map(([href, icone, nome]) => <a key={href} href={href} className="flex min-h-[92px] flex-col justify-between gap-2 rounded-peca bg-peca p-3.5 font-semibold text-tinta no-underline hover:bg-sol hover:text-sobre-sol"><Icone nome={icone} /><span className="leading-tight">{nome}</span></a>)}
        </nav>

        <div className="grid gap-4 lg:col-span-6 lg:grid-cols-2 lg:items-start">
          {!!novidades.length && <Peca key={vistas} titulo="Mudou no tatame">
            <ul className="m-0 list-none divide-y divide-costura p-0">{novidades.map((x) => {
              const t = tecnica(x.tecnica_id);
              return <li key={x.chave} className="py-3 first:pt-0"><p className="apoio m-0">{TIPOS_NOVIDADE[x.tipo] ?? 'Mudança'} · {dataCurta(x.data)}{x.dominada ? ' · você já dominou' : x.estudada ? ' · você já estudou' : ''}</p>
                <p className="mb-1 font-semibold"><a href={`#/tecnica/${t.id}`}>{t.nome}</a></p><p className="m-0">{x.resumo}</p>
                {x.dominada && <p className="apoio mt-1 mb-0">Continua dominada. Uma revisão rápida ajuda a pegar a mudança.</p>}
                {x.estudada && <Botao tom="contorno" className="mt-2" onClick={() => estudar('avulsa', { tecnicaId: t.id }, irPara)}>Revisar</Botao>}</li>;
            })}</ul>
            <Botao tom="leve" data-novidades-vistas onClick={() => { E.marcarNovidadesVistas(novidades.map((x) => x.chave)); setVistas(vistas + 1); }}>Já vi</Botao>
          </Peca>}
          {!!sugestoes.length && <Peca titulo={planejada ? 'Ligadas ao plano' : 'Se sobrar tempo'}><ul className="lista">{sugestoes.map((s: any) => <li key={s.id}><ItemTecnica t={tecnica(s.id)} meta={s.motivo} /></li>)}</ul></Peca>}
        </div>
        {conta.ligada && !conta.usuario && <div className="flex flex-wrap items-center gap-3 lg:col-span-6"><p className="apoio m-0 flex-[1_1_260px]">O progresso está só neste aparelho. Entre com sua conta Google para ter o mesmo progresso no celular e no computador.</p><Botao tom="leve" data-entrar-google onClick={entrarComGoogle}>Entrar com Google</Botao></div>}
      </div>
    </div>
  );
}
