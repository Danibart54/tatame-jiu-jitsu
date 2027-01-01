import {codigoValido} from '../regras/orcamento.ts';
// Folhas de comida: buscar e incluir, ajustar a quantidade, cadastrar alimento e ler foto. Usadas por Hoje, Conversa e Plano.
import { alternativas } from '../regras/nutricao.ts';
import { folhaReceita } from './Receita.tsx';
import { useState, type FormEvent, type SelectHTMLAttributes } from 'react';
import type { Alimento, AlimentoMeu, Comida, Dia, Lido, Nutrientes, Porcao, RefeicaoId } from '../tipos.ts';
import * as E from '../nucleo/estado.ts';
import * as IA from '../nucleo/ia.ts';
import { escolherFoto, lerNumero, n0, n1 } from '../nucleo/util.ts';
import { paraTexto, reduzir } from '../nucleo/fotos.ts';
import { alimento, buscar, calcular, emMedida, item, medidasDe, montar, porCodigo } from '../regras/alimentos.ts';
import { daIa, refeicaoDaHora } from '../regras/conversa.ts';
import { hoje, dataCurta, somarDias } from '../../../public/js/nucleo/datas.js';
import { abrirFolha, fecharFolha, toast } from '../pecas/loja.ts';
import { Aviso, Campo, Icone, Item, Redondo } from '../pecas/base.tsx';

const agora = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };
export const refeicaoAgora = () => refeicaoDaHora(agora());
export const refazerIndice = () => montar(E.lista('alimentos'));
export const quantia = (i: Pick<Porcao, 'alimentoId' | 'gramas'>) => { const m = emMedida(alimento(i.alimentoId), i.gramas); return m ? `${m} · ${n0(i.gramas)}\u00a0g` : `${n0(i.gramas)}\u00a0g`; };
export const Refeicoes = (p: SelectHTMLAttributes<HTMLSelectElement>) => <select {...p}>{E.REFEICOES.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}</select>;
export const Nutri = ({ de: x }: { de: Nutrientes }) => <p className="nutri" role="status"><strong>{n0(x.kcal)} kcal</strong> · proteína {n1(x.p)} g · carboidrato {n1(x.c)} g · gordura {n1(x.g)} g</p>;
/** O valor de um campo do formulário que acabou de ser enviado. */
export const valorDe = (e: FormEvent<HTMLFormElement>, nome: string) => (e.currentTarget.elements.namedItem(nome) as HTMLInputElement).value;
const semPonto = (v: number) => n1(v).replace('.', '');

// ---------- quantidade ----------
function Trocas({id,porcao,refeicao}:{id:string;porcao:Porcao;refeicao:RefeicaoId}){
  const opcoes=alternativas(porcao,E.obter().perfil.evitar);
  if (!opcoes.length) return null;
  return <details className="mt-2"><summary>Trocar por calorias equivalentes</summary>
    <p className="apoio">Porções de energia semelhante, em ordem de proximidade dos macronutrientes. Confira ingredientes e alergênicos.</p>
    <ul className="lista">{opcoes.map(i=><li key={i.alimentoId}><Item nome={i.nome}
      meta={n0(i.gramas)+' g · '+n0(i.kcal)+' kcal · '+n1(i.p)+' g de proteína · '+n1(i.c)+' g de carboidrato · '+n1(i.g)+' g de gordura'}
      onClick={()=>{
        const antes=E.obter().comidas[id];
        if(!antes || antes.excluido) return;
        E.guardar('comidas',{...i,data:antes.data,refeicao,origem:'troca',estimada:true},id);
        fecharFolha();
        toast('Troca registrada.',{texto:'Desfazer',fazer:()=>E.guardar('comidas',antes,id)});
      }}/></li>)}</ul></details>;
}
interface QuantidadeProps { registro?:string; a: Alimento; gramas: number; refeicao: RefeicaoId; botao: string; excluir?: () => void; pronto: (gramas: number, refeicao: RefeicaoId, estimada:boolean) => void }
function Quantidade({ registro, a, gramas, refeicao, botao, excluir, pronto }: QuantidadeProps) {
  const m = medidasDe(a);
  // Abre na medida de cozinha quando a quantidade bate certo com ela.
  const [md, setMd] = useState(() => Math.max(0, m.findIndex(([n, g], k) => k > 0 && ['unidade', 'fatia', 'filé', 'concha', 'colher de sopa', 'scoop', 'copo'].includes(n) && Math.abs(gramas / g - Math.round(gramas / g * 2) / 2) < 0.02 && gramas / g <= 12)));
  const [qt, setQt] = useState(() => semPonto(gramas / m[md][1])), [rf, setRf] = useState(refeicao);
  const total = lerNumero(qt) * m[md][1];
  return <form onSubmit={(e) => { e.preventDefault(); if (!(total > 0) || total > 5000) { toast('Escreva uma quantidade entre 1 e 5.000 gramas.'); return; } fecharFolha(); pronto(total, rf, md !== 0); }}>
    <div className="grade-2"><Campo id="qt" nome="Quantidade" inputMode="decimal" value={qt} autoFocus onFocus={(e) => e.target.select()} onChange={(e) => setQt(e.target.value)} />
      <div><label className="campo" htmlFor="md">Medida</label><select id="md" value={md} onChange={(e) => { const novo = +e.target.value; setQt(semPonto(total / m[novo][1])); setMd(novo); }}>{m.map(([n, g], i) => <option key={n} value={i}>{n === 'g' ? 'gramas' : `${n} (${n === 'ml' ? g.toLocaleString('pt-BR') : n1(g)} g)`}</option>)}</select></div></div>
    <label className="campo" htmlFor="rf">Refeição</label><Refeicoes id="rf" value={rf} onChange={(e) => setRf(e.target.value as RefeicaoId)} />
    <Nutri de={calcular(a, total)} />
    {registro && total>0 && total<=5000 && <Trocas id={registro} porcao={item(a,total)} refeicao={rf}/>}
    <div className="linha"><button className="botao">{botao}</button>{excluir && <button type="button" className="botao perigo" onClick={() => { fecharFolha(); excluir(); }}>Excluir</button>}</div>
  </form>;
}
export const folhaQuantidade = (a: Alimento, { gramas = a.d ?? 100, titulo = a.n, botao = 'Incluir', ...r }: Partial<QuantidadeProps> & Pick<QuantidadeProps, 'pronto' | 'refeicao'> & { titulo?: string }) => abrirFolha(titulo, <Quantidade {...{ a, gramas, botao, ...r }} />);

export function editarComida(id: string) {
  const x = E.lista('comidas').find((i) => i.id === id);
  if (!x) return;
  // Alimento que saiu da base (ou veio de outro aparelho) ainda pode ser ajustado: a conta sai do próprio registro.
  const f = x.gramas ? 100 / x.gramas : 0, a: Alimento = (E.lista("alimentos").some(m=>m.id===x.alimentoId && m.preparo) ? undefined : alimento(x.alimentoId)) ?? { id: x.alimentoId, n: x.nome, g: [x.kcal * f, x.p * f, x.c * f, x.g * f, x.fibra * f], m: {} };
  folhaQuantidade(a, {
    registro:id, gramas: x.gramas, refeicao: x.refeicao, botao: 'Salvar',
    excluir: () => { E.excluir('comidas', id); toast(`${x.nome} saiu do dia.`, { texto: 'Desfazer', fazer: () => E.guardar('comidas', x, id) }); },
    pronto: (g, refeicao, estimada) => E.guardar('comidas', { ...x, estimada, ...item(a, g), nome: x.nome, refeicao }, id),
  });
}
export function incluir(a: Alimento, data: Dia, refeicao: RefeicaoId, gramas: number, origem = 'busca', estimada = false) {
  const [id] = E.guardarVarios('comidas', [{ ...item(a, gramas), data, refeicao, origem, estimada }]);
  if (!id) return '';
  toast(`${a.n}: ${n0(calcular(a, gramas).kcal)} kcal em ${E.nomeRefeicao(refeicao).toLowerCase()}.`, { texto: 'Desfazer', fazer: () => E.excluir('comidas', id) });
  return id;
}
/** Grava vários itens de uma vez e deixa desfazer. */
export function incluirVarios(itens: Partial<Comida>[], texto: string) {
  const ids = E.guardarVarios('comidas', itens);
  if (!ids.length) return ids;
  toast(texto, { texto: 'Desfazer', fazer: () => E.excluir('comidas', ids) });
  return ids;
}

// ---------- busca ----------
const recentes = () => {
  const vistos = new Map<string, Alimento>();
  for (const x of E.lista('comidas').sort((a, b) => (a.data + a.id < b.data + b.id ? 1 : -1))) { const a = alimento(x.alimentoId); if (a && !vistos.has(a.id)) { vistos.set(a.id, a); if (vistos.size >= 12) break; } }
  return [...vistos.values()];
};
type Escolher = (a: Alimento) => void;
interface BuscaProps { data: Dia; refeicao: RefeicaoId; texto: string; aoEscolher?: Escolher }
/** A última vez que esta refeição foi anotada, até sete dias atrás. */
export function ultimaIgual(data: Dia, refeicao: RefeicaoId) {
  for (let d = 1; d <= 7; d++) { const dia = somarDias(data, -d), itens = E.comidasDoDia(dia).filter((i) => i.refeicao === refeicao); if (itens.length) return { dia, itens, quando: d === 1 ? 'ontem' : dataCurta(dia) }; }
  return null;
}
function Busca({ data, refeicao, texto, aoEscolher }: BuscaProps) {
  const antes = aoEscolher ? null : ultimaIgual(data, refeicao);
  const [q, setQ] = useState(texto), [web, setWeb] = useState<IA.Produto[] | null>(null), [buscando, setBuscando] = useState(false);
  const t = q.trim(), prontas = !t && !aoEscolher ? E.lista('prontas') : [], achados = t ? buscar(t, 25).map((x) => x.alimento) : recentes();
  const escolher: Escolher = (a) => { if (aoEscolher) { fecharFolha(); aoEscolher(a); } else folhaQuantidade(a, { refeicao, pronto: (g, r, est) => incluir(a, data, r, g, 'busca', est) }); };
  const procurarFora = async () => { setBuscando(true); try { setWeb((await IA.produtos(t)).produtos); } catch (e) { toast((e as Error).message); } finally { setBuscando(false); } };
  return <>
    <Campo id="bq" nome="Buscar alimento" type="search" placeholder="Ex.: frango grelhado" value={q} autoFocus onChange={(e) => { setQ(e.target.value); setWeb(null); }} />
    <div className="chips rolavel mt-2"><button type="button" className="chip" onClick={()=>folhaReceita({pronto:escolher})}>Nova receita</button>{!aoEscolher && <button type="button" className="chip" onClick={() => folhaFoto({ data, refeicao })}><Icone n="camera" /> Foto do prato</button>}<button type="button" className="chip" data-codigo onClick={() => folhaCodigo(escolher)}><Icone n="codigo" /> Código de barras</button><button type="button" className="chip" onClick={() => folhaCadastro({ nome: t }, escolher)}><Icone n="mais" /> Cadastrar</button></div>
    {web ? (web.length ? <><h3 className="grupo-titulo">Produtos</h3><ul className="lista">{web.map((p) => <li key={p.codigo}><Item nome={p.nome} meta={`${n0(p.kcal)} kcal em 100 g · proteína ${n1(p.p)} g`} fim={<Icone n="mais" />} data-p={p.codigo} onClick={() => escolher(guardarProduto(p))} /></li>)}</ul><p className="apoio">Dados do Open Food Facts, preenchidos pela comunidade. Confira com o rótulo.</p></> : <p className="vazio">Nenhum produto encontrado.</p>) : <>
      {!t && antes && <button type="button" className="item igual-antes" data-igual onClick={() => { fecharFolha(); incluirVarios(antes.itens.map(({ id: _i, editadoEm: _e, ...i }) => ({ ...i, data, refeicao, origem: 'repetida' })), `Igual a ${antes.quando}: ${n0(E.somar(antes.itens).kcal)} kcal.`); }}><Icone n="repetir" /><span className="corpo"><span className="nome">Igual a {antes.quando}</span><br /><span className="meta">{antes.itens.map((i) => i.nome).join(', ').slice(0, 90)} · {n0(E.somar(antes.itens).kcal)} kcal</span></span></button>}
      {prontas.length > 0 && <><h3 className="grupo-titulo">Suas refeições prontas</h3><ul className="lista">{prontas.map((p) => <li key={p.id}><Item nome={p.nome} meta={`${p.itens.length} itens · ${n0(E.somar(p.itens).kcal)} kcal`} fim={<Icone n="mais" />} onClick={() => { fecharFolha(); incluirVarios(p.itens.map((i) => ({ ...i, data, refeicao, origem: 'pronta' })), `${p.nome}: ${n0(E.somar(p.itens).kcal)} kcal.`); }} /></li>)}</ul></>}
      {!t && achados.length > 0 && <h3 className="grupo-titulo">Recentes</h3>}
      <ul className="lista mt-2">{achados.map((a) => <li key={a.id}><Item nome={a.n} meta={`${n0(a.g[0])} kcal em 100 g · proteína ${n1(a.g[1])} g${a.meu ? ' · seu' : ''}`} fim={<Icone n="mais" />} data-id={a.id} onClick={() => escolher(a)} /></li>)}</ul>
      {t && !achados.length && <p className="vazio">Não achei na tabela. Tente outro nome, busque o produto ou cadastre.</p>}
      {t.length >= 3 && <button type="button" className="botao secundario largo mt-3" data-web disabled={buscando} onClick={procurarFora}>{buscando ? 'Buscando…' : `Buscar “${t}” entre produtos de mercado`}</button>}
    </>}
  </>;
}
/** `aoEscolher(alimento)` troca o destino: serve para corrigir um item da conversa. */
export function folhaBusca({ data = hoje(), refeicao = refeicaoAgora(), texto = '', aoEscolher }: Partial<BuscaProps> = {}) {
  refazerIndice();
  abrirFolha(aoEscolher ? 'Escolher alimento' : 'Incluir comida', <Busca {...{ data, refeicao, texto, aoEscolher }} />);
}
export const folhaPronta = (itens: Porcao[]) => abrirFolha('Salvar refeição pronta', <form onSubmit={(e) => { e.preventDefault(); E.guardar('prontas', { nome: valorDe(e, 'np').trim(), itens }); fecharFolha(); toast('Refeição pronta salva. Ela aparece em Incluir comida.'); }}>
  <p className="apoio">Da próxima vez ela entra com um toque.</p><Campo id="np" nome="Nome" maxLength={60} placeholder="Ex.: Almoço de treino" required autoFocus /><ul className="mt-3">{itens.map((i, k) => <li key={k}>{i.nome}, {n0(i.gramas)} g</li>)}</ul><button className="botao largo">Salvar</button></form>);

// ---------- produtos, código e rótulo ----------
/** Produto de fora vira um alimento seu: funciona sem internet da próxima vez. */
function guardarProduto(p: IA.Produto): Alimento {
  const ja = porCodigo(p.codigo);
  if (ja) return ja;
  const id = E.guardar('alimentos', { nome: p.nome, porcao: p.porcao || 100, kcal: p.kcal, p: p.p, c: p.c, g: p.g, fibra: p.fibra, codigo: p.codigo, fonte: 'Open Food Facts' });
  refazerIndice();
  return alimento(id)!;
}
// O Chrome tem leitor de código de barras; o Safari, ainda não.
const LeitorDeBarras = (globalThis as { BarcodeDetector?: new (o: { formats: string[] }) => { detect(i: ImageBitmap): Promise<{ rawValue: string }[]> } }).BarcodeDetector;
function Codigo({ pronto }: { pronto: Escolher }) {
  const [v, setV] = useState(''), [ocupado, setOcupado] = useState(false);
  const ir = async (codigo: string) => { if (!codigoValido(codigo)) { toast('Confira os números e o dígito final do código.'); return; } setOcupado(true); try { pronto(porCodigo(codigo) ?? guardarProduto(await IA.produto(codigo))); } catch (e) { toast((e as Error).message); } finally { setOcupado(false); } };
  const lerCamera = async () => {
    const f = await escolherFoto(), Leitor = LeitorDeBarras;
    if (!f || !Leitor) return;
    let imagem: ImageBitmap | undefined;
    try {
      imagem = await createImageBitmap(f);
      const [x] = await new Leitor({ formats: ['ean_13','ean_8','upc_a'] }).detect(imagem);
      if (!x) throw Error();
      setV(x.rawValue);
      await ir(x.rawValue);
    } catch { toast('Não consegui ler o código. Digite os números.'); }
    finally { imagem?.close(); }
  };
  return <form onSubmit={(e) => { e.preventDefault(); ir(v.replace(/\D/g, '')); }}><Campo id="cb" nome="Números embaixo das barras" inputMode="numeric" maxLength={14} placeholder="789…" value={v} autoFocus onChange={(e) => setV(e.target.value)} />
    <div className="linha mt-3"><button className="botao" disabled={ocupado}>{ocupado ? 'Buscando…' : 'Buscar'}</button>{LeitorDeBarras && <button type="button" className="botao secundario" onClick={lerCamera}><Icone n="camera" /> Ler pela câmera</button>}<button type="button" className="botao discreto" data-rotulo onClick={() => lerRotulo(pronto)}><Icone n="camera" /> Fotografar o rótulo</button></div>
    <p className="apoio mt-3">A busca usa o Open Food Facts, base aberta com produtos brasileiros.</p></form>;
}
export const folhaCodigo = (pronto: Escolher) => abrirFolha('Código de barras', <Codigo pronto={pronto} />);
async function lerRotulo(pronto: Escolher) {
  const f = await escolherFoto();
  if (!f) return;
  toast('Lendo o rótulo…');
  try { const r = await IA.lerRotulo(await paraTexto(await reduzir(f, 1400))); folhaCadastro({ ...r, nome: r.nome ?? '', lido: true }, pronto); } catch (e) { toast((e as Error).message); }
}

interface CadastroInicial extends Partial<Omit<AlimentoMeu, 'kcal' | 'p' | 'c' | 'g' | 'fibra' | 'porcao'>> { id?: string; lido?: boolean; porcao?: number | null; kcal?: number | null; p?: number | null; c?: number | null; g?: number | null; fibra?: number | null }
const CAMPOS: [string, string, 'porcao' | 'kcal' | 'c' | 'p' | 'g' | 'fibra', string][] = [['po', 'Porção (g ou ml)', 'porcao', '30'], ['kc', 'Calorias (kcal)', 'kcal', '120'], ['ca', 'Carboidrato (g)', 'c', '10'], ['pr', 'Proteína (g)', 'p', '5'], ['go', 'Gordura (g)', 'g', '3'], ['fi', 'Fibra (g)', 'fibra', '0']];
function Cadastro({ v, pronto }: { v: CadastroInicial; pronto?: Escolher }) {
  const [avisou, setAvisou] = useState(false);
  return <form onSubmit={(e) => {
    e.preventDefault();
    const x = (id: string) => lerNumero(valorDe(e, id)), po = x('po'), kc = x('kc'), macros = x('pr') * 4 + x('ca') * 4 + x('go') * 9;
    if (!(po > 0)) { toast('Escreva o tamanho da porção.'); return; }
    // Conta que não fecha é quase sempre número trocado de lugar.
    if (kc > 0 && macros > 0 && (macros > kc * 1.5 + 20 || macros < kc * 0.4 - 20) && !avisou) { setAvisou(true); toast('As calorias não combinam com os outros números. Confira e salve de novo.'); return; }
    const f = 100 / po, id = E.guardar('alimentos', { nome: valorDe(e, 'nm').trim(), porcao: po, kcal: (kc || macros) * f, p: x('pr') * f, c: x('ca') * f, g: x('go') * f, fibra: x('fi') * f, codigo: v.codigo, fonte: v.lido ? 'foto do rótulo' : 'você' }, v.id);
    refazerIndice(); fecharFolha(); pronto?.(alimento(id)!);
  }}>{v.lido ? <Aviso>Lido da foto. Confira cada número com o rótulo antes de salvar.</Aviso> : <p className="apoio">Copie do rótulo os valores de uma porção.</p>}
    <Campo id="nm" nome="Nome" maxLength={100} defaultValue={v.nome ?? ''} required /><div className="grade-2">{CAMPOS.map(([id, nome, k, ex]) => { const n = v[k]; return <Campo key={id} id={id} nome={nome} inputMode="decimal" placeholder={ex} defaultValue={n == null ? '' : semPonto(n)} />; })}</div><button className="botao largo mt-3">Salvar</button></form>;
}
export const folhaCadastro = (v: CadastroInicial = {}, pronto?: Escolher) => abrirFolha(v.id ? 'Editar alimento' : 'Cadastrar alimento', <Cadastro v={v} pronto={pronto} />);

// ---------- foto do prato ----------
interface FotoProps { foto: string; data: Dia; refeicao: RefeicaoId; pronto?: (ids: string[], refeicao: RefeicaoId) => void }
function Foto({ foto, data, refeicao, pronto }: FotoProps) {
  const [estado, setEstado] = useState('Ler a foto');
  return <><img className="foto-prato" src={foto} alt="Sua foto da refeição" /><form onSubmit={async (e) => {
    e.preventDefault();
    const dica = valorDe(e, 'dc');
    setEstado('Lendo…');
    try { const r = await IA.lerComida(foto, dica); refazerIndice(); abrirFolha('Confira antes de salvar', <Conferir {...{ inicial: daIa(r.itens), observacao: r.observacao, data, refeicao, foto, pronto }} />); } catch (erro) { toast((erro as Error).message); setEstado('Tentar de novo'); }
  }}><Campo id="dc" nome="Quer contar algo que a foto não mostra?" maxLength={200} placeholder="Ex.: frango frito em óleo" /><button className="botao largo mt-3" disabled={estado === 'Lendo…'}>{estado}</button></form><p className="apoio mt-3">A foto vai para a IA da Cloudflare só para esta leitura e não fica guardada.</p></>;
}
/** A IA diz o que vê e quanto acha que tem; você confere antes de entrar no dia. */
export async function folhaFoto({ data = hoje(), refeicao = refeicaoAgora(), pronto }: Partial<FotoProps> = {}) {
  const f = await escolherFoto();
  if (!f) return;
  try { const foto = await paraTexto(await reduzir(f)); abrirFolha('Foto do prato', <Foto {...{ foto, data, refeicao, pronto }} />); } catch (e) { toast((e as Error).message); }
}
function Conferir({ inicial, observacao, data, refeicao, foto, pronto }: FotoProps & { inicial: Lido[]; observacao: string }) {
  const [itens, setItens] = useState(inicial), [rf, setRf] = useState(refeicao), certos = itens.filter((i) => i.alimento !== null);
  const por = (k: number, x: Lido) => itens.map((i, j) => (j === k ? x : i));
  const reabrir = (lista: Lido[]) => abrirFolha('Confira antes de salvar', <Conferir {...{ inicial: lista, observacao, data, refeicao: rf, foto, pronto }} />);
  return <>{foto && <img className="foto-prato baixa" src={foto} alt="" />}{itens.length ? <p className="apoio">Foto não pesa comida: as gramas são um palpite. Ajuste o que souber.</p> : <p className="vazio">Não reconheci comida nesta foto. Escreva no chat o que comeu.</p>}
    <ul className="lista">{itens.map((i, k) => <li key={`${i.texto}${k}`} className="linha sem-quebra conferir"><span className="corpo"><span className="nome">{i.alimento ? i.nome : i.texto}</span><br /><span className="meta">{i.alimento ? `${n0(i.kcal)} kcal${i.duvida ? ' · confira' : ''}` : 'não está na tabela'}</span></span>
      {i.alimento && <><input id={`g${k}`} aria-label={`Gramas de ${i.nome}`} inputMode="numeric" defaultValue={Math.round(i.gramas)} onBlur={(e) => setItens(por(k, { ...i, ...item(i.alimento, Math.min(5000, lerNumero(e.target.value) || 1)) }))} /><span>g</span></>}
      <Redondo icone="trocar" nome={`Trocar ${i.texto}`} data-trocar={k} onClick={() => folhaBusca({ texto: i.texto, aoEscolher: (a) => reabrir(por(k, { texto: i.texto, alimento: a, opcoes: [], ...item(a, (i.alimento ? i.gramas : i.quantidade) || a.d || 100) })) })} /><Redondo icone="x" nome={`Tirar ${i.texto}`} onClick={() => setItens(itens.filter((_, j) => j !== k))} /></li>)}</ul>
    {observacao && <p className="apoio">{observacao}</p>}<label className="campo" htmlFor="rfc">Refeição</label><Refeicoes id="rfc" value={rf} onChange={(e) => setRf(e.target.value as RefeicaoId)} />
    {certos.length > 0 && <><Nutri de={E.somar(certos)} /><button type="button" className="botao largo" data-ok onClick={() => { const lista = certos.map((i) => ({ ...i, data, refeicao: rf, origem: 'foto' })); fecharFolha(); if (pronto) { const ids = E.guardarVarios('comidas', lista); if (ids.length) pronto(ids, rf); } else incluirVarios(lista, 'Refeição salva.'); }}>Salvar no dia</button></>}</>;
}
