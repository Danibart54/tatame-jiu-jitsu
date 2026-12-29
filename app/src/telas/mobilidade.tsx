// Rotina de flexibilidade e mobilidade: escolher o nível, fazer a sessão guiada e registrar como foi.
import * as E from '@tatame/nucleo/estado.js';
import { toast } from '@tatame/nucleo/ui.js';
import { CUIDADO_GERAL, doseTexto, duracaoItem, EXERCICIOS, NIVEIS_MOBILIDADE, SESSOES_PARA_SUBIR } from '@tatame/regras/mobilidade-dados.js';
import { useEffect, useState } from 'react';
import { useEstado } from '../base/estado';
import { Tela } from '../casca/Tela';
import { Dobra } from '../pecas/Dobra';
import { Icone } from '../pecas/Icone';
import { Barra, Botao, Cabeca, Chip, LinhaPlacar, Peca } from '../pecas/pecas';

const DIFICULDADE: Record<string, string> = { facil: 'Fácil', ok: 'Na medida', dificil: 'Difícil' };
type Sessao = { nivel: number; indice: number; feitos: Set<number>; inicio: number };
let guardada: Sessao | null = null;
const nivelDados = (n: number): any => NIVEIS_MOBILIDADE.find((x: any) => x.nivel === n) ?? NIVEIS_MOBILIDADE[0];
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

function Tempo({ total, lados }: { total: number; lados?: boolean }) {
  const [resta, setResta] = useState(total), [andando, setAndando] = useState(false);
  useEffect(() => { if (!andando) return; const id = setInterval(() => setResta((r) => r - 1), 1000); return () => clearInterval(id); }, [andando]);
  useEffect(() => { if (!andando) return; if (lados && resta === Math.floor(total / 2)) toast('Agora o outro lado.'); if (resta <= 0) { setAndando(false); navigator.vibrate?.(200); toast('Tempo! Toque em “Feito, próximo”.'); } }, [resta]);
  return <Peca fundo="placa" className="text-center"><div className="digito pt-2 text-[6rem]" role="timer">{mmss(Math.max(0, resta))}</div><p className="text-sm">{lados ? 'Troque de lado na metade do tempo.' : 'Tempo total do exercício.'}</p><Botao tom="sol" data-timer onClick={() => { if (resta <= 0) setResta(total); setAndando(!andando); }}>{andando ? 'Pausar' : resta <= 0 ? 'Recomeçar' : resta < total ? 'Continuar' : 'Iniciar tempo'}</Botao></Peca>;
}

export default function Mobilidade() {
  const estado = useEstado(), [s, setS] = useState<Sessao | null>(guardada);
  guardada = s;
  useEffect(() => { scrollTo(0, 0); }, [s?.indice, !s]);
  if (s) {
    const dados = nivelDados(s.nivel), item = dados.itens[s.indice], sair = <button type="button" className="voltar" data-sair onClick={() => setS(null)}><Icone nome="voltar" />Sair</button>;
    if (!item) {
      const minutos = Math.max(1, Math.round((Date.now() - s.inicio) / 60000));
      const registrar = (dificuldade: string) => { const r = E.registrarMobilidade({ nivel: s.nivel, dificuldade, minutos, feitos: s.feitos.size, total: dados.itens.length } as any); setS(null); toast((r as any) === 'subir' ? 'Sessão salva. Você já pode subir de nível!' : 'Sessão de mobilidade salva.'); };
      return <Tela estreita><Cabeca titulo="Sessão concluída"><p>Nível {s.nivel}, {s.feitos.size} de {dados.itens.length} exercícios, {minutos} min.</p></Cabeca><Peca titulo="Como foi?"><p className="apoio">Isso decide quando subir de nível: depois de {SESSOES_PARA_SUBIR} sessões sem achar difícil.</p><div className="grid grid-cols-3 gap-2">{Object.entries(DIFICULDADE).map(([k, r]) => <Botao key={k} tom={k === 'ok' ? 'acao' : 'leve'} className="!px-2" data-dif={k} onClick={() => registrar(k)}>{r}</Botao>)}</div></Peca></Tela>;
    }
    const ex = (EXERCICIOS as any)[item.ex], ir = (feito: boolean) => setS({ ...s, indice: s.indice + 1, feitos: feito ? new Set([...s.feitos, s.indice]) : s.feitos });
    return <Tela estreita><div className="flex items-center justify-between">{sair}<span className="apoio">Nível {s.nivel} · {s.indice + 1} de {dados.itens.length}</span></div><Barra parte={s.indice / dados.itens.length} />
      <h2 className="titulo-tela mt-5">{ex.nome}</h2><p className="text-apoio">{ex.alvo}</p>
      <div className="grid gap-4"><Peca><p className="digito mb-4 pt-1 text-4xl">{doseTexto(item)}</p><ol className="m-0 pl-5">{ex.passos.map((p: string) => <li key={p} className="py-0.5">{p}</li>)}</ol>{ex.dica && <p className="mt-3 mb-0"><strong>Dica:</strong> {ex.dica}</p>}{ex.cuidado && <p className="mt-3 mb-0 text-erro"><strong>Cuidado:</strong> {ex.cuidado}</p>}</Peca>
        {item.seg && <Tempo key={s.indice} total={duracaoItem(item)} lados={!!item.lados} />}<div className="grid grid-cols-2 gap-2"><Botao tom="leve" alto data-pular onClick={() => ir(false)}>Pular</Botao><Botao alto data-feito onClick={() => ir(true)}>Feito, próximo</Botao></div></div></Tela>;
  }
  const nivel = E.nivelMobilidade(), dados = nivelDados(nivel), semana: any = E.resumoSemana(), meta = estado.config.metaMobilidade, sessoes: any[] = E.sessoesMobilidade(), noNivel = sessoes.filter((x) => x.nivel === nivel).length, sugestao: string = E.sugestaoMobilidade(SESSOES_PARA_SUBIR, NIVEIS_MOBILIDADE.length) as any;
  return (
    <Tela estreita><Cabeca titulo="Mobilidade" voltar={['#/alem', 'Além do tatame']}><p>Faça 1 a 2 sessões por semana, de preferência em dias sem treino pesado ou depois do treino. Começa fácil e aumenta aos poucos.</p></Cabeca>
      <div className="grid gap-4">
        {sugestao === 'subir' && <Peca fundo="sol" titulo="Pronto para subir de nível"><p>Você fez {noNivel} sessões no nível {nivel} sem achar difícil.</p><Botao onClick={() => E.definirNivelMobilidade(nivel + 1)}>Subir para o nível {nivel + 1}</Botao></Peca>}
        {sugestao === 'descer' && <Peca titulo="As duas últimas sessões foram difíceis"><p>Voltar um nível ajuda a ganhar amplitude sem se machucar.</p><Botao tom="leve" onClick={() => E.definirNivelMobilidade(nivel - 1)}>Voltar para o nível {nivel - 1}</Botao></Peca>}
        <Peca fundo="placa" titulo={`Nível ${nivel}: ${dados.nome}`} ao_lado={<span className="text-sm">cerca de {dados.minutos} min</span>}><p className="text-apoio">{dados.descricao}</p><div className="mb-4 grid gap-1.5"><LinhaPlacar nome="Sessões nesta semana" valor={semana.mobilidade} de={semana.metaMobilidade || meta} feito={!!meta && semana.mobilidade >= meta} /><LinhaPlacar nome={nivel < NIVEIS_MOBILIDADE.length ? 'Sessões para poder subir' : 'Sessões no nível máximo'} valor={Math.min(noNivel, SESSOES_PARA_SUBIR)} de={SESSOES_PARA_SUBIR} feito={noNivel >= SESSOES_PARA_SUBIR} /></div>
          <Botao tom="sol" largo alto data-comecar onClick={() => setS({ nivel, indice: 0, feitos: new Set(), inicio: Date.now() })}>Começar sessão</Botao><p className="mt-3 mb-0 text-sm text-apoio">{CUIDADO_GERAL}</p></Peca>
        <Peca titulo="Escolher o nível"><div className="chips" role="group" aria-label="Nível da rotina">{NIVEIS_MOBILIDADE.map((n: any) => <Chip key={n.nivel} data-nivel={n.nivel} marcado={n.nivel === nivel} onClick={() => E.definirNivelMobilidade(n.nivel)}>{n.nivel}. {n.nome}</Chip>)}</div>
          <Dobra className="mt-3" titulo={`Ver os ${dados.itens.length} exercícios do nível ${nivel}`}><ol className="m-0 pl-5">{dados.itens.map((it: any, i: number) => <li key={i} className="py-1"><strong>{(EXERCICIOS as any)[it.ex].nome}</strong>, {doseTexto(it)}<br /><span className="apoio">{(EXERCICIOS as any)[it.ex].alvo}</span></li>)}</ol></Dobra></Peca>
        <Peca titulo="Últimas sessões">{sessoes.length ? <ul className="lista">{sessoes.slice(-5).reverse().map((x) => <li key={x.id} className="py-3"><strong>{x.data.split('-').reverse().join('/')} · nível {x.nivel}</strong><br /><span className="apoio">{[DIFICULDADE[x.dificuldade], `${x.feitos}/${x.total} exercícios`, `${x.minutos} min`].filter(Boolean).join(' · ')}</span></li>)}</ul> : <p className="apoio m-0">Nenhuma sessão ainda. A primeira leva uns 15 minutos.</p>}</Peca>
      </div></Tela>
  );
}
