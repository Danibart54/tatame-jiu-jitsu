// Cartão pré-treino: foco, missão, última anotação e a dúvida para o professor, em uma tela.
import { base, guiasDefesa, tecnica } from '../nucleo/dados.js';
import { dataCurta, dataLonga, hoje } from '../nucleo/datas.js';
import * as E from '../nucleo/estado.js';
import { esc, ICONES, toast } from '../nucleo/ui.js';
import { focoDoDia } from '../regras/foco.js';
import { proximasMissoes } from '../regras/missoes.js';
import { montarCartao } from '../regras/pretreino.js';
import { regra } from '../jogos/regra-do-dia.js';
import { selecaoDoDia } from './hoje.js';
import { abrirModoTatame } from './tatame.js';

export function renderPretreino(el) {
  const data = hoje(), estado = E.obter();
  // O mesmo foco da tela Hoje, inclusive quando ele vem de um guia de defesa.
  const foco = focoDoDia(estado, base.tecnicas, data);
  const guia = foco?.guiaId && guiasDefesa(foco.ataqueId)[0];
  const t = guia ? null : selecaoDoDia(E.plano(data)?.tecnicaId ?? foco?.id, data).destaque;
  const c = montarCartao(estado, { focoId: guia ? foco.ataqueId : t.id, missoes: proximasMissoes(estado, base.tecnicas, data), data });
  const aceita = E.plano(data)?.regra, r = aceita?.aceita && regra(aceita.id);
  const parte = (titulo, html) => `<section><h3>${titulo}</h3>${html}</section>`;
  el.innerHTML = `<div class="pretreino" data-dia-hoje="${data}">
    <a class="voltar" href="#/hoje">${ICONES.voltar}Hoje</a>
    <h2 class="titulo-tela">Antes do treino</h2><p class="apoio">${esc(dataLonga(data))} · leva 1 minuto</p>
    ${c.dor ? `<p class="exame-aviso"><strong>Você marcou dor${c.dor.dorLocal ? `: ${esc(c.dor.dorLocal)}` : ''}</strong> em ${esc(dataCurta(c.dor.data))}. Se ainda incomoda, avise o professor antes de começar.</p>` : ''}
    <article class="cartao">
      ${guia ? parte('Foco', `<p class="pre-nome"><a href="#/guia/${esc(guia.id)}">${esc(guia.nome)}</a></p><ol>${guia.passos.map((p) => `<li>${esc(p)}</li>`).join('')}</ol>`)
    : parte('Foco', `<p class="pre-nome"><a href="#/tecnica/${esc(t.id)}">${esc(t.nome)}</a></p>
        <p><strong>Lembre:</strong> ${esc(t.ancora_memoria || t.pontos_atencao[0])}</p><p><strong>Evite:</strong> ${esc(t.erro_comum)}</p>
        <button type="button" class="botao secundario" data-passos>${ICONES.expandir}Ver passo a passo</button>`)}
      ${c.missao ? parte('Missão', `<p>${esc(c.missao.texto)} · <strong>${c.missao.meta === 1 ? '1 vez' : `${c.missao.meta} vezes`}</strong></p>`) : ''}
      ${r ? parte('Sua regra de hoje', `<p>${esc(r.texto)}</p>`) : ''}
      ${parte('Do seu caderno', c.nota ? `<p class="nota-texto">${esc(c.nota.texto)}</p><p class="apoio">${esc(dataCurta(c.nota.data))}${c.notaDoFoco ? ' · sobre o foco de hoje' : ''}</p>`
    : '<p class="apoio">Nada anotado ainda. Depois da aula, escreva o que o professor ensinou.</p>')}
      ${estado.alem.planos.lista.length ? parte('Se acontecer, eu faço', `<ul class="alem-lista">${estado.alem.planos.lista.slice(0, 2).map((p) => `<li><strong>Se</strong> ${esc(p.se)}, <strong>eu</strong> ${esc(p.entao)}.</li>`).join('')}</ul>`) : ''}
      ${c.duvida ? parte('Pergunte ao professor', `<p>${esc(c.duvida.duvidas)}</p><p class="apoio">Do treino de ${esc(dataCurta(c.duvida.data))}</p><button type="button" class="botao discreto" data-perguntei>${ICONES.check}Já perguntei</button>`) : ''}
    </article></div>`;
  el.querySelector('[data-passos]')?.addEventListener('click', () => abrirModoTatame(t));
  el.querySelector('[data-perguntei]')?.addEventListener('click', () => {
    E.marcarDuvida(c.duvida.id, true);
    toast('Dúvida marcada como perguntada. Ela continua no caderno.');
    renderPretreino(el);
    const titulo = el.querySelector('.titulo-tela');
    titulo.tabIndex = -1;
    titulo.focus({ preventScroll: true });
  });
}
