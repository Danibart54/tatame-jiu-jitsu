// Plano do exame: painel em Planejamento e cartão em Hoje.
import * as E from '../nucleo/estado.js';
import { base, nomeBloco } from '../nucleo/dados.js';
import { dataCurta, dataLonga, hoje } from '../nucleo/datas.js';
import { planoExame } from '../regras/exame.js';
import { esc } from '../nucleo/ui.js';
import { estudar } from './analise.js';
import { simuladoHtml } from './simulado.js';

const n = (x, um, varios) => `${x} ${x === 1 ? um : varios}`;
const pct = (x) => Math.round(x * 100) + '%';
const MUITAS = 7; // novas por dia; acima disso o plano sugere mais dias

const prazoHtml = (p) => (p.prazo === 0 ? 'O exame é hoje' : p.prazo === 1 ? 'O exame é amanhã' : `Faltam ${p.prazo} dias`);

function resumoHoje(p) {
  const h = p.hoje;
  if (p.prazo === 0) return 'Bom exame! Hoje não tem estudo marcado.';
  const partes = [
    h.novas.length && n(h.novas.length, 'técnica nova', 'técnicas novas'),
    h.revisoes.length && n(h.revisoes.length, 'revisão', 'revisões'),
    h.conferir.length && `${h.conferir.length} para conferir`,
    h.reforco.length && `${h.reforco.length} para reforçar`,
  ].filter(Boolean);
  if (partes.length) return `${partes.join(', ').replace(/, ([^,]*)$/, ' e $1')} para hoje.`;
  if (!h.estudo) return 'Hoje é dia livre no seu plano.';
  return h.feitas ? 'Plano de hoje concluído.' : 'Nada marcado para hoje.';
}

const botaoHtml = (p, classe = '') => {
  if (p.prazo === 0) return '';
  if (p.hoje.fila.length) return `<button type="button" class="botao ${classe} largo" data-exame="hoje">Estudar para o exame · ${n(p.hoje.fila.length, 'quiz', 'quizzes')}</button>`;
  return p.adiantar.length ? `<button type="button" class="botao secundario largo" data-exame="adiantar">Adiantar ${n(p.adiantar.length, 'técnica', 'técnicas')}</button>` : '';
};

/** Dentro da meta do dia, em Hoje: prazo, o que falta e o botão. */
export function exameLinhaHtml(p) {
  return `<div class="exame-linha"><p><strong>${prazoHtml(p)}${p.prazo > 1 ? ' para o exame' : ''}.</strong> ${resumoHoje(p)}</p>
    ${p.hoje.fila.length ? botaoHtml(p, 'secundario') : ''}
    <a class="botao texto" href="#/planejamento/exame">Ver o plano do exame</a></div>`;
}

/** Liga o botão de estudo do plano dentro de `el`. */
export function ligarExame(el, p, irPara) {
  el.querySelector('[data-exame]')?.addEventListener('click', (e) => {
    const fila = e.currentTarget.dataset.exame === 'hoje' ? p.hoje.fila : p.adiantar;
    estudar('exame', { fila, tecnicaId: fila[0] }, irPara);
  });
}

function avisos(p) {
  const l = [];
  if (p.atrasado) l.push('O prazo para ver técnica nova com as três revisões já passou. O plano agora cobre o que falta até a antevéspera.');
  if (p.semLugar) l.push(`${n(p.semLugar, 'técnica não cabe', 'técnicas não cabem')} nos dias marcados. Escolha mais dias de estudo.`);
  else if (p.porDia > MUITAS && p.pendentes) l.push(`São cerca de ${p.porDia} técnicas novas por dia de estudo. Com mais dias marcados, fica mais leve.`);
  return l.map((x) => `<p class="exame-aviso" role="note">${x}</p>`).join('');
}

function semanaHtml(s, i) {
  const blocos = new Map();
  for (const t of s.novas) {
    const nome = t.obrigatoria ? 'Obrigatórias do exame' : nomeBloco(t.bloco);
    blocos.set(nome, [...(blocos.get(nome) ?? []), t]);
  }
  const resumo = s.pausa ? 'Semana em pausa' : s.fase !== 'Estudar' ? s.fase
    : `${n(s.novas.length, 'técnica', 'técnicas')}${s.feitas ? ` · ${s.feitas} já ${s.feitas === 1 ? 'vista' : 'vistas'}` : ''}`;
  const texto = s.fase === 'Reta final' ? 'Só revisão: as obrigatórias e o que teve menos acertos. Nada novo.'
    : s.fase === 'Revisar' ? 'Revisões do que você errou e das obrigatórias. O app escolhe pelo seu resultado.' : '';
  return `<li><details ${i === 0 ? 'open' : ''}>
    <summary><strong>${i === 0 ? 'Esta semana' : `${dataCurta(s.de)} a ${dataCurta(s.ate)}`}</strong><span>${resumo}</span></summary>
    ${texto && !s.novas.length ? `<p class="apoio">${texto}</p>` : ''}
    ${[...blocos].map(([nome, ts]) => `<h4>${esc(nome)} · ${ts.length}</h4>
      <ul>${ts.map((t) => `<li><a href="#/tecnica/${esc(t.id)}">${esc(t.nome)}</a></li>`).join('')}</ul>`).join('')}
    ${s.fase === 'Estudar' && !s.novas.length && !s.pausa ? `<p class="apoio">${s.feitas ? 'Tudo desta semana já foi visto.' : 'Sem técnica nova nesta semana.'}</p>` : ''}
  </details></li>`;
}

export function mostrarPlanoExame(alvo, irPara) {
  const p = planoExame(E.obter(), base.tecnicas, hoje());
  if (!p) {
    alvo.innerHTML = '<p class="cartao">Escolha a data do exame e os dias em que você estuda. O app divide o roteiro por semana.</p>' + simuladoHtml();
    return;
  }
  const pr = E.prontidaoExame();
  alvo.innerHTML = `<div class="exame-plano">
    <span class="selo sol">Exame de faixa</span>
    <h3>${prazoHtml(p)}</h3>
    <p>${esc(dataLonga(p.data))}</p>
    <dl class="exame-numeros">
      <div><dt>Roteiro estudado</dt><dd>${p.estudadas} de ${p.total}</dd></div>
      <div><dt>Obrigatórias dominadas</dt><dd>${p.dominadas} de ${p.obrigatorias}</dd></div>
      <div><dt>Acerto geral</dt><dd>${pr.perguntas ? pct(pr.acerto) : '—'} <small>meta ${pct(E.META_EXAME)}</small></dd></div>
    </dl>
    ${avisos(p)}
    <section class="cartao exame-hoje" aria-labelledby="t-exame-dia">
      <h4 id="t-exame-dia">Hoje</h4>
      <p>${resumoHoje(p)}</p>
      ${p.hoje.conferir.length ? `<p class="apoio"><strong>Ainda está na mão?</strong> ${p.hoje.conferir.map((t) => esc(t.nome)).join(' e ')}. Você já dominou; é só para conferir. Sem passar no quiz, a técnica volta às três revisões.</p>` : ''}
      ${botaoHtml(p)}
      ${p.hoje.opcionais ? `<p class="apoio">Se sobrar tempo, há mais ${n(p.hoje.opcionais, 'revisão', 'revisões')} em <a href="#/hoje">Hoje</a>.</p>` : ''}
    </section>
    ${simuladoHtml()}
    <h4>Semana a semana</h4>
    <p class="apoio">Cada técnica passa pelo quiz uma vez. As três revisões são cobradas das obrigatórias e do que você errar. Obrigatória dominada volta para conferir depois de 45 dias e perto do exame. O que ficar para trás é redistribuído na segunda-feira.</p>
    <ol class="exame-semanas">${p.semanas.map(semanaHtml).join('')}</ol>
  </div>`;
  ligarExame(alvo, p, irPara);
}
