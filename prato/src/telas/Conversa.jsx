// Conversa: você escreve o que comeu e entra no dia na hora. Peso e água também. A IA só entra a pedido.
import { useEffect, useRef, useState } from 'react';
import * as E from '../nucleo/estado.js';
import * as IA from '../nucleo/ia.js';
import { hoje, dataCurta } from '../../../public/js/nucleo/datas.js';
import { n0, n1 } from '../nucleo/util.js';
import { alimento, item } from '../regras/alimentos.js';
import { daIa, emGramas, entender } from '../regras/conversa.js';
import { sugerir } from '../regras/cardapio.js';
import { diaDaSemana, metasDoDia, tipoDoDia } from '../nucleo/contexto.js';
import { loja, toast, usar } from '../pecas/loja.js';
import { Icone, Item } from '../pecas/base.jsx';
import { editarComida, folhaBusca, folhaCadastro, folhaCodigo, folhaFoto, folhaQuantidade, incluir, quantia, refazerIndice, refeicaoAgora } from './Comida.jsx';
import { ListaCurta } from './Hoje.jsx';

const CHAVE = 'prato.conversa', MAX = 60;
const ler = () => { try { const l = JSON.parse(localStorage.getItem(CHAVE) ?? '[]'); return Array.isArray(l) ? l.filter((x) => x && typeof x === 'object') : []; } catch { return []; } };
const falas = loja(ler());
const guardar = (l) => { falas.mudar(l.slice(-MAX)); try { localStorage.setItem(CHAVE, JSON.stringify(falas.ler())); } catch { /* sem espaço: a conversa vale só até fechar */ } };
const dizer = (f) => guardar([...falas.ler(), { k: E.novoId(), em: new Date().toISOString(), ...f }]);
const mudar = (f, m) => guardar(falas.ler().map((x) => (x === f ? { ...x, ...m } : x)));
/** Apaga só a conversa; o que entrou no diário fica. */
export function limparConversa() { falas.mudar([]); try { localStorage.removeItem(CHAVE); } catch { /* nada a apagar */ } }
let recado = null;
/** Hoje deixa a frase aqui e abre a Conversa. */
export const falarDepois = (texto, data) => { recado = { texto, data }; };

const AJUDA = 'Escreva como você fala: “almocei 150 g de arroz, 1 concha de feijão e 1 filé de frango”. Também entendo “peso 80,5”, “bebi 500 ml de água”, “quanto falta?”, “o que comer no jantar?” e “apaga o último”.';
function resumoDoDia(data) {
  const t = E.somar(E.comidasDoDia(data)), m = metasDoDia(data);
  if (!m) return `Até agora: ${n0(t.kcal)} kcal e ${n0(t.p)} g de proteína.`;
  const f = m.kcal - t.kcal, p = m.p - t.p;
  return `Você comeu ${n0(t.kcal)} de ${n0(m.kcal)} kcal. ${f > 0 ? `Faltam ${n0(f)} kcal` : `Passou ${n0(-f)} kcal`}${p > 5 ? ` e ${n0(p)} g de proteína` : ', com a proteína em dia'}.`;
}
function sugestao(refeicao, data) {
  const m = metasDoDia(data), t = E.somar(E.comidasDoDia(data)), e = E.obter();
  if (!m) return dizer({ de: 'app', texto: 'Preencha o perfil primeiro: sem as suas metas eu não sei quanto sugerir.', href: '#/perfil' });
  const s = sugerir({ metas: m, comido: t, refeicao, dia: diaDaSemana(data), perfil: e.perfil, trocas: e.cardapio.trocas });
  dizer({ de: 'app', texto: `${m.kcal - t.kcal < 150 ? 'O dia já está quase fechado, então algo leve.' : 'Cabe no que falta hoje:'} ${E.nomeRefeicao(s.refeicao)} com ${n0(E.somar(s.itens).kcal)} kcal e ${n0(E.somar(s.itens).p)} g de proteína.`, proposta: s, data });
}

/** Recebe a frase, faz o que ela pede e responde. */
export function receber(texto, data = hoje()) {
  refazerIndice();
  dizer({ de: 'voce', texto });
  const d = new Date(), r = entender(texto, { hora: d.getHours() + d.getMinutes() / 60 });
  if (r.tipo === 'comida') {
    const certos = r.itens.filter((i) => i.alimento), ids = E.guardarVarios('comidas', certos.map((i) => ({ ...i, data, refeicao: r.refeicao, origem: 'conversa' })));
    dizer({ de: 'app', ids, extras: Object.fromEntries(ids.map((id, k) => [id, { estimada: certos[k].estimada, duvida: certos[k].duvida }])), refeicao: r.refeicao, data, faltam: r.itens.filter((i) => !i.alimento).map((i) => ({ texto: i.texto, quantidade: i.quantidade, medida: i.medida, opcoes: i.opcoes.slice(0, 4).map((o) => o.id) })) });
  } else if (r.tipo === 'peso') {
    const antes = E.ultima('peso'), dif = antes && antes.data !== data ? r.kg - antes.peso : null;
    E.medir(data, { peso: r.kg });
    dizer({ de: 'app', texto: `Peso de ${n1(r.kg)} kg guardado.${dif ? ` São ${n1(Math.abs(dif))} kg a ${dif > 0 ? 'mais' : 'menos'} que em ${dataCurta(antes.data)}. Vale olhar a tendência: água muda o peso de um dia para o outro.` : ''}`, href: '#/corpo' });
  } else if (r.tipo === 'agua') { E.beber(r.ml, data); const m = metasDoDia(data); dizer({ de: 'app', texto: `Mais ${n0(r.ml)} ml. Hoje são ${n1(E.aguaDoDia(data) / 1000)} L${m ? ` de ${n1(m.agua / 1000)}` : ''}.` }); } else if (r.tipo === 'desfazer') {
    const vivo = (id) => E.obter().comidas[id] && !E.obter().comidas[id].excluido, u = falas.ler().findLast((f) => f.ids?.some(vivo));
    if (u) { E.excluir('comidas', u.ids); dizer({ de: 'app', texto: 'Tirei a última refeição que você escreveu aqui.' }); } else dizer({ de: 'app', texto: 'Não achei nada desta conversa para apagar. Em Hoje, toque no item para excluir.' });
  } else if (r.tipo === 'resumo') dizer({ de: 'app', texto: resumoDoDia(data) }); else if (r.tipo === 'sugestao') sugestao(r.refeicao, data);
  else if (r.tipo === 'pergunta') dizer({ de: 'app', texto: 'Para dúvidas assim eu uso a IA. Ela pode errar; o plano e as contas continuam saindo das fontes do app.', perguntar: r.texto }); else dizer({ de: 'app', texto: AJUDA });
}

function Fala({ f, comIa }) {
  if (f.de === 'voce') return <li className="fala minha"><p>{f.texto}</p></li>;
  const vivos = (f.ids ?? []).map((id) => ({ id, ...E.obter().comidas[id] })).filter((x) => x.nome), t = E.somar(vivos), faltam = f.faltam ?? [];
  const resolver = (j, novo, extra) => { const id = E.guardar('comidas', { ...novo, data: f.data ?? hoje(), refeicao: f.refeicao, origem: extra.duvida ? 'ia' : 'conversa' }); mudar(f, { faltam: faltam.filter((_, i) => i !== j), ids: [...f.ids, id], extras: { ...f.extras, [id]: extra } }); };
  const comAlimento = (j) => (a) => resolver(j, item(a, emGramas(a, faltam[j].quantidade, faltam[j].medida).gramas), { estimada: true });
  return <li className="fala">
    {f.texto && <p>{f.texto}</p>}
    {f.ids && vivos.length > 0 && <><p>Entrou em {E.nomeRefeicao(f.refeicao).toLowerCase()}: <strong>{n0(t.kcal)} kcal</strong> e {n0(t.p)} g de proteína</p><ul className="lista">{vivos.map((i) => { const x = f.extras?.[i.id] ?? {}; return <li key={i.id}><Item nome={i.nome} meta={`${quantia(i)}${x.estimada ? ' · porção estimada' : ''}`} fim={<span className="num kcal">{n0(i.kcal)}</span>} data-editar={i.id} onClick={() => editarComida(i.id)} />{x.duvida && <p className="apoio">Não era isso? <button type="button" className="ligacao" onClick={() => folhaBusca({ aoEscolher: (a) => { E.guardar('comidas', { ...E.obter().comidas[i.id], ...item(a, i.gramas) }, i.id); mudar(f, { extras: { ...f.extras, [i.id]: { estimada: true } } }); } })}>Trocar</button></p>}</li>; })}</ul>{Object.values(f.extras ?? {}).some((x) => x.estimada) && <p className="apoio">Toque no item para acertar a quantidade.</p>}</>}
    {f.ids && !vivos.length && !faltam.length && <p className="apoio">Estes itens saíram do dia.</p>}
    {faltam.map((x, j) => <div className="nao-achei" key={x.texto + j}><p>Não achei <strong>{x.texto}</strong> na tabela.</p><div className="chips">{x.opcoes.map((id) => alimento(id) && <button key={id} type="button" className="chip" onClick={() => comAlimento(j)(alimento(id))}>{alimento(id).n}</button>)}<button type="button" className="chip" onClick={() => folhaBusca({ texto: x.texto, aoEscolher: comAlimento(j) })}>Buscar</button><button type="button" className="chip" onClick={() => folhaCadastro({ nome: x.texto }, comAlimento(j))}>Cadastrar</button><button type="button" className="chip" data-ia-texto onClick={() => comIa(async () => { const [i] = daIa((await IA.entenderTexto(x.texto)).itens).filter((y) => y.alimento); if (!i) throw Error('Nem a IA achou um parecido na tabela. Cadastre com os dados do rótulo.'); resolver(j, i, { estimada: true, duvida: true }); })}>Perguntar à IA</button></div></div>)}
    {f.proposta && <><ListaCurta itens={f.proposta.itens} />{f.aceita ? <p className="apoio">Já está no dia.</p> : <button type="button" className="botao secundario" onClick={() => { E.guardarVarios('comidas', f.proposta.itens.map((i) => ({ ...i, data: f.data, refeicao: f.proposta.refeicao, origem: 'cardapio' }))); mudar(f, { aceita: true }); }}>Comi isto</button>}</>}
    {f.perguntar && <button type="button" className="botao secundario" data-ia onClick={() => comIa(async () => {
      const h = hoje(), m = metasDoDia(h), c = E.somar(E.comidasDoDia(h)), pf = E.obter().perfil;
      // Só o que ajuda a responder: nada de nome, e-mail, nascimento ou foto.
      const { resposta } = await IA.perguntar(f.perguntar, { objetivo: pf.objetivo, tipoDoDia: tipoDoDia(h).tipo, evita: pf.evitar, condicoes: pf.condicoes, metas: m && { kcal: m.kcal, proteina: m.p, carboidrato: m.c, gordura: m.g }, comeuHoje: { kcal: Math.round(c.kcal), proteina: Math.round(c.p) } });
      mudar(f, { perguntar: undefined }); dizer({ de: 'app', texto: resposta, deIa: true });
    })}>Perguntar à IA</button>}
    {f.href && <a className="botao texto" href={f.href}>Abrir</a>}{f.deIa && <p className="apoio">Resposta da IA. Pode ter erro.</p>}
  </li>;
}

export default function Conversa() {
  const l = usar(falas), [texto, setTexto] = useState(''), [pensando, setPensando] = useState(false), fim = useRef(null), campo = useRef(null);
  useEffect(() => { if (recado) { const r = recado; recado = null; receber(r.texto, r.data); } }, []);
  useEffect(() => { fim.current?.scrollIntoView({ block: 'end' }); }, [l, pensando]);
  const comIa = async (fazer) => { setPensando(true); try { await fazer(); } catch (e) { toast(e.message); } finally { setPensando(false); } };
  return <div className="conversa"><h2 className="titulo-tela" tabIndex={-1}>Conversa</h2>
    <ol className="falas" aria-live="polite">{l.length ? l.map((f, k) => <Fala key={f.k ?? k} f={f} comIa={comIa} />) : <li className="fala"><p>{AJUDA}</p></li>}{pensando && <li className="fala"><p>Pensando…</p></li>}<li ref={fim} className="fim" aria-hidden="true" /></ol>
    <div className="chat-pe"><div className="chips rolavel"><button type="button" className="chip" onClick={() => folhaFoto({ pronto: (ids, refeicao) => { dizer({ de: 'voce', texto: 'Foto do prato' }); dizer({ de: 'app', ids, extras: {}, refeicao, data: hoje() }); } })}><Icone n="camera" /> Foto do prato</button><button type="button" className="chip" onClick={() => folhaCodigo((a) => folhaQuantidade(a, { refeicao: refeicaoAgora(), pronto: (g, r) => incluir(a, hoje(), r, g, 'codigo') }))}><Icone n="codigo" /> Código de barras</button>{['Quanto falta hoje?', 'O que comer agora?'].map((x) => <button key={x} type="button" className="chip" onClick={() => receber(x)}>{x}</button>)}</div>
      <form className="barra-chat" onSubmit={(e) => { e.preventDefault(); if (texto.trim()) { receber(texto.trim()); setTexto(''); campo.current.focus(); } }}><label className="visual-oculto" htmlFor="falar">Mensagem</label><input id="falar" ref={campo} type="text" autoComplete="off" enterKeyHint="send" placeholder="O que você comeu?" value={texto} onChange={(e) => setTexto(e.target.value)} /><button className="icone-botao enviar" aria-label="Enviar"><Icone n="enviar" /></button></form></div></div>;
}
