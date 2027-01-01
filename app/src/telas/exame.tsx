// Plano do exame: a linha em Hoje e o painel em Planejamento.
import { base, nomeBloco } from '@tatame/nucleo/dados.js';
import { dataCurta, dataLonga, hoje } from '@tatame/nucleo/datas.js';
import * as E from '@tatame/nucleo/estado.js';
import { estudar } from '@tatame/nucleo/sessao.js';
import { pct } from '@tatame/nucleo/ui.js';
import { planoExame } from '@tatame/regras/exame.js';
import * as S from '@tatame/regras/simulado.js';
import { irPara } from '../base/rota';
import { n } from '../base/texto';
import { Atalho, Botao, cx, LinhaPlacar, Peca } from '../pecas/pecas';
import { Dobra } from '../pecas/Dobra';
import { simuladoAberto } from './simulado';

const MUITAS = 7; // novas por dia; acima disso o plano sugere mais dias
export const prazo = (p: any) => (p.prazo === 0 ? 'O exame é hoje' : p.prazo === 1 ? 'O exame é amanhã' : `Faltam ${p.prazo} dias`);

export function resumoHoje(p: any) {
  const h = p.hoje;
  if (p.prazo === 0) return 'Bom exame! Hoje não tem estudo marcado.';
  const partes = [
    h.novas.length && n(h.novas.length, 'técnica nova', 'técnicas novas'),
    h.revisoes.length && n(h.revisoes.length, 'revisão', 'revisões'),
    h.conferir.length && `${h.conferir.length} para conferir`,
    h.reforco.length && `${h.reforco.length} para reforçar`,
  ].filter(Boolean);
  if (partes.length) return `${partes.join(', ').replace(/, ([^,]*)$/, ' e $1')} para hoje.`;
  if (!h.estudo) return 'Hoje é dia livre no seu plano.';
  return h.feitas ? 'Plano de hoje concluído.' : 'Nada marcado para hoje.';
}

export function BotaoExame({ p, tom = 'acao' }: { p: any; tom?: 'acao' | 'contorno' | 'sol' }) {
  if (p.prazo === 0) return null;
  const ir = (fila: string[]) => estudar('exame', { fila, tecnicaId: fila[0] }, irPara);
  if (p.hoje.fila.length) return <Botao tom={tom} largo data-exame="hoje" onClick={() => ir(p.hoje.fila)}>Estudar para o exame · {n(p.hoje.fila.length, 'quiz', 'quizzes')}</Botao>;
  return p.adiantar.length ? <Botao tom="contorno" largo data-exame="adiantar" onClick={() => ir(p.adiantar)}>Adiantar {n(p.adiantar.length, 'técnica', 'técnicas')}</Botao> : null;
}

/** Convite para o exame simulado, com o último resultado. */
export function ConviteSimulado() {
  const semana = S.daSemana(E.obter(), base.tecnicas, hoje());
  const u: any = S.inteiros(E.obter().jogos.simulados).at(-1);
  return <Peca nivel={4} titulo="Exame simulado"><p>{u ? `Último: ${S.placar(u.itens)}, em ${dataCurta(u.data)}.` : 'O quiz mostra se você sabe. O simulado mostra se você faz.'}{semana && !semana.feito && ` O ${semana.diario ? 'de hoje' : 'desta semana'} tem ${semana.ids.length} técnicas que você já passou.`}</p><Atalho tom="contorno" href="#/simulado">{simuladoAberto() ? 'Continuar o simulado' : 'Fazer um simulado'}</Atalho> <Atalho tom="texto" href="#/folha">Folha do exame</Atalho></Peca>;
}

function Semana({ s, i }: { s: any; i: number }) {
  const blocos = new Map<string, any[]>();
  for (const t of s.novas) {
    const nome = t.obrigatoria ? 'Obrigatórias do exame' : nomeBloco(t.bloco);
    blocos.set(nome, [...(blocos.get(nome) ?? []), t]);
  }
  const resumo = s.pausa ? 'Semana em pausa' : s.fase !== 'Estudar' ? s.fase
    : `${n(s.novas.length, 'técnica', 'técnicas')}${s.feitas ? ` · ${s.feitas} já ${s.feitas === 1 ? 'vista' : 'vistas'}` : ''}`;
  const texto = s.fase === 'Reta final' ? 'Nada novo. Um simulado por dia com o que você já passou, e refazer o que errou.'
    : s.fase === 'Revisar' ? 'Refazer o que você errou. Quem já passou descansa.' : '';
  return (
    <li><Dobra aberta={i === 0} titulo={i === 0 ? 'Esta semana' : `${dataCurta(s.de)} a ${dataCurta(s.ate)}`} resumo={resumo}>
      {texto && !s.novas.length && <p className="apoio">{texto}</p>}
      {[...blocos].map(([nome, ts]) => <div key={nome} className="mb-3"><h5 className="m-0 font-semibold">{nome} · {ts.length}</h5>
        <ul className="m-0 pl-5">{ts.map((t) => <li key={t.id} className="py-0.5"><a href={`#/tecnica/${t.id}`}>{t.nome}</a></li>)}</ul></div>)}
      {s.fase === 'Estudar' && !s.novas.length && !s.pausa && <p className="apoio">{s.feitas ? 'Tudo desta semana já foi visto.' : 'Sem técnica nova nesta semana.'}</p>}
    </Dobra></li>
  );
}

export function PlanoExame() {
  const p: any = planoExame(E.obter(), base.tecnicas, hoje());
  if (!p) return <div className="grid gap-4"><Peca><p className="m-0">Escolha a data do exame e os dias em que você estuda. O app divide o roteiro por semana.</p></Peca><ConviteSimulado /></div>;
  const pr = E.prontidaoExame();
  const avisos = [
    p.atrasado && 'O prazo para ver técnica nova com folga já passou. O plano agora cobre o que falta até a antevéspera.',
    p.semLugar ? `${n(p.semLugar, 'técnica não cabe', 'técnicas não cabem')} até o exame${p.teto ? `, com ${p.teto} quizzes por dia` : ' nos dias marcados'}. As obrigatórias já estão na frente. ${p.teto ? 'Marque mais dias ou aumente o limite' : 'Marque mais dias'}, ou siga assim e chegue bem no que couber.`
      : p.apertado ? 'Para caber no seu limite, técnica nova segue até perto do exame. As obrigatórias vêm primeiro, a tempo de refazer.'
      : p.porDia > MUITAS && p.pendentes > 0 && `São cerca de ${p.porDia} técnicas novas por dia de estudo. Com mais dias marcados, fica mais leve.`,
  ].filter(Boolean);
  return (
    <div className="exame-plano grid gap-4">
      <Peca fundo="placa">
        <h3 className="letreiro mb-1 text-[2rem]">{prazo(p)}</h3>
        <p className="mb-4 text-apoio">{dataLonga(p.data)}</p>
        <div className="grid gap-1.5">
          <LinhaPlacar nome="Técnicas feitas" valor={p.feitas} de={p.total} feito={p.feitas === p.total} />
          <LinhaPlacar nome="Obrigatórias feitas" valor={p.obrigatoriasFeitas} de={p.obrigatorias} feito={p.obrigatoriasFeitas === p.obrigatorias} />
          <LinhaPlacar nome={`Acerto geral (meta ${pct(E.META_EXAME)})`} valor={pr.perguntas ? pct(pr.acerto) : '—'} feito={!!pr.perguntas && pr.acerto! >= E.META_EXAME} />
        </div>
      </Peca>
      {avisos.map((x) => <p key={x as string} role="note" className="exame-aviso m-0">{x}</p>)}
      <Peca nivel={4} titulo="Hoje" className="exame-hoje">
        <p>{resumoHoje(p)}</p>
        {!!p.hoje.conferir.length && <p className="apoio"><strong>Ainda está na mão?</strong> {p.hoje.conferir.map((t: any) => t.nome).join(' e ')}. Você já dominou; é só para conferir. Sem passar no quiz, a técnica volta para refazer.</p>}
        <BotaoExame p={p} />
        {!!p.hoje.opcionais && <p className="apoio mt-3 mb-0">Se sobrar tempo, há mais {n(p.hoje.opcionais, 'revisão', 'revisões')} em <a href="#/hoje">Hoje</a>.</p>}
      </Peca>
      <ConviteSimulado />
      <Peca nivel={4} titulo="Semana a semana">
        <p className="apoio">Passou no quiz com 4 acertos, a técnica está feita e o quiz descansa 30 dias. O que você errar volta no dia seguinte. Obrigatória volta uma vez depois do descanso. O que ficar para trás se espalha pelos dias que restam, sem passar do limite.</p>
        {p.fora.length > 0 && <Dobra titulo="O que não cabe" resumo={n(p.fora.length, 'técnica', 'técnicas')}><ul className="m-0 pl-5">{[...new Set<string>(p.fora.map((id: string) => nomeBloco(base.tecnicas.find((t: any) => t.id === id)!.bloco)))].map((nome) => <li key={nome}>{nome}</li>)}</ul></Dobra>}
        <ol className={cx('m-0 list-none divide-y divide-costura p-0')}>{p.semanas.map((s: any, i: number) => <Semana key={s.de} s={s} i={i} />)}</ol>
      </Peca>
    </div>
  );
}
