import { tecnica } from '@tatame/nucleo/dados.js';
import { dataLonga, deChave, hoje, nomeMes, paraChave } from '@tatame/nucleo/datas.js';
import * as E from '@tatame/nucleo/estado.js';
import { diasComRascunho, rascunhoDoTreino, rascunhoNovo } from '@tatame/regras/rascunho-treino.js';
import { Fragment, useReducer, useState, type ReactNode } from 'react';
import { useEstado } from '../base/estado';
import { maiuscula } from '../base/texto';
import { Tela } from '../casca/Tela';
import { Icone } from '../pecas/Icone';
import { Botao, cx, LinhaPlacar, Peca, Selo } from '../pecas/pecas';
import { LinksGuias } from './guias';
import { ladoPlacar, resumoPlacar } from './placar';
import { abrirTreino } from './treino';

const R: Record<string, Record<string, string>> = {
  tipo: { aula: 'Aula', rola: 'Rola', drill: 'Drill' }, kimono: { gi: 'com kimono', nogi: 'sem kimono' }, intensidade: { leve: 'leve', media: 'média', forte: 'forte' },
  tentou: { sim: 'tentou', nao: 'não tentou' }, funcionou: { sim: 'funcionou', parcial: 'funcionou em parte', nao: 'não funcionou' }, testou: { saiu: 'saiu', quase: 'quase', nao: 'não tentou' },
};
// O mês e o dia vistos continuam ao voltar para a tela.
let visto: { mes: string; dia: string } | null = null;

const Marca = ({ tom, icone, children }: { tom?: 'ok' | 'nao'; icone: string; children: ReactNode }) => <p className="mt-2 mb-0 flex gap-2"><Icone nome={icone} className={cx('mt-0.5 size-5', tom === 'ok' ? 'text-certo' : tom === 'nao' ? 'text-erro' : 'text-apoio')} grosso={3} /><span className="min-w-0">{children}</span></p>;

function Treino({ t, editar }: { t: any; editar: () => void }) {
  const p = t.placar, sem = p ? [...new Set<string>(p.sofri.map((x: any) => tecnica(x.tecnicaId)?.id).filter((id: string) => id && !E.defesasDe(id).length))] : [], rascunho = rascunhoDoTreino(t.id), nota: any = E.notaDoTreino(t.id);
  return (
    <article className="border-t border-costura py-4 first:border-0 first:pt-0"><div className="flex flex-wrap items-center gap-x-3 gap-y-1"><div className="flex-1"><strong className="text-lg">{t.tipos.map((x: string) => R.tipo[x] ?? x).join(' + ')}</strong><p className="apoio m-0">{[R.kimono[t.kimono], R.intensidade[t.intensidade], `${Number(t.duracaoMin) || 0} min`].filter(Boolean).join(' · ')}</p></div><Botao tom="leve" data-editar={t.id} onClick={editar}>{rascunho ? 'Continuar edição' : 'Editar'}</Botao></div>
      {rascunho && <p className="apoio">Há alterações não salvas neste aparelho.</p>}
      {t.tecnicaIds.some(tecnica) && <p className="mt-2 mb-0">{t.tecnicaIds.length > 1 ? 'Posições' : 'Posição'} do dia: {t.tecnicaIds.filter(tecnica).map((id: string, i: number) => <Fragment key={id}>{i > 0 && ', '}<a href={`#/tecnica/${id}`}>{tecnica(id).nome}</a></Fragment>)}</p>}
      {t.funcionouRola && <Marca tom="ok" icone="check">No rola: {t.funcionouRola}</Marca>}
      {p && <div className="mt-3 overflow-hidden rounded-[6px]"><div className="grid grid-cols-2 text-sm font-semibold"><div className="flex items-end justify-between bg-[var(--marca-treino)] px-3 py-2 text-white">Você<span className="digito text-4xl">{p.eu.length}</span></div><div className="flex items-end justify-between bg-[#FFC72E] px-3 py-2 text-[#0B1E46]">Parceiros<span className="digito text-4xl">{p.sofri.length}</span></div></div>
        <div className="bg-peca-2 px-3 py-2 text-[.9375rem]"><p className="m-0">Placar do rola: {resumoPlacar(p)}</p>{!!p.eu.length && <Marca tom="ok" icone="check">{ladoPlacar(p.eu, 'eu')}</Marca>}{!!p.sofri.length && <Marca tom="nao" icone="x">{ladoPlacar(p.sofri, 'sofri')}</Marca>}{sem.map((id) => <p key={id} className="apoio mt-2 mb-0">Defesa de {tecnica(id).nome}: {LinksGuias({ id }).length ? <LinksGuias id={id} /> : 'ainda não está na base'}.</p>)}</div></div>}
      {!E.contaNaSequencia(t) && <p className="apoio mt-2 mb-0">Registrado depois do dia: não conta na sequência de dias.</p>}
      {t.plano?.tecnicaId && <p className="mt-2 mb-0"><strong>Planejado e realizado:</strong> {tecnica(t.plano.tecnicaId)?.nome ?? 'técnica fora da base'}, {t.plano.testou ? R.testou[t.plano.testou] : [R.tentou[t.plano.tentou] ?? 'sem resposta', R.funcionou[t.plano.funcionou]].filter(Boolean).join(', ')}.</p>}
      {t.funcionou && <Marca tom="ok" icone="check">{t.funcionou}</Marca>}
      {(t.naoFuncionou || !!t.naoFuncionouIds?.length) && <Marca tom="nao" icone="x">{t.naoFuncionou} {(t.naoFuncionouIds ?? []).filter(tecnica).map((id: string) => <Selo key={id} className="mr-1">{tecnica(id).nome}</Selo>)}</Marca>}
      {t.duvidas && <Marca icone="pergunta">{t.duvidas}</Marca>}{nota && <Marca icone="caderno"><span className="nota-texto">{nota.texto}</span></Marca>}
      {t.dor === 'sim' && <Selo tom="obrigatoria" className="mt-3">Dor ou lesão{t.dorLocal && `: ${t.dorLocal}`}</Selo>}
    </article>
  );
}

export default function Calendario() {
  const estado: any = useEstado(), h = hoje(), [{ mes: primeiro, dia }, setVisto] = useState(() => visto ?? { mes: `${h.slice(0, 8)}01`, dia: h }), [, refazer] = useReducer((n: number) => n + 1, 0);
  visto = { mes: primeiro, dia };
  const inicio = deChave(primeiro), ano = inicio.getFullYear(), mes = inicio.getMonth(), antes = (inicio.getDay() + 6) % 7, noMes = new Date(ano, mes + 1, 0).getDate();
  const celulas = Array.from({ length: Math.ceil((antes + noMes) / 7) * 7 }, (_, i) => paraChave(new Date(ano, mes, 1 - antes + i, 12))), doMes = (c: string) => c.startsWith(primeiro.slice(0, 7));
  const treino = new Set(estado.treinos.map((t: any) => t.data)), mob = new Set(estado.mobilidade.sessoes.map((s: any) => s.data)), rascunhos = diasComRascunho(), estudo = new Set(celulas.filter((c) => E.analisesFeitasNoDia(c) > 0)); // inclui os anos já arquivados
  const girar = (n: number) => { const d = deChave(primeiro); d.setMonth(d.getMonth() + n); setVisto({ mes: `${paraChave(d).slice(0, 8)}01`, dia }); };
  // O treino pode ter mudado de dia: o calendário acompanha. Sem data, a folha fechou com rascunho.
  const depois = (data?: string) => { if (data) setVisto({ mes: `${data.slice(0, 8)}01`, dia: data }); else refazer(); };
  const treinos: any[] = E.treinosDoDia(dia), analises: any[] = E.analisesDoDia(dia), plano: any = E.plano(dia), futuro = dia > h, rascunho = futuro ? null : rascunhoNovo(dia), meta = E.metaAnalisesDoDia(dia), feitas = E.analisesFeitasNoDia(dia);
  return (
    <Tela><h2 className="titulo-tela">Calendário</h2>
      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(320px,1fr)] lg:items-start">
        <section aria-label="Mês" className="overflow-hidden rounded-peca"><div className="flex items-center justify-between bg-placa px-2 py-2 text-white [--foco:#FFC72E]"><button type="button" data-mes="-1" aria-label="Mês anterior" onClick={() => girar(-1)} className="grid size-12 cursor-pointer place-items-center rounded-controle hover:bg-white/15"><Icone nome="voltar" /></button><h3 aria-live="polite" className="m-0 text-xl">{maiuscula(nomeMes(mes))} de {ano}</h3><button type="button" data-mes="1" aria-label="Próximo mês" onClick={() => girar(1)} className="grid size-12 cursor-pointer place-items-center rounded-controle hover:bg-white/15"><Icone nome="seta" /></button></div>
          {/* O mês é um tatame visto de cima: dia que contou na sequência ganha a peça amarela. */}
          <div role="group" aria-label="Dias do mês" className="grid grid-cols-7 gap-[3px] bg-costura p-[3px]">{['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'].map((d) => <div key={d} aria-hidden="true" className="bg-peca-2 py-1 text-center text-xs font-semibold text-apoio">{d}</div>)}
            {celulas.map((c) => { const t = treino.has(c), s = estudo.has(c), m = mob.has(c), contou = c <= h && E.diaCumprido(c), r = rascunhos.has(c), dentro = doMes(c), aqui = c === dia; return (
              <button key={c} type="button" data-dia={c} aria-pressed={aqui} onClick={() => setVisto({ mes: primeiro, dia: c })} aria-label={`${dataLonga(c)}${t ? ', treino' : ''}${s ? ', estudo' : ''}${m ? ', mobilidade' : ''}${contou ? ', contou na sequência' : ''}${r ? ', treino não terminado' : ''}`}
                className={cx('relative flex min-h-[56px] cursor-pointer flex-col items-start justify-between p-1.5 text-left sm:min-h-[76px] sm:p-2', contou ? 'bg-sol text-sobre-sol [--marca-treino:#1440C4] [--marca-estudo:#CC1A26] [--marca-mobilidade:#12683A]' : dentro ? 'bg-peca text-tinta' : 'bg-peca-2 text-apoio', aqui && 'z-1 shadow-[inset_0_0_0_4px_var(--primaria-linha)]', c === h && 'font-extrabold')}>
                <span className={cx('digito pt-0.5 text-xl sm:text-2xl', c === h && 'rounded-[3px] bg-fita px-1.5 text-white')}>{Number(c.slice(8))}</span>
                <span aria-hidden="true" className="flex h-2 gap-[3px] sm:h-2.5">{t && <i className="aspect-square h-full rounded-[2px] bg-[var(--marca-treino)]" />}{s && <i className="aspect-square h-full rounded-full bg-[var(--marca-estudo)]" />}{m && <i className="aspect-square h-full rotate-45 bg-[var(--marca-mobilidade)]" />}{r && <i className="aspect-square h-full rounded-[2px] border-2 border-current" />}</span></button>); })}</div>
          <p className="m-0 flex flex-wrap gap-x-4 gap-y-1 bg-peca p-3 text-sm text-apoio [&_i]:inline-block [&_i]:size-2.5 [&>span]:inline-flex [&>span]:items-center [&>span]:gap-1.5"><span><i className="rounded-[2px] bg-sol outline outline-[var(--costura-sol)]" />Contou na sequência</span><span><i className="rounded-[2px] bg-[var(--marca-treino)]" />Treino</span><span><i className="rounded-full bg-[var(--marca-estudo)]" />Estudo</span><span><i className="rotate-45 bg-[var(--marca-mobilidade)]" />Mobilidade</span>{!!rascunhos.size && <span><i className="rounded-[2px] border-2 border-current" />Não terminado</span>}</p></section>
        <div className="grid gap-4" data-dia-detalhe>
          <Peca titulo={maiuscula(dataLonga(dia))}>
            {plano?.tecnicaId && <p>Plano: <strong>{tecnica(plano.tecnicaId)?.nome ?? 'técnica fora da base'}</strong></p>}
            {treinos.length ? treinos.map((t) => <Treino key={t.id} t={t} editar={() => abrirTreino(dia, E.obter().treinos.find((x: any) => x.id === t.id), depois)} />) : <p className="apoio">{futuro ? 'Este dia ainda não chegou.' : 'Nenhum treino registrado.'}</p>}
            {!!analises.length && <p className="apoio">Estudo: {feitas} de {meta} análises da meta{feitas >= meta && ', cumprida'}. {analises.filter((a) => a.aprovada).length} aprovadas.</p>}
            {(E.mobilidadeDoDia(dia) as any[]).map((s) => <p key={s.id} className="apoio">Mobilidade: nível {+s.nivel}, {+s.feitos}/{+s.total} exercícios, {+s.minutos} min.</p>)}
            {!futuro && <Botao tom="sol" largo alto data-novo onClick={() => abrirTreino(dia, null, depois)}>{rascunho ? 'Continuar treino não terminado' : <><Icone nome="mais" />Registrar treino</>}</Botao>}
          </Peca>
          <Peca fundo="placa" titulo={`Resumo de ${nomeMes(mes)}`}><div className="grid gap-1.5"><LinhaPlacar nome="Treinos" valor={estado.treinos.filter((t: any) => doMes(t.data)).length} /><LinhaPlacar nome="Dias de estudo" valor={celulas.filter((c) => doMes(c) && estudo.has(c)).length} /><LinhaPlacar nome="Mobilidade" valor={estado.mobilidade.sessoes.filter((s: any) => doMes(s.data)).length} /></div></Peca>
        </div></div></Tela>
  );
}
