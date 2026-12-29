// Corpo: peso, fita e fotos. As fotos ficam só neste aparelho; a leitura por IA é a pedido, a cada vez.
import * as E from '../nucleo/estado.js';
import * as F from '../nucleo/fotos.js';
import * as IA from '../nucleo/ia.js';
import { hoje, dataCurta, dataLonga, diferencaDias } from '../../../js/nucleo/datas.js';
import { abrirFolha, confirmar, escolherFoto, esc, fecharFolha, ICONES, lerNumero, n1, toast } from '../nucleo/ui.js';
import { ERRO_FITA, gorduraFita, massaMagra, ritmoPeso, serieGordura, tendencia } from '../regras/corpo.js';

export const METODOS = { fita: 'fita métrica', balanca: 'balança de bioimpedância', dobras: 'dobras com adipômetro', dxa: 'exame DXA', outro: 'outro método' };
let urls = [];
const soltar = () => { urls.forEach((u) => URL.revokeObjectURL(u)); urls = []; };
const link = (b) => { const u = URL.createObjectURL(b); urls.push(u); return u; };

export function folhaMedir(campos = 'peso') {
  const pf = E.obter().perfil, h = hoje(), v = E.medidas().find((m) => m.data === h) ?? {}, c1 = (id, nome, val, dica) => `<div><label class="campo" for="${id}">${nome}</label><input id="${id}" type="text" inputmode="decimal" autocomplete="off" value="${val ? n1(val) : ''}"${dica ? ` aria-describedby="${id}-d"` : ''}>${dica ? `<p class="apoio" id="${id}-d">${dica}</p>` : ''}</div>`;
  const c = abrirFolha('Medir', `<form><label class="campo" for="dt">Data</label><input id="dt" type="date" max="${h}" value="${h}">${c1('ps', 'Peso (kg)', v.peso, 'Ao acordar, depois do banheiro, sem roupa.')}
    <details ${campos === 'fita' ? 'open' : ''}><summary>Fita métrica (cm)</summary><p class="apoio">Fita justa, sem apertar a pele, no fim de uma respiração normal.</p><div class="grade-2">${c1('ci', 'Cintura', v.cintura, pf.sexo === 'm' ? 'Na parte mais fina.' : 'Na altura do umbigo.')}${c1('pe', 'Pescoço', v.pescoco, 'Logo abaixo do pomo de adão.')}${pf.sexo === 'h' ? '' : c1('qu', 'Quadril', v.quadril, 'Na parte mais larga.')}</div></details>
    <details><summary>Já tenho a gordura medida</summary><div class="grade-2">${c1('go', 'Gordura (%)', v.gordura)}<div><label class="campo" for="me">Como mediu</label><select id="me">${Object.entries(METODOS).filter(([k]) => k !== 'fita').map(([k, n]) => `<option value="${k}"${v.metodo === k ? ' selected' : ''}>${n}</option>`).join('')}</select></div></div></details><button class="botao largo mt-3">Salvar</button></form>`);
  c.querySelector('form').onsubmit = (e) => {
    e.preventDefault();
    const x = (id) => lerNumero(c.querySelector(`#${id}`)?.value), n = { peso: x('ps'), cintura: x('ci'), pescoco: x('pe'), quadril: x('qu'), gordura: x('go') }, LIM = { peso: [30, 300], cintura: [45, 200], pescoco: [25, 70], quadril: [60, 200], gordura: [3, 65] }, data = c.querySelector('#dt').value;
    const dados = Object.fromEntries(Object.entries(n).filter(([, y]) => y > 0)), ruim = Object.entries(dados).find(([k, y]) => y < LIM[k][0] || y > LIM[k][1]);
    if (!Object.keys(dados).length) { toast('Escreva ao menos uma medida.'); return; }
    if (ruim) { toast(`Confira ${{ peso: 'o peso', cintura: 'a cintura', pescoco: 'o pescoço', quadril: 'o quadril', gordura: 'a gordura' }[ruim[0]]}: ${n1(ruim[1])} parece errado.`); return; }
    if (!data || data > hoje()) { toast('Escolha uma data até hoje.'); return; }
    fecharFolha();
    E.medir(data, { ...dados, ...(dados.gordura ? { metodo: c.querySelector('#me').value } : {}) });
    toast('Medida guardada.');
  };
}
const mudanca = (l, campo, un) => { const a = l.filter((m) => m[campo] > 0); if (a.length < 2) return ''; const d = a.at(-1)[campo] - a[0][campo]; return `<span class="apoio">${Math.abs(d) < 0.05 ? 'igual' : `${d > 0 ? '+' : '−'}${n1(Math.abs(d))} ${un}`} desde ${dataCurta(a[0].data)}</span>`; };

export async function desenhar(el) {
  soltar();
  const pf = E.obter().perfil, ms = E.medidas(), pesos = ms.filter((m) => m.peso), peso = pesos.at(-1), t = tendencia(pesos).at(-1), g = serieGordura(ms, pf)[0], ultimaG = g?.pontos.at(-1), r = ritmoPeso(pesos, hoje());
  const num = (nome, valor, extra) => `<div class="medida"><p class="apoio sem-margem">${nome}</p><p class="num num-m">${valor}</p>${extra ?? ''}</div>`;
  el.innerHTML = `<div class="cabeca-tela"><h2 class="titulo-tela" tabindex="-1">Corpo</h2><span class="espaco"></span><button type="button" class="botao" data-medir>${ICONES.balanca} Medir</button></div><div class="colunas"><div>
    <section class="cartao"><div class="medidas">${num('Peso', peso ? `${n1(peso.peso)} <span class="de">kg</span>` : '—', peso ? `<span class="apoio">em ${dataCurta(peso.data)}</span>` : '<span class="apoio">sem registro</span>')}${num('Tendência', t ? `${n1(t.media)} <span class="de">kg</span>` : '—', `<span class="apoio">${r ? `${r.semana > 0 ? '+' : '−'}${n1(Math.abs(r.semana))} kg por semana` : 'precisa de 4 pesagens em 10 dias'}</span>`)}
      ${num('Gordura', ultimaG ? `${n1(ultimaG.valor)}<span class="de">%</span>` : '—', `<span class="apoio">${ultimaG ? `${esc(METODOS[g.metodo] ?? g.metodo)}, ${dataCurta(ultimaG.data)}` : 'meça com a fita'}</span>`)}${num('Cintura', E.ultima('cintura') ? `${n1(E.ultima('cintura').cintura)} <span class="de">cm</span>` : '—', mudanca(ms, 'cintura', 'cm'))}</div>
      ${ultimaG ? `<p class="apoio">${g.metodo === 'fita' ? `A fita erra cerca de ${n1(ERRO_FITA[pf.sexo] ?? 3.6)} pontos para mais ou para menos. ` : ''}Compare sempre com o mesmo método: o que importa é a direção.</p>` : ''}${peso && ultimaG ? `<div class="composicao" role="img" aria-label="Massa magra ${n1(massaMagra(peso.peso, ultimaG.valor))} quilos, gordura ${n1(peso.peso - massaMagra(peso.peso, ultimaG.valor))} quilos"><span class="magra" style="flex:${100 - ultimaG.valor}">Massa magra ${n1(massaMagra(peso.peso, ultimaG.valor))} kg</span><span class="gorda" style="flex:${ultimaG.valor}">${n1(peso.peso - massaMagra(peso.peso, ultimaG.valor))} kg</span></div><p class="apoio sem-margem">O resto é gordura. Suas metas saem da massa magra.</p>` : '<p class="apoio sem-margem">Sem a gordura medida, o peso não separa músculo de gordura. Meça com a fita para as metas usarem a sua massa magra.</p>'}</section>
    <button type="button" class="botao secundario largo" data-fita>Medir com a fita</button>
    <details class="cartao mt-4"><summary>Todas as medidas</summary>${ms.length ? `<ul class="lista">${[...ms].reverse().slice(0, 60).map((m) => `<li class="linha sem-quebra item-plano"><span class="corpo"><span class="nome">${esc(dataCurta(m.data))}</span><br><span class="meta">${[m.peso && `${n1(m.peso)} kg`, m.cintura && `cintura ${n1(m.cintura)}`, m.pescoco && `pescoço ${n1(m.pescoco)}`, m.quadril && `quadril ${n1(m.quadril)}`, gorduraFita({ ...pf, ...m }) && `${n1(gorduraFita({ ...pf, ...m }))}% pela fita`, m.gordura && `${n1(m.gordura)}% (${METODOS[m.metodo] ?? 'outro'})`].filter(Boolean).join(' · ')}</span></span><button type="button" class="icone-botao" data-apagar="${m.data}" aria-label="Apagar medida de ${esc(dataCurta(m.data))}">${ICONES.lixo}</button></li>`).join('')}</ul>` : '<p class="vazio">Nenhuma medida ainda.</p>'}</details></div>
    <div><section class="cartao" data-fotos><h3>Fotos</h3><p class="apoio">Ficam só neste aparelho: não vão para a nuvem nem para o backup. Tire a cada 2 ou 4 semanas, na mesma luz, mesma distância e mesma roupa. Enquadre do pescoço para baixo.</p><div data-galeria><p class="carregando">Abrindo…</p></div></section></div></div>`;
  el.querySelector('[data-medir]').onclick = () => folhaMedir();
  el.querySelector('[data-fita]').onclick = () => folhaMedir('fita');
  el.querySelectorAll('[data-apagar]').forEach((b) => { b.onclick = async () => { if (await confirmar('Apagar medida?', `Some tudo o que foi medido em ${dataLonga(b.dataset.apagar)}.`, 'Apagar')) E.excluir('medidas', E.lista('medidas').filter((m) => m.data === b.dataset.apagar).map((m) => m.id)); }; });
  await galeria(el.querySelector('[data-galeria]'));
}

async function galeria(el, pose = 'frente') {
  let todas;
  try { todas = await F.listar(); } catch { el.innerHTML = '<p class="vazio">Este navegador não deixou guardar fotos (modo privado costuma bloquear).</p>'; return; }
  if (!el.isConnected) return;
  if (!todas.some((f) => f.pose === pose) && todas.length) pose = todas.at(-1).pose;
  const l = todas.filter((f) => f.pose === pose);
  el.innerHTML = `<div class="poses">${Object.entries(F.POSES).map(([k, n]) => `<button type="button" class="botao discreto" data-tirar="${k}">${ICONES.camera} ${n}</button>`).join('')}</div>${todas.length ? `<div class="segmento mt-3" role="group" aria-label="Pose">${Object.entries(F.POSES).map(([k, n]) => `<button type="button" class="chip" data-pose="${k}" aria-pressed="${k === pose}">${n}</button>`).join('')}</div>` : ''}
    ${l.length >= 2 ? `<div class="comparar"><div class="grade-2"><label class="campo">Antes<select data-a>${l.map((f, i) => `<option value="${i}"${i === 0 ? ' selected' : ''}>${dataCurta(f.data)}</option>`).join('')}</select></label><label class="campo">Depois<select data-b>${l.map((f, i) => `<option value="${i}"${i === l.length - 1 ? ' selected' : ''}>${dataCurta(f.data)}</option>`).join('')}</select></label></div><div class="lado-a-lado"><figure><img alt=""><figcaption></figcaption></figure><figure><img alt=""><figcaption></figcaption></figure></div></div>` : l.length ? `<figure class="foto-unica"><img src="${link(l[0].blob)}" alt="Foto de ${esc(F.POSES[pose].toLowerCase())}, ${esc(dataCurta(l[0].data))}"><figcaption>${esc(dataCurta(l[0].data))}. Com a próxima foto desta pose, aparece a comparação.</figcaption></figure>` : '<p class="vazio">Nenhuma foto ainda. A primeira é o seu ponto de partida.</p>'}
    ${l.length ? `<div class="linha mt-3"><button type="button" class="botao" data-ler>Pedir leitura da IA</button><button type="button" class="botao perigo" data-apagar>Apagar foto</button></div><div data-leitura aria-live="polite"></div>` : ''}`;
  const par = () => (l.length >= 2 ? [l[el.querySelector('[data-a]').value], l[el.querySelector('[data-b]').value]] : l);
  const mostrar = () => el.querySelectorAll('.lado-a-lado figure').forEach((f, i) => { const x = par()[i]; f.querySelector('img').src = link(x.blob); f.querySelector('img').alt = `${F.POSES[pose]}, ${dataCurta(x.data)}`; f.querySelector('figcaption').textContent = `${dataCurta(x.data)}${x.peso ? ` · ${n1(x.peso)} kg` : ''}`; });
  if (l.length >= 2) { mostrar(); el.querySelectorAll('select').forEach((s) => { s.onchange = mostrar; }); }
  el.querySelectorAll('[data-pose]').forEach((b) => { b.onclick = () => galeria(el, b.dataset.pose); });
  el.querySelectorAll('[data-tirar]').forEach((b) => { b.onclick = async () => {
    const a = await escolherFoto();
    if (!a) return;
    const h = hoje(), p = b.dataset.tirar;
    if (todas.some((f) => f.data === h && f.pose === p) && !await confirmar('Trocar a foto de hoje?', `Já existe uma foto de ${F.POSES[p].toLowerCase()} de hoje.`, 'Trocar')) return;
    try { await F.guardar(h, p, await F.reduzir(a, 1280), E.ultima('peso')?.peso); toast('Foto guardada neste aparelho.'); galeria(el, p); } catch (e) { toast(e.message || 'Não consegui guardar a foto.'); }
  }; });
  el.querySelector('[data-apagar]')?.addEventListener('click', async () => { const x = par().at(-1); if (await confirmar('Apagar foto?', `A foto de ${dataLonga(x.data)} some deste aparelho e não tem como voltar.`, 'Apagar')) { await F.excluir(x.id); galeria(el, pose); } });
  el.querySelector('[data-ler]')?.addEventListener('click', async () => {
    const fotos = [...new Set(par())], sai = el.querySelector('[data-leitura]');
    if (!await confirmar('Enviar para a IA?', `${fotos.length > 1 ? 'As duas fotos saem' : 'A foto sai'} deste aparelho e ${fotos.length > 1 ? 'vão' : 'vai'} para a IA da Cloudflare, junto com peso, altura e cintura. A Cloudflare diz que não guarda nem usa para treinar. Seu nome e seu e-mail não vão na mensagem.`, 'Enviar')) return;
    sai.innerHTML = '<p class="carregando">Lendo as fotos…</p>';
    try {
      const pf = E.obter().perfil, ms = E.medidas(), perto = (d) => ms.filter((m) => Math.abs(diferencaDias(m.data, d)) <= 7), g = serieGordura(ms, pf)[0]?.pontos.at(-1);
      const x = await IA.lerCorpo(await Promise.all(fotos.map(async (f) => ({ data: f.data, pose: F.POSES[f.pose], foto: await F.paraTexto(await F.reduzir(f.blob, 900)) }))), { sexo: pf.sexo === 'h' ? 'homem' : pf.sexo === 'm' ? 'mulher' : '', altura_cm: pf.altura, objetivo: pf.objetivo, gordura_pela_fita: g?.valor, treinos_por_semana: pf.treinosSemana, medidas: fotos.flatMap((f) => perto(f.data).slice(-1).map((m) => ({ data: m.data, peso: m.peso, cintura: m.cintura }))) });
      const ul = (t, a) => (a.length ? `<h4>${t}</h4><ul>${a.map((y) => `<li>${esc(y)}</li>`).join('')}</ul>` : '');
      sai.innerHTML = `<div class="leitura"><p><strong>${x.faixa ? `Faixa de gordura pela foto: ${x.faixa[0]} a ${x.faixa[1]}%` : 'Não deu para estimar a gordura por esta foto.'}</strong></p>${ul('O que aparece', x.observacoes)}${ul('O que mudou', x.mudancas)}${ul('O que tentar', x.sugestoes)}<p class="apoio">${esc(x.limites)} Leitura de IA, com margem grande: não entra nos gráficos nem muda o plano. A fita é mais confiável.</p></div>`;
    } catch (e) { sai.innerHTML = `<p class="aviso-caixa">${ICONES.alerta}<span>${esc(e.message)}</span></p>`; }
  });
}
