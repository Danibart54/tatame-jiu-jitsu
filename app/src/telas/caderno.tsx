// Caderno da aula: lista, busca e a folha de anotar. As mesmas anotações aparecem na ficha e antes do quiz.
import { gravarLocal, lerLocal } from '@tatame/nucleo/armazenamento.js';
import { tecnica } from '@tatame/nucleo/dados.js';
import { dataCurta, dataLonga, hoje } from '@tatame/nucleo/datas.js';
import * as E from '@tatame/nucleo/estado.js';
import { usuarioAtual } from '@tatame/nucleo/sincronizacao.js';
import { toast } from '@tatame/nucleo/ui.js';
import * as C from '@tatame/regras/caderno.js';
import { Fragment, useRef, useState, type FormEvent } from 'react';
import { useEstado } from '../base/estado';
import { abrirFolha, fecharFolha, pedirTecnica } from '../base/folha';
import { Tela } from '../casca/Tela';
import { Dobra } from '../pecas/Dobra';
import { Icone } from '../pecas/Icone';
import { Botao, Cabeca, Chip, Peca, Selo } from '../pecas/pecas';

// Anotação sem salvar: fica só neste aparelho, separada por conta.
const chave = () => { const u: any = usuarioAtual(); return 'tatame.caderno.v1.' + (u?.uid ? 'conta.' + encodeURIComponent(u.uid) : 'visitante'); };
type Dados = { id?: string; data: string; texto: string; tecnicaIds: string[]; treinoId?: string };

/** Chips de técnicas com remover e o botão que escolhe outra. */
export function EscolhaDeTecnicas({ ids, aoMudar, titulo, vazio, mais }: { ids: string[]; aoMudar: (ids: string[]) => void; titulo: string; vazio: string; mais: string }) {
  return <div className="flex flex-wrap gap-2">
    {ids.map((id) => <Chip key={id} aria-label={`Remover ${tecnica(id)?.nome ?? id}`} onClick={() => aoMudar(ids.filter((x) => x !== id))}>{tecnica(id)?.nome ?? id}<Icone nome="x" className="size-4" /></Chip>)}
    <Chip className="border-dashed" onClick={async () => { const id = await pedirTecnica(titulo); if (id && !ids.includes(id)) aoMudar([...ids, id]); }}><Icone nome="mais" className="size-4" />{ids.length ? mais : vazio}</Chip>
  </div>;
}

function Formulario({ nota, inicial, aviso, dono, fim }: { nota?: Dados; inicial: Dados; aviso: string; dono: string; fim: { dados: Dados; encerrado: boolean } }) {
  const [dados, setDados] = useState(inicial), campo = useRef<HTMLTextAreaElement>(null);
  const mudar = (m: Partial<Dados>) => {
    const novo = { ...dados, ...m };
    setDados(novo); fim.dados = novo;
    if (!nota && dono === chave()) gravarLocal(dono, novo.texto.trim() ? { data: novo.data, texto: novo.texto, tecnicaIds: novo.tecnicaIds } : null);
  };
  const salvar = (e: FormEvent) => {
    e.preventDefault();
    if (dono !== chave()) return;
    if (!dados.texto.trim()) { campo.current!.setCustomValidity('Escreva a anotação.'); campo.current!.reportValidity(); return; }
    fim.encerrado = true;
    E.salvarNota(dados as any);
    if (!nota) gravarLocal(dono, null);
    fecharFolha();
    toast('Anotação salva.');
  };
  return (
    <form data-form-caderno onSubmit={salvar} className="grid gap-4">
      {aviso && <p className="aviso-ajustes m-0">{aviso}</p>}
      <div><label className="campo mt-0" htmlFor="nota-texto">O que o professor ensinou</label>
        <textarea ref={campo} id="nota-texto" rows={7} maxLength={C.MAX_TEXTO} required autoFocus={!inicial.texto} placeholder="Ex.: na barrigada, prender o braço antes de subir o quadril" value={dados.texto} onChange={(e) => { e.target.setCustomValidity(''); mudar({ texto: e.target.value }); }} /></div>
      <fieldset className="m-0"><legend>Técnicas <span className="sutil font-normal">(a anotação aparece na revisão delas)</span></legend><EscolhaDeTecnicas ids={dados.tecnicaIds} aoMudar={(tecnicaIds) => mudar({ tecnicaIds })} titulo="Técnica da anotação" vazio="Escolher técnica" mais="Outra técnica" /></fieldset>
      <div><label className="campo mt-0" htmlFor="nota-data">Dia da aula</label><input id="nota-data" type="date" required min="2000-01-01" max={hoje()} value={dados.data} onChange={(e) => e.target.value && mudar({ data: e.target.value })} /></div>
      <div className="flex justify-between gap-3">
        {nota ? <Botao tom="perigo" data-excluir onClick={() => { if (dono !== chave() || !confirm('Excluir esta anotação?')) return; fim.encerrado = true; E.excluirNota(nota.id!); fecharFolha(); toast('Anotação excluída.'); }}>Excluir</Botao> : <span />}
        <Botao type="submit" alto className="min-w-[50%]">Salvar</Botao></div>
    </form>
  );
}

/** Folha de anotar. Anotação nova não terminada volta de onde parou; tocar fora de uma edição salva o que mudou. */
export function abrirNota({ nota, tecnicaId }: { nota?: any; tecnicaId?: string } = {}) {
  const dono = chave(), salvo: any = nota ? null : lerLocal(dono);
  const retomada = typeof salvo?.texto === 'string' && salvo.texto.trim() && /^\d{4}-\d{2}-\d{2}$/.test(salvo.data) && Array.isArray(salvo.tecnicaIds);
  const dados: Dados = nota ? structuredClone(nota) : retomada ? { data: salvo.data, texto: salvo.texto, tecnicaIds: salvo.tecnicaIds.filter(tecnica) } : { data: hoje(), texto: '', tecnicaIds: [] };
  if (tecnicaId && !dados.tecnicaIds.includes(tecnicaId)) dados.tecnicaIds.push(tecnicaId);
  const essencia = (x: Dados) => JSON.stringify([x.data, x.texto, x.tecnicaIds]), original = essencia(dados), fim = { dados, encerrado: false };
  abrirFolha(nota ? 'Editar anotação' : 'Nova anotação', <Formulario nota={nota} inicial={dados} dono={dono} fim={fim} aviso={retomada ? 'Continuando a anotação que você não salvou.' : ''} />, () => {
    if (fim.encerrado || dono !== chave() || !fim.dados.texto.trim()) return;
    if (!nota) toast('Anotação guardada neste aparelho. Abra de novo para salvar.');
    else if (essencia(fim.dados) !== original) { E.salvarNota(fim.dados as any); toast('Anotação atualizada.'); }
  });
}
const editar = (id: string) => abrirNota({ nota: E.obter().caderno.find((n: any) => n.id === id) });

/** Anotações da técnica. Sem `editavel` (antes do quiz), nada tira o aluno da sessão. */
export function NotasDaTecnica({ id, editavel }: { id: string; editavel?: boolean }) {
  const notas: any[] = C.daTecnica(E.obter().caderno, id);
  if (!notas.length && !editavel) return null;
  const lista = (xs: any[]) => <ul className="notas">{xs.map((n) => <li key={n.id}><p className="nota-texto">{n.texto}</p><p className="apoio m-0">{dataCurta(n.data)} {editavel && <Botao tom="texto" data-nota={n.id} aria-label={`Editar anotação de ${dataCurta(n.data)}`} onClick={() => editar(n.id)}>Editar</Botao>}</p></li>)}</ul>;
  return (
    <Peca titulo="Do seu caderno" className="caderno-ficha" ao_lado={editavel && <Botao tom="leve" data-anotar onClick={() => abrirNota({ tecnicaId: id })}><Icone nome="mais" className="size-5" />Anotar</Botao>}>
      {notas.length ? lista(notas.slice(0, 2)) : <p className="apoio m-0">O que o professor ensinou sobre esta técnica aparece aqui e antes do quiz.</p>}
      {notas.length > 2 && <Dobra titulo={`Mais antigas · ${notas.length - 2}`}>{lista(notas.slice(2))}</Dobra>}
    </Peca>
  );
}

export default function Caderno() {
  const estado = useEstado(), [busca, setBusca] = useState(''), [so, setSo] = useState(false);
  const temDuvida = estado.treinos.some(C.duvidaAberta), vazio = !estado.caderno.length && !estado.treinos.some((t: any) => String(t.duvidas ?? '').trim());
  const itens: any[] = vazio ? [] : C.linhaDoTempo(estado.caderno, estado.treinos, { busca, duvidas: so && temDuvida, nome: (id: string) => tecnica(id)?.nome ?? '' });
  return (
    <Tela estreita><div className="caderno">
      <Cabeca titulo="Caderno da aula" voltar={['#/estudar', 'Estudar']}><p>Anote o que o professor ensinou e ligue à técnica. A anotação volta na ficha e antes do quiz.</p></Cabeca>
      <Botao largo alto tom="sol" data-nova onClick={() => abrirNota()}><Icone nome="mais" />Nova anotação</Botao>
      {vazio ? <p className="apoio mt-3">Você também pode anotar ao registrar o treino.</p> : <>
        <label className="campo mt-5" htmlFor="busca-caderno">Buscar no caderno</label>
        <input id="busca-caderno" type="search" autoComplete="off" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Palavra ou técnica" />
        {temDuvida && <div className="mt-2"><Chip data-duvidas marcado={so} onClick={() => setSo(!so)}>Só dúvidas para o professor</Chip></div>}
        <div aria-live="polite" className="mt-5 grid gap-3">
          {itens.map((x, i) => (
            <Fragment key={x.tipo + x.id}>
              {itens[i - 1]?.data !== x.data && <h3 className="mt-3 mb-0 first:mt-0">{dataLonga(x.data)}{x.data.slice(0, 4) === hoje().slice(0, 4) ? '' : ` de ${x.data.slice(0, 4)}`}</h3>}
              <article className="rounded-peca bg-peca p-4">
                {x.tipo === 'duvida' && <Selo tom={x.aberta ? 'sol' : undefined}>{x.aberta ? 'Dúvida do treino' : 'Dúvida já perguntada'}</Selo>}
                <p className="nota-texto">{x.texto}</p>
                {x.tecnicaIds.some(tecnica) && <p className="apoio">{x.tecnicaIds.filter(tecnica).map((id: string, k: number) => <Fragment key={id}>{k > 0 && ' · '}<a href={`#/tecnica/${id}`}>{tecnica(id).nome}</a></Fragment>)}</p>}
                {x.tipo === 'nota' ? <Botao tom="texto" data-nota={x.id} onClick={() => editar(x.id)}>Editar</Botao> : <Botao tom="texto" data-duvida={x.id} onClick={() => E.marcarDuvida(x.id, x.aberta)}>{x.aberta ? 'Já perguntei' : 'Ainda não perguntei'}</Botao>}
              </article>
            </Fragment>
          ))}
          {!itens.length && <p className="vazio">Nada encontrado com essa busca.</p>}
        </div></>}
    </div></Tela>
  );
}
