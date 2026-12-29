// Plano: as metas com a conta aberta, o cardápio da semana, a lista de compras e as fontes.
import * as E from '../nucleo/estado.js';
import { hoje } from '../../../js/nucleo/datas.js';
import { abrirFolha, esc, fecharFolha, ICONES, n0, n1, toast } from '../nucleo/ui.js';
import { diaDaSemana, planoAtual } from '../nucleo/contexto.js';
import { alimento } from '../regras/alimentos.js';
import { DIAS, dicaDe, listaDeCompras, montarSemana, NOME_GRUPO, opcoes } from '../regras/cardapio.js';
import { OBJETIVOS, semanasAteMeta } from '../regras/plano.js';
import { FONTES } from '../regras/fontes.js';
import { quantia, refazerIndice, refeicaoAgora } from './comida.js';

const f1 = (id) => `<a href="#/fontes">${esc(FONTES.find((f) => f.id === id).tema.toLowerCase())}</a>`;
export function desenhar(el, [param]) {
  refazerIndice();
  const p = planoAtual(), pf = E.obter().perfil, peso = E.ultima('peso')?.peso;
  if (!p || p.impedido) {
    el.innerHTML = `<h2 class="titulo-tela" tabindex="-1">Plano</h2><section class="cartao painel-plano"><h3>${p ? 'Este plano precisa de um profissional' : 'Falta o seu perfil'}</h3>${p ? p.impedido.map((x) => `<p>${esc(x)}</p>`).join('') + '<p>O Prato continua anotando comida, água, peso e fotos. Leve esses registros para a consulta.</p>' : '<p>O cardápio sai da sua altura, peso, idade, rotina e objetivo.</p>'}<a class="botao" href="#/perfil">Abrir perfil</a></section>`;
    return;
  }
  const dia = Math.max(0, DIAS.findIndex(([id]) => id === param)), d = param && DIAS[dia][0] === param ? dia : diaDaSemana(hoje()), semana = montarSemana(p, pf, E.obter().cardapio.trocas), s = semana[d], sem = semanasAteMeta(p, peso, pf.metaPeso);
  // Abre só a refeição da hora: no celular, a lista inteira aberta dá sete telas de rolagem.
  const agora = refeicaoAgora(), aberta = s.refeicoes.some((r) => r.id === agora) ? agora : 'almoco';
  const linhaMeta = (nome, m) => `<tr><th scope="row">${nome}</th><td>${n0(m.kcal)}</td><td>${n0(m.p)} g</td><td>${n0(m.c)} g</td><td>${n0(m.g)} g</td></tr>`;
  el.innerHTML = `<div class="cabeca-tela"><h2 class="titulo-tela" tabindex="-1">Plano</h2></div><div class="colunas"><div>
    <section class="cartao painel-plano"><p class="rotulo">${esc(OBJETIVOS[p.objetivo])}</p><h3 class="nome-plano">${n0(p.media.kcal)} <small>kcal por dia, em média</small></h3>
      <p>${p.porSemana < -0.05 ? `Ritmo esperado: perto de ${n1(-p.porSemana)} kg a menos por semana.` : p.porSemana > 0.05 ? `Ritmo esperado: perto de ${n1(p.porSemana)} kg a mais por semana.` : 'Seu peso deve ficar parecido.'}${sem ? ` Faltam cerca de ${sem} semanas para ${n1(pf.metaPeso)} kg.` : ''}</p>
      <div class="tabela-rolavel"><table class="tabela-metas"><thead><tr><th></th><th>kcal</th><th>Proteína</th><th>Carbo.</th><th>Gordura</th></tr></thead><tbody>${linhaMeta('Treino', p.treino)}${linhaMeta('Descanso', p.descanso)}</tbody></table></div></section>
    ${p.faltaFita ? '<a class="botao secundario largo mt-3" href="#/corpo">Medir cintura e pescoço</a>' : ''}
    ${p.avisos.map((a) => `<p class="aviso-caixa">${ICONES.alerta}<span>${esc(a)}</span></p>`).join('')}
    <details class="cartao"><summary>De onde saem os números</summary><ol class="conta">
      <li>Parado, seu corpo gasta cerca de <strong>${n0(p.estimado.repouso)} kcal</strong>${p.magra ? `, pela sua massa magra de ${n1(p.magra)} kg (${f1('cunningham')})` : `, por peso, altura e idade (${f1('mifflin')}). Com a gordura medida, a conta passa a usar a massa magra`}.</li><li>Com a sua rotina, ${n0(p.estimado.semTreino)}. Cada treino soma ${n0(p.estimado.treino)} (${f1('compendio')}). Média da semana: <strong>${n0(p.estimado.media)}</strong>.</li>
      ${p.medido ? `<li>Você escolheu usar o gasto medido pelos seus registros: <strong>${n0(p.gasto)}</strong>.</li>` : ''}<li>${p.mudanca < 0 ? `O objetivo tira ${n0(-p.mudanca)} kcal por dia (${f1('garthe')}, ${f1('murphy')}).` : p.mudanca > 0 ? `O objetivo soma ${n0(p.mudanca)} kcal por dia (${f1('iraki')}).` : 'O objetivo é manter: nada a tirar nem somar.'} O piso é ${n0(p.piso)} (${f1('reds')}).</li>
      <li>Proteína: ${p.media.p} g, ${p.magra ? `ou ${n1(p.media.p / p.magra)} g por kg de massa magra` : `ou ${n1(p.media.p / peso)} g por kg`} (${f1('jager')}). Gordura: ${p.media.g} g. O resto é carboidrato, com ${n1(p.carboPorKg.treino)} g por kg no treino e ${n1(p.carboPorKg.descanso)} no descanso (${f1('acsm')}).</li><li>Fibra: pelo menos ${p.fibra} g (${f1('oms')}). Bebida: ${n1(p.agua.descanso / 1000)} L, e ${n1(p.agua.treino / 1000)} no treino (${f1('agua')}).</li></ol>
      <p class="apoio">São estimativas para adulto saudável e não substituem consulta. Com 14 dias de registro, a Evolução compara a conta com o que aconteceu de verdade.</p><a class="botao texto" href="#/fontes">Ver as fontes</a></details>
    <details class="cartao"><summary>Como deixar fácil</summary><ul class="dicas"><li>Cozinhe duas vezes por semana, domingo e quarta: um tipo de carne ou frango, arroz e um legume.</li><li>Congele feijão em potes de uma concha.</li><li>Lave e seque as folhas de uma vez; guarde com papel-toalha.</li><li>Almoço e jantar são o mesmo prato montado com proteínas trocadas. Sobrou? Vira a próxima refeição.</li><li>Comeu fora do cardápio? Anote e siga na próxima refeição. Não pule nem compense.</li></ul></details>
    </div><div>
    <section class="cardapio"><div class="cartao-cabeca"><h3>Cardápio</h3><button type="button" class="botao texto" data-compras>${ICONES.compras} Lista de compras</button></div>
      <div class="chips rolavel" role="group" aria-label="Dia da semana">${semana.map((x, i) => `<a class="chip" href="#/plano/${x.id}" ${i === d ? 'aria-current="true"' : ''}>${x.nome.slice(0, 3)}${x.treino ? '<span class="ponto-treino" title="treino"></span><span class="visual-oculto"> treino</span>' : ''}</a>`).join('')}</div>
      <p class="apoio mt-3">${s.nome}, ${s.treino ? 'dia de treino' : 'descanso'}: ${n0(s.total.kcal)} kcal, ${n0(s.total.p)} g de proteína, ${n0(s.total.fibra)} g de fibra. Pesos de comida já pronta.</p>${s.falta.p > (s.treino ? p.treino : p.descanso).p * 0.12 ? `<p class="aviso-caixa">${ICONES.alerta}<span>Com o que você não come, faltam ${n0(s.falta.p)} g de proteína para a meta deste dia. ${pf.refeicoesDia < 5 ? 'Aumente o número de refeições no perfil' : 'Repita a fonte de proteína no lanche'} ou inclua uma proteína em pó que sirva para você.</span></p>` : ''}
      ${s.refeicoes.map((r) => `<details class="refeicao" ${r.id === aberta ? 'open' : ''}><summary>${E.nomeRefeicao(r.id)}<span class="apoio">${n0(E.somar(r.itens).kcal)} kcal</span></summary><ul class="lista">${r.itens.map((i) => `<li class="linha sem-quebra item-plano"><span class="corpo"><span class="nome">${esc(i.nome)}</span><br><span class="meta">${esc(quantia(i))}</span></span><button type="button" class="icone-botao" data-trocar="${esc(i.chave)}" data-grupo="${i.grupo}" data-atual="${esc(i.alimentoId)}" aria-label="Trocar ${esc(i.nome)}">${ICONES.trocar}</button></li>`).join('')}</ul><button type="button" class="botao secundario largo" data-comi="${r.id}">Comi isto hoje</button></details>`).join('')}
      ${Object.keys(E.obter().cardapio.trocas).length ? '<button type="button" class="botao texto" data-zerar>Desfazer todas as trocas</button>' : ''}</section></div></div>`;
  const de = (q, f) => el.querySelectorAll(q).forEach((b) => { b.onclick = () => f(b); });
  de('[data-trocar]', (b) => {
    const c = abrirFolha(`Trocar ${NOME_GRUPO[b.dataset.grupo].toLowerCase()}`, `<p class="apoio">As gramas de tudo se ajustam para o dia continuar fechando.</p><ul class="lista">${opcoes(b.dataset.grupo, pf.evitar).map(([id]) => `<li><button type="button" class="item" data-id="${id}" ${id === b.dataset.atual ? 'aria-current="true"' : ''}><span class="corpo"><span class="nome">${esc(alimento(id).n)}</span></span>${id === b.dataset.atual ? ICONES.check : ICONES.seta}</button></li>`).join('')}</ul>${dicaDe(b.dataset.grupo) ? `<p class="apoio">${esc(dicaDe(b.dataset.grupo))}</p>` : ''}`);
    c.querySelectorAll('[data-id]').forEach((x) => { x.onclick = () => { fecharFolha(); E.trocarNoCardapio(b.dataset.trocar, x.dataset.id); }; });
  });
  de('[data-comi]', (b) => { const r = s.refeicoes.find((x) => x.id === b.dataset.comi), ids = E.guardarVarios('comidas', r.itens.map((i) => ({ ...i, data: hoje(), refeicao: r.id, origem: 'cardapio' }))); toast(`${E.nomeRefeicao(r.id)} entrou em Hoje.`, { texto: 'Desfazer', fazer: () => E.excluir('comidas', ids) }); });
  de('[data-zerar]', () => { E.limparTrocas(); toast('Cardápio original de volta.'); });
  de('[data-compras]', () => {
    const l = listaDeCompras(semana), texto = l.map((x) => `${x.secao}\n${x.itens.map((i) => `- ${i.nome}: ${i.texto}`).join('\n')}`).join('\n\n');
    const c = abrirFolha('Compras da semana', `<p class="apoio">Uma pessoa, sete dias. Carnes e grãos já em peso cru.</p>${l.map((x) => `<h3 class="grupo-titulo">${x.secao}</h3><ul class="compras">${x.itens.map((i) => `<li><label><input type="checkbox"><span>${esc(i.nome)}</span><span class="meta">${esc(i.texto)}</span></label></li>`).join('')}</ul>`).join('')}<button type="button" class="botao largo mt-3" data-copiar>Copiar a lista</button>`);
    c.querySelector('[data-copiar]').onclick = async () => { try { if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ text: texto }); else { await navigator.clipboard.writeText(texto); toast('Lista copiada.'); } } catch (e) { if (e.name !== 'AbortError') toast('Não consegui copiar.'); } };
  });
}
export function desenharFontes(el) {
  el.innerHTML = `<a class="voltar" href="#/plano">${ICONES.voltar} Plano</a><h2 class="titulo-tela" tabindex="-1">De onde vem o plano</h2><p>Cada regra tem uma fonte, o que o app tirou dela e o que ela não garante.</p><div class="entradas">${FONTES.map((f) => `<article class="cartao fonte"><p class="apoio sem-margem">${esc(f.tema)}</p><h3>${esc(f.titulo)}</h3><p>${esc(f.usa)}</p>${f.limite ? `<p class="apoio"><strong>Limite:</strong> ${esc(f.limite)}</p>` : ''}<p class="apoio sem-margem"><a href="${esc(f.url)}" target="_blank" rel="noopener noreferrer">${esc(f.onde)}</a></p></article>`).join('')}</div>
    <section class="cartao mt-4"><h3>Alimentos</h3><p>Valores da TACO, a tabela brasileira feita pela Unicamp (4ª edição, 2011), com medidas caseiras do IBGE. O que falta nela vem da tabela pública do governo dos Estados Unidos (USDA). Produtos com código de barras vêm do <a href="https://br.openfoodfacts.org" target="_blank" rel="noopener noreferrer">Open Food Facts</a>, sob licença ODbL.</p></section>`;
}
