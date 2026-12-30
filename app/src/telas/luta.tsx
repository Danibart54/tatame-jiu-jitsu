// A luta do baralho. As regras ficam em jogos/baralho.js; aqui só as fases:
// escolher → pergunta → retorno → ataque → (socorro) → defesa → escolher … → fim.
import * as B from '@tatame/jogos/baralho.js';
import { baralhoAtual, tipoCarta } from '@tatame/jogos/meu-baralho.js';
import { carregarPerguntas, posicao, serveNoFoco, tecnica } from '@tatame/nucleo/dados.js';
import { hoje } from '@tatame/nucleo/datas.js';
import * as E from '@tatame/nucleo/estado.js';
import { toast } from '@tatame/nucleo/ui.js';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { irPara } from '../base/rota';
import { Tela } from '../casca/Tela';
import { CenaDaPergunta } from '../pecas/CenaDaPergunta';
import { Alternativas } from '../pecas/Alternativas';
import { Desenho } from '../pecas/Desenho';
import { Dobra } from '../pecas/Dobra';
import { ParaRever, Retorno, TopoJogo, useEtapa } from '../pecas/Jogo';
import { Atalho, Barra, Botao, Cabeca, Chip, cx, Peca } from '../pecas/pecas';
import { Chefao, Forca } from './jogar';
import type { Props } from './indice';

type Fase = 'escolher' | 'pergunta' | 'retorno' | 'socorro' | 'ataque' | 'defesa' | 'fim';
type Luta = { chefao: boolean; semana: string | null; p: any; fase: Fase; j?: any; pergunta?: any; escolha?: string | null; efeito?: any; ataque?: any; leitura?: string | null; defesa?: any; nota?: string; registro?: any };
let guardada: Luta | null = null; // sair para ver uma ficha e voltar continua a luta

function Inicio({ chefao, comecar }: { chefao: boolean; comecar: (l: Luta) => void }) {
  const { chefe, aberto, semana }: any = B.chefeDaSemana(hoje()), { cartas }: any = baralhoAtual(), [inicio, setInicio] = useState('em-pe');
  const lutar = () => {
    // Uma luta é com ou sem kimono, nunca as duas: em "todas", os golpes dele e as cartas emprestadas são de kimono.
    const foco = E.obter().config.foco === 'nogi' ? 'nogi' : 'gi';
    comecar({ chefao, semana: chefao ? semana : null, fase: 'escolher', p: B.novaPartida({ cartas, chefe: chefao ? chefe : null, inicio, serve: (t: any) => serveNoFoco(t, foco) } as any) });
  };
  return (
    <Tela estreita><Cabeca titulo={chefao ? chefe.nome : 'Baralho de luta'} voltar={['#/jogar', 'Jogar']}><p>Uma luta de {B.RODADAS} rodadas em que a técnica certa é a carta certa.</p></Cabeca>
      <div className="grid gap-4">
        {chefao && <Chefao />}
        <Peca titulo="Como funciona"><ol className="regras-luta">
          <li>Escolha uma carta que comece na posição em que você está e responda sobre ela. Acertou, ela entra. Errou, você só gasta fôlego.</li>
          <li>Depois ele ataca. Pelos sinais, diga qual é o golpe e ele não entra. Se não ler, uma carta de defesa ainda pode salvar.</li>
          <li>Finalização certa tira fôlego. Quem zera é finalizado.</li><li>Depois de {B.RODADAS} rodadas, vencem os pontos. No empate, vale o fôlego.</li></ol>
          {chefao ? <p className="apoio">Você começa em: {(posicao(chefe.inicio) as any).nome}. Ele tem mais fôlego e golpes mais fortes.</p>
            : <fieldset><legend>Onde começar</legend><div className="chips">{Object.entries(B.INICIOS).map(([id, r]) => <Chip key={id} marcado={inicio === id} onClick={() => setInicio(id)}>{r as string}</Chip>)}</div></fieldset>}
          <p className="apoio mt-3">{cartas.length} cartas no baralho. <a href="#/baralho">Mudar as cartas</a></p>
          {chefao && !aberto ? <><p><strong>A luta abre na sexta-feira.</strong></p><Atalho tom="contorno" largo href="#/luta">Treinar com o baralho</Atalho></> : <Botao largo alto data-comecar onClick={lutar}>Começar a luta</Botao>}
        </Peca></div></Tela>
  );
}

/** Mesa do juiz: você de azul, ele de amarelo, pontos no meio e fôlego embaixo. */
function Placar({ l }: { l: Luta }) {
  const lado = (nome: string, x: any, teto: number, eu: boolean) => <div className={cx('p-3', eu ? 'bg-[#1440C4] text-white' : 'bg-sol text-[#0B1E46]')}><div className="flex items-end justify-between gap-2"><span className="leading-tight font-bold">{nome}</span><strong className="digito text-[3.25rem]">{x.pontos}<span className="visual-oculto"> pontos</span></strong></div>
    <span aria-hidden="true" className="mt-2 block h-2.5 rounded-[2px] bg-black/25"><span className="block h-full rounded-[2px] bg-white transition-[width] duration-500" style={{ width: `${(x.folego / teto) * 100}%` }} /></span><span className="mt-1 block text-sm">Fôlego {x.folego}</span></div>;
  return <div className="mb-5 grid grid-cols-2 overflow-hidden rounded-peca">{lado('Você', l.p.eu, B.FOLEGO, true)}{lado(l.p.rival.nome, l.p.ele, l.chefao ? B.FOLEGO + 2 : B.FOLEGO, false)}</div>;
}

export default function LutaTela({ param }: Props) {
  const chefao = param === 'chefe', [, refazer] = useState(0), casa = useRef<HTMLDivElement>(null);
  if (guardada && (guardada.registro && guardada.fase !== 'fim' || guardada.chefao !== chefao)) guardada = null;
  const l = guardada, mudar = (m: Partial<Luta> | null) => { guardada = m && l ? { ...l, ...m } : null; refazer((n) => n + 1); };
  const respondida = l && (l.fase === 'retorno' || l.fase === 'defesa');
  useEtapa(l && `${l.p.rodada} ${l.fase} ${l.escolha ?? ''}`, casa, { seguir: !!respondida });
  // Luta encerrada não reabre: quem volta depois começa outra.
  useEffect(() => () => { if (guardada?.registro) guardada = null; }, []);
  if (!l) return <Inicio chefao={chefao} comecar={(x) => { guardada = x; refazer((n) => n + 1); }} />;
  const { p } = l;
  const vezDele = () => mudar({ fase: 'ataque', ataque: B.ataqueDoRival(p), leitura: null, defesa: null, nota: '' });
  const encerrar = () => mudar({ fase: 'fim', registro: l.registro ?? E.registrarLuta(B.resumo(p, l.semana as any)) });
  /** salvou: null sem carta de defesa; true ou false conforme a resposta sobre ela. */
  const defender = (salvou: boolean | null, leitura = l.leitura, explicacao = '') => mudar({ leitura, defesa: B.defender(p, l.ataque, leitura, salvou as any), nota: salvou === null ? '' : `${l.j.t.nome} ${salvou ? 'segurou' : 'não segurou'}. ${explicacao}`, fase: 'defesa' });
  const perguntar = async (j: any, fase: Fase, leitura = l.leitura) => {
    const minha = guardada;
    let pergunta = null;
    try { await carregarPerguntas([j.t]); if (guardada !== minha || !casa.current) return; pergunta = B.perguntaDaCarta(p, j.t); } catch { /* sem internet e sem as perguntas guardadas */ }
    if (guardada !== minha || !casa.current) return;
    if (pergunta) { mudar({ fase, j, pergunta, escolha: null, efeito: null, leitura }); return; }
    toast('Não deu para abrir a pergunta desta carta. Confira a internet.');
    if (fase === 'socorro') defender(null, leitura);
  };
  const efeito = (r: any, meu: boolean) => {
    if (!r) return '';
    if (r.finalizou) return meu ? 'Ele bateu. Fim de luta!' : 'O golpe encaixou e você bateu.';
    return [r.pontos && `${meu ? 'Você' : 'Ele'} fez ${r.pontos} pontos.`, r.dano && `${meu ? 'Ele' : 'Você'} perdeu ${r.dano} de fôlego.`, r.ganho && `${meu ? 'Você' : 'Ele'} recuperou fôlego.`, `Agora você está em: ${(posicao(p.pos) as any).nome}.`].filter(Boolean).join(' ');
  };
  const lugar = <div className="lugar"><Desenho pos={p.pos} /><div><p className="apoio m-0">Você está em</p><h2 tabIndex={-1} data-foco className="m-0">{(posicao(p.pos) as any).nome}</h2></div></div>;
  const sair = () => { if (!p.fim && p.decisoes && !confirm('Sair agora encerra esta luta sem registrar. Sair?')) return; mudar(null); irPara('#/jogar'); };
  let corpo: ReactNode;

  if (l.fase === 'escolher') {
    const opcoes: any[] = B.jogadas(p), outras = p.cartas.filter((c: any) => !c.usada && !opcoes.some((j) => j.id === c.id));
    corpo = <>{lugar}<p><strong>Sua vez.</strong> {!opcoes.length ? 'Nenhuma carta serve aqui.' : opcoes[0].avulsa ? 'Seu baralho não tem carta para cá. O parceiro emprestou esta:' : 'Escolha uma carta:'}</p>
      <div className="mao">{opcoes.map((j) => { const pontos = B.pontosDe(j.t); return (
        <button key={j.id} type="button" className="carta" data-carta={j.id} disabled={!j.pode} onClick={() => perguntar(j, 'pergunta')}>
          <span className="carta-topo"><span className="apoio">{[tipoCarta(j.t), j.cansada && 'cansada', j.emprestada && 'emprestada'].filter(Boolean).join(' · ')}</span><Forca n={j.forca} /></span><strong>{j.t.nome}</strong>
          <span className="apoio">{[`Gasta ${j.custo} de fôlego`, pontos && `vale ${pontos} pontos`, !j.pode && 'falta fôlego', j.t.objetivo_tipo === 'finalizar' && 3 + j.forca >= p.ele.folego && 'pode finalizar'].filter(Boolean).join(' · ')}</span></button>); })}
        <button type="button" className="carta respirar" data-respirar onClick={() => { B.respirar(p); vezDele(); }}><strong>Respirar</strong><span className="apoio">Recupera até {B.DESCANSO} de fôlego e passa a vez</span></button></div>
      {!!outras.length && <Dobra className="mt-3" titulo={`Cartas para outras posições (${outras.length})`}><ul className="outras">{outras.map((c: any) => { const t = tecnica(c.id); return <li key={c.id}>{t.nome}<span className="apoio">{B.ehDefesa(t) ? 'Entra quando ele atacar' : t.posicao_partida}</span></li>; })}</ul></Dobra>}</>;
  } else if (['pergunta', 'retorno', 'socorro'].includes(l.fase)) {
    const { j, pergunta: { q, ordem }, escolha } = l, feito = escolha != null, certo = feito && Number(escolha) === q.correta, socorro = l.fase === 'socorro';
    corpo = <><p className="apoio m-0">{socorro ? 'Você não leu o golpe. Última chance, sua carta de defesa:' : 'Você jogou'}</p><h2 className="mb-2">{j.t.nome}</h2><p className="pergunta" tabIndex={-1} data-foco>{q.enunciado}</p><div className="mb-4"><CenaDaPergunta p={q} t={j.t} respondida={feito} /></div>
      <Alternativas titulo={q.enunciado} certa={String(q.correta)} escolha={escolha} opcoes={ordem.map((i: number) => ({ id: String(i), texto: q.alternativas[i] }))} aoEscolher={(op) => { const ok = Number(op) === q.correta; if (socorro) defender(ok, l.leitura, q.explicacoes[q.correta]); else mudar({ efeito: B.jogar(p, j.id, ok), escolha: op, fase: 'retorno' }); }} />
      {feito && <><Retorno certo={certo} titulo={certo ? 'A carta entrou' : 'A carta falhou'}>{q.explicacoes[escolha!]}{!certo && ` ${q.explicacoes[q.correta]}`}<p className="efeito">{certo ? efeito(l.efeito, true) : 'Você gastou fôlego e ele descansou.'}</p></Retorno>
        <Botao largo alto className="mt-3" data-seguir onClick={() => (p.fim ? encerrar() : vezDele())}>{p.fim ? 'Ver resultado' : 'Vez dele'}</Botao></>}</>;
  } else if (l.fase === 'fim') {
    const como = ({ finalizacao: `Por finalização: ${tecnica(p.fim.tecnicaId)?.nome ?? ''}`, pontos: `Por pontos: ${p.eu.pontos} a ${p.ele.pontos}`, folego: 'Empate nos pontos, decidido no fôlego' } as any)[p.fim.motivo];
    corpo = <><Peca fundo={p.fim.venceu ? 'sol' : 'peca'}><h2 className="letreiro mb-3 text-[2.25rem]" tabIndex={-1} data-foco>{p.fim.venceu ? 'Você venceu!' : 'Ele venceu desta vez'}</h2><p>{como}.</p><p className="m-0 text-sm">{p.acertos} de {p.decisoes} decisões certas.{p.fim.venceu ? '' : ' Perder não tira nada.'}</p></Peca>
      <ParaRever titulo="Onde travou" ids={p.erros} meta={() => 'Rever a ficha'} />
      {!!p.semCarta.length && <p className="apoio mt-3">Faltou carta para: {p.semCarta.map((id: string) => (posicao(id) as any).nome).join('; ')}. Aprove uma técnica dessas posições no quiz.</p>}
      <div className="mt-4 flex flex-wrap gap-2"><Botao data-de-novo onClick={() => mudar(null)}>Lutar de novo</Botao><Atalho tom="leve" href="#/jogar">Voltar a Jogar</Atalho></div></>;
  } else {
    const { ataque: a, leitura, defesa, nota } = l;
    const seguir = <Botao largo alto className="mt-3" data-seguir onClick={() => (B.virarRodada(p) ? encerrar() : mudar({ fase: 'escolher', escolha: null }))}>{p.fim || p.rodada >= B.RODADAS ? 'Ver resultado' : 'Próxima rodada'}</Botao>, certo = defesa?.acertou || defesa?.salvou;
    corpo = !a ? <>{lugar}<Retorno certo titulo="Ele segurou a posição e respirou">Fôlego dele: {p.ele.folego}.</Retorno>{seguir}</>
      : <>{!defesa && lugar}<h3>Ele começa assim:</h3><ul className="sinais">{a.sinais.map((x: string) => <li key={x}>{x}</li>)}</ul><p className="pergunta">O que vem aí?</p>
        <Alternativas titulo="O que vem aí?" certa={a.t.id} escolha={defesa ? leitura : null} opcoes={a.opcoes.map((t: any) => ({ id: t.id, texto: t.nome }))} aoEscolher={(op) => { const carta = op === a.t.id ? null : B.socorro(p, a); if (carta) perguntar(carta, 'socorro', op); else defender(null, op); }} />
        {defesa && <><Retorno certo={certo} titulo={defesa.acertou ? 'Você leu o golpe' : certo ? 'A carta de defesa segurou' : 'O golpe entrou'}>{defesa.acertou ? 'Ele gastou fôlego à toa.' : `Era ${a.t.nome}. ${nota}`}{defesa.efeito && <p className="efeito">{efeito(defesa.efeito, false)}</p>}</Retorno>{seguir}</>}</>;
  }
  return <Tela estreita><div ref={casa} className="jogar"><TopoJogo sair={[sair, 'Sair']} onde={p.fim ? 'Fim de luta' : `Rodada ${p.rodada} de ${B.RODADAS}`} /><Placar l={l} />{corpo}</div></Tela>;
}
