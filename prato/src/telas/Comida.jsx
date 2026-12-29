// Folhas de comida: buscar e incluir, ajustar a quantidade, cadastrar alimento e ler foto. Usadas por Hoje, Conversa e Plano.
import { useState } from 'react';
import * as E from '../nucleo/estado.js';
import * as IA from '../nucleo/ia.js';
import { escolherFoto, lerNumero, n0, n1 } from '../nucleo/util.js';
import { paraTexto, reduzir } from '../nucleo/fotos.js';
import { alimento, buscar, calcular, emMedida, item, medidasDe, montar, porCodigo } from '../regras/alimentos.js';
import { daIa, refeicaoDaHora } from '../regras/conversa.js';
import { hoje } from '../../../public/js/nucleo/datas.js';
import { abrirFolha, fecharFolha, toast } from '../pecas/loja.js';
import { Aviso, Campo, Icone, Item, Redondo } from '../pecas/base.jsx';

const agora = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };
export const refeicaoAgora = () => refeicaoDaHora(agora());
export const refazerIndice = () => montar(E.lista('alimentos'));
export const quantia = (i) => { const m = emMedida(alimento(i.alimentoId), i.gramas); return m ? `${m} · ${n0(i.gramas)} g` : `${n0(i.gramas)} g`; };
export const Refeicoes = (p) => <select {...p}>{E.REFEICOES.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}</select>;
export const Nutri = ({ de: x }) => <p className="nutri" role="status"><strong>{n0(x.kcal)} kcal</strong> · proteína {n1(x.p)} g · carboidrato {n1(x.c)} g · gordura {n1(x.g)} g</p>;
const semPonto = (v) => n1(v).replace('.', '');

// ---------- quantidade ----------
function Quantidade({ a, gramas, refeicao, botao, excluir, pronto }) {
  const m = medidasDe(a);
  // Abre na medida de cozinha quando a quantidade bate certo com ela.
  const [md, setMd] = useState(() => Math.max(0, m.findIndex(([n, g], k) => k > 0 && ['unidade', 'fatia', 'filé', 'concha', 'colher de sopa', 'scoop', 'copo'].includes(n) && Math.abs(gramas / g - Math.round(gramas / g * 2) / 2) < 0.02 && gramas / g <= 12)));
  const [qt, setQt] = useState(() => semPonto(gramas / m[md][1])), [rf, setRf] = useState(refeicao);
  const total = lerNumero(qt) * m[md][1];
  return <form onSubmit={(e) => { e.preventDefault(); if (!(total > 0) || total > 5000) { toast('Escreva uma quantidade entre 1 e 5.000 gramas.'); return; } fecharFolha(); pronto(total, rf); }}>
    <div className="grade-2"><Campo id="qt" nome="Quantidade" inputMode="decimal" value={qt} autoFocus onFocus={(e) => e.target.select()} onChange={(e) => setQt(e.target.value)} />
      <div><label className="campo" htmlFor="md">Medida</label><select id="md" value={md} onChange={(e) => { const novo = +e.target.value; setQt(semPonto(total / m[novo][1])); setMd(novo); }}>{m.map(([n, g], i) => <option key={n} value={i}>{n === 'g' ? 'gramas' : `${n} (${n1(g)} g)`}</option>)}</select></div></div>
    {refeicao && <><label className="campo" htmlFor="rf">Refeição</label><Refeicoes id="rf" value={rf} onChange={(e) => setRf(e.target.value)} /></>}
    <Nutri de={calcular(a, total)} />
    <div className="linha"><button className="botao">{botao}</button>{excluir && <button type="button" className="botao perigo" onClick={() => { fecharFolha(); excluir(); }}>Excluir</button>}</div>
  </form>;
}
export const folhaQuantidade = (a, { gramas = a.d ?? 100, titulo = a.n, botao = 'Incluir', ...r }) => abrirFolha(titulo, <Quantidade {...{ a, gramas, botao, ...r }} />);

export function editarComida(id) {
  const x = E.lista('comidas').find((i) => i.id === id);
  if (!x) return;
  // Alimento que saiu da base (ou veio de outro aparelho) ainda pode ser ajustado: a conta sai do próprio registro.
  const a = alimento(x.alimentoId) ?? { id: x.alimentoId, n: x.nome, g: ['kcal', 'p', 'c', 'g', 'fibra'].map((k) => (x.gramas ? x[k] / x.gramas * 100 : 0)), m: {} };
  folhaQuantidade(a, {
    gramas: x.gramas, refeicao: x.refeicao, botao: 'Salvar',
    excluir: () => { E.excluir('comidas', id); toast(`${x.nome} saiu do dia.`, { texto: 'Desfazer', fazer: () => E.guardar('comidas', x, id) }); },
    pronto: (g, refeicao) => E.guardar('comidas', { ...x, ...item(a, g), nome: x.nome, refeicao }, id),
  });
}
export function incluir(a, data, refeicao, gramas, origem = 'busca') {
  const id = E.guardar('comidas', { ...item(a, gramas), data, refeicao, origem });
  toast(`${a.n}: ${n0(calcular(a, gramas).kcal)} kcal em ${E.nomeRefeicao(refeicao).toLowerCase()}.`, { texto: 'Desfazer', fazer: () => E.excluir('comidas', id) });
  return id;
}
/** Grava vários itens de uma vez e deixa desfazer. */
export function incluirVarios(itens, texto) {
  const ids = E.guardarVarios('comidas', itens);
  toast(texto, { texto: 'Desfazer', fazer: () => E.excluir('comidas', ids) });
  return ids;
}

// ---------- busca ----------
const recentes = () => {
  const vistos = new Map();
  for (const x of E.lista('comidas').sort((a, b) => (a.data + a.id < b.data + b.id ? 1 : -1))) if (!vistos.has(x.alimentoId) && alimento(x.alimentoId)) { vistos.set(x.alimentoId, alimento(x.alimentoId)); if (vistos.size >= 12) break; }
  return [...vistos.values()];
};
function Busca({ data, refeicao, texto, aoEscolher }) {
  const [q, setQ] = useState(texto), [web, setWeb] = useState(null), [buscando, setBuscando] = useState(false);
  const t = q.trim(), prontas = !t && !aoEscolher ? E.lista('prontas') : [], achados = t ? buscar(t, 25).map((x) => x.alimento) : recentes();
  const escolher = (a) => { if (aoEscolher) { fecharFolha(); aoEscolher(a); } else folhaQuantidade(a, { refeicao, pronto: (g, r) => incluir(a, data, r, g) }); };
  const procurarFora = async () => { setBuscando(true); try { setWeb((await IA.produtos(t)).produtos); } catch (e) { toast(e.message); } finally { setBuscando(false); } };
  return <>
    <Campo id="bq" nome="Buscar alimento" type="search" placeholder="Ex.: frango grelhado" value={q} autoFocus onChange={(e) => { setQ(e.target.value); setWeb(null); }} />
    <div className="chips rolavel mt-2">{!aoEscolher && <button type="button" className="chip" onClick={() => folhaFoto({ data, refeicao })}><Icone n="camera" /> Foto do prato</button>}<button type="button" className="chip" data-codigo onClick={() => folhaCodigo(escolher)}><Icone n="codigo" /> Código de barras</button><button type="button" className="chip" onClick={() => folhaCadastro({ nome: t }, escolher)}><Icone n="mais" /> Cadastrar</button></div>
    {web ? (web.length ? <><h3 className="grupo-titulo">Produtos</h3><ul className="lista">{web.map((p) => <li key={p.codigo}><Item nome={p.nome} meta={`${n0(p.kcal)} kcal em 100 g · proteína ${n1(p.p)} g`} fim={<Icone n="mais" />} data-p={p.codigo} onClick={() => escolher(guardarProduto(p))} /></li>)}</ul><p className="apoio">Dados do Open Food Facts, preenchidos pela comunidade. Confira com o rótulo.</p></> : <p className="vazio">Nenhum produto encontrado.</p>) : <>
      {prontas.length > 0 && <><h3 className="grupo-titulo">Suas refeições prontas</h3><ul className="lista">{prontas.map((p) => <li key={p.id}><Item nome={p.nome} meta={`${p.itens.length} itens · ${n0(E.somar(p.itens).kcal)} kcal`} fim={<Icone n="mais" />} onClick={() => { fecharFolha(); incluirVarios(p.itens.map((i) => ({ ...i, data, refeicao, origem: 'pronta' })), `${p.nome}: ${n0(E.somar(p.itens).kcal)} kcal.`); }} /></li>)}</ul></>}
      {!t && achados.length > 0 && <h3 className="grupo-titulo">Recentes</h3>}
      <ul className="lista mt-2">{achados.map((a) => <li key={a.id}><Item nome={a.n} meta={`${n0(a.g[0])} kcal em 100 g · proteína ${n1(a.g[1])} g${a.meu ? ' · seu' : ''}`} fim={<Icone n="mais" />} data-id={a.id} onClick={() => escolher(a)} /></li>)}</ul>
      {t && !achados.length && <p className="vazio">Não achei na tabela. Tente outro nome, busque o produto ou cadastre.</p>}
      {t.length >= 3 && <button type="button" className="botao secundario largo mt-3" data-web disabled={buscando} onClick={procurarFora}>{buscando ? 'Buscando…' : `Buscar “${t}” entre produtos de mercado`}</button>}
    </>}
  </>;
}
/** `aoEscolher(alimento)` troca o destino: serve para corrigir um item da conversa. */
export function folhaBusca({ data = hoje(), refeicao = refeicaoAgora(), texto = '', aoEscolher } = {}) {
  refazerIndice();
  abrirFolha(aoEscolher ? 'Escolher alimento' : 'Incluir comida', <Busca {...{ data, refeicao, texto, aoEscolher }} />);
}
export const folhaPronta = (itens) => abrirFolha('Salvar refeição pronta', <form onSubmit={(e) => { e.preventDefault(); E.guardar('prontas', { nome: e.target.elements.np.value.trim(), itens }); fecharFolha(); toast('Refeição pronta salva. Ela aparece em Incluir comida.'); }}>
  <p className="apoio">Da próxima vez ela entra com um toque.</p><Campo id="np" nome="Nome" maxLength={60} placeholder="Ex.: Almoço de treino" required autoFocus /><ul className="mt-3">{itens.map((i, k) => <li key={k}>{i.nome}, {n0(i.gramas)} g</li>)}</ul><button className="botao largo">Salvar</button></form>);

// ---------- produtos, código e rótulo ----------
/** Produto de fora vira um alimento seu: funciona sem internet da próxima vez. */
function guardarProduto(p) {
  const ja = porCodigo(p.codigo);
  if (ja) return ja;
  const id = E.guardar('alimentos', { nome: p.nome, porcao: p.porcao || 100, kcal: p.kcal, p: p.p, c: p.c, g: p.g, fibra: p.fibra, codigo: p.codigo, fonte: 'Open Food Facts' });
  refazerIndice();
  return alimento(id);
}
function Codigo({ pronto }) {
  const [v, setV] = useState(''), [ocupado, setOcupado] = useState(false);
  const ir = async (codigo) => { if (codigo.length < 6) { toast('Escreva o código inteiro.'); return; } setOcupado(true); try { pronto(porCodigo(codigo) ?? guardarProduto(await IA.produto(codigo))); } catch (e) { toast(e.message); } finally { setOcupado(false); } };
  const lerCamera = async () => {
    const f = await escolherFoto();
    if (!f) return;
    const [x] = await new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a'] }).detect(await createImageBitmap(f)).catch(() => []);
    if (!x) { toast('Não achei o código na foto. Escreva os números.'); return; }
    setV(x.rawValue); ir(x.rawValue);
  };
  return <form onSubmit={(e) => { e.preventDefault(); ir(v.replace(/\D/g, '')); }}><Campo id="cb" nome="Números embaixo das barras" inputMode="numeric" maxLength={14} placeholder="789…" value={v} autoFocus onChange={(e) => setV(e.target.value)} />
    <div className="linha mt-3"><button className="botao" disabled={ocupado}>{ocupado ? 'Buscando…' : 'Buscar'}</button>{'BarcodeDetector' in globalThis && <button type="button" className="botao secundario" onClick={lerCamera}><Icone n="camera" /> Ler pela câmera</button>}<button type="button" className="botao discreto" data-rotulo onClick={() => lerRotulo(pronto)}><Icone n="camera" /> Fotografar o rótulo</button></div>
    <p className="apoio mt-3">A busca usa o Open Food Facts, base aberta com produtos brasileiros.</p></form>;
}
export const folhaCodigo = (pronto) => abrirFolha('Código de barras', <Codigo pronto={pronto} />);
async function lerRotulo(pronto) {
  const f = await escolherFoto();
  if (!f) return;
  toast('Lendo o rótulo…');
  try { const r = await IA.lerRotulo(await paraTexto(await reduzir(f, 1400))); folhaCadastro({ ...r, nome: r.nome ?? '', lido: true }, pronto); } catch (e) { toast(e.message); }
}

const CAMPOS = [['po', 'Porção (g ou ml)', 'porcao', '30'], ['kc', 'Calorias (kcal)', 'kcal', '120'], ['ca', 'Carboidrato (g)', 'c', '10'], ['pr', 'Proteína (g)', 'p', '5'], ['go', 'Gordura (g)', 'g', '3'], ['fi', 'Fibra (g)', 'fibra', '0']];
function Cadastro({ v, pronto }) {
  const [avisou, setAvisou] = useState(false);
  return <form onSubmit={(e) => {
    e.preventDefault();
    const x = (id) => lerNumero(e.target.elements[id].value), po = x('po'), kc = x('kc'), macros = x('pr') * 4 + x('ca') * 4 + x('go') * 9;
    if (!(po > 0)) { toast('Escreva o tamanho da porção.'); return; }
    // Conta que não fecha é quase sempre número trocado de lugar.
    if (kc > 0 && macros > 0 && (macros > kc * 1.5 + 20 || macros < kc * 0.4 - 20) && !avisou) { setAvisou(true); toast('As calorias não combinam com os outros números. Confira e salve de novo.'); return; }
    const f = 100 / po, id = E.guardar('alimentos', { nome: e.target.elements.nm.value.trim(), porcao: po, kcal: (kc || macros) * f, p: x('pr') * f, c: x('ca') * f, g: x('go') * f, fibra: x('fi') * f, codigo: v.codigo, fonte: v.lido ? 'foto do rótulo' : 'você' }, v.id);
    refazerIndice(); fecharFolha(); pronto?.(alimento(id));
  }}>{v.lido ? <Aviso>Lido da foto. Confira cada número com o rótulo antes de salvar.</Aviso> : <p className="apoio">Copie do rótulo os valores de uma porção.</p>}
    <Campo id="nm" nome="Nome" maxLength={100} defaultValue={v.nome ?? ''} required /><div className="grade-2">{CAMPOS.map(([id, nome, k, ex]) => <Campo key={id} id={id} nome={nome} inputMode="decimal" placeholder={ex} defaultValue={v[k] == null ? '' : semPonto(v[k])} />)}</div><button className="botao largo mt-3">Salvar</button></form>;
}
export const folhaCadastro = (v = {}, pronto) => abrirFolha(v.id ? 'Editar alimento' : 'Cadastrar alimento', <Cadastro v={v} pronto={pronto} />);

// ---------- foto do prato ----------
function Foto({ foto, data, refeicao, pronto }) {
  const [estado, setEstado] = useState('Ler a foto');
  return <><img className="foto-prato" src={foto} alt="Sua foto da refeição" /><form onSubmit={async (e) => {
    e.preventDefault();
    const dica = e.target.elements.dc.value;
    setEstado('Lendo…');
    try { const r = await IA.lerComida(foto, dica); refazerIndice(); abrirFolha('Confira antes de salvar', <Conferir {...{ inicial: daIa(r.itens), observacao: r.observacao, data, refeicao, foto, pronto }} />); } catch (erro) { toast(erro.message); setEstado('Tentar de novo'); }
  }}><Campo id="dc" nome="Quer contar algo que a foto não mostra?" maxLength={200} placeholder="Ex.: frango frito em óleo" /><button className="botao largo mt-3" disabled={estado === 'Lendo…'}>{estado}</button></form><p className="apoio mt-3">A foto vai para a IA da Cloudflare só para esta leitura e não fica guardada.</p></>;
}
/** A IA diz o que vê e quanto acha que tem; você confere antes de entrar no dia. */
export async function folhaFoto({ data = hoje(), refeicao = refeicaoAgora(), pronto } = {}) {
  const f = await escolherFoto();
  if (!f) return;
  try { const foto = await paraTexto(await reduzir(f)); abrirFolha('Foto do prato', <Foto {...{ foto, data, refeicao, pronto }} />); } catch (e) { toast(e.message); }
}
function Conferir({ inicial, observacao, data, refeicao, foto, pronto }) {
  const [itens, setItens] = useState(inicial), [rf, setRf] = useState(refeicao), certos = itens.filter((i) => i.alimento);
  const por = (k, x) => itens.map((i, j) => (j === k ? x : i));
  const reabrir = (lista) => abrirFolha('Confira antes de salvar', <Conferir {...{ inicial: lista, observacao, data, refeicao: rf, foto, pronto }} />);
  return <>{foto && <img className="foto-prato baixa" src={foto} alt="" />}{itens.length ? <p className="apoio">Foto não pesa comida: as gramas são um palpite. Ajuste o que souber.</p> : <p className="vazio">Não reconheci comida nesta foto. Escreva no chat o que comeu.</p>}
    <ul className="lista">{itens.map((i, k) => <li key={`${i.texto}${k}`} className="linha sem-quebra conferir"><span className="corpo"><span className="nome">{i.alimento ? i.nome : i.texto}</span><br /><span className="meta">{i.alimento ? `${n0(i.kcal)} kcal${i.duvida ? ' · confira' : ''}` : 'não está na tabela'}</span></span>
      {i.alimento && <><input id={`g${k}`} aria-label={`Gramas de ${i.nome}`} inputMode="numeric" defaultValue={Math.round(i.gramas)} onBlur={(e) => setItens(por(k, { ...i, ...item(i.alimento, Math.min(5000, lerNumero(e.target.value) || 1)) }))} /><span>g</span></>}
      <Redondo icone="trocar" nome={`Trocar ${i.texto}`} data-trocar={k} onClick={() => folhaBusca({ texto: i.texto, aoEscolher: (a) => reabrir(por(k, { texto: i.texto, alimento: a, ...item(a, i.gramas || i.quantidade || a.d || 100) })) })} /><Redondo icone="x" nome={`Tirar ${i.texto}`} onClick={() => setItens(itens.filter((_, j) => j !== k))} /></li>)}</ul>
    {observacao && <p className="apoio">{observacao}</p>}<label className="campo" htmlFor="rfc">Refeição</label><Refeicoes id="rfc" value={rf} onChange={(e) => setRf(e.target.value)} />
    {certos.length > 0 && <><Nutri de={E.somar(certos)} /><button type="button" className="botao largo" data-ok onClick={() => { const lista = certos.map((i) => ({ ...i, data, refeicao: rf, origem: 'foto' })); fecharFolha(); if (pronto) pronto(E.guardarVarios('comidas', lista), rf); else incluirVarios(lista, 'Refeição salva.'); }}>Salvar no dia</button></>}</>;
}
