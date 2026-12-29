// Conversa: você escreve o que comeu e entra no dia na hora. Peso e água também. A IA só entra quando falta entender algo, a pedido.
import * as E from '../nucleo/estado.js';
import * as IA from '../nucleo/ia.js';
import { hoje, dataCurta } from '../../../js/nucleo/datas.js';
import { esc, ICONES, n0, n1, toast } from '../nucleo/ui.js';
import { alimento, item } from '../regras/alimentos.js';
import { daIa, emGramas, entender } from '../regras/conversa.js';
import { sugerir } from '../regras/cardapio.js';
import { diaDaSemana, metasDoDia, tipoDoDia } from '../nucleo/contexto.js';
import { editarComida, folhaBusca, folhaCadastro, folhaCodigo, folhaFoto, folhaQuantidade, incluir, quantia, refazerIndice, refeicaoAgora } from './comida.js';

const CHAVE = 'prato.conversa', MAX = 60;
let falas = null, pensando = false;
const ler = () => { if (!falas) { try { const l = JSON.parse(localStorage.getItem(CHAVE) ?? '[]'); falas = Array.isArray(l) ? l.filter((x) => x && typeof x === 'object') : []; } catch { falas = []; } } return falas; };
const guardar = () => { falas = ler().slice(-MAX); try { localStorage.setItem(CHAVE, JSON.stringify(falas)); } catch { /* sem espaço: a conversa vale só até fechar */ } };
const dizer = (f) => { ler().push({ em: new Date().toISOString(), ...f }); guardar(); };

const AJUDA = 'Escreva como você fala: “almocei 150 g de arroz, 1 concha de feijão e 1 filé de frango”. Também entendo “peso 80,5”, “bebi 500 ml de água”, “quanto falta?”, “o que comer no jantar?” e “apaga o último”.';
function resumoDoDia(data) {
  const t = E.somar(E.comidasDoDia(data)), m = metasDoDia(data);
  if (!m) return `Até agora: ${n0(t.kcal)} kcal e ${n0(t.p)} g de proteína.`;
  const f = m.kcal - t.kcal, p = m.p - t.p;
  return `Você comeu ${n0(t.kcal)} de ${n0(m.kcal)} kcal. ${f > 0 ? `Faltam ${n0(f)} kcal` : `Passou ${n0(-f)} kcal`}${p > 5 ? ` e ${n0(p)} g de proteína` : ', com a proteína em dia'}.`;
}
function sugestao(refeicao, data) {
  const m = metasDoDia(data), t = E.somar(E.comidasDoDia(data)), pf = E.obter().perfil;
  if (!m) return dizer({ de: 'app', texto: 'Preencha o perfil primeiro: sem as suas metas eu não sei quanto sugerir.', href: '#/perfil' });
  const s = sugerir({ metas: m, comido: t, refeicao, dia: diaDaSemana(data), perfil: pf, trocas: E.obter().cardapio.trocas });
  dizer({ de: 'app', texto: `${m.kcal - t.kcal < 150 ? 'O dia já está quase fechado, então algo leve.' : 'Cabe no que falta hoje:'} ${E.nomeRefeicao(s.refeicao)} com ${n0(E.somar(s.itens).kcal)} kcal e ${n0(E.somar(s.itens).p)} g de proteína.`, proposta: s, data });
}

/** Recebe a frase, faz o que ela pede e responde. */
export function receber(texto, data = hoje()) {
  refazerIndice();
  dizer({ de: 'voce', texto });
  const d = new Date(), r = entender(texto, { hora: d.getHours() + d.getMinutes() / 60 });
  if (r.tipo === 'comida') {
    const certos = r.itens.filter((i) => i.alimento), ids = E.guardarVarios('comidas', certos.map((i) => ({ ...i, data, refeicao: r.refeicao, origem: 'conversa' })));
    const extras = Object.fromEntries(ids.map((id, k) => [id, { estimada: certos[k].estimada, duvida: certos[k].duvida, opcoes: certos[k].duvida ? certos[k].opcoes.slice(0, 3).map((o) => o.id) : [] }]));
    dizer({ de: 'app', ids, extras, refeicao: r.refeicao, data, faltam: r.itens.filter((i) => !i.alimento).map((i) => ({ texto: i.texto, quantidade: i.quantidade, medida: i.medida, opcoes: i.opcoes.slice(0, 4).map((o) => o.id) })) });
  } else if (r.tipo === 'peso') {
    const antes = E.ultima('peso'), id = E.medir(data, { peso: r.kg }), dif = antes && antes.data !== data ? r.kg - antes.peso : null;
    dizer({ de: 'app', texto: `Peso de ${n1(r.kg)} kg guardado.${dif ? ` São ${n1(Math.abs(dif))} kg a ${dif > 0 ? 'mais' : 'menos'} que em ${dataCurta(antes.data)}. Vale olhar a tendência: água muda o peso de um dia para o outro.` : ''}`, href: '#/corpo', medida: id });
  } else if (r.tipo === 'agua') { E.beber(r.ml, data); dizer({ de: 'app', texto: `Mais ${n0(r.ml)} ml. Hoje são ${n1(E.aguaDoDia(data) / 1000)} L${metasDoDia(data) ? ` de ${n1(metasDoDia(data).agua / 1000)}` : ''}.` }); } else if (r.tipo === 'desfazer') {
    const u = ler().findLast((f) => f.ids?.some((id) => E.obter().comidas[id] && !E.obter().comidas[id].excluido));
    if (u) { E.excluir('comidas', u.ids); dizer({ de: 'app', texto: 'Tirei a última refeição que você escreveu aqui.' }); } else dizer({ de: 'app', texto: 'Não achei nada desta conversa para apagar. Em Hoje, toque no item para excluir.' });
  } else if (r.tipo === 'resumo') dizer({ de: 'app', texto: resumoDoDia(data) }); else if (r.tipo === 'sugestao') sugestao(r.refeicao, data);
  else if (r.tipo === 'pergunta') dizer({ de: 'app', texto: 'Para dúvidas assim eu uso a IA. Ela pode errar; o plano e as contas continuam saindo das fontes do app.', perguntar: r.texto }); else dizer({ de: 'app', texto: AJUDA });
}

function falaHtml(f, k) {
  if (f.de === 'voce') return `<li class="fala minha"><p>${esc(f.texto)}</p></li>`;
  const vivos = (f.ids ?? []).map((id) => ({ id, ...E.obter().comidas[id] })).filter((x) => x.nome), t = E.somar(vivos);
  const itens = f.ids ? `${vivos.length ? `<p class="fala-titulo">Entrou em ${esc(E.nomeRefeicao(f.refeicao).toLowerCase())}: <strong>${n0(t.kcal)} kcal</strong> e ${n0(t.p)} g de proteína</p><ul class="lista">${vivos.map((i) => {
    const x = f.extras?.[i.id] ?? {};
    return `<li><button type="button" class="item" data-editar="${esc(i.id)}"><span class="corpo"><span class="nome">${esc(i.nome)}</span><br><span class="meta">${esc(quantia(i))}${x.estimada ? ' · porção estimada' : ''}</span></span><span class="num kcal">${n0(i.kcal)}</span></button>${x.duvida ? `<p class="apoio">Não era isso? <button type="button" class="ligacao" data-corrigir="${esc(i.id)}">Trocar</button></p>` : ''}</li>`;
  }).join('')}</ul>${Object.values(f.extras ?? {}).some((x) => x.estimada) ? '<p class="apoio">Toque no item para acertar a quantidade.</p>' : ''}` : f.faltam?.length ? '' : '<p class="apoio">Estes itens saíram do dia.</p>'}` : '';
  const faltam = (f.faltam ?? []).map((x, j) => `<div class="nao-achei"><p>Não achei <strong>${esc(x.texto)}</strong> na tabela.</p><div class="chips">${x.opcoes.map((id) => (alimento(id) ? `<button type="button" class="chip" data-op="${k}.${j}.${esc(id)}">${esc(alimento(id).n)}</button>` : '')).join('')}<button type="button" class="chip" data-op="${k}.${j}.buscar">Buscar</button><button type="button" class="chip" data-op="${k}.${j}.cadastrar">Cadastrar</button><button type="button" class="chip" data-op="${k}.${j}.ia">Perguntar à IA</button></div></div>`).join('');
  const proposta = f.proposta ? `<ul class="lista-simples">${f.proposta.itens.map((i) => `<li><span>${esc(i.nome)}</span><span class="meta">${esc(quantia(i))}</span></li>`).join('')}</ul>${f.aceita ? '<p class="apoio">Já está no dia.</p>' : `<button type="button" class="botao secundario" data-aceitar="${k}">Comi isto</button>`}` : '';
  return `<li class="fala">${f.texto ? `<p>${esc(f.texto)}</p>` : ''}${itens}${faltam}${proposta}${f.perguntar ? `<button type="button" class="botao secundario" data-ia="${k}">Perguntar à IA</button>` : ''}${f.href ? `<a class="botao texto" href="${esc(f.href)}">Abrir</a>` : ''}${f.deIa ? '<p class="apoio">Resposta da IA. Pode ter erro.</p>' : ''}</li>`;
}

export function desenhar(el) {
  refazerIndice();
  let data = hoje();
  const veio = sessionStorage.getItem('prato.falar');
  if (veio) { sessionStorage.removeItem('prato.falar'); try { const v = JSON.parse(veio); data = v.data; receber(v.texto, data); } catch { /* recado estragado: segue vazio */ } }
  const l = ler();
  el.innerHTML = `<div class="conversa"><h2 class="titulo-tela" tabindex="-1">Conversa</h2><ol class="falas" aria-live="polite">${l.length ? l.map(falaHtml).join('') : `<li class="fala"><p>${esc(AJUDA)}</p></li>`}${pensando ? '<li class="fala"><p>Pensando…</p></li>' : ''}</ol>
    <div class="chat-pe"><div class="chips rolavel"><button type="button" class="chip" data-foto>${ICONES.camera} Foto do prato</button><button type="button" class="chip" data-codigo>${ICONES.codigo} Código de barras</button><button type="button" class="chip" data-frase="Quanto falta hoje?">Quanto falta hoje?</button><button type="button" class="chip" data-frase="O que comer agora?">O que comer agora?</button></div>
    <form class="barra-chat"><label class="visual-oculto" for="falar">Mensagem</label><input id="falar" type="text" autocomplete="off" enterkeyhint="send" placeholder="O que você comeu?"><button class="icone-botao enviar" aria-label="Enviar">${ICONES.enviar}</button></form></div></div>`;
  const campo = el.querySelector('#falar'), refazer = () => { desenhar(el); el.querySelector('#falar').focus({ preventScroll: true }); };
  requestAnimationFrame(() => el.querySelector('.fala:last-child')?.scrollIntoView({ block: 'nearest' }));
  el.querySelector('form').onsubmit = (e) => { e.preventDefault(); const v = campo.value.trim(); if (v) { receber(v); refazer(); } };
  el.querySelector('[data-foto]').onclick = () => folhaFoto({ pronto: (ids, refeicao) => { dizer({ de: 'voce', texto: 'Foto do prato' }); dizer({ de: 'app', ids, extras: {}, refeicao, data: hoje() }); refazer(); } });
  el.querySelector('[data-codigo]').onclick = () => folhaCodigo((a) => folhaQuantidade(a, { refeicao: refeicaoAgora(), pronto: (g, r) => incluir(a, hoje(), r, g, 'codigo') }));
  const chamarIa = async (fazer) => { pensando = true; refazer(); try { await fazer(); } catch (e) { toast(e.message); } finally { pensando = false; refazer(); } };
  const resolver = (k, j, a) => {
    const f = ler()[k], x = f.faltam[j], { gramas } = emGramas(a, x.quantidade, x.medida), id = E.guardar('comidas', { ...item(a, gramas), data: f.data ?? hoje(), refeicao: f.refeicao, origem: 'conversa' });
    f.faltam.splice(j, 1); f.ids.push(id); (f.extras ??= {})[id] = { estimada: true }; guardar(); refazer();
  };
  el.querySelector('.falas').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const v = b.dataset;
    if (v.editar) editarComida(v.editar);
    if (v.corrigir) { const x = E.obter().comidas[v.corrigir]; folhaBusca({ texto: '', aoEscolher: (a) => { E.guardar('comidas', { ...x, ...item(a, x.gramas) }, v.corrigir); const f = ler().find((y) => y.extras?.[v.corrigir]); if (f) { f.extras[v.corrigir] = { estimada: true }; guardar(); } refazer(); } }); }
    if (v.aceitar) { const f = ler()[v.aceitar]; E.guardarVarios('comidas', f.proposta.itens.map((i) => ({ ...i, data: f.data, refeicao: f.proposta.refeicao, origem: 'cardapio' }))); f.aceita = true; guardar(); refazer(); }
    if (v.op) {
      const [k, j, ...r] = v.op.split('.'), qual = r.join('.'), x = ler()[k].faltam[j];
      if (qual === 'buscar') folhaBusca({ texto: x.texto, aoEscolher: (a) => resolver(k, j, a) });
      else if (qual === 'cadastrar') folhaCadastro({ nome: x.texto }, (a) => resolver(k, j, a));
      else if (qual === 'ia') chamarIa(async () => {
        const [i] = daIa((await IA.entenderTexto(x.texto)).itens).filter((y) => y.alimento);
        if (!i) throw Error('Nem a IA achou um parecido na tabela. Cadastre com os dados do rótulo.');
        const f = ler()[k], id = E.guardar('comidas', { ...i, data: f.data ?? hoje(), refeicao: f.refeicao, origem: 'ia' });
        f.faltam.splice(j, 1); f.ids.push(id); (f.extras ??= {})[id] = { estimada: true, duvida: true }; guardar();
      });
      else resolver(k, j, alimento(qual));
    }
    if (v.ia) chamarIa(async () => {
      const f = ler()[v.ia], h = hoje(), m = metasDoDia(h), t = E.somar(E.comidasDoDia(h)), pf = E.obter().perfil;
      // Só o que ajuda a responder: nada de nome, e-mail, nascimento ou foto.
      const { resposta } = await IA.perguntar(f.perguntar, { objetivo: pf.objetivo, tipoDoDia: tipoDoDia(h).tipo, evita: pf.evitar, condicoes: pf.condicoes, metas: m && { kcal: m.kcal, proteina: m.p, carboidrato: m.c, gordura: m.g }, comeuHoje: { kcal: Math.round(t.kcal), proteina: Math.round(t.p) } });
      delete f.perguntar; guardar();
      dizer({ de: 'app', texto: resposta, deIa: true });
    });
  };
  el.querySelectorAll('[data-frase]').forEach((b) => { b.onclick = () => { receber(b.dataset.frase); refazer(); }; });
}
/** Apaga só a conversa; o que entrou no diário fica. */
export function limparConversa() { falas = []; try { localStorage.removeItem(CHAVE); } catch { /* nada a apagar */ } }
