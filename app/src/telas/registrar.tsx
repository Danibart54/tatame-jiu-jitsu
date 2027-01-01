// Registro de treino em cerca de 30 segundos: quase tudo por toques.
import { CUMPRIU, normalizarRegra, regra } from '@tatame/jogos/regra-do-dia.js';
import { base, guiasDefesa, tecnica } from '@tatame/nucleo/dados.js';
import { dataCurta, dataLonga, hoje } from '@tatame/nucleo/datas.js';
import * as E from '@tatame/nucleo/estado.js';
import { aoMudarSituacao } from '@tatame/nucleo/sincronizacao.js';
import { toast } from '@tatame/nucleo/ui.js';
import { MAX_TEXTO } from '@tatame/regras/caderno.js';
import { regraAceita } from '@tatame/regras/dia.js';
import { proximasMissoes, registrosMissoes } from '@tatame/regras/missoes.js';
import { apagarRascunho, escopoRascunho, guardarRascunho, novaChave, rascunhoDoTreino, rascunhoNovo } from '@tatame/regras/rascunho-treino.js';
import { EVENTOS_ROLA, FAIXAS, normalizarRolas, POSICOES_FINAL, sucessosDe } from '@tatame/regras/rolas.js';
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { abrirFolha, fecharFolha, pedirTecnica } from '../base/folha';
import { preencher } from '@tatame/regras/fala.js';
import { Dobra } from '../pecas/Dobra';
import { Icone } from '../pecas/Icone';
import { Botao, Chip, cx } from '../pecas/pecas';
import { mostrarBalanco } from './balanco';
import { EscolhaDeTecnicas } from './caderno';
import { ConteComoFoi } from './contar';
import { concluidas } from './missoes';
import { RESULTADOS, resumoPlacar } from './placar';

// Ao trocar de conta, a folha fecha antes que dados do perfil anterior possam ser vistos ou gravados pelo novo.
let escopoAtivo = escopoRascunho();
aoMudarSituacao(() => {
  const agora = escopoRascunho();
  if (escopoAtivo === agora) return;
  escopoAtivo = agora;
  const folha = document.getElementById('folha') as HTMLDialogElement;
  if (folha.open && folha.querySelector('[data-form-treino], [data-balanco-treino], [data-form-caderno]')) fecharFolha();
});

type Lado = 'eu' | 'sofri';
const LADOS: Record<Lado, string> = { eu: 'Eu consegui', sofri: 'Fizeram comigo' };
const OPCOES = {
  tipos: [['aula', 'Aula'], ['rola', 'Rola'], ['drill', 'Drill']], kimono: [['gi', 'Com kimono'], ['nogi', 'Sem kimono']], intensidade: [['leve', 'Leve'], ['media', 'Média'], ['forte', 'Forte']],
  duracaoMin: [['45', '45 min'], ['60', '1 h'], ['90', '1h30'], ['120', '2 h']], dor: [['nao', 'Sem dor'], ['sim', 'Com dor/lesão']], testou: [['saiu', 'Saiu'], ['quase', 'Quase'], ['nao', 'Não tentei']],
};
const nomesGuias = (id: string) => guiasDefesa(id).map((g: any) => g.nome).join(', ');
const quando = (iso: string) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
/** Treinos antigos (Tentei / Funcionou) aparecem na pergunta "Testou a técnica?". */
const testouDe = (p: any) => (!p ? '' : p.testou ? p.testou : p.tentou === 'nao' ? 'nao' : p.tentou === 'sim' ? (p.funcionou === 'sim' ? 'saiu' : p.funcionou ? 'quase' : '') : '');
const planoDoDia = (data: string) => { const id = (E.plano(data) as any)?.tecnicaId; return id ? { tecnicaId: id, testou: '', tentou: '', funcionou: '' } : null; };

const Grupo = ({ campo, legenda, dica, valor, escolher }: { campo: keyof typeof OPCOES; legenda: ReactNode; dica?: string; valor: string | string[]; escolher: (v: string) => void }) => (
  <fieldset><legend>{legenda}{dica && <span className="sutil font-normal"> {dica}</span>}</legend><div className="chips" data-campo={campo}>{OPCOES[campo].map(([v, r]) => <Chip key={v} data-valor={v} marcado={Array.isArray(valor) ? valor.includes(v) : String(valor) === v} onClick={() => escolher(v)}>{r}</Chip>)}</div></fieldset>
);

/** O placar da mesa: você de azul, ele de amarelo. Cada toque soma 1. */
function Placar({ p, mudar, somar }: { p: any; mudar: (p: any) => void; somar: (lado: Lado, resultado: string) => void }) {
  const golpes: any[] = useMemo(() => base.tecnicas.filter((t: any) => t.objetivo_tipo === 'finalizar').sort((a: any, b: any) => a.nome.localeCompare(b.nome, 'pt-BR')), []);
  const trocar = (lado: Lado, i: number, m: any) => mudar({ ...p, [lado]: p[lado].map((x: any, k: number) => (k === i ? { ...x, ...m } : x)) }), tirar = (lado: Lado, i: number) => mudar({ ...p, [lado]: p[lado].filter((_: any, k: number) => k !== i) });
  const defesa = (id?: string) => { const t = id && tecnica(id); if (!t) return null; const d: string[] = E.defesasDe(t.id); return <p className="mt-1 mb-0 text-sm">{d.length ? `Revisar amanhã: ${d.map((x) => tecnica(x).nome).join(', ')}` : nomesGuias(t.id) ? `Leia a defesa depois: ${nomesGuias(t.id)}` : 'Sem defesa vinculada. Peça orientação ao professor.'}</p>; };
  return <>
    <fieldset><legend>Onde o rola começou</legend><div className="chips">{Object.entries(E.INICIOS_ROLA).map(([v, r]: any) => <Chip key={v} data-inicio={v} marcado={p.inicio === v} onClick={() => mudar({ ...p, inicio: p.inicio === v ? '' : v })}>{r.charAt(0).toUpperCase() + r.slice(1)}</Chip>)}</div></fieldset>
    <div className="mt-4 grid overflow-hidden rounded-peca sm:grid-cols-2">{(['eu', 'sofri'] as Lado[]).map((lado) => (
      <fieldset key={lado} data-lado={lado} className={cx('!m-0 min-w-0 !p-3', lado === 'eu' ? 'bg-[#1440C4] text-white [--foco:#FFC72E]' : 'bg-[#FFC72E] text-[#0B1E46]')}><legend className="float-left flex w-full items-end justify-between font-bold">{LADOS[lado]}<span className="digito text-[3.5rem]">{p[lado].length}</span></legend>
        <div className="clear-both grid grid-cols-2 gap-1">{Object.entries(RESULTADOS).sort(([a], [b]) => Number(a === 'finalizacao') - Number(b === 'finalizacao')).map(([r, rot]) => { const n = p[lado].filter((x: any) => x.resultado === r).length; return <button key={r} type="button" data-somar={`${lado}:${r}`} onClick={() => somar(lado, r)} className={cx('flex min-h-12 cursor-pointer items-center justify-between gap-2 rounded-[4px] px-3 text-left text-[.9375rem] leading-tight font-semibold', lado === 'eu' ? 'bg-white/16 hover:bg-white/26' : 'bg-[#0B1E46]/10 hover:bg-[#0B1E46]/18', r === 'finalizacao' && 'col-span-2')}>{rot[lado]}{n ? <span className="digito pt-1 text-2xl">{n}</span> : <Icone nome="mais" className="size-4" grosso={3} />}</button>; })}</div>
        {!!p[lado].length && <ul className="mt-3 mb-0 grid list-none gap-2 p-0">{p[lado].map((x: any, i: number) => { const t = x.tecnicaId && tecnica(x.tecnicaId), final = x.resultado === 'finalizacao', rotulo = RESULTADOS[x.resultado][lado]; return (
          <li key={i} className={cx('rounded-[4px] p-2.5', lado === 'eu' ? 'bg-black/20' : 'bg-white/45')}><div className="flex items-center gap-2"><strong className="flex-1 text-sm">{rotulo}</strong>{!final && <button type="button" data-tec={`${lado}:${i}`} className="min-h-11 max-w-[62%] cursor-pointer text-left text-sm font-semibold underline underline-offset-4" onClick={async () => { const id = await pedirTecnica(lado === 'eu' ? 'Técnica que deu certo' : 'Técnica que fizeram com você'); if (id) trocar(lado, i, { tecnicaId: id }); }}>{t ? t.nome : 'Qual técnica?'}</button>}
            <button type="button" className="grid size-11 cursor-pointer place-items-center" data-rem={`${lado}:${i}`} aria-label={`Remover ${rotulo}`} onClick={() => tirar(lado, i)}><Icone nome="x" className="size-5" /></button></div>
            {final && <div className="grid gap-1.5"><select data-final={`${lado}:${i}`} aria-label={`Golpe, ${rotulo}`} value={x.tecnicaId ?? ''} onChange={(e) => trocar(lado, i, { tecnicaId: e.target.value })}><option value="">Qual golpe?</option>{(t && !golpes.includes(t) ? [t, ...golpes] : golpes).map((g) => <option key={g.id} value={g.id}>{g.nome} · {g.posicao_partida}</option>)}</select>
              <select data-posicao={`${lado}:${i}`} aria-label={`Posição, ${rotulo}`} value={x.posicao ?? ''} onChange={(e) => trocar(lado, i, { posicao: e.target.value })}><option value="">De qual posição?</option>{POSICOES_FINAL.map((v: string) => <option key={v}>{v}</option>)}</select></div>}
            {lado === 'sofri' && defesa(x.tecnicaId)}</li>); })}</ul>}</fieldset>))}</div>
    <p className="apoio mt-2 mb-0">A técnica é opcional. Em “Fizeram comigo”, ela põe a defesa nas missões e, se o quiz não estiver feito, nas revisões.</p></>;
}

const SUCESSO: Record<string, string> = { derrubar: 'queda', inverter: 'raspagem', passar: 'passagem', finalizar: 'finalizacao' };
export const tentativaInvalida = (r: any, placar: any) => (r?.tentativas ?? []).findIndex((x: any) => !Number.isSafeInteger(x.total) || x.total < Math.max(1, sucessosDe(placar, x.tecnicaId, x.resultado)));

/** Cada rola na ordem em que aconteceu, tentativas por técnica e dificuldades. */
function Rolas({ r, placar, mudar }: { r: any; placar: any; mudar: (r: any) => void }) {
  const [aberto, setAberto] = useState(''), catalogo: any[] = useMemo(() => [...base.tecnicas].sort((a: any, b: any) => a.nome.localeCompare(b.nome, 'pt-BR')), []), apelidos = useMemo(() => [...new Set(E.obter().treinos.flatMap((t: any) => (t.rolas?.detalhes ?? []).map((d: any) => d.apelido)).filter(Boolean))] as string[], []);
  const detalhe = (i: number, m: any) => mudar({ ...r, detalhes: r.detalhes.map((d: any, k: number) => (k === i ? { ...d, ...m } : d)) }), eventos = (i: number, f: (l: any[]) => any[]) => detalhe(i, { eventos: f([...r.detalhes[i].eventos]) });
  const alternar = (p: string) => mudar({ ...r, dificuldades: r.dificuldades.includes(p) ? r.dificuldades.filter((x: string) => x !== p) : [...r.dificuldades, p] });
  return <>
    <p className="apoio">Adicione cada rola na ordem em que aconteceu. Faixa e apelido são opcionais: use um apelido, sem nome real. Este detalhe não soma no placar acima.</p>
    <datalist id="apelidos-rola">{apelidos.map((a) => <option key={a} value={a} />)}</datalist>
    {r.faixas.map((faixa: string, i: number) => { const d = r.detalhes[i]; return (
      <div key={i} className="mb-3 rounded-peca bg-peca p-3"><div className="flex items-center gap-2"><strong className="flex-1">Rola {i + 1}</strong><button type="button" className="icone-botao" data-tirar-rola={i} aria-label={`Excluir rola ${i + 1}`} onClick={() => { if ((d.apelido || d.eventos.length) && !confirm('Excluir este rola com o apelido e a sequência?')) return; setAberto(''); mudar({ ...r, faixas: r.faixas.filter((_: any, k: number) => k !== i), detalhes: r.detalhes.filter((_: any, k: number) => k !== i) }); }}><Icone nome="x" className="size-5" /></button></div>
        <div className="grid grid-cols-2 gap-2"><label className="text-sm">Faixa<select data-faixa-rola={i} value={faixa} onChange={(e) => mudar({ ...r, faixas: r.faixas.map((f: string, k: number) => (k === i ? e.target.value : f)) })}><option value="">Não informar</option>{Object.entries(FAIXAS).map(([id, nome]) => <option key={id} value={id}>{nome as string}</option>)}</select></label><label className="text-sm">Apelido<input type="text" data-apelido={i} autoComplete="off" maxLength={32} placeholder="Opcional" list="apelidos-rola" value={d.apelido} onChange={(e) => detalhe(i, { apelido: e.target.value })} /></label></div>
        {!!d.eventos.length && <ol aria-label={`Sequência do rola ${i + 1}`} className="mt-2 mb-0 list-none p-0">{d.eventos.map((e: any, j: number) => { const chave = `${i}:${j}`, usar = ['finalizacao', 'finalizacao_sofrida'].includes(e.tipo) ? catalogo.filter((t) => t.objetivo_tipo === 'finalizar') : catalogo, trocar = (k: number) => { eventos(i, (l) => { [l[k], l[j]] = [l[j], l[k]]; return l; }); setAberto(`${i}:${k}`); }, campo = (m: any) => eventos(i, (l) => { l[j] = Object.fromEntries(Object.entries({ ...l[j], ...m }).filter(([, v]) => v)); return l; }); return (
          <li key={j}><button type="button" className="evento-rola" data-evento={chave} aria-expanded={aberto === chave} onClick={() => setAberto(aberto === chave ? '' : chave)}><span>{j + 1}</span><span>{(EVENTOS_ROLA as any)[e.tipo]}<small>{[e.tecnicaId && (tecnica(e.tecnicaId)?.nome ?? e.tecnicaId), e.posicao].filter(Boolean).join(' · ')}</small></span><Icone nome="seta" className="icone" /></button>
            {aberto === chave && <div className="edicao-evento"><label>Acontecimento<select value={e.tipo} onChange={(x) => eventos(i, (l) => { l[j] = { tipo: x.target.value }; return l; })}>{Object.entries(EVENTOS_ROLA).map(([v, nome]) => <option key={v} value={v}>{nome as string}</option>)}</select></label>
              <label>Técnica<select value={e.tecnicaId ?? ''} onChange={(x) => campo({ tecnicaId: x.target.value })}><option value="">Sem técnica informada</option>{usar.map((t) => <option key={t.id} value={t.id}>{t.nome} · {t.posicao_partida}</option>)}</select></label>
              <label>Posição<select value={e.posicao ?? ''} onChange={(x) => campo({ posicao: x.target.value })}><option value="">Sem posição informada</option>{POSICOES_FINAL.map((p: string) => <option key={p}>{p}</option>)}</select></label>
              <div className="flex flex-wrap gap-2"><Chip aria-label="Mover para antes" disabled={!j} onClick={() => trocar(j - 1)}>Antes</Chip><Chip aria-label="Mover para depois" disabled={j + 1 >= d.eventos.length} onClick={() => trocar(j + 1)}>Depois</Chip><Chip onClick={() => { setAberto(''); eventos(i, (l) => l.filter((_, k) => k !== j)); }}>Excluir</Chip><Botao onClick={() => setAberto('')}>Pronto</Botao></div></div>}</li>); })}</ol>}
        <select data-adicionar-evento={i} aria-label={`Adicionar acontecimento ao rola ${i + 1}`} value="" className="mt-2" onChange={(e) => { const tipo = e.target.value; if (!tipo) return; setAberto(`${i}:${d.eventos.length}`); eventos(i, (l) => [...l, { tipo }]); }}><option value="">+ Próximo acontecimento</option>{Object.entries(EVENTOS_ROLA).map(([v, nome]) => <option key={v} value={v}>{nome as string}</option>)}</select></div>); })}
    <Botao tom="leve" largo data-novo-rola onClick={() => { setAberto(''); mudar({ ...r, faixas: [...r.faixas, ''], detalhes: [...r.detalhes, { apelido: '', eventos: [] }] }); }}><Icone nome="mais" />Adicionar rola</Botao>
    <label className="campo" htmlFor="tentativa-golpe">Tentativas por técnica</label><p className="apoio">Inclua os acertos no total e marque cada sucesso no placar com a mesma técnica. Sem acertos no placar, a taxa será zero.</p>
    <select id="tentativa-golpe" value="" onChange={(e) => { const id = e.target.value; if (!id) return; const resultado = SUCESSO[tecnica(id)?.objetivo_tipo]; mudar({ ...r, tentativas: [...r.tentativas, { tecnicaId: id, resultado, total: Math.max(1, sucessosDe(placar, id, resultado)) }] }); }}><option value="">Adicionar técnica…</option>{catalogo.filter((t) => SUCESSO[t.objetivo_tipo] && !r.tentativas.some((x: any) => x.tecnicaId === t.id)).map((t) => <option key={t.id} value={t.id}>{t.nome} · {t.posicao_partida}</option>)}</select>
    {r.tentativas.map((x: any, i: number) => { const nome = tecnica(x.tecnicaId)?.nome ?? x.tecnicaId; return <div key={x.tecnicaId} className="mt-2 flex items-center gap-2"><label htmlFor={`tentativa-${i}`} className="flex-1">{nome}</label><input type="number" inputMode="numeric" min={1} step={1} id={`tentativa-${i}`} aria-label={`Total de tentativas de ${nome}`} className="!w-20" value={Number.isFinite(x.total) ? x.total : ''} onChange={(e) => mudar({ ...r, tentativas: r.tentativas.map((y: any, k: number) => (k === i ? { ...y, total: e.target.valueAsNumber } : y)) })} /><button type="button" className="icone-botao" aria-label={`Remover tentativas de ${nome}`} onClick={() => mudar({ ...r, tentativas: r.tentativas.filter((_: any, k: number) => k !== i) })}><Icone nome="x" className="size-5" /></button></div>; })}
    <fieldset><legend>Onde tive dificuldade</legend><div className="chips">{POSICOES_FINAL.map((p: string) => <Chip key={p} marcado={r.dificuldades.includes(p)} onClick={() => alternar(p)}>{p}</Chip>)}</div></fieldset></>;
}

function Missoes({ dados, mudar }: { dados: any; mudar: (m: any[] | undefined) => void }) {
  const [metas, setMetas] = useState<any[]>(() => { const salvas = registrosMissoes(dados.missoes), estado: any = E.obter(); return salvas.length ? salvas : proximasMissoes({ ...estado, treinos: estado.treinos.filter((t: any) => !dados.id || t.id !== dados.id) }, base.tecnicas, dados.data); });
  const registrar = (i: number, vezes: number) => { const novas = metas.map((m, k) => (k === i ? { ...m, feito: m.feito === vezes ? null : vezes } : m)); setMetas(novas); mudar(novas.some((m) => m.feito !== null) ? novas : undefined); };
  return <Dobra aberta={!!dados.missoes} titulo="Missões do treino" resumo={<span data-total-missoes>{concluidas(metas)}/{metas.length}</span>}><p className="apoio">Marque quantas vezes praticou. Deixe em branco se preferir pular.</p>{metas.map((m, i) => <div key={m.id ?? i} className="border-t border-costura py-3"><p className="mb-2 font-semibold">{m.meta}× {m.texto}</p><div className="chips" role="group" aria-label={`Repetições de ${m.texto}`}>{Array.from({ length: m.meta + 1 }, (_, k) => <Chip key={k} marcado={m.feito === k} onClick={() => registrar(i, k)}>{k ? `${k}×` : 'Não tentei'}</Chip>)}</div></div>)}</Dobra>;
}

type Sessao = { escopo: string; chave: string; base: string | null; editadoEm: any; retomadoEm: string | null; mudouFora: boolean };
type Fim = { encerrado: boolean; temRascunho: boolean };

function Formulario({ inicial, existente, sessao, fim, aoSalvar, recomecar }: { inicial: any; existente: any; sessao: Sessao; fim: Fim; aoSalvar?: (d?: string) => void; recomecar: () => void }) {
  const [d, setD] = useState<any>(inicial), [guardado, setGuardado] = useState(''), edicao = !!existente, rola = d.tipos.includes('rola'), form = useRef<HTMLFormElement>(null), r = regra(d.regra?.id);
  const mudar = (m: any) => setD((x: any) => ({ ...x, ...m })), texto = (campo: string) => ({ value: d[campo] ?? '', onChange: (e: any) => mudar({ [campo]: e.target.value }) });
  // Cada mudança fica num rascunho deste aparelho: fechar sem querer não perde nada. `base` é o formulário como abriu.
  useEffect(() => {
    if (fim.encerrado || sessao.escopo !== escopoRascunho()) return;
    const agora = JSON.stringify(d);
    sessao.base ??= agora;
    const mudou = agora !== sessao.base;
    if (mudou) fim.temRascunho = !!guardarRascunho(sessao.chave, { dados: JSON.parse(agora), base: sessao.base, editadoEm: sessao.editadoEm, em: new Date().toISOString() });
    else { fim.temRascunho = false; apagarRascunho(sessao.chave); }
    setGuardado(!mudou ? '' : fim.temRascunho ? 'Guardado neste aparelho. Toque em Salvar treino para registrar.' : 'Não deu para guardar o rascunho neste aparelho. Salve antes de sair.');
  }, [d]);
  const trocarDia = (novo: string, valido: boolean) => {
    if (!valido || !novo || novo === d.data) return; // vazio, futuro ou ano pela metade: o Salvar avisa
    const m: any = { data: novo };
    // Treino novo segue o plano do dia certo, se a pergunta ainda não foi respondida.
    if (!edicao && !d.plano?.testou) { const antigo = d.plano?.tecnicaId; m.plano = planoDoDia(novo); m.tecnicaIds = [...new Set([m.plano?.tecnicaId, ...d.tecnicaIds.filter((id: string) => id !== antigo)].filter(Boolean))]; }
    if (!normalizarRegra(d.regra)) m.regra = regraAceita(novo); // a regra é do dia: muda junto, se ainda não foi respondida
    mudar(m);
  };
  const tipo = (v: string) => {
    const tem = d.tipos.includes(v);
    if (tem && d.tipos.length === 1) return; // pelo menos um tipo
    if (tem && v === 'rola' && (E.normalizarPlacar(d.placar) || normalizarRolas(d.rolas)) && !confirm('Salvar sem rola vai remover o placar, as finalizações e os detalhes dos rolas deste treino. Continuar?')) return;
    mudar({ tipos: tem ? d.tipos.filter((x: string) => x !== v) : [...d.tipos, v] });
  };
  const salvar = (e: FormEvent) => {
    e.preventDefault();
    if (sessao.escopo !== escopoRascunho()) return;
    const dados: any = structuredClone(d), tentativa = rola ? tentativaInvalida(dados.rolas, dados.placar) : -1;
    if (tentativa >= 0) { (form.current!.querySelector('[data-rolas]') as HTMLDetailsElement).open = true; form.current!.querySelector<HTMLElement>(`#tentativa-${tentativa}`)?.focus(); toast('Informe pelo menos uma tentativa e inclua todos os acertos que registrou com essa técnica.'); return; }
    for (const k of ['dorLocal', 'funcionou', 'funcionouRola', 'naoFuncionou', 'duvidas', 'caderno']) dados[k] = String(dados[k] ?? '').trim();
    if (!rola) dados.funcionouRola = '';
    const por = (k: string, v: any) => { if (v) dados[k] = v; else delete dados[k]; };
    const placar: any = rola ? E.normalizarPlacar(dados.placar) : null;
    por('rolas', rola ? normalizarRolas(dados.rolas) : null); por('placar', placar); por('regra', normalizarRegra(dados.regra));
    const anterior: any = edicao ? E.obter().treinos.find((x: any) => x.id === dados.id) : null;
    if (!edicao) delete dados.id;
    // Técnicas de "Fizeram comigo" que entraram agora: o aviso fala da defesa delas.
    const antes = (anterior?.placar?.sofri ?? []).map((x: any) => x.tecnicaId), novas = (placar?.sofri ?? []).map((x: any) => x.tecnicaId).filter((id: string) => id && tecnica(id)).filter((id: string) => { const k = antes.indexOf(id); if (k >= 0) antes.splice(k, 1); return k < 0; });
    fim.encerrado = true;
    const { caderno, corpo, ...treino } = dados, registrado: any = E.salvarTreino(treino);
    if (corpo) E.marcarDiaAlem(dados.data, corpo);
    E.anotarTreino(registrado, caderno, anterior?.tecnicaIds ?? []);
    apagarRascunho(sessao.chave);
    fecharFolha();
    const com = novas.filter((id: string) => E.defesasDe(id).length), sem = [...new Set<string>(novas)].filter((id) => !E.defesasDe(id).length), guia = [...new Set(sem.map(nomesGuias).filter(Boolean))], nada = sem.filter((id) => !nomesGuias(id));
    toast([dados.data === (anterior?.data ?? inicial.data) ? 'Treino salvo.' : `Treino salvo em ${dataCurta(dados.data)}.`,
      dados.naoFuncionouIds.length || dados.plano?.funcionou === 'nao' ? 'O que não funcionou entrou nas missões.' : dados.plano?.testou === 'quase' && 'Repita a técnica no próximo treino.',
      com.length && `Treine a defesa: ${[...new Set(com.flatMap(E.defesasDe as any))].map((x: any) => tecnica(x).nome).join(', ')}.`, guia.length && `Leia em Guias: ${guia.join(', ')}.`, nada.length && `Sem defesa na base para ${nada.map((x) => tecnica(x).nome).join(', ')}: pergunte ao professor.`].filter(Boolean).join(' '));
    aoSalvar?.(dados.data);
    if (!edicao && sessao.escopo === escopoRascunho()) mostrarBalanco(registrado);
  };
  return (
    <form ref={form} data-form data-form-treino onSubmit={salvar}>
      {sessao.retomadoEm && <div className="aviso-ajustes rascunho-treino"><p className="m-0">Continuando de onde você parou ({quando(sessao.retomadoEm)}).{sessao.mudouFora && <> <strong>Este treino mudou depois disso, em outro aparelho.</strong> Salvar aqui substitui aquela versão.</>}</p><Botao tom="leve" data-descartar onClick={() => { if (sessao.escopo !== escopoRascunho() || !confirm(edicao ? 'Descartar as alterações não salvas deste treino?' : 'Apagar este rascunho e começar do zero?')) return; fim.encerrado = true; apagarRascunho(sessao.chave); recomecar(); }}>{edicao ? 'Descartar alterações' : 'Começar do zero'}</Botao></div>}
      {!edicao && <ConteComoFoi usar={(lido) => { setD((x: any) => { const novo: any = preencher(x, lido as any), sobra = lido.sobras.join('. '); return sobra ? { ...novo, tipos: novo.tipos.includes('rola') ? novo.tipos : [...novo.tipos, 'rola'], funcionouRola: [novo.funcionouRola, sobra].filter(Boolean).join('. ').slice(0, 160) } : novo; }); toast('Pronto. Confira abaixo e toque em Salvar treino.'); requestAnimationFrame(() => form.current?.querySelector('[data-placar]')?.scrollIntoView({ block: 'start' })); }} />}
      <label className="campo !mt-0" htmlFor="dia-treino">Dia do treino</label><input id="dia-treino" type="date" required min="2000-01-01" max={hoje()} defaultValue={d.data} aria-describedby="dia-por-extenso" onChange={(e) => trocarDia(e.target.value, e.target.validity.valid)} /><p className="apoio" id="dia-por-extenso">{dataLonga(d.data)}</p>
      <fieldset><legend>Posições do dia <span className="sutil font-normal">(uma ou mais)</span></legend><EscolhaDeTecnicas ids={d.tecnicaIds} aoMudar={(tecnicaIds) => mudar({ tecnicaIds })} titulo="Posição do dia" vazio="Escolher da base" mais="Outra posição" /></fieldset>
      <Grupo campo="tipos" legenda="Tipo de treino" dica="(marque todos que teve)" valor={d.tipos} escolher={tipo} />
      <Grupo campo="kimono" legenda="Kimono" valor={d.kimono} escolher={(v) => mudar({ kimono: v })} /><Grupo campo="intensidade" legenda="Intensidade" valor={d.intensidade} escolher={(v) => mudar({ intensidade: v })} /><Grupo campo="duracaoMin" legenda="Duração" valor={d.duracaoMin} escolher={(v) => mudar({ duracaoMin: v })} /><Grupo campo="dor" legenda="Dor ou lesão?" valor={d.dor} escolher={(v) => mudar({ dor: v })} />
      {d.dor === 'sim' && <><label className="campo" htmlFor="dor-local">Onde?</label><input id="dor-local" type="text" maxLength={60} placeholder="Ex.: joelho direito" {...texto('dorLocal')} /></>}
      <label className="campo" htmlFor="caderno-treino">O que o professor ensinou <span className="sutil font-normal">(caderno da aula)</span></label><textarea id="caderno-treino" rows={3} maxLength={MAX_TEXTO} placeholder="Aparece quando você revisar as posições do dia" {...texto('caderno')} />
      {d.plano && <section className="mt-4 rounded-peca bg-peca p-4"><h3>Planejado e realizado</h3><Grupo campo="testou" legenda={`Testou ${tecnica(d.plano.tecnicaId)?.nome ?? 'a técnica'}?`} valor={d.plano.testou} escolher={(v) => mudar({ plano: { ...d.plano, testou: v, ...(E.TESTOU as any)[v] } })} /><p className="apoio mt-2 mb-0">“Quase” traz o quiz de volta amanhã, se ele não estiver nos 30 dias de descanso. “Saiu” fica registrado.</p></section>}
      {r && <section className="mt-4 rounded-peca bg-peca p-4"><h3>Regra do dia</h3><p>{r.texto}</p><fieldset><legend>Cumpriu?</legend><div className="chips">{Object.entries(CUMPRIU).map(([v, nome]) => <Chip key={v} data-cumpriu={v} marcado={d.regra.cumpriu === v} onClick={() => mudar({ regra: { ...d.regra, cumpriu: v } })}>{nome as string}</Chip>)}</div></fieldset>
        <label className="campo" htmlFor="descobriu">O que você descobriu?</label><input id="descobriu" type="text" maxLength={200} placeholder="Ex.: só raspo quando puxo a manga antes" value={d.regra.descobriu} onChange={(e) => mudar({ regra: { ...d.regra, descobriu: e.target.value } })} /></section>}
      <div className="mt-4 grid gap-1"><div className="rounded-peca bg-peca px-4"><Missoes dados={d} mudar={(missoes) => setD(({ missoes: _, ...x }: any) => (missoes ? { ...x, missoes } : x))} /></div>
        {rola && <><section className="rounded-peca bg-peca p-4" data-placar><h3>Placar do rola</h3><p className="apoio m-0">{resumoPlacar(d.placar) || 'Opcional. Toque para somar.'}</p><Placar p={d.placar} mudar={(placar) => mudar({ placar })} somar={(lado, resultado) => setD((x: any) => ({ ...x, placar: { ...x.placar, [lado]: [...x.placar[lado], { resultado }] } }))} /></section>
          <details className="rounded-peca bg-peca-2 px-4" data-rolas><summary className="font-bold"><span className="flex-1">Rolas e tentativas</span><span className="apoio">{d.rolas.faixas.length || 'opcional'}</span></summary><div className="pb-4"><Rolas r={d.rolas} placar={d.placar} mudar={(rolas) => mudar({ rolas })} /></div></details></>}</div>
      {rola && <><label className="campo" htmlFor="funcionou-rola">O que funcionou no rola</label><input id="funcionou-rola" type="text" maxLength={160} placeholder="Ex.: raspagem de gancho, passei 2 vezes no toreando" {...texto('funcionouRola')} /></>}
      <label className="campo" htmlFor="funcionou">{rola ? 'O que funcionou na aula' : 'O que funcionou'}</label><input id="funcionou" type="text" maxLength={140} {...texto('funcionou')} />
      <label className="campo" htmlFor="nao-funcionou">O que não funcionou</label><input id="nao-funcionou" type="text" maxLength={140} {...texto('naoFuncionou')} /><div className="mt-2"><EscolhaDeTecnicas ids={d.naoFuncionouIds} aoMudar={(naoFuncionouIds) => mudar({ naoFuncionouIds })} titulo="O que não funcionou" vazio="Marcar técnica que não funcionou" mais="Marcar outra" /></div><p className="apoio mt-2 mb-0">Técnicas marcadas aqui entram nas missões. O quiz delas só volta depois dos 30 dias de descanso.</p>
      <label className="campo" htmlFor="duvidas">Dúvidas</label><input id="duvidas" type="text" maxLength={140} {...texto('duvidas')} />
      <div className="sticky bottom-0 mt-5 -mb-4 flex justify-between gap-2 bg-fundo py-3">{edicao && <Botao tom="perigo" data-excluir onClick={() => { if (sessao.escopo !== escopoRascunho() || !confirm('Excluir este treino?')) return; fim.encerrado = true; apagarRascunho(sessao.chave); E.excluirTreino(d.id); fecharFolha(); toast('Treino excluído.'); aoSalvar?.(); }}>Excluir</Botao>}<Botao type="submit" tom="sol" alto className="flex-1">Salvar treino</Botao></div>
      <p className="apoio mt-3 mb-0" data-guardado role="status">{guardado}</p>
    </form>
  );
}

/** Abre o formulário, novo ou de edição. aoSalvar(data) recebe o dia do treino salvo. */
export function abrirRegistro(data: string, existente: any, aoSalvar?: (d?: string) => void, opcoes: { tecnicaId?: string } = {}) {
  const plano = planoDoDia(data), salvo: any = existente ? rascunhoDoTreino(existente.id) : rascunhoNovo(data);
  const t: any = existente ? E.normalizarTreino(existente) : {
    data, tecnicaIds: [...new Set([plano?.tecnicaId, opcoes.tecnicaId].filter(Boolean))], tipos: ['aula', 'rola'], // quase sempre tem aula e rola
    kimono: E.obter().config.foco === 'nogi' ? 'nogi' : 'gi', intensidade: 'media', duracaoMin: '60', dor: 'nao', dorLocal: '', funcionou: '', funcionouRola: '', naoFuncionou: '', naoFuncionouIds: [], duvidas: '', plano,
  };
  t.caderno ??= existente ? (E.notaDoTreino(existente.id) as any)?.texto ?? '' : '';
  if (t.plano) t.plano = { ...t.plano, testou: testouDe(t.plano) };
  const dados: any = structuredClone(salvo?.dados ?? t);
  dados.placar ??= { inicio: '', eu: [], sofri: [] };
  dados.regra ??= regraAceita(dados.data);
  dados.rolas ??= { faixas: [], dificuldades: [], tentativas: [] };
  dados.rolas.detalhes ??= dados.rolas.faixas.map(() => ({ apelido: '', eventos: [] }));
  if (salvo && opcoes.tecnicaId && !dados.tecnicaIds.includes(opcoes.tecnicaId)) dados.tecnicaIds.push(opcoes.tecnicaId);
  const sessao: Sessao = { escopo: escopoRascunho(), chave: salvo?.chave ?? (existente ? existente.id : novaChave()), base: salvo?.base ?? null, editadoEm: salvo ? salvo.editadoEm : existente?.editadoEm ?? null, retomadoEm: salvo?.em ?? null, mudouFora: !!salvo && !!existente && (existente.editadoEm ?? null) !== salvo.editadoEm };
  const fim: Fim = { encerrado: false, temRascunho: false }, rota = location.hash;
  abrirFolha(existente ? 'Editar treino' : 'Registrar treino', <Formulario inicial={dados} existente={existente} sessao={sessao} fim={fim} aoSalvar={aoSalvar} recomecar={() => abrirRegistro(data, existente ? E.obter().treinos.find((x: any) => x.id === dados.id) : null, aoSalvar)} />, () => {
    if (fim.encerrado || sessao.escopo !== escopoRascunho()) return;
    if (fim.temRascunho) toast('Rascunho guardado. Abra este dia para continuar.');
    if (location.hash === rota) aoSalvar?.();
  });
}
