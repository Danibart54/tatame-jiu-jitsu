import { leituraJogo } from '@tatame/regras/leitura.js';
import { base, tecnica } from '@tatame/nucleo/dados.js';
import { agendaProfessor } from '@tatame/regras/semana.js';
import { useEstado } from '../base/estado';
import { dataCurta, hoje } from '@tatame/nucleo/datas.js';
import * as E from '@tatame/nucleo/estado.js';
import * as IA from '@tatame/nucleo/professor-ia.js';
import { usuarioAtual } from '@tatame/nucleo/sincronizacao.js';
import { montarPedido } from '@tatame/regras/professor-ia.js';
import { sugestoesComFoco } from '@tatame/regras/foco.js';
import { responderProfessor } from '@tatame/regras/professor-particular.js';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { pegarRecado } from '../base/rota';
import { Tela } from '../casca/Tela';
import { Dobra } from '../pecas/Dobra';
import { Icone } from '../pecas/Icone';
import { Atalho, Botao, Cabeca, Chip, Modalidade, Peca, Selo } from '../pecas/pecas';
import type { Props } from './indice';

const EXEMPLOS = ['O que treinar hoje?', 'Quais são minhas lacunas?', 'O que estudar para o exame?', 'Estou tomando muito single leg', 'Sempre tomo americana nos 100 kg', 'Como passar a guarda?'];
const ETIQUETAS: Record<string, string> = { plano: 'Plano do dia', defesa: 'Defesa', orientacao: 'Converse no treino', guia: 'Defesa em guia', dificuldade: 'Dificuldade no treino', quiz: 'Reforço do quiz', lacuna: 'Defesa para estudar', revisao: 'Revisão', aplicacao: 'Levar ao tatame' };
type Troca = { pergunta: string; r: any; ia?: 'pensando' | { r?: any; erro?: string } };

const Resposta = ({ r }: { r: any }) => (
  <article className="prof-resposta mr-6 rounded-peca rounded-tl-none bg-peca p-4"><p>{r.texto}</p>{r.amostra && <p className="rounded-controle bg-sol-suave p-2 text-[.9375rem]">{r.amostra}</p>}
    {!!r.passos?.length && <ol>{r.passos.map((p: string) => <li key={p}>{p}</li>)}</ol>}{r.seguranca && <p className="apoio">{r.seguranca}</p>}{r.registro && <a href="#/hoje">Registrar treino do dia</a>}
    {r.guia && <a className="prof-ficha" href={`#/guia/${r.guia.id}`}>{r.guia.nome}<Icone nome="seta" className="size-5" /></a>}{(r.fontes ?? []).map((t: any) => <a key={t.id} className="prof-ficha" href={`#/tecnica/${t.id}`}><span>{t.nome}</span><Modalidade t={t} /></a>)}</article>
);

const RespostaIA = ({ ia }: { ia: NonNullable<Troca['ia']> }) => (
  ia === 'pensando' ? <p className="apoio m-0 mr-6 rounded-peca bg-peca p-4" data-ia="pensando">A IA está lendo as fichas e os seus números…</p>
    : ia.erro ? <p className="apoio m-0 mr-6" data-ia="erro">{ia.erro}</p>
      : <article className="prof-resposta mr-6 rounded-peca border-l-4 border-l-[var(--primaria-linha)] bg-peca p-4" data-ia="pronta"><p className="mb-1 text-sm font-semibold text-apoio">Com IA, a partir das fichas e dos seus últimos 30 dias</p><p>{ia.r.texto}</p>{ia.r.acao && <p><strong>No próximo treino:</strong> {ia.r.acao}</p>}<p className="apoio">{ia.r.seguranca}</p>
        {ia.r.fontes.map((t: any) => <a key={t.id} className="prof-ficha" href={`#/tecnica/${t.id}`}><span>{t.nome}</span><Modalidade t={t} /></a>)}<p className="apoio mb-0">A IA pode errar. Na dúvida, vale a ficha e o seu professor.</p></article>
);

function Leitura() {
  const { atual, anterior, treinos, alertas, combo } = leituraJogo(useEstado(), base.tecnicas, hoje());
  if (!atual.sessoes && !alertas.length && !combo) return null;
  return <Peca titulo="Seu jogo no treino">
    <p><strong>{atual.nome}</strong> · {atual.sessoes} treinos com ações em 90 dias. {atual.sessoes < 3 ? 'Em formação' : atual.sessoes < 8 ? 'Preliminar' : 'Recorrente'}.</p>
    {atual.sessoes >= 3 && anterior.sessoes >= 3 && <p className="apoio">Nos 90 dias anteriores, o perfil era {anterior.nome} ({anterior.sessoes} treinos).</p>}
    {alertas.map(({ataque,n,defesa}:any)=><div key={ataque.id} className="my-3">
      <strong>{ataque.nome}</strong>
      <p>Você sofreu essa finalização em {n[1]} de {treinos[1]} treinos nos últimos 30 dias. {treinos[0] ? 'Nos 30 anteriores, em '+n[0]+' de '+treinos[0]+'.' : 'Sem treinos no período anterior.'}</p>
      {defesa ? <a href={'#/tecnica/'+defesa.id}>Praticar {defesa.nome}</a> : <a href={'#/tecnica/'+ataque.id}>Rever a entrada do ataque</a>}
      <p className="apoio">No próximo treino, registre se conseguiu defender.</p>
    </div>)}
    {combo && <div className="mt-3"><strong>Sequência para testar</strong>
      <p>A primeira técnica apareceu a seu favor em {combo.n} treino(s) nos últimos 30 dias.</p>
      <ol className="list-decimal pl-5">{combo.passos.map((t:any,i:number)=><li key={t.id}>
        {i===1 && combo.reacao && <p>{combo.reacao}</p>}<a href={'#/tecnica/'+t.id}>{t.nome}</a></li>)}</ol>
      <a href={'#/arvore/'+combo.passos.map((t:any)=>t.id).join('~')}>Explorar sequência</a>
    </div>}
  </Peca>;
}

function AgendaProfessor() {
  const estado = useEstado(), dia = hoje();
  const [aceitas, marcar] = useState<Record<string, string>>({});
  const itens = agendaProfessor(estado, base.tecnicas, dia);
  const salvas = Object.entries(aceitas).filter(([d,id]) => E.plano(d)?.tecnicaId === id);
  return <Peca titulo="Seu plano de 7 dias">
    <p className="apoio">Escolha o que levar ao treino. Mantive o que você já agendou.</p>
    <ul className="lista" data-agenda-professor>
      {salvas.map(([d,id]) => <li key={d} className="py-2">
        <strong>{dataCurta(d)} · {tecnica(id)?.nome}</strong>
        <Botao tom="texto" onClick={() => {
          if (E.plano(d)?.tecnicaId === id) E.definirPlano(d, { tecnicaId: null });
          marcar(atual => { const copia = { ...atual }; delete copia[d]; return copia; });
        }}>Desfazer</Botao>
      </li>)}
      {itens.map((x:any) => <li key={x.data} className="py-3">
        <a href={'#/tecnica/'+x.id} className="font-bold">{x.data===dia?'Hoje':dataCurta(x.data)} · {x.nome}</a>
        <p className="apoio">{x.motivo}</p>
        <Botao tom="contorno" data-agendar={x.data} onClick={() => {
          if (x.data < hoje() || E.plano(x.data)?.tecnicaId) return;
          E.definirPlano(x.data, { tecnicaId: x.id });
          marcar(atual => ({ ...atual, [x.data]: x.id }));
        }}>Incluir no plano</Botao>
      </li>)}
    </ul>
    {!itens.length && !salvas.length && <p>Sem sugestões para os dias disponíveis. Registre suas dificuldades no próximo treino.</p>}
  </Peca>;
}

export default function Professor({ param }: Props) {
  const [{ sugestoes, lacunas }] = useState<any>(() => sugestoesComFoco(E.obter(), base.tecnicas, hoje())), [indice, setIndice] = useState(0), [conversa, setConversa] = useState<Troca[]>([]), [texto, setTexto] = useState(''), contexto = useRef<any>(undefined), fim = useRef<HTMLDivElement>(null), campo = useRef<HTMLInputElement>(null), [comIA, setComIA] = useState(() => IA.existe() && IA.ligada());
  const perguntar = (valor: string) => {
    const pergunta = valor.trim().slice(0, 240);
    if (!pergunta) { campo.current!.focus(); return; }
    const r: any = responderProfessor(pergunta, E.obter(), contexto.current);
    contexto.current = r.contexto;
    // A resposta das fichas aparece na hora; a da IA chega depois e nunca a substitui.
    const antes: any = conversa.at(-1), pedido: any = comIA && usuarioAtual() ? montarPedido(pergunta, E.obter(), hoje(), antes?.ia?.r ? { pergunta: antes.pergunta, resposta: antes.ia.r.texto } : undefined) : null, n = conversa.length;
    setConversa((c) => [...c, { pergunta, r, ...(pedido ? { ia: 'pensando' as const } : comIA && !usuarioAtual() ? { ia: { erro: 'Entre com o Google em Ajustes para usar a IA.' } } : {}) }]); setTexto('');
    if (pedido) IA.perguntar(pedido).then((x: any) => ({ r: x }), (e: Error) => ({ erro: e.message })).then((ia) => setConversa((c) => c.map((x, i) => (i === n && x.pergunta === pergunta ? { ...x, ia } : x))));
  };
  useEffect(() => { const p = pegarRecado(); if (p) perguntar(p); }, []);
  useEffect(() => { if (conversa.length) fim.current!.lastElementChild!.previousElementSibling!.scrollIntoView({ block: 'nearest' }); }, [conversa.length]);
  const chegou = conversa.filter((x) => typeof x.ia === 'object' && x.ia.r).length;
  useEffect(() => { if (chegou) [...fim.current!.querySelectorAll('[data-ia=pronta]')].at(-1)?.scrollIntoView({ block: 'nearest' }); }, [chegou]);
  const c = contexto.current, ultima = conversa.at(-1)?.r, s = sugestoes[indice], t = s && tecnica(s.id);
  const proximas = ultima?.perguntas ?? (c ? ['Passo a passo', 'Erro comum', 'E depois?', ...(c.opcoes.length ? ['Outra opção'] : []), ...(c.id === c.ataque ? ['Como defender?'] : [])] : EXEMPLOS);
  return (
    <Tela><Cabeca titulo="Professor particular" voltar={['#/estudar', 'Estudar']}><p>Respostas com as fichas do Tatame e seus registros. A conversa é apagada ao sair desta tela.</p></Cabeca>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-start">
        <section aria-label="Conversa" className="grid gap-3">
          <div ref={fim} role="log" aria-label="Conversa com o professor" className="grid gap-3">{conversa.flatMap((x, i) => [<p key={`p${i}`} className="m-0 ml-10 justify-self-end rounded-peca rounded-br-none bg-acao px-4 py-3 text-sobre-acao">{x.pergunta}</p>, <div key={`r${i}`} className="grid gap-3"><Resposta r={x.r} />{x.ia && <RespostaIA ia={x.ia} />}</div>])}</div>
          <form className="rounded-peca bg-placa p-4 text-white" onSubmit={(e: FormEvent) => { e.preventDefault(); perguntar(texto); }}><label htmlFor="prof-duvida" className="text-lg font-bold">O que aconteceu no treino?</label>
            <div className="mt-2 flex flex-wrap gap-2"><input ref={campo} id="prof-duvida" type="text" required maxLength={240} autoComplete="off" placeholder="Ex. Como defender o double leg?" value={texto} onChange={(e) => setTexto(e.target.value)} className="!w-auto min-w-0 flex-[1_1_220px]" /><Botao tom="sol" type="submit">Perguntar</Botao></div></form>
          {IA.existe() && <label className="flex cursor-pointer items-start gap-3 rounded-peca bg-peca p-4"><input type="checkbox" data-ligar-ia checked={comIA} onChange={(e) => { IA.definir(e.target.checked); setComIA(e.target.checked); }} /><span><strong className="block">Responder também com IA</strong><span className="apoio">Envia à IA da Cloudflare a sua pergunta, a faixa e os números dos últimos 30 dias: treinos, placar e técnicas. Caderno, dúvidas, dor, apelidos e e-mail não vão. Até 20 perguntas por dia.</span></span></label>}
          <div><h3 className="text-base">{c ? 'Continue o estudo' : 'Perguntas rápidas'}</h3><div className="flex flex-wrap gap-2">{proximas.map((p: string) => <Chip key={p} onClick={() => perguntar(p)}>{p}</Chip>)}</div>
            {!!conversa.length && <Botao tom="texto" className="prof-reset" onClick={() => { contexto.current = undefined; setConversa([]); setTexto(''); campo.current!.focus(); }}>Limpar conversa</Botao>}</div>
        </section>
        <section aria-label="Estudo personalizado" className="grid gap-4">
          <Peca titulo="Seu próximo passo" ao_lado={sugestoes.length > 1 && <span className="flex items-center gap-1 text-sm">{[-1, 1].map((d) => <button key={d} type="button" data-mover={d} aria-label={d < 0 ? 'Sugestão anterior' : 'Próxima sugestão'} className="grid size-11 cursor-pointer place-items-center rounded-controle hover:bg-peca-2" style={{ order: d }} onClick={() => setIndice((indice + d + sugestoes.length) % sugestoes.length)}><Icone nome={d < 0 ? 'voltar' : 'seta'} /></button>)}<span>{indice + 1} de {sugestoes.length}</span></span>}>
            <div aria-live="polite">{t ? <><Selo tom="sol">{ETIQUETAS[s.guiaId ? 'guia' : s.tipo] ?? 'Estudo'}</Selo><h4 className="mt-2 text-xl">{t.nome}</h4><p>{s.motivo}</p><p className="font-semibold">{s.acao}</p>
              <div className="flex flex-wrap gap-2"><Atalho href={`#/tecnica/${t.id}`}>{s.tipo === 'orientacao' ? 'Consultar ataque' : 'Estudar técnica'}</Atalho>{s.tipo !== 'orientacao' && <Atalho tom="leve" href={`#/laboratorio/${t.id}`}>Praticar</Atalho>}{s.guiaId && <Atalho tom="leve" href={`#/guia/${s.guiaId}`}>Ler a defesa</Atalho>}<Atalho tom="leve" href={`#/arvore/${s.ataqueId ?? t.id}`}>Ver árvore</Atalho></div></>
              : <><p>Faça um quiz ou registre as técnicas que tentou no treino. Vou usar seus acertos e dificuldades para sugerir o que praticar.</p><div className="flex flex-wrap gap-2"><Atalho href="#/hoje">Ir para Hoje</Atalho><Atalho tom="leve" href="#/laboratorio">Explorar posições</Atalho></div></>}</div></Peca>
          <Leitura />
          <AgendaProfessor key={usuarioAtual()?.uid ?? 'visitante'}/>
          <Dobra aberta={param === 'lacunas'} titulo="Lacunas técnicas" resumo={lacunas.length} className="rounded-peca bg-peca px-4">
            <p className="apoio">Comparo os ataques dominados no app ou aplicados em dois treinos nos últimos 30 dias com o estudo das defesas. O histórico indica o que revisar, sem medir sua habilidade no tatame.</p>
            {lacunas.length ? <ul className="m-0 list-none divide-y divide-costura p-0">{lacunas.map((l: any) => { const a = tecnica(l.ataqueId), d = tecnica(l.defesaId); return <li key={l.ataqueId} className="py-3"><a className="font-semibold" href={`#/arvore/${a.id}`}>{a.nome}</a><p className="my-1">{l.motivo}</p>{d ? <a href={`#/tecnica/${d.id}`}>Estudar {d.nome}</a> : l.guiaId ? <a href={`#/guia/${l.guiaId}`}>Ler o guia da defesa</a> : <span className="apoio">Peça uma defesa ao professor no próximo treino.</span>}</li>; })}</ul>
              : <p>Nenhuma lacuna identificada com os registros atuais. Registre as técnicas que aplicou e estude as defesas para acompanhar os dois lados.</p>}</Dobra></section></div></Tela>
  );
}
