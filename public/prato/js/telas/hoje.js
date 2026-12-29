// Hoje: quanto falta, o que já entrou, água e o próximo passo.
import * as E from '../nucleo/estado.js';
import { hoje, somarDias, dataLonga, dataCurta, deChave } from '../../../js/nucleo/datas.js';
import { barraMacro, confirmar, esc, ICONES, MACROS, n0, n1, prato, toast } from '../nucleo/ui.js';
import { diaDaSemana, metasDoDia, planoAtual, tipoDoDia } from '../nucleo/contexto.js';
import { editarComida, folhaBusca, folhaFoto, folhaPronta, quantia, refeicaoAgora } from './comida.js';
import { analisar } from '../regras/melhorar.js';
import { sugerir } from '../regras/cardapio.js';

export const pontoHtml = (p) => `<article class="ponto-melhora"><h4>${esc(p.titulo)}</h4><p>${esc(p.motivo)}</p><p class="acao">${ICONES.seta}<span>${esc(p.acao)}</span></p>${p.usarGasto ? `<button type="button" class="botao secundario" data-usar-gasto="${p.usarGasto}">Usar ${n0(p.usarGasto)} kcal de gasto</button>` : ''}${p.href ? `<a class="botao texto" href="${p.href}">Fazer agora</a>` : ''}</article>`;
export function ligarGasto(el, redesenhar) {
  el.querySelectorAll('[data-usar-gasto]').forEach((b) => { b.onclick = async () => {
    if (!await confirmar('Usar o gasto medido em você?', 'As metas são refeitas com este número. Só faça isso se anotou quase tudo o que comeu. Dá para voltar em Perfil.', 'Usar')) return;
    E.definirPerfil({ gastoMedido: +b.dataset.usarGasto }); toast('Metas refeitas.'); redesenhar();
  }; });
}

export function desenhar(el, [param]) {
  const h = hoje(), data = /^\d{4}-\d{2}-\d{2}$/.test(param ?? '') && param <= h ? param : h, ehHoje = data === h;
  const itens = E.comidasDoDia(data), t = E.somar(itens), plano = planoAtual(), metas = metasDoDia(data), tipo = tipoDoDia(data), agua = E.aguaDoDia(data), pf = E.obter().perfil;
  const semPerfil = !plano, impedido = plano?.impedido;
  // A semana em sete pratinhos: cada borda enche com as calorias do dia. É também a forma de voltar um dia.
  const fim = data > somarDias(h, -7) ? h : data, dias = Array.from({ length: 7 }, (_, i) => somarDias(fim, i - 6)), soma = Object.fromEntries(dias.map((d) => [d, E.somar(E.comidasDoDia(d)).kcal])), alvo = plano?.media?.kcal ?? 2000;
  const semana = `<ol class="semana" aria-label="Últimos dias">${dias.map((d) => `<li><a href="#/hoje/${d}" ${d === data ? 'aria-current="date"' : ''} aria-label="${esc(dataLonga(d))}, ${n0(soma[d])} kcal">${'DSTQQSS'[deChave(d).getDay()]}<span class="dia" style="--f:${Math.min(100, soma[d] / alvo * 100).toFixed(0)}">${+d.slice(-2)}</span></a></li>`).join('')}</ol>`;
  const topo = `<div class="cabeca-tela dia-nav"><div><h2 class="titulo-tela" tabindex="-1">${ehHoje ? 'Hoje' : dataCurta(data)}</h2><p class="data-hoje">${esc(dataLonga(data))}</p></div><div class="linha"><a class="icone-botao" href="#/hoje/${somarDias(data, -1)}" aria-label="Dia anterior">${ICONES.voltar}</a>${ehHoje ? '' : `<a class="icone-botao" href="#/hoje/${somarDias(data, 1)}" aria-label="Dia seguinte">${ICONES.seta}</a>`}</div></div>${semana}`;
  const resumo = metas ? `<section class="cartao resumo-dia" aria-label="Metas do dia"><div class="mesa">${prato(t, metas)}</div><div class="macros">${MACROS.map(([k, n]) => barraMacro(k, n, t[k], metas[k])).join('')}</div>
      <div class="tipo-dia"><p class="apoio">${n0(t.kcal)} de ${n0(metas.kcal)} kcal, com ${n0(t.fibra)} de ${metas.fibra} g de fibra.</p><div class="segmento" role="group" aria-label="Tipo do dia"><button type="button" class="chip" data-tipo="treino" aria-pressed="${tipo.tipo === 'treino'}">Dia de treino</button><button type="button" class="chip" data-tipo="descanso" aria-pressed="${tipo.tipo === 'descanso'}">Descanso</button></div>${tipo.origem === 'tatame' ? '<p class="apoio">Treino registrado no Tatame.</p>' : ''}</div></section>`
    : `<section class="cartao painel-plano"><h3>${impedido ? 'O app só registra' : 'Comece pelo seu perfil'}</h3>${impedido ? impedido.map((x) => `<p>${esc(x)}</p>`).join('') + `<p class="apoio">Hoje: ${n0(t.kcal)} kcal, ${n0(t.p)} g de proteína. O diário, as fotos e o peso funcionam normalmente.</p>` : '<p>Com altura, peso, idade e objetivo, o Prato calcula suas metas e monta o cardápio da semana. Leva um minuto.</p>'}<a class="botao" href="#/perfil">${impedido ? 'Ver perfil' : 'Preencher perfil'}</a></section>`;
  const refeicoes = E.REFEICOES.filter(([id]) => itens.some((i) => i.refeicao === id) || ['cafe', 'almoco', 'lanche2', 'jantar'].includes(id)).map(([id, nome]) => {
    const l = itens.filter((i) => i.refeicao === id), s = E.somar(l);
    return `<section class="refeicao"><div class="refeicao-topo"><h3>${nome}${l.length ? `<span class="apoio">${n0(s.kcal)} kcal, ${n0(s.p)} g de proteína</span>` : ''}</h3><button type="button" class="icone-botao" data-mais="${id}" aria-label="Incluir em ${nome}">${ICONES.mais}</button></div>
      ${l.length ? `<ul class="lista">${l.map((i) => `<li><button type="button" class="item" data-editar="${esc(i.id)}"><span class="corpo"><span class="nome">${esc(i.nome)}</span><br><span class="meta">${esc(quantia(i))}</span></span><span class="num kcal">${n0(i.kcal)}</span></button></li>`).join('')}</ul>${l.length > 1 ? `<button type="button" class="botao texto pequeno" data-pronta="${id}">Salvar como refeição pronta</button>` : ''}` : ''}</section>`;
  }).join('');
  let proximo = '';
  if (ehHoje && metas) {
    if (metas.kcal - t.kcal > 200) {
      const s = sugerir({ metas, comido: t, refeicao: refeicaoAgora(), dia: diaDaSemana(h), perfil: pf, trocas: E.obter().cardapio.trocas });
      proximo = `<section class="cartao"><h3>Uma opção para ${E.nomeRefeicao(s.refeicao).toLowerCase()}</h3><ul class="lista-simples">${s.itens.map((i) => `<li><span>${esc(i.nome)}</span><span class="meta">${esc(quantia(i))}</span></li>`).join('')}</ul><p class="apoio">${n0(E.somar(s.itens).kcal)} kcal e ${n0(E.somar(s.itens).p)} g de proteína.</p><div class="linha"><button type="button" class="botao secundario" data-comi>Comi isto</button><a class="botao texto" href="#/plano">Ver o cardápio</a></div></section>`;
      desenhar.sugestao = s;
    }
  }
  const melhora = ehHoje && plano && !impedido ? analisar(E.obter(), plano, h).pontos[0] : null;
  el.innerHTML = `${topo}<div class="colunas"><div>${resumo}
    <form class="barra-chat" data-chat><label class="visual-oculto" for="falar">O que você comeu?</label><input id="falar" type="text" autocomplete="off" placeholder="O que você comeu?"><button type="button" class="icone-botao" data-foto aria-label="Ler foto do prato">${ICONES.camera}</button><button class="icone-botao enviar" aria-label="Enviar">${ICONES.enviar}</button></form>
    ${refeicoes}</div><div>
    <section class="cartao agua"><div class="linha entre"><h3>${ICONES.agua} Água</h3><p class="sem-margem"><strong>${n1(agua / 1000)}</strong>${metas ? ` de ${n1(metas.agua / 1000)}` : ''} L</p></div>${metas ? `<span class="trilho" aria-hidden="true"><i style="width:${Math.min(100, agua / metas.agua * 100)}%"></i></span>` : ''}<div class="linha mt-3"><button type="button" class="botao secundario" data-agua="250">+ 250 ml</button><button type="button" class="botao secundario" data-agua="500">+ 500 ml</button>${agua ? '<button type="button" class="botao texto" data-agua="-250">− 250</button>' : ''}</div></section>
    ${proximo}${melhora ? `<section class="cartao"><h3>O que melhorar</h3>${pontoHtml(melhora)}<a class="botao texto" href="#/evolucao">Ver tudo</a></section>` : ''}
    <a class="entrada" href="../#/hoje"><span class="marca-ic">${ICONES.pessoa}</span><span><strong>Tatame</strong><span class="desc">Seus treinos e estudos de jiu-jitsu.</span></span>${ICONES.seta}</a></div></div>`;
  const de = (s, f) => el.querySelectorAll(s).forEach((b) => { b.onclick = () => f(b); });
  de('[data-tipo]', (b) => E.guardar('dias', { tipo: b.dataset.tipo }, data));
  de('[data-mais]', (b) => folhaBusca({ data, refeicao: b.dataset.mais }));
  de('[data-editar]', (b) => editarComida(b.dataset.editar));
  de('[data-pronta]', (b) => folhaPronta(itens.filter((i) => i.refeicao === b.dataset.pronta)));
  de('[data-agua]', (b) => E.beber(+b.dataset.agua, data));
  de('[data-foto]', () => folhaFoto({ data }));
  de('[data-comi]', () => { const s = desenhar.sugestao, ids = E.guardarVarios('comidas', s.itens.map((i) => ({ ...i, data, refeicao: s.refeicao, origem: 'cardapio' }))); toast('Entrou no dia.', { texto: 'Desfazer', fazer: () => E.excluir('comidas', ids) }); });
  ligarGasto(el, () => desenhar(el, [param]));
  el.querySelector('[data-chat]').onsubmit = (e) => { e.preventDefault(); const v = e.target.elements.falar.value.trim(); if (v) { sessionStorage.setItem('prato.falar', JSON.stringify({ texto: v, data })); location.hash = '#/conversa'; } };
}
