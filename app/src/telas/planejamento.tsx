import { gravarLocal, lerLocal } from '@tatame/nucleo/armazenamento.js';
import { base, NOMES_FOCO } from '@tatame/nucleo/dados.js';
import { dataCurta, dataLonga, hoje, somarDias } from '@tatame/nucleo/datas.js';
import * as E from '@tatame/nucleo/estado.js';
import { usuarioAtual } from '@tatame/nucleo/sincronizacao.js';
import { exameAtivo, TETO, TETOS } from '@tatame/regras/exame.js';
import { agendaSemanal, chavePlano, mapaVulneravel, metas, preferencias } from '@tatame/regras/planejamento.js';
import { FAIXAS } from '@tatame/regras/rolas.js';
import { useRef, useState, type FormEvent } from 'react';
import { useEstado } from '../base/estado';
import { maiuscula } from '../base/texto';
import { Tela } from '../casca/Tela';
import { Dobra } from '../pecas/Dobra';
import { Icone } from '../pecas/Icone';
import { Atalho, Botao, Cabeca, cx, Peca, Selo } from '../pecas/pecas';
import { PlanoExame } from './exame';
import type { Props } from './indice';

const METAS = metas as Record<string, string>, conta = () => chavePlano((usuarioAtual() as any)?.uid);
const Opcoes = ({ de }: { de: Record<string, string> }) => <>{Object.entries(de).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</>;
const PONTOS = [[80, 49], [108, 63], [121, 97], [132, 137], [100, 202], [60, 254]];

function Vulneravel({ mapa }: { mapa: any }) {
  const maximo = Math.max(1, ...mapa.zonas.map((z: any) => z.total));
  return <Peca titulo="Onde você é mais finalizado"><p className="apoio">Finalizações sofridas nos últimos 30 dias. A região indica o alvo habitual do golpe, sem avaliar lesões.</p>
    {mapa.total ? <div className="flex items-start gap-4"><svg viewBox="0 0 160 275" aria-hidden="true" className="w-32 shrink-0"><g fill="var(--superficie-2)" stroke="var(--texto-2)" strokeWidth="1.5" strokeLinejoin="round"><ellipse cx="80" cy="26" rx="16" ry="21" /><path d="M69 42 L69 51 47 58 Q39 62 32 92 L19 139 Q17 155 30 149 L51 91 57 130 46 189 51 244 44 260 69 260 67 198 80 151 93 198 91 260 116 260 109 244 114 189 103 130 109 91 130 149 Q143 155 141 139 L128 92 Q121 62 113 58 L91 51 91 42Z" /></g>
      {mapa.zonas.map((z: any, i: number) => <g key={z.nome}><circle cx={PONTOS[i][0]} cy={PONTOS[i][1]} r={6 + (z.total / maximo) * 7} fill={z.total ? 'var(--fita)' : 'var(--costura)'} /><text x={PONTOS[i][0]} y={PONTOS[i][1] + 4} textAnchor="middle" fontSize="12" fontWeight="700" fill="#fff">{z.total || ''}</text></g>)}</svg>
      <div className="min-w-0 flex-1">{mapa.zonas.map((z: any) => (z.total ? <Dobra key={z.nome} titulo={z.nome} resumo={z.total}>{z.golpes.map((g: any) => <a key={g.id} className="flex min-h-11 items-center" href={`#/arvore/${g.id}`}>{g.nome} ({g.n})</a>)}</Dobra> : <p key={z.nome} className="apoio mb-1">{z.nome}: nenhuma</p>))}{!!mapa.indefinidas && <p>{mapa.indefinidas} sem região identificada.</p>}</div></div>
      : <p className="m-0">Registre no placar os golpes que sofreu para ver as regiões mais frequentes.</p>}</Peca>;
}

import {Campeonato} from '../pecas/Preparacao';
function Agenda({ op, plano }: { op: any; plano: any }) {
  const [n, setN] = useState(0);
  if (plano.erro) return <Peca><p className="m-0">{plano.erro}</p></Peca>;
  const { dias } = plano.semanas[Math.min(n, plano.semanas.length - 1)], evento = op.meta !== 'semana', varias = plano.semanas.length > 1;
  return <Peca titulo={`${dataCurta(dias[0].data)}${dias.length > 1 ? ` a ${dataCurta(dias.at(-1).data)}` : ''}`} ao_lado={varias && <span className="flex items-center gap-1 text-sm"><button type="button" className="icone-botao" aria-label="Semana anterior" disabled={!n} onClick={() => setN(n - 1)}><Icone nome="voltar" /></button>{n + 1} de {plano.semanas.length}<button type="button" className="icone-botao" aria-label="Semana seguinte" disabled={n + 1 === plano.semanas.length} onClick={() => setN(n + 1)}><Icone nome="seta" /></button></span>}>
    {op.meta==='campeonato' && <Campeonato chave={conta()+'.evento.'+op.data}/>}
    <Selo tom="sol">{METAS[op.meta]}</Selo>{evento && <p className="mt-3">{plano.prazo === 0 ? 'Evento hoje' : plano.prazo === 1 ? 'Amanhã' : `${plano.prazo} dias até o evento`}, {dataLonga(op.data)}.</p>}
    <p className="apoio mt-2">{op.meta === 'campeonato' ? 'Confira categoria, duração e golpes permitidos no regulamento do evento. A faixa ajuda a ordenar os estudos.' : 'A semana de pausa prevalece sobre os dias escolhidos.'}</p>
    <ol className="m-0 grid list-none gap-1 p-0">{dias.map((d: any) => <li key={d.data} className={cx('flex gap-3 rounded-[5px] p-3', d.tecnica ? 'bg-peca-2' : 'text-apoio')}><time dateTime={d.data} className="w-24 shrink-0 text-sm font-semibold">{maiuscula(dataLonga(d.data).split(' de ')[0])}</time>
      <div className="min-w-0">{d.tecnica ? <><small className="block text-apoio">{evento && `${d.fase} · `}{d.tipo}</small><a className="font-semibold" href={d.destino}>{d.tecnica.nome}</a><span className="block text-sm">{d.acao}</span></> : d.tipo === 'hoje' ? <a href="#/hoje">{d.acao}</a> : d.acao ?? ({ evento: d.fase, livre: 'Dia livre', pausa: 'Semana em pausa' } as any)[d.tipo]}</div></li>)}</ol></Peca>;
}

export default function Planejamento({ param }: Props) {
  const estado: any = useEstado(), inicio = hoje(), alvo = useRef<HTMLDivElement>(null);
  // O exame fica na conta e vale em todos os aparelhos; os outros objetivos são deste aparelho.
  const [p, setP] = useState<any>(() => {
    const x: any = preferencias(lerLocal(conta()), estado), exame: any = exameAtivo(estado, inicio);
    if (exame) return { ...x, meta: 'exame', data: exame.data, dias: exame.dias, teto: exame.teto };
    if (param === 'exame') return { ...x, meta: 'exame', data: '', dias: [1, 2, 3, 4, 5, 6], teto: TETO };
    return x.meta === 'exame' ? { ...x, meta: 'semana' } : x;
  });
  const [valendo, setValendo] = useState<any>(p), [aviso, setAviso] = useState(p.meta === 'exame' ? 'A data do exame vale em todos os seus aparelhos.' : `Preferências salvas apenas neste aparelho para ${usuarioAtual() ? 'esta conta' : 'visitantes'}.`), evento = p.meta !== 'semana', mudar = (m: any) => setP({ ...p, ...m });
  const salvar = (e: FormEvent) => {
    e.preventDefault();
    if (!p.dias.length) { setAviso('Escolha pelo menos um dia da semana.'); return; }
    const op: any = preferencias({ meta: p.meta, data: evento ? p.data : '', dias: p.dias, faixa: p.faixa, foco: p.foco }, estado);
    if (op.meta === 'exame') {
      if (op.data < inicio || op.data > somarDias(inicio, 366)) { setAviso('Escolha uma data de hoje até os próximos 366 dias.'); return; }
      E.definirConfig({ exame: { data: op.data, dias: op.dias, desde: inicio, teto: p.teto ?? TETO } }); setAviso('Plano do exame atualizado. Vale em todos os seus aparelhos.');
    } else {
      if (estado.config.exame) E.definirConfig({ exame: null });
      const plano: any = agendaSemanal(E.obter(), base.tecnicas, inicio, op);
      if (plano.erro) { setAviso(plano.erro); return; }
      setAviso(gravarLocal(conta(), op) ? 'Agenda atualizada neste aparelho.' : 'Agenda exibida sem salvar. Verifique o armazenamento.');
    }
    setValendo(op);
    setTimeout(() => alvo.current?.scrollIntoView({ block: 'nearest' }));
  };
  return (
    <Tela><Cabeca titulo={p.meta === 'exame' ? 'Plano do exame' : 'Planejamento'} voltar={['#/hoje', 'Hoje']}><p>A agenda se adapta ao seu histórico sem alterar suas metas.</p></Cabeca>
      <div className="ag59 grid gap-4 lg:grid-cols-[minmax(300px,.8fr)_minmax(0,1.4fr)] lg:items-start"><div className="grid gap-4">
        <form className="grid gap-4 rounded-peca bg-peca p-4 sm:p-5" onSubmit={salvar}><h3 className="m-0">Meu objetivo</h3>
          <label className="font-semibold">Preparação<select name="meta" value={p.meta} onChange={(e) => mudar({ meta: e.target.value })}><Opcoes de={METAS} /></select></label>
          {evento && <label className="font-semibold">Data do evento<input type="date" name="evento" required min={inicio} max={somarDias(inicio, 366)} value={p.data} onChange={(e) => mudar({ data: e.target.value })} /></label>}
          {/* O roteiro do exame é fechado: faixa e modalidade não mudam o plano. */}
          {p.meta !== 'exame' && <div className="grid grid-cols-2 gap-3"><label className="font-semibold">Faixa atual<select value={p.faixa} onChange={(e) => mudar({ faixa: e.target.value })}><Opcoes de={FAIXAS as any} /></select></label><label className="font-semibold">Modalidade<select value={p.foco} onChange={(e) => mudar({ foco: e.target.value })}><Opcoes de={NOMES_FOCO as any} /></select></label></div>}
          <fieldset className="!m-0"><legend>Dias de estudo</legend><div className="!grid grid-cols-7 !gap-1">{['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((d, i) => { const n = (i + 1) % 7, tem = p.dias.includes(n); return <label key={d} className={cx('grid min-h-12 cursor-pointer place-items-center rounded-[4px] text-sm font-semibold focus-within:outline-3 focus-within:outline-[var(--foco)]', tem ? 'bg-sol text-sobre-sol' : 'bg-peca-2')}><input type="checkbox" name="dias" value={n} checked={tem} className="visual-oculto" onChange={() => mudar({ dias: tem ? p.dias.filter((x: number) => x !== n) : [...p.dias, n] })} />{d}</label>; })}</div></fieldset>
          {p.meta === 'exame' && <label className="font-semibold">Limite por dia<select name="teto" value={p.teto ?? TETO} onChange={(e) => mudar({ teto: Number(e.target.value) })}>{TETOS.map((x) => <option key={x} value={x}>{x ? `Até ${x} quizzes` : 'Sem limite'}</option>)}</select><span className="apoio mt-1 block font-normal">Soma técnica nova, revisão e conferência. As obrigatórias vêm primeiro.</span></label>}
          <Botao type="submit" largo>{p.meta === 'exame' ? 'Montar o plano' : 'Atualizar agenda'}</Botao><p className="apoio m-0" role="status">{aviso}</p></form>
        <Vulneravel mapa={mapaVulneravel(estado.treinos, base.tecnicas, inicio)} /></div>
        <div ref={alvo} aria-live="polite">{valendo.meta === 'exame' ? <PlanoExame /> : <Agenda key={JSON.stringify(valendo)} op={valendo} plano={agendaSemanal(estado, base.tecnicas, inicio, valendo)} />}</div></div>
      {p.meta !== 'exame' && !estado.config.exame && <p className="mt-4 mb-0"><Atalho tom="texto" href="#/planejamento/exame" onClick={() => mudar({ meta: 'exame', data: '' })}>Tenho exame marcado</Atalho></p>}</Tela>
  );
}
