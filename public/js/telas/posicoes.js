// "Estou em…": mapa de posições em faixas (item 17) e o que fazer a partir de cada posição.
import { base, posicao, posicaoDoTexto, posicoesPorFaixa, tecnicasPartindo, tecnicasDaPosicao, defesasContra, GRUPOS_POSICAO, FAIXAS_MAPA } from '../nucleo/dados.js';
import * as E from '../nucleo/estado.js';
import { esc, pontaTecnicaHtml, ICONES, desenhoPosicaoHtml, montarDesenhos } from '../nucleo/ui.js';

const aprovada = (id) => E.progresso(id).aprovacoes > 0;
let faixaAberta = null; // a faixa aberta no mapa (uma por vez)

/** Quantas técnicas que partem da posição o aluno já aprovou. */
export function contagemPosicao(id) {
  const ts = tecnicasPartindo(id);
  return { aprovadas: ts.filter((t) => aprovada(t.id)).length, total: ts.length };
}

/** Link para a posição de um texto de posicao_partida/chegada (texto puro se não houver no catálogo). */
export function linkPosicaoHtml(texto) {
  const p = posicaoDoTexto(texto);
  return p && !p.especial ? `<a href="#/posicao/${esc(p.id)}">${esc(texto)}</a>` : esc(texto);
}

export function renderPosicoes(el, irPara) {
  if (!base.posicoes.length) {
    el.innerHTML = `<a class="voltar" href="#/estudar">${ICONES.voltar}Estudar</a>
      <h2 class="titulo-tela">Estou em…</h2>
      <div class="cartao"><p class="sem-margem">O mapa de posições não carregou. Confira a conexão e tente de novo.</p></div>`;
    return;
  }
  const faixas = posicoesPorFaixa();
  // Conta uma vez por abertura do mapa, com o progresso atual do aluno.
  const contagens = new Map(base.posicoes.map(p=>[p.id,{aprovadas:0,total:0}]));
  for (const t of base.tecnicas) {
    const c = contagens.get(posicaoDoTexto(t.posicao_partida)?.id);
    if (!c) continue;
    c.total++;
    if (aprovada(t.id)) c.aprovadas++;
  }
  faixaAberta ??= 'guarda';
  el.innerHTML = `
    <a class="voltar" href="#/estudar">${ICONES.voltar}Estudar</a>
    <h2 class="titulo-tela">Estou em…</h2>
    <p class="sutil">Escolha onde você está (ou onde ficou preso no rola) para ver o que fazer dali. O número mostra quantas técnicas daquela posição você já aprovou.</p>
    ${faixas.map((f) => {
      const comAprovada = f.posicoes.filter((p) => contagens.get(p.id).aprovadas > 0).length;
      return `<details class="faixa-mapa" name="faixa-mapa" data-faixa="${f.id}"${f.id === faixaAberta ? ' open' : ''}>
        <summary><span class="faixa-nome">${esc(f.nome)}</span><span class="sutil pequeno">${comAprovada} de ${f.posicoes.length} posições com técnica aprovada</span></summary>
        <ul class="mapa-chips">
          ${f.posicoes.map((p) => {
            const c = contagens.get(p.id);
            const rot = `${p.nome}: ${c.aprovadas} de ${c.total} técnicas aprovadas`;
            return `<li><a class="pos-chip${c.aprovadas ? '' : ' vazada'}" href="#/posicao/${esc(p.id)}" aria-label="${esc(rot)}">
              ${desenhoPosicaoHtml(p.id).replace('data-desenho', 'data-mudo data-desenho')}<span class="pos-nome">${esc(p.nome)}</span><span class="pos-conta" aria-hidden="true">${c.aprovadas}<span class="de">/${c.total}</span></span></a></li>`;
          }).join('')}
        </ul>
      </details>`;
    }).join('')}`;
  montarDesenhos(el);
  el.querySelectorAll('details.faixa-mapa').forEach((d) => d.addEventListener('toggle', () => {
    if (!d.open) return;
    faixaAberta = d.dataset.faixa;
    // Uma faixa por vez também onde `name` em <details> não existe.
    el.querySelectorAll('details.faixa-mapa[open]').forEach((o) => { if (o !== d) o.open = false; });
  }));
}

const itemTecnica = (t, meta) => `<li><a class="item" href="#/tecnica/${esc(t.id)}">${pontaTecnicaHtml(E.progresso(t.id))}<span class="corpo"><span class="nome">${esc(t.nome)}</span><br><span class="meta">${meta}</span></span>${ICONES.seta.replace('class="icone"', 'class="icone seta"')}</a></li>`;

function defesaHtml(p) {
  if (!p.par) return '';
  const lista = defesasContra(p.id);
  const titulo = '<h3>Se ele te atacar daqui: como defender</h3>';
  if (!lista.length) return `<div class="cartao">${titulo}<p class="sutil sem-margem">A base ainda não tem ataques do outro lado desta posição.</p></div>`;
  const porDefesa = new Map(); // defesa → nomes dos ataques que ela responde
  const lacunas = [];
  for (const { ataque, defesas } of lista) {
    if (!defesas.length) lacunas.push(ataque);
    for (const d of defesas) {
      if (!porDefesa.has(d.id)) porDefesa.set(d.id, { d, contra: [] });
      porDefesa.get(d.id).contra.push(ataque.nome);
    }
  }
  return `<div class="cartao">${titulo}
    <ul class="lista">
      ${[...porDefesa.values()].map(({ d, contra }) => itemTecnica(d, `contra ${esc(contra.join(', '))}`)).join('')}
      ${lacunas.map((a) => `<li class="lacuna"><span class="corpo"><span class="nome">Contra ${esc(a.nome)}</span><br><span class="meta">Defesa em breve na base</span></span></li>`).join('')}
    </ul></div>`;
}

export function renderPosicao(el, id, irPara) {
  const p = posicao(id);
  if (!p || p.especial) return irPara('#/posicoes');
  faixaAberta = p.faixa_mapa;
  const grupos = tecnicasDaPosicao(id);
  const outro = p.par && p.par !== p.id ? posicao(p.par) : null;
  const faixa = FAIXAS_MAPA.find((f) => f.id === p.faixa_mapa)?.nome ?? '';
  const c = contagemPosicao(id);
  const chegada = (t) => {
    const destino = posicaoDoTexto(t.posicao_chegada);
    return destino?.id === id ? 'continua aqui' : `leva a ${esc(t.posicao_chegada)}`;
  };
  const cheios = GRUPOS_POSICAO.filter((g) => grupos[g.id].length);
  el.innerHTML = `
    <a class="voltar" href="#/posicoes">${ICONES.voltar}Mapa de posições</a>
    <h2 class="titulo-tela junto">${esc(p.nome)}</h2>
    <div class="linha mt-2"><span class="selo">${esc(faixa)}</span><span class="sutil pequeno">${c.aprovadas} de ${c.total} técnicas daqui aprovadas</span></div>
    <section class="posicao-3d" aria-label="A posição em 3D" data-atlas><p class="sutil sem-margem" role="status">Montando a posição…</p></section>
    ${outro ? `<a class="botao secundario largo mt-3" href="#/posicao/${esc(outro.id)}">Ver o outro lado: ${esc(outro.nome)}</a>` : ''}
    <div class="mt-4">
      ${cheios.length ? cheios.map((g) => `<div class="cartao">
        <div class="cartao-cabeca"><h3>${g.nome}</h3><span class="sutil pequeno">${grupos[g.id].filter((t) => aprovada(t.id)).length} de ${grupos[g.id].length} aprovadas</span></div>
        <ul class="lista">${grupos[g.id].map((t) => itemTecnica(t, chegada(t))).join('')}</ul>
      </div>`).join('') : `<div class="cartao"><p class="sem-margem"><strong>Daqui ainda não parte nenhuma técnica.</strong></p><p class="sutil sem-margem">Em breve na base.</p></div>`}
      ${defesaHtml(p)}
    </div>`;
  montarPosicao(el.querySelector('[data-atlas]'), p);
}

/** Boneco que gira, os contatos que seguram a posição e o trabalho de cada um. */
async function montarPosicao(lugar, p) {
  try {
    const [{ carregarAtlas, nomeContato, posicaoNoAtlas }, { montarVista }] = await Promise.all([import('../jogos/atlas.js'), import('../jogos/vista3d.js')]);
    const a = posicaoNoAtlas(await carregarAtlas(), p.id);
    if (!lugar.isConnected) return;
    if (!a) { lugar.remove(); return; }
    lugar.innerHTML = `<div data-vista></div><div>
      <p class="sem-margem"><strong>${esc(a.resumo)}</strong></p>
      <dl class="papeis"><div><dt>Seu trabalho (azul)</dt><dd>${esc(a.papeis.voce)}</dd></div><div><dt>O trabalho dele (amarelo)</dt><dd>${esc(a.papeis.parceiro)}</dd></div></dl>
      <h3 class="mt-4">O que segura a posição</h3>
      <ol class="contatos">${a.contatos.map((c, i) => `<li><button type="button" class="${c.ponto.startsWith('voce') ? 'eu' : 'par'}" data-contato="${i}" aria-pressed="false"><b aria-hidden="true">${i + 1}</b><span><small>${esc(nomeContato(c.ponto))}</small>${esc(c.texto)}</span></button></li>`).join('')}</ol></div>`;
    const botoes = [...lugar.querySelectorAll('[data-contato]')];
    let atual = -1;
    const escolher = (i) => {
      atual = atual === i ? -1 : i;
      botoes.forEach((b, n) => b.setAttribute('aria-pressed', String(n === atual)));
      vista.marcar(a.contatos, atual);
    };
    const vista = montarVista(lugar.querySelector('[data-vista]'), { pose: a.pose, camera: a.camera, contatos: a.contatos, rotulo: `${p.nome}: ${a.resumo}`, aoTocar: escolher, proporcao: 0.78 });
    botoes.forEach((b, i) => { b.onclick = () => escolher(i); });
  } catch {
    if (lugar.isConnected) lugar.innerHTML = '<p class="sutil sem-margem">Não deu para montar a posição em 3D. Confira a internet e abra de novo.</p>';
  }
}
