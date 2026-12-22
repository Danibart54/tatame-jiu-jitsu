import { balanco, compararMeses, feitas } from '../regras/balanco.js';
import { dataCurta } from '../nucleo/datas.js';
import { tecnica, guiasDefesa } from '../nucleo/dados.js';
import { finalizacoesSofridas } from '../regras/rolas.js';
import { abrirFolha, fecharFolha, esc } from '../nucleo/ui.js';

const taxa = x => x.tentativas ? Math.round(100 * x.sucessos / x.tentativas) + '%' : '—';

export function painelMensal(est, dia) {
  const meses = compararMeses(est.treinos, dia);
  const linha = (rotulo, valor) => `<tr><th scope="row">${rotulo}</th>${meses.map(m => `<td>${valor(m)}</td>`).join('')}</tr>`;
  return `<details class="cartao balanco">
    <summary>Comparativo mensal</summary>
    <table><caption>Do dia 1 até as datas abaixo</caption>
      <thead><tr><th scope="col">Registros</th>${meses.map(m => `<th scope="col">${dataCurta(m.ate)}</th>`).join('')}</tr></thead>
      <tbody>${linha('Treinos', m => m.treinos)}${linha('Rolas', m => m.rolas)}
      ${linha('Finalizei', m => m.fiz)}${linha('Sofri', m => m.sofri)}
      ${linha('Acertos / tentativas', m => m.tentativas ? m.sucessos + '/' + m.tentativas : '—')}
      ${linha('Eficiência prática', taxa)}</tbody>
    </table>
    <p class="apoio">Mesmo número de dias nos dois meses. Contamos só o que foi registrado. Sem tentativas informadas, não calculamos a taxa.</p>
  </details>`;
}

function foco(t) {
  if (t.dor === 'sim') return 'Priorize a recuperação. Se a dor persistir, procure orientação de um profissional de saúde.';
  const golpe = finalizacoesSofridas(t).find(x => tecnica(x.tecnicaId))?.tecnicaId;
  const defesa = tecnica(golpe)?.ligacoes?.find(l => l.tipo === 'defesa' && tecnica(l.id));
  const guia = golpe && guiasDefesa(golpe)[0];
  if (!defesa && guia) return `Reveja a defesa · <a href="#/guia/${esc(guia.id)}">${esc(guia.nome)}</a>`;
  const alvo = tecnica(defesa?.id ?? t.naoFuncionouIds?.[0] ?? feitas(t)[0]?.tecnicaId);
  if (alvo) return `Para o próximo treino · <a href="#/tecnica/${esc(alvo.id)}">${esc(alvo.nome)}</a>`;
  return 'No próximo treino, escolha uma técnica e registre as tentativas, inclusive as que não deram certo.';
}

export function mostrarBalanco(t) {
  const r = balanco([t]);
  const nomes = feitas(t).map(x => tecnica(x.tecnicaId)?.nome).filter(Boolean);
  if (t.plano?.testou === 'saiu' && tecnica(t.plano.tecnicaId)) nomes.push(tecnica(t.plano.tecnicaId).nome);
  const el = abrirFolha('Resumo do treino', `<section class="balanco" data-balanco-treino>
    <h3>${dataCurta(t.data)}</h3>
    <p>Rolas registrados · ${r.rolas}</p>
    <p>Finalizações registradas · ${r.fiz} feitas e ${r.sofri} sofridas</p>
    ${nomes.length ? `<p>Funcionou · ${[...new Set(nomes)].map(esc).join(', ')}</p>` : ''}
    ${r.tentativas ? `<p>Eficiência prática · ${r.sucessos}/${r.tentativas} (${taxa(r)}) nas tentativas informadas</p>` : ''}
    <p>${foco(t)}</p>
    <button type="button" class="botao largo">Concluir</button>
  </section>`);
  el.querySelectorAll('[data-balanco-treino] a, [data-balanco-treino] button').forEach(b => b.onclick = () => fecharFolha());
}
