import { faixaAtual, FAIXAS_ESTUDO } from '../regras/faixas.js';
import { dataCurta, deChave, hoje, paraChave } from '../nucleo/datas.js';
import { esc } from '../nucleo/ui.js';

export function jornada(estado, tecnicas, conquistas, limite = hoje()) {
  const eventos = [];
  const valida = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) &&
    d <= limite && paraChave(deChave(d)) === d;
  function primeiro(datas, nome) {
    const data = datas.filter(valida).sort()[0];
    if (data) eventos.push({ data, nome });
  }
  const arquivo = Object.values(estado.analisesArquivadas?.anos ?? {});
  primeiro([...arquivo.flatMap(a => Object.keys(a.dias ?? {})),
    ...(estado.analises ?? []).map(a => a.data)], 'Primeira análise registrada');
  primeiro((estado.treinos ?? []).map(t => t.data), 'Primeiro treino registrado');
  for (const t of tecnicas) {
    const p = estado.progresso?.[t.id];
    if (p?.dominada && valida(p.dominadaEm)) eventos.push({ data: p.dominadaEm, nome: t.nome, id: t.id });
  }
  for (const c of conquistas) {
    const data = estado.conquistas?.[c.id];
    if (valida(data)) eventos.push({ data, nome: c.nome });
  }
  return eventos.sort((a, b) => b.data.localeCompare(a.data));
}

function historicoHtml(eventos) {
  if (!eventos.length) return '<p>Faça uma análise ou registre um treino para começar sua jornada.</p>';
  const itens = eventos.map(e => `<li>
    <time datetime="${e.data}">${dataCurta(e.data)} ${e.data.slice(0,4)}</time>
    <span>${e.id ? `Dominou <a href="#/tecnica/${encodeURIComponent(e.id)}">${esc(e.nome)}</a>` : esc(e.nome)}</span>
    </li>`);
  return `<ol>${itens.slice(0, 4).join('')}</ol>${itens.length > 4 ?
    `<details><summary>Ver mais ${itens.length - 4} ${itens.length === 5 ? 'registro' : 'registros'}</summary>
    <ol>${itens.slice(4).join('')}</ol></details>` : ''}`;
}

export function faixasHtml(estado, tecnicas, conquistas, compacto = false) {
  const { cor, grau, atual, seguinte, marcos } = faixaAtual(estado, tecnicas);
  const categoria = FAIXAS_ESTUDO.find(f => f.cor === cor);
  const faltam = seguinte ? seguinte.meta - atual : 0;
  const alvo = seguinte ? `${faltam === 1 ? 'Falta 1 técnica' : 'Faltam ' + faltam + ' técnicas'} para ${seguinte.grau ?
    'o ' + seguinte.grau + 'º grau' : 'a faixa ' + seguinte.cor}.` : 'Todos os graus de estudo conquistados.';
  const resumo = `<div class="faixas-nivel">
    <div>
      <p class="apoio">Faixa de estudo</p>
      <h3>${cor[0].toUpperCase() + cor.slice(1)} · ${grau === 1 ? '1 grau' : grau + ' graus'}</h3>
      <div class="faixas-cinto" style="--tom-faixa:var(--faixa-${cor})" aria-hidden="true">
        <span>${categoria.metas.slice(1).map((_,i) => `<i class="${i < grau ? 'atingiu' : ''}"></i>`).join('')}</span>
      </div>
    </div>
    <div>
      <strong>${atual === 1 ? '1 técnica dominada' : atual + ' técnicas dominadas'}</strong>
      <p class="apoio">${alvo}</p>
      <p class="apoio">A graduação no tatame é definida pelo professor.</p>
    </div>
  </div>`;
  if (compacto) return `<section class="cartao faixas-resumo" aria-label="Faixa de estudo">${resumo}</section>`;
  return `<div class="faixas-painel">
    ${resumo}
    <details>
      <summary>Como conquistar os graus</summary>
      <p>Conclua as três revisões de uma técnica para dominá-la. Os números abaixo indicam quantas técnicas devem estar dominadas ao mesmo tempo. Se uma voltar para revisão, os graus conquistados ficam com você.</p>
      <ul>${FAIXAS_ESTUDO.map(f => `<li><b>${f.cor}</b>
        ${f.metas.map((n,i) => {
          const m = marcos.find(m => m.meta === n);
          const feita = !n || m.teste() || estado.conquistas?.[m.id];
          return `<span class="${feita ? 'atingiu' : ''}"><span class="visual-oculto">${i ? i + 'º grau' : 'Faixa'}, ${feita ? 'conquistado' : 'meta'}, </span>${n}</span>`;
        }).join('')}</li>`).join('')}
      </ul>
      <p class="apoio">A primeira coluna numérica vale pela faixa. As quatro seguintes valem pelos graus.</p>
    </details>
    <h4>Minha jornada</h4>
    ${historicoHtml(jornada(estado, tecnicas, conquistas))}
  </div>`;
}
