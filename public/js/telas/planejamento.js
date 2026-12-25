import { obter, definirConfig } from '../nucleo/estado.js';
import { exameAtivo } from '../regras/exame.js';
import { mostrarPlanoExame } from './exame.js';
import { base, NOMES_FOCO } from '../nucleo/dados.js';
import { dataCurta, dataLonga, hoje, somarDias } from '../nucleo/datas.js';
import { FAIXAS } from '../regras/rolas.js';
import { esc, ICONES } from '../nucleo/ui.js';
import { usuarioAtual } from '../nucleo/sincronizacao.js';
import { lerLocal, gravarLocal } from '../nucleo/armazenamento.js';
import { agendaSemanal, chavePlano, mapaVulneravel, metas, preferencias } from '../regras/planejamento.js';

const opcoes = (tabela, atual) => Object.entries(tabela).map(([k,v]) =>
  `<option value="${esc(k)}" ${k===atual?'selected':''}>${esc(v)}</option>`).join('');
const conta = () => chavePlano(usuarioAtual()?.uid);

function mapaHtml(mapa) {
  const maximo = Math.max(1,...mapa.zonas.map(z=>z.total));
  const pontos = [[80,49],[108,63],[121,97],[132,137],[100,202],[60,254]];
  return `<section class="cartao ag-mapa">
    <h3>Mapa de vulnerabilidades</h3>
    <p class="apoio">Finalizações sofridas nos últimos 30 dias. A região indica o alvo habitual do golpe, sem avaliar lesões.</p>
    ${mapa.total ? `<div class="ag-regioes">
      <svg viewBox="0 0 160 275" aria-hidden="true">
        <g fill="var(--superficie-2)" stroke="var(--texto-2)" stroke-width="1.5" stroke-linejoin="round">
          <ellipse cx="80" cy="26" rx="16" ry="21"/>
          <path d="M69 42 L69 51 47 58 Q39 62 32 92 L19 139 Q17 155 30 149 L51 91 57 130 46 189 51 244 44 260 69 260 67 198 80 151 93 198 91 260 116 260 109 244 114 189 103 130 109 91 130 149 Q143 155 141 139 L128 92 Q121 62 113 58 L91 51 91 42Z"/>
        </g>
        ${mapa.zonas.map((z,i)=>`<circle cx="${pontos[i][0]}" cy="${pontos[i][1]}" r="${6+z.total/maximo*7}" fill="${z.total?'var(--primaria)':'var(--costura)'}"/><text x="${pontos[i][0]}" y="${pontos[i][1]+4}" text-anchor="middle" font-size="12" fill="var(--sobre-primaria)">${z.total || ''}</text>`).join('')}
      </svg>
      <div>${mapa.zonas.map(z => z.total ? `<details><summary>${z.nome} · ${z.total}</summary>
        ${z.golpes.map(g=>`<a href="#/arvore/${esc(g.id)}">${esc(g.nome)} · ${g.n} →</a>`).join('')}</details>` :
        `<p class="apoio">${z.nome} · 0</p>`).join('')}</div>
    </div>${mapa.indefinidas ? `<p>${mapa.indefinidas} sem região identificada.</p>` : ''}` :
    '<p>Registre no placar os golpes que sofreu para ver as regiões mais frequentes.</p><a href="#/hoje">Registrar treino →</a>'}
  </section>`;
}

export function renderPlanejamento(el, irPara, param) {
  const chave = conta(), inicio = hoje(), estado = obter();
  const p = preferencias(lerLocal(chave),estado);
  // O exame fica na conta e vale em todos os aparelhos; os outros objetivos são deste aparelho.
  const exame = exameAtivo(estado,inicio);
  if (exame) Object.assign(p,{meta:'exame',data:exame.data,dias:exame.dias});
  else if (param === 'exame') Object.assign(p,{meta:'exame',data:'',dias:[1,2,3,4,5,6]});
  else if (p.meta === 'exame') p.meta = 'semana';
  el.innerHTML = `<div class="ag59">
    <a href="#/hoje" class="voltar">${ICONES.voltar}Hoje</a>
    <h2 class="titulo-tela">Planejamento</h2>
    <p class="apoio">Organize seus estudos em blocos de sete dias. A agenda se adapta ao seu histórico sem alterar suas metas.</p>
    <div class="ag-grade ${exame ? 'com-exame' : ''}">
      <div class="ag-opcoes">
        <form class="cartao">
          <h3>Meu objetivo</h3>
          <label>Preparação<select name="meta">${opcoes(metas,p.meta)}</select></label>
          <label data-evento>Data do evento<input type="date" name="evento" min="${inicio}" max="${somarDias(inicio,366)}" value="${p.data}"></label>
          <div class="ag-par" data-perfil>
            <label>Faixa atual<select name="faixa">${opcoes(FAIXAS,p.faixa)}</select></label>
            <label>Modalidade<select name="foco">${opcoes(NOMES_FOCO,p.foco)}</select></label>
          </div>
          <fieldset><legend>Dias de estudo</legend><div>${['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'].map((d,i)=>{
            const n=(i+1)%7;
            return `<label><input type="checkbox" name="dias" value="${n}" ${p.dias.includes(n)?'checked':''}><span>${d}</span></label>`;
          }).join('')}</div></fieldset>
          <button class="botao largo" type="submit">Atualizar agenda</button>
          <p class="apoio" role="status">${p.meta === 'exame' ? 'A data do exame vale em todos os seus aparelhos.' : `Preferências salvas apenas neste aparelho para ${usuarioAtual()?'esta conta':'visitantes'}.`}</p>
        </form>
        ${mapaHtml(mapaVulneravel(estado.treinos,base.tecnicas,inicio))}
      </div>
      <section class="ag-semana" aria-label="Agenda de estudos" aria-live="polite"></section>
    </div></div>`;
  const form = el.querySelector('.ag59 form'), campos = form.elements;
  const status = form.querySelector('[role=status]'), alvo = el.querySelector('.ag-semana');
  campos.meta.onchange = () => {
    const evento = campos.meta.value !== 'semana';
    form.querySelector('[data-evento]').hidden = !evento;
    campos.evento.disabled = !evento;
    campos.evento.required = evento;
    // O roteiro do exame é fechado: faixa e modalidade não mudam o plano.
    form.querySelector('[data-perfil]').hidden = campos.meta.value === 'exame';
  };
  campos.meta.onchange();

  function desenhar(op, plano, n=0) {
    if (plano.erro) { alvo.innerHTML = `<p class="cartao">${esc(plano.erro)}</p>`; return; }
    const {dias} = plano.semanas[n];
    const evento = op.meta !== 'semana';
    alvo.innerHTML = `<div class="ag-topo">
      <div><span class="selo sol">${metas[op.meta]}</span>
        <h3>${dataCurta(dias[0].data)}${dias.length>1?' a '+dataCurta(dias.at(-1).data):''}</h3></div>
      ${plano.semanas.length>1 ? `<div class="ag-nav"><button type="button" data-passo="-1" aria-label="Semana anterior" ${n===0?'disabled':''}>←</button>
        <span>${n+1} de ${plano.semanas.length}</span>
        <button type="button" data-passo="1" aria-label="Semana seguinte" ${n+1===plano.semanas.length?'disabled':''}>→</button></div>` : ''}
    </div>
    ${evento ? `<p>${plano.prazo===0?'Evento hoje':plano.prazo===1?'Amanhã':plano.prazo+' dias até o evento'} · ${dataLonga(op.data)}</p>` : ''}
    <p class="apoio">${op.meta==='campeonato'?'Confira categoria, duração e golpes permitidos no regulamento do evento. A faixa ajuda a ordenar os estudos.':'A semana de pausa prevalece sobre os dias escolhidos.'}</p>
    <ol>${dias.map(d=>`<li>
      <time datetime="${d.data}">${dataLonga(d.data).split(' de ')[0]}</time>
      <div>${d.tecnica?`<small>${evento?d.fase+' · ':''}${d.tipo}</small>
        <a href="${esc(d.destino)}">${esc(d.tecnica.nome)} →</a><span>${esc(d.acao)}</span>`:
        d.tipo==='hoje'?`<a href="#/hoje">${esc(d.acao)} →</a>`:
        esc(d.acao ?? ({evento:d.fase,livre:'Dia livre',pausa:'Semana em pausa'})[d.tipo])}</div>
    </li>`).join('')}</ol>`;
    for (const b of alvo.querySelectorAll('[data-passo]')) b.onclick = () => {
      const passo = Number(b.dataset.passo);
      desenhar(op,plano,n+passo);
      (alvo.querySelector(`[data-passo="${passo}"]:enabled`) ?? alvo.querySelector('button:enabled'))?.focus();
    };
  }

  form.onsubmit = e => {
    e.preventDefault();
    if (conta() !== chave || hoje() !== inicio) return renderPlanejamento(el);
    const dias = new FormData(form).getAll('dias').map(Number);
    if (!dias.length) { status.textContent='Escolha pelo menos um dia da semana.'; return; }
    const op = preferencias({meta:campos.meta.value,data:campos.evento.value,dias,faixa:campos.faixa.value,foco:campos.foco.value},estado);
    if (op.meta === 'exame') {
      if (op.data < inicio || op.data > somarDias(inicio,366)) { status.textContent='Escolha uma data de hoje até os próximos 366 dias.'; return; }
      definirConfig({exame:{data:op.data,dias:op.dias,desde:inicio}});
      status.textContent = 'Plano do exame atualizado. Vale em todos os seus aparelhos.';
      mostrarPlanoExame(alvo,irPara);
      alvo.scrollIntoView({block:'nearest'});
      return;
    }
    if (obter().config.exame) definirConfig({exame:null});
    const plano = agendaSemanal(obter(),base.tecnicas,inicio,op);
    if (plano.erro) { status.textContent=plano.erro; return; }
    status.textContent = gravarLocal(chave,op) ? 'Agenda atualizada neste aparelho.' : 'Agenda exibida sem salvar. Verifique o armazenamento.';
    desenhar(op,plano);
    alvo.scrollIntoView({block:'nearest'});
  };
  if (p.meta === 'exame') mostrarPlanoExame(alvo,irPara);
  else desenhar(p,agendaSemanal(estado,base.tecnicas,inicio,p));
}
