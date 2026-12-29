// Folhas de comida: buscar e incluir, ajustar a quantidade, cadastrar alimento e ler foto. Usadas por Hoje, Conversa e Plano.
import * as E from '../nucleo/estado.js';
import * as IA from '../nucleo/ia.js';
import { abrirFolha, escolherFoto, esc, fecharFolha, ICONES, lerNumero, n0, n1, toast } from '../nucleo/ui.js';
import { alimento, buscar, calcular, emMedida, item, medidasDe, montar, porCodigo } from '../regras/alimentos.js';
import { daIa, refeicaoDaHora } from '../regras/conversa.js';
import { hoje } from '../../../js/nucleo/datas.js';
import { paraTexto, reduzir } from '../nucleo/fotos.js';

const agora = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };
export const refeicaoAgora = () => refeicaoDaHora(agora());
export const refazerIndice = () => montar(E.lista('alimentos'));
export const quantia = (i) => { const m = emMedida(alimento(i.alimentoId), i.gramas); return m ? `${m} · ${n0(i.gramas)} g` : `${n0(i.gramas)} g`; };
export const opcoesRefeicao = (sel) => E.REFEICOES.map(([id, nome]) => `<option value="${id}"${id === sel ? ' selected' : ''}>${nome}</option>`).join('');
const resumoNutri = (x) => `<strong>${n0(x.kcal)} kcal</strong> · proteína ${n1(x.p)} g · carboidrato ${n1(x.c)} g · gordura ${n1(x.g)} g`;

/** Escolhe quanto comeu de um alimento. `pronto(gramas, refeicao)` grava. */
export function folhaQuantidade(a, { gramas = a.d ?? 100, refeicao, titulo = a.n, botao = 'Incluir', excluir, pronto }) {
  const c = abrirFolha(titulo, `<form><div class="grade-2"><div><label class="campo" for="qt">Quantidade</label><input id="qt" type="text" inputmode="decimal" autocomplete="off"></div>
    <div><label class="campo" for="md">Medida</label><select id="md">${medidasDe(a).map(([n, g], i) => `<option value="${i}">${n === 'g' ? 'gramas' : `${esc(n)} (${n1(g)} g)`}</option>`).join('')}</select></div></div>
    ${refeicao ? `<label class="campo" for="rf">Refeição</label><select id="rf">${opcoesRefeicao(refeicao)}</select>` : ''}
    <p class="nutri" role="status"></p><div class="linha"><button class="botao">${esc(botao)}</button>${excluir ? '<button type="button" class="botao perigo" data-x>Excluir</button>' : ''}</div></form>`);
  const qt = c.querySelector('#qt'), md = c.querySelector('#md'), m = medidasDe(a);
  // Abre na medida de cozinha quando a quantidade bate certo com ela.
  const i = m.findIndex(([n, g], k) => k > 0 && ['unidade', 'fatia', 'filé', 'concha', 'colher de sopa', 'scoop', 'copo'].includes(n) && Math.abs(gramas / g - Math.round(gramas / g * 2) / 2) < 0.02 && gramas / g <= 12);
  md.value = Math.max(0, i);
  qt.value = n1(gramas / m[md.value][1]).replace('.', '');
  const total = () => lerNumero(qt.value) * m[md.value][1], mostrar = () => { c.querySelector('.nutri').innerHTML = resumoNutri(calcular(a, total())); };
  let antes = +md.value;
  md.onchange = () => { qt.value = n1(lerNumero(qt.value) * m[antes][1] / m[md.value][1]).replace('.', ''); antes = +md.value; mostrar(); };
  qt.oninput = mostrar;
  mostrar();
  if (excluir) c.querySelector('[data-x]').onclick = () => { fecharFolha(); excluir(); };
  c.querySelector('form').onsubmit = (e) => {
    e.preventDefault();
    const g = total();
    if (!(g > 0) || g > 5000) { toast('Escreva uma quantidade entre 1 e 5.000 gramas.'); qt.focus(); return; }
    fecharFolha();
    pronto(g, c.querySelector('#rf')?.value);
  };
  setTimeout(() => qt.select(), 60);
}

export function editarComida(id) {
  const x = E.lista('comidas').find((i) => i.id === id);
  if (!x) return;
  // Alimento que saiu da base (ou veio de outro aparelho) ainda pode ser ajustado: a conta sai do próprio registro.
  const a = alimento(x.alimentoId) ?? { id: x.alimentoId, n: x.nome, g: ['kcal', 'p', 'c', 'g', 'fibra'].map((k) => x.gramas ? x[k] / x.gramas * 100 : 0), m: {} };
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

/** Folha de busca. `aoEscolher(alimento)` troca o destino (usado para corrigir um item da conversa). */
export function folhaBusca({ data = hoje(), refeicao = refeicaoAgora(), texto = '', aoEscolher } = {}) {
  refazerIndice();
  const c = abrirFolha(aoEscolher ? 'Escolher alimento' : 'Incluir comida', `<label class="campo" for="bq">Buscar alimento</label><input id="bq" type="search" autocomplete="off" placeholder="Ex.: frango grelhado" value="${esc(texto)}">
    <div class="chips mt-2">${aoEscolher ? '' : `<button type="button" class="chip" data-foto>${ICONES.camera} Foto do prato</button>`}<button type="button" class="chip" data-codigo>${ICONES.codigo} Código de barras</button><button type="button" class="chip" data-novo>${ICONES.mais} Cadastrar</button></div>
    <div class="achados"></div>`);
  const q = c.querySelector('#bq'), l = c.querySelector('.achados');
  const escolher = (a) => { fecharFolha(); if (aoEscolher) aoEscolher(a); else folhaQuantidade(a, { refeicao, pronto: (g, r) => incluir(a, data, r, g) }); };
  const linha = (a) => `<li><button type="button" class="item" data-id="${esc(a.id)}"><span class="corpo"><span class="nome">${esc(a.n)}</span><br><span class="meta">${n0(a.g[0])} kcal em 100 g · proteína ${n1(a.g[1])} g${a.meu ? ' · seu' : ''}</span></span>${ICONES.mais}</button></li>`;
  function recentes() {
    const vistos = new Map();
    for (const x of E.lista('comidas').sort((a, b) => (a.data + a.id < b.data + b.id ? 1 : -1))) if (!vistos.has(x.alimentoId) && alimento(x.alimentoId)) { vistos.set(x.alimentoId, alimento(x.alimentoId)); if (vistos.size >= 12) break; }
    return [...vistos.values()];
  }
  function desenhar() {
    const t = q.value.trim(), prontas = !t && !aoEscolher ? E.lista('prontas') : [], r = t ? buscar(t, 25).map((x) => x.alimento) : recentes();
    l.innerHTML = `${prontas.length ? `<h3 class="grupo-titulo">Suas refeições prontas</h3><ul class="lista">${prontas.map((p) => `<li><button type="button" class="item" data-pronta="${esc(p.id)}"><span class="corpo"><span class="nome">${esc(p.nome)}</span><br><span class="meta">${p.itens.length} itens · ${n0(E.somar(p.itens).kcal)} kcal</span></span>${ICONES.mais}</button></li>`).join('')}</ul>` : ''}
      ${!t && r.length ? '<h3 class="grupo-titulo">Recentes</h3>' : ''}<ul class="lista">${r.map(linha).join('')}</ul>
      ${t && !r.length ? '<p class="vazio">Não achei na tabela. Tente outro nome, busque o produto ou cadastre.</p>' : ''}${t.length >= 3 ? `<button type="button" class="botao secundario largo mt-3" data-web>Buscar “${esc(t)}” entre produtos de mercado</button>` : ''}`;
  }
  q.oninput = desenhar;
  desenhar();
  l.onclick = async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.id) escolher(alimento(b.dataset.id));
    if (b.dataset.pronta) { fecharFolha(); usarPronta(b.dataset.pronta, data, refeicao); }
    if ('web' in b.dataset) {
      b.disabled = true; b.textContent = 'Buscando…';
      try {
        const { produtos } = await IA.produtos(q.value.trim());
        l.innerHTML = produtos.length ? `<h3 class="grupo-titulo">Produtos</h3><ul class="lista">${produtos.map((p, i) => `<li><button type="button" class="item" data-p="${i}"><span class="corpo"><span class="nome">${esc(p.nome)}</span><br><span class="meta">${n0(p.kcal)} kcal em 100 g · proteína ${n1(p.p)} g</span></span>${ICONES.mais}</button></li>`).join('')}</ul><p class="apoio">Dados do Open Food Facts, preenchidos pela comunidade. Confira com o rótulo.</p>` : '<p class="vazio">Nenhum produto encontrado.</p>';
        l.querySelectorAll('[data-p]').forEach((x) => { x.onclick = (ev) => { ev.stopPropagation(); escolher(guardarProduto(produtos[x.dataset.p])); }; });
      } catch (erro) { toast(erro.message); desenhar(); }
    }
  };
  c.querySelector('[data-foto]')?.addEventListener('click', () => folhaFoto({ data, refeicao }));
  c.querySelector('[data-codigo]').onclick = () => folhaCodigo(escolher);
  c.querySelector('[data-novo]').onclick = () => folhaCadastro({ nome: q.value.trim() }, escolher);
  setTimeout(() => q.focus(), 60);
}

export function usarPronta(id, data, refeicao) {
  const p = E.lista('prontas').find((x) => x.id === id);
  if (!p) return;
  const ids = E.guardarVarios('comidas', p.itens.map((i) => ({ ...i, data, refeicao, origem: 'pronta' })));
  toast(`${p.nome}: ${n0(E.somar(p.itens).kcal)} kcal.`, { texto: 'Desfazer', fazer: () => E.excluir('comidas', ids) });
}
export function folhaPronta(itens) {
  const c = abrirFolha('Salvar refeição pronta', `<p class="apoio">Da próxima vez ela entra com um toque.</p><form><label class="campo" for="np">Nome</label><input id="np" type="text" maxlength="60" placeholder="Ex.: Almoço de treino" required><ul class="mt-3">${itens.map((i) => `<li>${esc(i.nome)}, ${n0(i.gramas)} g</li>`).join('')}</ul><button class="botao largo">Salvar</button></form>`);
  c.querySelector('form').onsubmit = (e) => { e.preventDefault(); E.guardar('prontas', { nome: c.querySelector('#np').value.trim(), itens }); fecharFolha(); toast('Refeição pronta salva. Ela aparece em Incluir comida.'); };
}

/** Produto de fora vira um alimento seu: funciona sem internet da próxima vez. */
function guardarProduto(p) {
  const ja = porCodigo(p.codigo);
  if (ja) return ja;
  const id = E.guardar('alimentos', { nome: p.nome, porcao: p.porcao || 100, kcal: p.kcal, p: p.p, c: p.c, g: p.g, fibra: p.fibra, codigo: p.codigo, fonte: 'Open Food Facts' });
  refazerIndice();
  return alimento(id);
}

export function folhaCodigo(pronto) {
  const c = abrirFolha('Código de barras', `<form><label class="campo" for="cb">Números embaixo das barras</label><input id="cb" type="text" inputmode="numeric" autocomplete="off" maxlength="14" placeholder="789…"><div class="linha mt-3"><button class="botao">Buscar</button>${'BarcodeDetector' in globalThis ? `<button type="button" class="botao secundario" data-ler>${ICONES.camera} Ler pela câmera</button>` : ''}<button type="button" class="botao discreto" data-rotulo>${ICONES.camera} Fotografar o rótulo</button></div></form><p class="apoio mt-3">A busca usa o Open Food Facts, base aberta com produtos brasileiros.</p>`);
  const campo = c.querySelector('#cb');
  const buscarCodigo = async (codigo) => {
    const ja = porCodigo(codigo);
    if (ja) return pronto(ja);
    const p = await IA.produto(codigo);
    pronto(guardarProduto(p));
  };
  c.querySelector('form').onsubmit = async (e) => {
    e.preventDefault();
    const codigo = campo.value.replace(/\D/g, ''), b = c.querySelector('.botao');
    if (codigo.length < 6) { toast('Escreva o código inteiro.'); return; }
    b.disabled = true;
    try { await buscarCodigo(codigo); } catch (erro) { toast(erro.message); b.disabled = false; }
  };
  c.querySelector('[data-ler]')?.addEventListener('click', async () => {
    const f = await escolherFoto();
    if (!f) return;
    try {
      const [x] = await new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a'] }).detect(await createImageBitmap(f));
      if (!x) { toast('Não achei o código na foto. Escreva os números.'); return; }
      campo.value = x.rawValue;
      await buscarCodigo(x.rawValue);
    } catch (erro) { toast(erro.message); }
  });
  c.querySelector('[data-rotulo]').onclick = () => lerRotulo(pronto);
  setTimeout(() => campo.focus(), 60);
}
async function lerRotulo(pronto) {
  const f = await escolherFoto();
  if (!f) return;
  toast('Lendo o rótulo…');
  try {
    const r = await IA.lerRotulo(await paraTexto(await reduzir(f, 1400)));
    folhaCadastro({ nome: r.nome ?? '', porcao: r.porcao, kcal: r.kcal, p: r.p, c: r.c, g: r.g, fibra: r.fibra, lido: true }, pronto);
  } catch (e) { toast(e.message); }
}

export function folhaCadastro(v = {}, pronto) {
  const campo = (id, nome, valor, ex) => `<div><label class="campo" for="${id}">${nome}</label><input id="${id}" type="text" inputmode="decimal" autocomplete="off" value="${valor == null ? '' : esc(n1(valor).replace('.', ''))}" placeholder="${ex}"></div>`;
  const c = abrirFolha(v.id ? 'Editar alimento' : 'Cadastrar alimento', `${v.lido ? '<p class="aviso-caixa">Lido da foto. Confira cada número com o rótulo antes de salvar.</p>' : '<p class="apoio">Copie do rótulo os valores de uma porção.</p>'}<form><label class="campo" for="nm">Nome</label><input id="nm" type="text" maxlength="100" value="${esc(v.nome ?? '')}" required>
    <div class="grade-2">${campo('po', 'Porção (g ou ml)', v.porcao, '30')}${campo('kc', 'Calorias (kcal)', v.kcal, '120')}${campo('ca', 'Carboidrato (g)', v.c, '10')}${campo('pr', 'Proteína (g)', v.p, '5')}${campo('go', 'Gordura (g)', v.g, '3')}${campo('fi', 'Fibra (g)', v.fibra, '0')}</div><button class="botao largo mt-3">Salvar</button></form>`);
  c.querySelector('form').onsubmit = (e) => {
    e.preventDefault();
    const x = (id) => lerNumero(c.querySelector(`#${id}`).value), po = x('po'), kc = x('kc'), macros = x('pr') * 4 + x('ca') * 4 + x('go') * 9;
    if (!(po > 0)) { toast('Escreva o tamanho da porção.'); return; }
    // Conta que não fecha é quase sempre número trocado de lugar.
    if (kc > 0 && macros > 0 && (macros > kc * 1.5 + 20 || macros < kc * 0.4 - 20) && !c.dataset.avisou) { c.dataset.avisou = '1'; toast('As calorias não combinam com os outros números. Confira e salve de novo.'); return; }
    const f = 100 / po, id = E.guardar('alimentos', { nome: c.querySelector('#nm').value.trim(), porcao: po, kcal: (kc || macros) * f, p: x('pr') * f, c: x('ca') * f, g: x('go') * f, fibra: x('fi') * f, codigo: v.codigo, fonte: v.lido ? 'foto do rótulo' : 'você' }, v.id);
    refazerIndice();
    fecharFolha();
    pronto?.(alimento(id));
  };
}

/** Foto do prato: a IA diz o que vê e quanto acha que tem; você confere antes de entrar no dia. */
export async function folhaFoto({ data = hoje(), refeicao = refeicaoAgora(), pronto } = {}) {
  const f = await escolherFoto();
  if (!f) return;
  let foto;
  try { foto = await paraTexto(await reduzir(f)); } catch (e) { toast(e.message); return; }
  const c = abrirFolha('Foto do prato', `<img class="foto-prato" src="${foto}" alt="Sua foto da refeição"><form data-dica><label class="campo" for="dc">Quer contar algo que a foto não mostra?</label><input id="dc" type="text" maxlength="200" placeholder="Ex.: frango frito em óleo, prato de sobremesa"><button class="botao largo mt-3">Ler a foto</button></form><p class="apoio mt-3">A foto vai para a IA da Cloudflare só para esta leitura e não fica guardada.</p>`);
  c.querySelector('form').onsubmit = async (e) => {
    e.preventDefault();
    const b = c.querySelector('.botao');
    b.disabled = true; b.textContent = 'Lendo…';
    try {
      const r = await IA.lerComida(foto, c.querySelector('#dc').value);
      refazerIndice();
      conferirItens({ itens: daIa(r.itens), observacao: r.observacao, data, refeicao, foto, pronto });
    } catch (erro) { toast(erro.message); b.disabled = false; b.textContent = 'Tentar de novo'; }
  };
}
export function conferirItens({ itens, observacao, data, refeicao, foto, pronto }) {
  const c = abrirFolha('Confira antes de salvar', '<div data-lista></div>'), l = c.firstElementChild;
  const desenhar = () => {
    const certos = itens.filter((i) => i.alimento), t = E.somar(certos);
    l.innerHTML = `${foto ? `<img class="foto-prato baixa" src="${foto}" alt="">` : ''}${itens.length ? '<p class="apoio">Foto não pesa comida: as gramas são um palpite. Ajuste o que souber.</p>' : '<p class="vazio">Não reconheci comida nesta foto. Escreva no chat o que comeu.</p>'}
      <ul class="lista">${itens.map((i, k) => `<li class="linha sem-quebra conferir"><span class="corpo"><span class="nome">${esc(i.alimento ? i.nome : i.texto)}</span><br><span class="meta">${i.alimento ? `${n0(i.kcal)} kcal${i.duvida ? ' · confira' : ''}` : 'não está na tabela'}</span></span>${i.alimento ? `<label class="visual-oculto" for="g${k}">Gramas de ${esc(i.nome)}</label><input id="g${k}" data-g="${k}" type="text" inputmode="numeric" value="${Math.round(i.gramas)}"><span>g</span>` : ''}<button type="button" class="icone-botao" data-trocar="${k}" aria-label="Trocar ${esc(i.texto)}">${ICONES.trocar}</button><button type="button" class="icone-botao" data-tirar="${k}" aria-label="Tirar ${esc(i.texto)}">${ICONES.x}</button></li>`).join('')}</ul>
      ${observacao ? `<p class="apoio">${esc(observacao)}</p>` : ''}<label class="campo" for="rfc">Refeição</label><select id="rfc">${opcoesRefeicao(refeicao)}</select>${certos.length ? `<p class="nutri">${resumoNutri(t)}</p><button type="button" class="botao largo" data-ok>Salvar no dia</button>` : ''}`;
  };
  desenhar();
  l.onchange = (e) => {
    if (e.target.id === 'rfc') refeicao = e.target.value;
    if (e.target.dataset.g) { const k = +e.target.dataset.g; itens[k] = { ...itens[k], ...item(itens[k].alimento, Math.min(5000, lerNumero(e.target.value) || 1)) }; desenhar(); }
  };
  l.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.tirar) { itens.splice(+b.dataset.tirar, 1); desenhar(); }
    if (b.dataset.trocar) { const k = +b.dataset.trocar, x = itens[k]; folhaBusca({ texto: x.texto, aoEscolher: (a) => { itens[k] = { texto: x.texto, alimento: a, ...item(a, x.gramas || x.quantidade || a.d || 100) }; conferirItens({ itens, observacao, data, refeicao, foto, pronto }); } }); }
    if ('ok' in b.dataset) {
      const ids = E.guardarVarios('comidas', itens.filter((i) => i.alimento).map((i) => ({ ...i, data, refeicao, origem: 'foto' })));
      fecharFolha();
      if (pronto) pronto(ids, refeicao); else toast('Refeição salva.', { texto: 'Desfazer', fazer: () => E.excluir('comidas', ids) });
    }
  };
}
