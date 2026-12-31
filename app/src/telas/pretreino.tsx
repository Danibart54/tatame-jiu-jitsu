// Cartão pré-treino: foco, missão, última anotação e a dúvida para o professor, em uma tela.
import { regra } from '@tatame/jogos/regra-do-dia.js';
import { base, guiasDefesa } from '@tatame/nucleo/dados.js';
import { dataCurta, dataLonga, hoje } from '@tatame/nucleo/datas.js';
import * as E from '@tatame/nucleo/estado.js';
import { toast } from '@tatame/nucleo/ui.js';
import { selecaoDoDia } from '@tatame/regras/dia.js';
import { focoDoDia } from '@tatame/regras/foco.js';
import { proximasMissoes } from '@tatame/regras/missoes.js';
import { montarCartao } from '@tatame/regras/pretreino.js';
import type { ReactNode } from 'react';
import { useEstado } from '../base/estado';
import { Tela } from '../casca/Tela';
import { Icone } from '../pecas/Icone';
import { Botao, Cabeca } from '../pecas/pecas';
import { abrirModoTatame } from './treino';

const Parte = ({ titulo, children }: { titulo: string; children: ReactNode }) => <section className="border-t border-costura py-4 first:border-0 first:pt-0 last:pb-0 [&_p:last-child]:mb-0"><h3 className="mb-1 text-base">{titulo}</h3>{children}</section>;
export default function Pretreino() {
  const estado: any = useEstado(), data = hoje(), foco: any = focoDoDia(estado, base.tecnicas, data);
  // O mesmo foco da tela Hoje, inclusive quando ele vem de um guia de defesa.
  const guia: any = foco?.guiaId && guiasDefesa(foco.ataqueId)[0], t: any = guia ? null : (selecaoDoDia((E.plano(data) as any)?.tecnicaId ?? foco?.id, data) as any).destaque;
  const c: any = montarCartao(estado, { focoId: guia ? foco.ataqueId : t.id, missoes: proximasMissoes(estado, base.tecnicas, data), data } as any), aceita = (E.plano(data) as any)?.regra, r: any = aceita?.aceita && regra(aceita.id);
  return (
    <Tela estreita><Cabeca titulo="Antes do treino" voltar={['#/hoje', 'Hoje']}><p>{dataLonga(data)}. Leva 1 minuto.</p></Cabeca>
      {c.dor && <p className="exame-aviso"><strong>Você marcou dor{c.dor.dorLocal && `: ${c.dor.dorLocal}`}</strong> em {dataCurta(c.dor.data)}. Se ainda incomoda, avise o professor antes de começar.</p>}
      <article className="rounded-peca bg-peca p-5 sm:p-7">
        {guia ? <Parte titulo="Foco"><p className="letreiro mb-3 text-[clamp(1.5rem,7.5vw,2rem)] [overflow-wrap:anywhere]"><a className="text-inherit" href={`#/guia/${guia.id}`}>{guia.nome}</a></p><ol>{guia.passos.map((p: string) => <li key={p}>{p}</li>)}</ol></Parte>
          : <Parte titulo="Foco"><p className="letreiro mb-3 text-[clamp(1.5rem,7.5vw,2rem)] [overflow-wrap:anywhere]"><a className="text-inherit no-underline hover:underline" href={`#/tecnica/${t.id}`}>{t.nome}</a></p><p className="text-lg"><strong>Lembre:</strong> {t.ancora_memoria || t.pontos_atencao[0]}</p><p><strong>Evite:</strong> {t.erro_comum}</p><Botao tom="contorno" data-passos onClick={() => abrirModoTatame(t)}><Icone nome="expandir" className="size-5" />Ver passo a passo</Botao></Parte>}
        {c.missao && <Parte titulo="Missão"><p>{c.missao.texto}: <strong>{c.missao.meta === 1 ? '1 vez' : `${c.missao.meta} vezes`}</strong></p></Parte>}
        {r && <Parte titulo="Sua regra de hoje"><p>{r.texto}</p></Parte>}
        <Parte titulo="Do seu caderno">{c.nota ? <><p className="nota-texto">{c.nota.texto}</p><p className="apoio">{dataCurta(c.nota.data)}{c.notaDoFoco && ', sobre o foco de hoje'}</p></> : <p className="apoio">Nada anotado ainda. Depois da aula, escreva o que o professor ensinou.</p>}</Parte>
        {!!estado.alem.planos.lista.length && <Parte titulo="Se acontecer, eu faço"><ul className="alem-lista">{estado.alem.planos.lista.slice(0, 2).map((p: any, i: number) => <li key={i}><strong>Se</strong> {p.se}, <strong>eu</strong> {p.entao}.</li>)}</ul></Parte>}
        {c.duvida && <Parte titulo="Pergunte ao professor"><p className="mb-1">{c.duvida.duvidas}</p><p className="apoio !mb-3">Do treino de {dataCurta(c.duvida.data)}</p><Botao tom="leve" data-perguntei onClick={() => { E.marcarDuvida(c.duvida.id, true); toast('Dúvida marcada como perguntada. Ela continua no caderno.'); }}><Icone nome="check" className="size-5" />Já perguntei</Botao></Parte>}
      </article></Tela>
  );
}
