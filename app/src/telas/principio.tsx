// Princípio secreto: três técnicas, um princípio em comum e, depois, uma quarta técnica que usa o mesmo.
import { pistas, rodada } from '@tatame/jogos/principio-secreto.js';
import { base, nomePrincipio, tecnica } from '@tatame/nucleo/dados.js';
import { hoje } from '@tatame/nucleo/datas.js';
import * as E from '@tatame/nucleo/estado.js';
import { useEffect, useRef, useState } from 'react';
import { Tela } from '../casca/Tela';
import { Alternativas } from '../pecas/Alternativas';
import { Retorno, TreinoLivre } from '../pecas/Jogo';
import { Atalho, Botao, Cabeca } from '../pecas/pecas';

type Rodada = { dia: string | null; r: any; e1: string | null; e2: string | null };
const nova = (chave: string, dia: string | null = null): Rodada => ({ dia, r: rodada(base.tecnicas, base.principios, chave), e1: null, e2: null });
let guardada: Rodada | null = null;

export default function Principio() {
  const dia = hoje(), [jogo, setJogo] = useState(() => (!guardada || (guardada.dia && guardada.dia !== dia) ? nova(dia, dia) : guardada)), alvo = useRef<any>(null), primeira = useRef(true);
  guardada = jogo;
  const { r, e1, e2 } = jogo;
  useEffect(() => { if (primeira.current) { primeira.current = false; return; } alvo.current?.focus({ preventScroll: true }); alvo.current?.scrollIntoView({ block: 'center' }); }, [e1, e2]);
  if (!r) return <Tela estreita><Cabeca titulo="Princípio secreto" voltar={['#/jogar', 'Jogar']} /><p className="vazio">Sem rodada para hoje.</p></Tela>;
  const p = base.principios.find((x: any) => x.id === r.principio), certo1 = e1 === r.principio, certo2 = e2 === r.quarta, quarta = tecnica(r.quarta);
  return (
    <Tela estreita><div className="jogar">
      <Cabeca titulo="Princípio secreto" voltar={['#/jogar', 'Jogar']}><p>As três parecem diferentes, mas funcionam pela mesma ideia.</p></Cabeca>
      <ul className="trio">{r.tecnicas.map((id: string) => { const t = tecnica(id); return <li key={id}><strong>{t.nome}</strong><span className="apoio">{t.posicao_partida}</span>{pistas(t).map((x: string) => <span key={x}>{x}</span>)}{e1 && t.ancora_memoria && <span className="segredo">{t.ancora_memoria}</span>}</li>; })}</ul>
      <h3>O que elas têm em comum?</h3>
      <div data-um><Alternativas titulo="O que elas têm em comum?" certa={r.principio} escolha={e1} opcoes={r.opcoes.map((id: string) => ({ id, texto: nomePrincipio(id) }))} aoEscolher={(x) => setJogo({ ...jogo, e1: x })} /></div>
      {e1 && <><Retorno certo={certo1} titulo={certo1 ? 'Isso mesmo' : 'Não foi dessa vez'}><strong>{p.nome}</strong>: {p.descricao}</Retorno>
        <h3 className="mt-6" tabIndex={-1} ref={e2 ? undefined : alvo}>Qual destas também depende disso?</h3>
        <div data-dois><Alternativas titulo="Qual destas também depende disso?" certa={r.quarta} escolha={e2} opcoes={r.candidatas.map((id: string) => ({ id, texto: tecnica(id).nome, sub: tecnica(id).posicao_partida }))} aoEscolher={(x) => { setJogo({ ...jogo, e2: x }); if (jogo.dia) E.registrarPrincipio(jogo.dia, Number(certo1) + Number(x === r.quarta)); }} /></div></>}
      {e2 && <><Retorno certo={certo2} titulo={`${Number(certo1) + Number(certo2)} de 2`}>{quarta.nome}: {quarta.ancora_memoria ?? quarta.objetivo}</Retorno>
        <div className="mt-4 flex flex-wrap gap-2"><Atalho tom="contorno" href={`#/tecnica/${r.quarta}`}>Ver a técnica</Atalho><button ref={alvo} type="button" className="botao" data-outra onClick={() => { setJogo(nova(`livre-${Date.now()}`)); scrollTo(0, 0); }}>Jogar outra</button></div>
        <TreinoLivre>Só a primeira rodada do dia fica guardada. Treino livre: não conta para a meta.</TreinoLivre></>}
    </div></Tela>
  );
}
