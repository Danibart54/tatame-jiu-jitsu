// "Só uma regra hoje": o convite em Hoje e em Jogar. O resultado é marcado no registro do treino.
import { base, tecnica } from '../nucleo/dados.js';
import { hoje } from '../nucleo/datas.js';
import * as E from '../nucleo/estado.js';
import { focoDoDia } from '../regras/foco.js';
import { CUMPRIU, comDor, filaRegras, regra } from '../jogos/regra-do-dia.js';
import { esc } from '../nucleo/ui.js';

/** A regra aceita para o dia, pronta para o registro do treino. */
export const regraAceita = (data) => {
  const r = E.plano(data)?.regra;
  return r?.aceita && regra(r.id) ? { id: r.id, cumpriu: '', descobriu: '' } : null;
};

export function montarRegra(lugar) {
  const data = hoje();
  const estado = E.obter();
  const guardada = E.plano(data)?.regra;
  const feito = E.treinosDoDia(data).find((t) => regra(t.regra?.id))?.regra;
  const dor = comDor(estado.treinos, data);
  const foco = focoDoDia(estado, base.tecnicas, data);
  const fila = filaRegras(data, tecnica(foco?.id)?.objetivo_tipo, dor);
  const r = regra(feito?.id) ?? regra(guardada?.id) ?? fila[0];
  const salvar = (mudanca) => { E.definirPlano(data, { regra: mudanca }); montarRegra(lugar); lugar.querySelector('button')?.focus(); };
  lugar.innerHTML = `<section class="regra-dia" aria-labelledby="t-regra">
    <h3 id="t-regra">Só uma regra hoje</h3>
    <p class="regra-texto">${esc(r.texto)}</p>
    <p class="apoio">${esc(r.porque)}${dor ? ' Regra leve, porque você marcou dor nos últimos 14 dias.' : ''}</p>
    ${feito ? `<p class="sem-margem"><span class="selo sol">${esc(CUMPRIU[feito.cumpriu] ?? 'Registrada')}</span></p>`
      : guardada?.aceita ? '<p class="sem-margem"><strong>Valendo hoje.</strong> No registro do treino, marque se cumpriu e o que descobriu.</p><button type="button" class="botao texto" data-tirar>Tirar a regra</button>'
        : `<div class="linha"><button type="button" class="botao secundario" data-aceitar>Vou com essa</button>
          ${guardada?.trocou ? '' : '<button type="button" class="botao texto" data-trocar>Trocar (1 vez)</button>'}</div>`}
  </section>`;
  lugar.querySelector('[data-aceitar]')?.addEventListener('click', () => salvar({ id: r.id, trocou: !!guardada?.trocou, aceita: true }));
  lugar.querySelector('[data-trocar]')?.addEventListener('click', () => salvar({ id: fila.find((x) => x.id !== r.id).id, trocou: true, aceita: false }));
  lugar.querySelector('[data-tirar]')?.addEventListener('click', () => salvar({ id: r.id, trocou: !!guardada.trocou, aceita: false }));
}
