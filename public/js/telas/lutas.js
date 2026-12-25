// "Na luta de verdade" (item 13 do conselho): o bloco da ficha da técnica e a lista das lutas aprovadas.
// O vídeo da luta só carrega quando o aluno toca em "Ver o trecho da luta".
import { base, tecnica, lutasDaTecnica, nomePrincipio } from '../nucleo/dados.js';
import { esc, ICONES } from '../nucleo/ui.js';
import { montarTrechoIframe, formatarTempo } from '../nucleo/video.js';

const NOMES_MODALIDADE_LUTA = { gi: 'Kimono', nogi: 'Sem kimono' };

/** "Campeonato Mundial ... - faixa preta ..., final" → "Campeonato Mundial ..." (o detalhe fica na lista). */
export const eventoCurto = (l) => String(l.evento ?? '').split(' - ')[0];
const atletasTexto = (l) => (l.atletas ?? []).map((a) => a.nome).join(' x ');

/** Botão que abre o vídeo da luta no trecho do momento (ou no início, se o trecho ainda não foi localizado). */
function botaoTrecho(l, m, rotuloInteira = 'Ver a luta desde o início') {
  if (!l.video?.youtube_id) return '';
  const temJanela = m?.inicio_seg != null && !m.tempo_a_confirmar;
  const rotulo = temJanela
    ? `Ver o trecho da luta (${formatarTempo(m.inicio_seg)}${m.fim_seg != null ? ` a ${formatarTempo(m.fim_seg)}` : ''})`
    : rotuloInteira;
  return `<button type="button" class="botao secundario largo mt-2" data-abrir-trecho
      data-yt="${esc(l.video.youtube_id)}" ${temJanela ? `data-ini="${m.inicio_seg}"` : ''} ${temJanela && m.fim_seg != null ? `data-fim="${m.fim_seg}"` : ''}
      data-titulo="${esc(`${atletasTexto(l)}, ${l.ano}`)}">${rotulo}</button>
    <div class="trecho-alvo" data-trecho-alvo></div>`;
}

/** Cadeia de lances em uma linha: a cadeia da luta que passa pela técnica; sem ela, os momentos em ordem. */
function cadeiaHtml(l, tecnicaId = null) {
  const cadeia = (l.cadeias ?? []).find((c) => tecnicaId && c.ids?.includes(tecnicaId));
  const ids = cadeia ? cadeia.ids : (l.momentos ?? []).map((m) => m.tecnica_id).filter(Boolean);
  const itens = ids.map((id) => {
    const t = tecnica(id);
    if (!t) return '';
    return id === tecnicaId
      ? `<li><strong aria-current="true">${esc(t.nome)}</strong></li>`
      : `<li><a href="#/tecnica/${esc(t.id)}">${esc(t.nome)}</a></li>`;
  }).filter(Boolean);
  if (itens.length < 2) return '';
  return `<p class="apoio sem-margem mt-2">Cadeia de lances</p><ol class="cadeia-linha">${itens.join('')}</ol>`;
}

const seloConfirmar = (m) => (m.tempo_a_confirmar ? '<span class="selo confirmar">trecho a confirmar</span>' : '');

/** Bloco "Na luta de verdade" da ficha (técnica e análise). Vazio se a técnica não aparece em luta aprovada. */
export function lutasHtml(t) {
  const itens = lutasDaTecnica(t);
  if (!itens.length) return '';
  return `
    <section class="na-luta" aria-label="Na luta de verdade">
      <h3>Na luta de verdade</h3>
      ${itens.map(({ luta: l, momento: m }) => `
        <article class="luta-momento">
          <p class="apoio sem-margem">${esc(eventoCurto(l))} · ${esc(l.ano)}</p>
          <p class="luta-atletas">${esc(atletasTexto(l))}</p>
          <p class="sem-margem">${esc(m.descricao)}</p>
          <div class="linha mt-2"><span class="selo">Princípio: ${esc(nomePrincipio(m.principio))}</span>${seloConfirmar(m)}</div>
          ${cadeiaHtml(l, t.id)}
          ${botaoTrecho(l, m)}
        </article>`).join('')}
      <a class="botao texto" href="#/lutas">Ver todas as lutas</a>
    </section>`;
}

/** Tela simples com as lutas aprovadas e as lições (a partir de Estudar). */
export function renderLutas(el) {
  const lutas = base.lutas ?? [];
  el.innerHTML = `
    <a class="voltar" href="#/estudar">${ICONES.voltar}Estudar</a>
    <h2 class="titulo-tela">Lutas de verdade</h2>
    <p class="sutil">Lutas analisadas lance a lance. Cada lance liga a uma técnica da base: toque no nome para abrir a ficha.</p>
    <div class="filtros"><label>Buscar luta<input type="search" data-busca-luta placeholder="Atleta, evento, posição ou técnica"></label>
    <label>Modalidade <select data-modalidade><option value="">Todas</option><option value="gi">Kimono</option><option value="nogi">Sem kimono</option></select></label></div>
    <div class="linha entre mb-pre"><p class="apoio sem-margem" role="status"></p><a class="botao discreto" href="#/filme">${ICONES.camera}Analisar meu rola</a></div>
    ${lutas.length ? '' : '<div class="cartao"><p class="sem-margem">Nenhuma luta aprovada ainda.</p></div>'}
    ${lutas.map((l) => `
      <article class="cartao luta">
        <div class="cartao-cabeca"><h3>${esc(atletasTexto(l))}</h3><span class="selo">${esc(NOMES_MODALIDADE_LUTA[l.modalidade] ?? l.modalidade ?? '')}</span></div>
        <p class="apoio sem-margem">${esc(l.evento)} · ${esc(l.ano)}</p>
        ${l.resultado ? `<p class="mt-2 sem-margem"><strong>Resultado:</strong> ${esc(l.resultado.vencedor)}, ${esc(l.resultado.metodo)}.</p>` : ''}
        ${l.licoes?.length ? `<h4 class="mt-3">Lições</h4><ul class="licoes">${l.licoes.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
        ${(l.cadeias ?? []).map((c) => `<p class="apoio sem-margem mt-2">${esc(c.descricao)}</p>`).join('')}
        <details class="ficha">
          <summary>Lance a lance (${(l.momentos ?? []).length})</summary>
          <ol class="lances">
            ${(l.momentos ?? []).map((m) => {
              const t = m.tecnica_id && tecnica(m.tecnica_id);
              return `<li>
                <p class="sem-margem">${t ? `<a href="#/tecnica/${esc(t.id)}"><strong>${esc(t.nome)}</strong></a>` : `<strong>${esc(m.tecnica_proposta ?? 'Lance')}</strong> <span class="apoio">(ainda fora da base)</span>`}</p>
                <p class="sem-margem">${esc(m.descricao)}</p>
                <div class="linha mt-1"><span class="selo">Princípio: ${esc(nomePrincipio(m.principio))}</span>${seloConfirmar(m)}${m.inicio_seg != null ? `<span class="apoio">${formatarTempo(m.inicio_seg)}${m.fim_seg != null ? ` a ${formatarTempo(m.fim_seg)}` : ''}</span>` : ''}</div>
                ${m.inicio_seg!=null && !m.tempo_a_confirmar ? botaoTrecho(l,m) : ''}
              </li>`;
            }).join('')}
          </ol>
        </details>
        ${botaoTrecho(l, null, 'Ver a luta')}
      </article>`).join('')}`;
  const busca=el.querySelector('[data-busca-luta]'), modalidade=el.querySelector('[data-modalidade]');
  const normalizar=x=>x.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const cards=el.querySelectorAll('.luta');
  const textos=lutas.map((l,i)=>normalizar([cards[i].textContent,...(l.momentos??[]).flatMap(m=>{
    const t=tecnica(m.tecnica_id);
    return [m.tecnica_id,t?.posicao_partida,t?.posicao_chegada];
  })].join(' ')));
  function filtrar(){
    let total=0;
    const palavras=normalizar(busca.value.trim()).split(/\s+/);
    cards.forEach((card,i)=>{
      card.hidden=!!(modalidade.value && lutas[i].modalidade!==modalidade.value) || !palavras.every(x=>textos[i].includes(x));
      if(card.hidden) {
        for(const alvo of card.querySelectorAll('[data-trecho-alvo]')) alvo.replaceChildren();
        for(const b of card.querySelectorAll('[data-abrir-trecho]')) b.hidden=false;
      } else total++;
    });
    el.querySelector('[role=status]').textContent=total===1?'1 luta':total+' lutas';
  }
  busca.oninput=modalidade.onchange=filtrar;
  filtrar();
}

// Um ouvinte só para todos os botões "Ver o trecho da luta" (ficha, análise e lista).
if (typeof document !== 'undefined') {
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-abrir-trecho]');
    if (!b) return;
    const alvo = b.nextElementSibling?.matches('[data-trecho-alvo]') ? b.nextElementSibling : null;
    if (!alvo) return;
    const num = (x) => (x == null || x === '' ? null : Number(x));
    montarTrechoIframe(alvo, { youtube_id: b.dataset.yt, inicio_seg: num(b.dataset.ini), fim_seg: num(b.dataset.fim), titulo: `Luta: ${b.dataset.titulo}` });
    b.hidden = true;
  });
}
