// Análise de uma posição: aula e ficha, cinco perguntas, resultado. A sessão mora em nucleo/sessao.js.
import { base, prepararQuiz, tecnica } from '@tatame/nucleo/dados.js';
import { hoje } from '@tatame/nucleo/datas.js';
import * as E from '@tatame/nucleo/estado.js';
import { montarRelato } from '@tatame/nucleo/relatar.js';
import { avancar, encerrarSessao, numeroDaSessao, ondeEstou, sessaoAtual } from '@tatame/nucleo/sessao.js';
import { embaralhar, toast } from '@tatame/nucleo/ui.js';
import { textoTrecho } from '@tatame/nucleo/video.js';
import { perfilQuiz } from '@tatame/regras/adaptativo.js';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { irPara } from '../base/rota';
import { Tela } from '../casca/Tela';
import { Alternativas } from '../pecas/Alternativas';
import { CenaDaPergunta } from '../pecas/CenaDaPergunta';
import { vistaDaPergunta } from '@tatame/regras/termos.js';
import { Dobra } from '../pecas/Dobra';
import { Icone } from '../pecas/Icone';
import { Atalho, Botao, Chip, cx, Peca, Ponta, Selo } from '../pecas/pecas';
import { Trecho, Video } from '../pecas/Video';
import { NotasDaTecnica } from './caderno';
import { Ficha, Rota } from './ficha';
import { PlacaTecnica } from './tecnica';

type Quiz = { perguntas: any[]; i: number; respostas: boolean[]; escolha: number | null; youtubeId: string | null };
type Fase = 'estudo' | 'quiz' | 'resultado';
// Fica fora da tela: sair para ver outra coisa e voltar continua de onde parou.
let guardado: { sessao: number; tecnica: string | null; fase: Fase; quiz: Quiz | null; registro: any } = { sessao: -1, tecnica: null, fase: 'estudo', quiz: null, registro: null };

function sair() {
  encerrarSessao();
  irPara(history.length > 1 ? 'voltar' : '#/estudar');
}

function Topo() {
  const seq = E.obter().sequencia, tam = E.tamanhoSequencia();
  return <div className="flex items-center gap-3"><button type="button" className="voltar !m-0 !text-white" data-sair onClick={sair}><Icone nome="voltar" />Sair</button>
    <span className="min-w-0 flex-1 truncate text-sm">{ondeEstou()}</span><Ponta graus={seq.progresso} total={tam} tamanho="p" rotulo={`Sequência: ${seq.progresso} de ${tam} análises aprovadas`} /></div>;
}

// ---------- 1. estudo ----------
function Estudo({ t, comecar }: { t: any; comecar: (q: Quiz) => void }) {
  const s: any = sessaoAtual(), perfil: any = perfilQuiz(t, E.obter(), base.tecnicas), [video, setVideo] = useState<string | null | undefined>(s.youtubeId), [abrindo, setAbrindo] = useState(false), vivo = useRef(true);
  useEffect(() => { vivo.current = true; return () => { vivo.current = false; }; }, []);
  const oficial = t.videos.some((v: any) => v.youtube_id === video);
  const avisos = [
    E.erradasDaUltima(t.id).length > 0 && 'O quiz prioriza as perguntas que você errou e que se aplicam a esta análise.',
    E.ehRevisaoFinal(t.id) && 'Faz 30 dias que você passou: 1 das 5 perguntas é de uma técnica vizinha e conta para aprovar.',
    !E.primeiraDoDia(t.id) && 'Você já analisou esta posição hoje: esta tentativa é treino e não soma na sequência de análises.',
    video !== undefined && !oficial && (video ? 'Com seu vídeo pessoal, o quiz usa perguntas gerais da técnica.' : 'Sem vídeo disponível, o quiz usa perguntas gerais da técnica.'),
  ].filter(Boolean);
  const abrir = async () => {
    setAbrindo(true);
    try { await prepararQuiz(t, E.ehRevisaoFinal(t.id)); } catch {
      if (vivo.current) { setAbrindo(false); toast('Não foi possível abrir o quiz. Tente novamente ou atualize a página.'); }
      return;
    }
    if (!vivo.current || sessaoAtual() !== s || s.atual !== t.id) return;
    setAbrindo(false);
    const youtubeId = navigator.onLine ? s.youtubeId ?? null : null;
    // As erradas da última vez primeiro; na volta de 30 dias, uma de técnica vizinha. As alternativas trocam de lugar a cada tentativa,
    // e `original` guarda de onde cada uma veio, para achar a explicação dela.
    const perguntas = E.montarQuiz(t, { diaPreAula: s.modo === 'pre-aula' ? s.data : undefined, youtubeId, prioridade: perfil?.prioridade, semVideo: !youtubeId } as any)
      .map((p: any) => ({ ...p, ordem: embaralhar(p.alternativas.map((texto: string, i: number) => ({ texto, certa: i === p.correta, original: i }))) }));
    if (perguntas.length !== 5) { toast('Faltam perguntas para esta análise. Tente outro vídeo.'); return; }
    comecar({ perguntas, i: 0, respostas: [], escolha: null, youtubeId });
  };
  return (
    <>
      <PlacaTecnica t={t} topo={<Topo />} />
      <Tela className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-start">
        <Video t={t} youtubeId={s.youtubeId} aoSelecionar={(id) => { s.youtubeId = id; setVideo(id); }} />
        <div className="grid min-w-0 gap-4">
          <Peca fundo="sol">
            <p className="mb-3 text-lg leading-snug"><strong>5 perguntas.</strong> Aprova com 4 acertos.</p>
            {perfil && <p className="mb-3 text-[.9375rem]"><strong>Quiz adaptativo: {perfil.nome}.</strong> {perfil.motivo}</p>}
            <div role="status">{avisos.map((a) => <p key={a as string} className="mb-3 text-[.9375rem]">{a}</p>)}</div>
            <button type="button" className="botao largo alto !bg-[#0B1E46] !text-white" data-comecar disabled={abrindo} aria-busy={abrindo} onClick={abrir}>{video === null ? 'Responder sem vídeo' : 'Já assisti, responder'}</button>
          </Peca>
          <Ficha t={t} />
          <NotasDaTecnica id={t.id} />
        </div>
      </Tela>
    </>
  );
}

// ---------- 2. perguntas ----------
function Relatar({ t, p }: { t: any; p: any }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => { montarRelato(ref.current!, t, { pergunta: p } as any); }, [p]);
  return <button ref={ref} type="button" className="botao texto" data-relatar-pergunta>Reportar problema na pergunta</button>;
}

/** "Rever trecho": um player por vez; fechar interrompe o áudio. */
function Rever({ trecho, aberto, abrir }: { trecho: any; aberto: boolean; abrir: (x: boolean) => void }) {
  if (!trecho) return null;
  const acao = trecho.origem === 'aprovado' ? `Rever trecho confirmado${trecho.outraAula ? ' em outra aula' : ''}, ${textoTrecho(trecho)}` : trecho.origem === 'pessoal' ? `Rever minha marcação, ${textoTrecho(trecho)}` : 'Rever aula completa';
  return <div className="mt-3"><Botao tom="contorno" largo data-ver-trecho aria-expanded={aberto} onClick={() => abrir(!aberto)}><Icone nome="tocar" className="size-4" />{acao}</Botao>
    {aberto && <div data-trecho-quiz><Trecho video={trecho} titulo={`Revisão de ${tecnica(trecho.tecnicaId).nome}`} />
      {navigator.onLine === false ? <Botao tom="texto" onClick={() => { abrir(false); setTimeout(() => abrir(true)); }}>Tentar novamente</Botao>
        : <Atalho tom="texto" target="_blank" rel="noopener noreferrer" href={`https://www.youtube.com/watch?v=${trecho.youtube_id}&t=${trecho.inicio_seg}s`}>Abrir no YouTube</Atalho>}</div>}</div>;
}

const semCerto = (s: string) => { const x = s.replace(/^Certo[:!.]?\s*/i, ''); return x.charAt(0).toUpperCase() + x.slice(1); };
/** Por que a escolhida errou e por que a certa acerta. */
function Explicacao({ p, certo, escolha }: { p: any; certo: boolean; escolha: number }) {
  const titulo = <div className="tit"><Icone nome={certo ? 'check' : 'x'} grosso={3.4} />{certo ? 'Certo' : 'Não foi dessa vez'}</div>;
  let texto: ReactNode = p.explicacao;
  if (p.explicacoes) texto = certo ? semCerto(p.explicacoes[p.correta]) : <>{p.explicacoes[p.ordem[escolha].original]}<br /><strong>A certa:</strong> {p.alternativas[p.correta]}. {semCerto(p.explicacoes[p.correta])}</>;
  return <div className={cx('explicacao', !certo && 'errou')} role="status">{titulo}{texto}</div>;
}

function Pergunta({ t, quiz, mudar, terminar }: { t: any; quiz: Quiz; mudar: (q: Quiz) => void; terminar: () => void }) {
  const p = quiz.perguntas[quiz.i], resp = quiz.respostas[quiz.i], respondida = resp != null, alvo = (p.vizinha && tecnica(p.vizinha)) || t;
  const [aberto, setAberto] = useState<'trecho' | 'video' | ''>(''), proxima = useRef<HTMLButtonElement>(null), enunciado = useRef<HTMLHeadingElement>(null), primeira = useRef(true);
  const estados = quiz.perguntas.map((_, i) => { const r = quiz.respostas[i]; return r == null ? (i === quiz.i ? 'h' : '') : r ? 'c' : 'x'; });
  const acertos = quiz.respostas.filter(Boolean).length;
  // Depois de responder, dá para rever o momento confirmado mesmo tendo acertado.
  const vista: any = vistaDaPergunta(p);
  const trecho = resp === false || (resp === true && p.revisoes_video?.length) ? E.revisaoQuiz(p, t, quiz.youtubeId) : null;
  useLayoutEffect(() => { setAberto(''); if (primeira.current) { primeira.current = false; return; } enunciado.current!.focus({ preventScroll: true }); scrollTo(0, 0); }, [quiz.i]);
  useEffect(() => { if (respondida) proxima.current!.focus({ preventScroll: true }); }, [respondida, quiz.i]);
  return (
    <>
      <div className="faixa sticky top-[calc(56px+env(safe-area-inset-top))] z-20 lg:top-0" data-cor={E.obter().perfil.faixa || 'branca'}>
        <div className="relative mx-auto flex w-full max-w-[calc(860px+2*var(--margem))] items-stretch justify-between gap-3 px-[var(--margem)]">
          <button type="button" data-sair onClick={sair} className="-ml-2 flex cursor-pointer items-center gap-1 pr-2 font-semibold"><Icone nome="x" className="size-5" grosso={3} />Sair</button>
          <span className="min-w-0 flex-1 self-center truncate text-center text-sm font-semibold">{t.nome}</span>
          <div className="faixa-ponta" role="img" aria-label={`Pergunta ${quiz.i + 1} de 5. Acertou ${acertos}, errou ${quiz.respostas.filter((r) => r === false).length}.`}>
            {estados.map((e, i) => <span key={i} className="faixa-grau grid place-items-center" data-feito={e === 'c' || undefined} data-agora={e === 'h' || undefined}>{e === 'x' && <Icone nome="x" className="size-4 text-sol" grosso={4} />}</span>)}
          </div>
        </div>
      </div>
      <div key={quiz.i} className="mx-auto w-full max-w-[calc(860px+2*var(--margem))] px-[var(--margem)] pt-6 lg:pt-10">
        <div className="flex items-start gap-4"><span aria-hidden="true" className="digito pt-1 text-[4.5rem] text-[var(--coral-texto)] lg:text-[6.5rem]">{quiz.i + 1}</span>
          <div className="min-w-0 pt-1">{p.vizinha && <Selo tom="sol" className="mb-2">Técnica vizinha: {tecnica(p.vizinha)?.nome}</Selo>}
            <h2 ref={enunciado} tabIndex={-1} id="enunciado" className="pergunta m-0 text-[1.375rem] leading-[1.22] font-bold tracking-[-.015em] lg:text-[1.75rem]">{vista.texto}</h2></div></div>
        <div className="mt-4">{vista.trecho && <div data-trecho-pergunta className="mb-2"><p className="mb-2 font-semibold">Veja este trecho e responda.</p><Trecho video={vista.trecho} titulo={`Trecho da pergunta sobre ${alvo.nome}`} /></div>}<CenaDaPergunta p={p} t={alvo} respondida={respondida} cena={!vista.trecho} /></div>
        <div className="mt-4 lg:[&_.alternativas]:grid-cols-2">
          <Alternativas tituloId="enunciado" certa={String(p.ordem.findIndex((a: any) => a.certa))} escolha={respondida ? String(quiz.escolha) : null} opcoes={p.ordem.map((a: any, i: number) => ({ id: String(i), texto: a.texto }))}
            aoEscolher={(id) => { const respostas = [...quiz.respostas]; respostas[quiz.i] = p.ordem[Number(id)].certa; mudar({ ...quiz, respostas, escolha: Number(id) }); }} />
        </div>
        {respondida && <>
          <Explicacao p={p} certo={resp} escolha={quiz.escolha!} />
          {resp === false && <div className="mt-3 rounded-peca bg-peca p-4"><Rota t={alvo} links={false} /></div>}
          <Rever trecho={trecho} aberto={aberto === 'trecho'} abrir={(x) => setAberto(x ? 'trecho' : '')} />
          <button ref={proxima} type="button" data-proxima className="botao largo alto mt-4" onClick={() => { if (quiz.i < 4) mudar({ ...quiz, i: quiz.i + 1, escolha: null }); else terminar(); }}>{quiz.i < 4 ? 'Próxima pergunta' : 'Ver resultado'}</button>
        </>}
        <div className="mt-6"><Dobra aberta={aberto === 'video'} titulo="Rever o vídeo" aoMudar={(x) => setAberto((a) => (x ? 'video' : a === 'video' ? '' : a))}>{aberto === 'video' && <Video t={alvo} youtubeId={p.youtube_id ?? (p.vizinha ? null : quiz.youtubeId)} />}</Dobra><Relatar t={alvo} p={p} /></div>
      </div>
    </>
  );
}

// ---------- 3. resultado ----------
function Resultado({ t, quiz, registro, refazer, seguir }: { t: any; quiz: Quiz; registro: any; refazer: () => void; seguir: () => void }) {
  const s: any = sessaoAtual(), acertos = quiz.respostas.filter(Boolean).length, { aprovada, eventos, contaSequencia } = registro, [aberto, setAberto] = useState(-1);
  const resposta = aprovada && E.dominada(t.id) && t.reacao_parceiro && tecnica(t.continuacao), erradas = quiz.perguntas.filter((_, i) => !quiz.respostas[i]);
  const fim = s.modo === 'trilha' && s.passo + 1 === s.percurso.length;
  const titulo = useRef<HTMLElement>(null);
  useEffect(() => { titulo.current!.focus({ preventScroll: true }); scrollTo(0, 0); }, []);
  return (
    <>
      <section ref={titulo} tabIndex={-1} aria-label="Resultado" className={cx('resultado !block !p-0 outline-none [--foco:#FFC72E]', aprovada ? 'bg-sol text-sobre-sol' : 'bg-[#0B1E46] text-white')}>
        <div className="mx-auto max-w-[calc(760px+2*var(--margem))] px-[var(--margem)] pt-3 pb-7 lg:pt-8 lg:pb-10">
          <div className="flex items-center gap-3 text-sm"><button type="button" data-sair onClick={sair} className="-ml-1 flex min-h-11 cursor-pointer items-center gap-1 pr-2 font-semibold"><Icone nome="voltar" />Sair</button><span className="min-w-0 truncate">{ondeEstou()}</span></div>
          <div className="mt-2 flex items-end gap-5"><div className="digito text-[clamp(8rem,38vw,15rem)]">{acertos}<span className="text-[.42em] opacity-70">/5</span></div>
            <div className="min-w-0 pb-2"><h2 className="letreiro mb-2 text-[clamp(1.625rem,7vw,3rem)]">{aprovada ? 'Aprovado!' : 'Quase lá'}</h2><p className="mb-2 leading-snug font-semibold">{t.nome}</p><Ponta estados={quiz.respostas.map((r) => (r ? 'c' : 'x'))} tamanho="quiz" rotulo={`${acertos} acertos em 5`} /></div></div>
          <div className="mt-4 max-w-[60ch] text-[.9375rem]">
            {!aprovada && <p className="mb-1">Aprova com 4 acertos. Reveja o que errou e tente de novo.</p>}
            {eventos.filter((e: any) => e.tipo === 'revisao').map((e: any) => <p key={e.texto} className="mb-1">{e.texto}</p>)}
            {!contaSequencia && <p className="mb-1">Treino: esta tentativa não soma na sequência de análises. Só a 1ª análise do dia de cada posição soma{aprovada ? '' : '; amanhã ela volta na revisão e aí conta'}.</p>}
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <button type="button" data-seguir onClick={seguir} className={cx('botao alto flex-[1_1_220px]', aprovada ? '!bg-[#0B1E46] !text-white' : '!bg-white/15 !text-white')}>{fim ? 'Encerrar estudo' : !aprovada ? 'Pular para a próxima' : s.modo === 'trilha' ? 'Próxima posição do percurso' : 'Próxima posição'}</button>
            <button type="button" data-refazer onClick={refazer} className={cx('botao alto flex-[1_1_220px]', aprovada ? '!bg-[#0B1E46]/10 !text-[#0B1E46] !shadow-none' : 'sol order-first')}>Refazer para treinar</button>
          </div>
        </div>
      </section>
      <Tela estreita className="grid gap-4">
        {!!erradas.length && <Peca titulo="Revise o que errou"><div className="divide-y divide-costura">{erradas.map((p, i) => <div key={i} className="py-4 first:pt-0 last:pb-0">
          {p.vizinha && <p className="apoio m-0">De {tecnica(p.vizinha)?.nome}</p>}<p className="mb-1 font-bold">{p.enunciado}</p><p className="mb-1">Resposta certa: {p.alternativas[p.correta]}</p><p className="apoio m-0">{p.explicacao}</p>
          <Rever trecho={E.revisaoQuiz(p, t, quiz.youtubeId)} aberto={aberto === i} abrir={(x) => setAberto(x ? i : -1)} /></div>)}</div></Peca>}
        {resposta && <Peca titulo="Desafio de transição, sem nota"><p>{t.reacao_parceiro}</p><p>Como você continuaria diante dessa reação?</p><Dobra titulo="Conferir uma opção"><a href={`#/tecnica/${resposta.id}`}>{resposta.nome}</a></Dobra></Peca>}
        <Ficha t={t} aberta={!aprovada} />
      </Tela>
    </>
  );
}

function FimDaSessao({ s }: { s: any }) {
  const feitas = s.feitas.map((id: string) => tecnica(id)).filter(Boolean), preAula = s.modo === 'pre-aula', trilha: any = s.modo === 'trilha' && base.trilhaPorId.get(s.trilhaId);
  const titulo = trilha ? (s.percurso.length === 1 ? 'Estudo individual encerrado' : 'Fim do percurso') : ({ 'pre-aula': 'Quiz pré-aula concluído', exame: 'Plano de hoje concluído', simulado: 'Quiz do simulado concluído' } as any)[s.modo] ?? 'Nada mais por aqui';
  return (
    <Tela estreita><h2 className="titulo-tela">{titulo}</h2>
      <Peca>
        {preAula ? <><p>Qual vai ser a <strong>técnica do dia</strong>?</p><div className="flex flex-wrap gap-2">{feitas.map((t: any) => <Chip key={t.id} data-plano={t.id} onClick={() => { E.definirPlano(hoje(), { tecnicaId: t.id }); encerrarSessao(); toast('Técnica do dia definida.'); irPara('#/hoje'); }}>{t.nome}</Chip>)}</div></>
          : <p>{feitas.length ? `Você analisou ${feitas.length} ${feitas.length === 1 ? 'posição' : 'posições'} nesta sessão.` : 'Não há posições disponíveis neste modo agora.'}</p>}
        <div className="mt-4 flex flex-wrap gap-2"><Atalho href="#/hoje">Ir para Hoje</Atalho>
          {trilha ? <Atalho tom="leve" href={`#/trilha/${trilha.id}`}>Voltar à trilha</Atalho> : s.modo === 'exame' ? <Atalho tom="leve" href="#/planejamento/exame">Ver o plano</Atalho> : s.modo === 'simulado' ? <Atalho tom="leve" href="#/simulado">Voltar ao simulado</Atalho> : <Atalho tom="leve" href="#/estudar">Estudar mais</Atalho>}</div>
      </Peca></Tela>
  );
}

export default function Analise() {
  const [, refazerTela] = useState(0), [fim, setFim] = useState<any>(null), s: any = sessaoAtual();
  if (s && (guardado.sessao !== numeroDaSessao() || guardado.tecnica !== s.atual)) guardado = { sessao: numeroDaSessao(), tecnica: s.atual, fase: 'estudo', quiz: null, registro: null };
  const mudar = (m: Partial<typeof guardado>) => { guardado = { ...guardado, ...m }; refazerTela((n) => n + 1); };
  // Uma sessão que acabou mostra o fechamento e é encerrada; a do pré-aula espera a escolha da técnica do dia.
  useEffect(() => {
    if (fim) return;
    if (!s) irPara('#/estudar');
    else if (!s.atual) { setFim(s); if (s.modo !== 'pre-aula') encerrarSessao(); }
  });
  if (fim) return <FimDaSessao s={fim} />;
  if (!s?.atual) return null;
  const t = tecnica(s.atual), { fase, quiz, registro } = guardado;
  if (fase === 'quiz' && quiz) return <Pergunta t={t} quiz={quiz} mudar={(q) => mudar({ quiz: q })} terminar={() => {
    const novo: any = E.registrarAnalise({ tecnicaId: t.id, acertos: quiz.respostas.filter(Boolean).length, total: 5, modo: s.modo, perguntas: quiz.perguntas.map((p) => p.chave), erradas: quiz.perguntas.filter((_, i) => !quiz.respostas[i]).map((p) => p.chave) });
    novo.eventos.filter((e: any) => e.tipo !== 'revisao').forEach((e: any) => toast(e.texto));
    mudar({ fase: 'resultado', registro: novo });
  }} />;
  const topo = () => scrollTo(0, 0);
  if (fase === 'resultado' && quiz) return <Resultado t={t} quiz={quiz} registro={registro} refazer={() => { mudar({ fase: 'estudo', quiz: null, registro: null }); topo(); }} seguir={() => { avancar(); mudar({ fase: 'estudo', quiz: null, registro: null }); topo(); }} />;
  return <Estudo key={t.id} t={t} comecar={(q) => { mudar({ fase: 'quiz', quiz: q, registro: null }); topo(); }} />;
}
