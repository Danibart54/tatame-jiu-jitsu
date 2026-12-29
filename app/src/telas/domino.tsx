// Efeito dominó: a mesa mostra onde a luta está e o aluno escolhe a peça que começa ali.
import * as D from '@tatame/jogos/domino.js';
import { posicao, serveNoFoco, tecnica } from '@tatame/nucleo/dados.js';
import * as E from '@tatame/nucleo/estado.js';
import { useLayoutEffect, useRef, useState } from 'react';
import { n } from '../base/texto';
import { Tela } from '../casca/Tela';
import { Alternativas } from '../pecas/Alternativas';
import { Desenho } from '../pecas/Desenho';
import { ParaRever, Retorno, TopoJogo, TreinoLivre } from '../pecas/Jogo';
import { Botao, Cabeca, cx, Selo } from '../pecas/pecas';

const serve: any = (t: any) => serveNoFoco(t, E.obter().config.foco);
let guardado: any = null, bateu = false;

const PecaDomino = ({ id, defendida, nova, atraso }: { id: string; defendida?: boolean; nova?: boolean; atraso?: number }) => {
  const t = tecnica(id);
  return <li className={cx('peca', nova && 'nova', D.finaliza(t) && 'final')} style={atraso != null ? { ['--i' as any]: atraso } : undefined}><strong>{t.nome}</strong><span className="metades"><span>{t.posicao_partida}</span><span>{defendida ? 'Ele defendeu' : t.posicao_chegada}</span></span></li>;
};

export default function Domino() {
  const [j, setJ] = useState<any>(guardado), casa = useRef<HTMLDivElement>(null), primeira = useRef(true), recorde: any = E.obter().jogos.domino;
  guardado = j;
  useLayoutEffect(() => {
    if (primeira.current) { primeira.current = false; return; }
    scrollTo(0, 0);
    const erro = casa.current!.querySelector<HTMLElement>('.explicacao.errou');
    if (erro) erro.tabIndex = -1;
    (erro ?? casa.current!.querySelector<HTMLElement>('[data-foco]'))?.focus({ preventScroll: true });
  }, [j]);
  const comecar = () => { bateu = false; setJ(D.novoJogo(Date.now(), serve)); };
  const seguir = (novo: any) => { if (novo?.fim) bateu = E.registrarDomino({ pontos: D.pontos(novo), pecas: novo.corrente.length }) as any; setJ(novo); };

  if (!j) return (
    <Tela estreita><div ref={casa}><Cabeca titulo={<span tabIndex={-1} data-foco>Efeito dominó</span>} voltar={['#/jogar', 'Jogar']}><p>Monte a maior corrente de técnicas. Cada peça precisa <strong>começar onde a anterior terminou</strong>.</p></Cabeca>
      <ul className="regras-luta"><li>Cada peça vale 1 ponto. Finalização vale mais {D.BONUS} e abre outra luta na mesma corrente.</li><li>Às vezes ele defende. Aí só serve a continuação certa.</li><li>São {D.VIDAS} erros por corrente, e as peças ficam mais difíceis.</li></ul>
      {recorde && <p className="flex items-center gap-3"><span className="digito pt-1 text-5xl">{recorde.pontos}</span><span className="apoio">pontos é o seu recorde, com {n(recorde.pecas, 'peça', 'peças')}</span></p>}
      <Botao largo alto data-comecar onClick={comecar}>Começar</Botao><TreinoLivre /></div></Tela>
  );
  if (j.fim) {
    const f = D.finalizacoes(j);
    return (
      <Tela estreita><div ref={casa}><Cabeca titulo={<span tabIndex={-1} data-foco>{n(D.pontos(j), 'ponto', 'pontos')}</span>} voltar={['#/jogar', 'Jogar']}><p>{bateu && <><Selo tom="sol">Novo recorde</Selo> </>}{n(j.corrente.length, 'peça', 'peças')} na corrente{f ? ` e ${n(f, 'finalização', 'finalizações')}` : ''}.{!bateu && recorde ? ` Seu recorde é ${recorde.pontos}.` : ''}</p></Cabeca>
        <Botao alto data-outra onClick={comecar}>Montar outra</Botao>
        {!!j.corrente.length && <><h3 className="mt-6">Sua corrente</h3><ol className="corrente caindo">{j.corrente.map((x: any, i: number) => <PecaDomino key={i} {...x} atraso={Math.min(i, 14)} />)}</ol></>}
        <ParaRever titulo="Para rever" ids={[...new Set<string>(j.erros)]} meta={(t) => `Começa em ${t.posicao_partida}`} /></div></Tela>
    );
  }
  const p: any = posicao(j.pos), defesa = j.fase === 'defesa', ultimas = j.corrente.slice(defesa ? -1 : -2), u = j.ultima, pergunta = defesa ? 'Qual é a sua continuação?' : 'Qual peça começa aqui?';
  return (
    <Tela estreita><div ref={casa} className="jogar domino">
      <TopoJogo sair={[() => seguir(j.corrente.length || j.erros.length ? { ...j, fim: 'parou' } : null), j.corrente.length ? 'Parar aqui' : 'Sair']} onde={n(D.pontos(j), 'ponto', 'pontos')}>
        <span className="vidas" role="img" aria-label={n(j.vidas, 'erro restante', 'erros restantes')}>{Array.from({ length: D.VIDAS }, (_, i) => <i key={i} className={cx(i < j.vidas && 'cheia')} />)}</span></TopoJogo>
      {u && (u.ok ? <Retorno certo titulo={`Encaixou${D.finaliza(tecnica(u.id)) ? ` e finalizou: mais ${D.BONUS} pontos` : ''}`} />
        : <Retorno certo={false} titulo="Não encaixa">{u.defesa ? <>Depois dessa defesa, a continuação de {tecnica(u.defesa).nome} é <strong>{tecnica(tecnica(u.defesa).continuacao).nome}</strong>. A luta segue da mesma posição.</> : <><strong>{tecnica(u.id).nome}</strong> começa em {tecnica(u.id).posicao_partida}, e a luta estava em {(posicao(u.pos) as any).nome}.</>}</Retorno>)}
      {!!ultimas.length && <ol className="corrente" aria-label="Últimas peças">{ultimas.map((x: any, i: number) => <PecaDomino key={`${j.corrente.length}-${i}`} {...x} nova={u?.ok && i === ultimas.length - 1} />)}</ol>}
      <section className="lugar" aria-labelledby="t-lugar"><Desenho pos={p.id} /><div><p className="apoio m-0">{j.voltou && j.corrente.length ? 'Outra luta, na mesma corrente' : 'A luta está em'}</p><h2 id="t-lugar" tabIndex={-1} data-foco className="m-0">{p.nome}</h2></div></section>
      {defesa && <p className="sinais-defesa"><strong>Ele defendeu {tecnica(j.reacao).nome}:</strong> {tecnica(j.reacao).reacao_parceiro}.</p>}
      <h3>{pergunta}</h3><Alternativas key={j.corrente.length + j.erros.length} titulo={pergunta} certa="" escolha={null} opcoes={j.opcoes.map((id: string) => ({ id, texto: tecnica(id).nome }))} aoEscolher={(id) => seguir(D.jogar(j, id, serve))} />
    </div></Tela>
  );
}
