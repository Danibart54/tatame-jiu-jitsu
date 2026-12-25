const inicial = (s) => s.charAt(0).toUpperCase() + s.slice(1);
import { tecnica } from '../nucleo/dados.js';
import { linksGuiasDefesa } from './guias.js';
import * as E from '../nucleo/estado.js';
import { hoje, paraChave, deChave, nomeMes, dataLonga } from '../nucleo/datas.js';
import { esc, ICONES } from '../nucleo/ui.js';
import { abrirTreino, resumoPlacar, ladoPlacarTexto } from './treino.js';
import { diasComRascunho, rascunhoDoTreino, rascunhoNovo } from '../regras/rascunho-treino.js';

const ROTULOS = {
  tipo: { aula: 'Aula', rola: 'Rola', drill: 'Drill' },
  kimono: { gi: 'com kimono', nogi: 'sem kimono' },
  intensidade: { leve: 'leve', media: 'média', forte: 'forte' },
  tentou: { sim: 'tentou', nao: 'não tentou' },
  funcionou: { sim: 'funcionou', parcial: 'funcionou em parte', nao: 'não funcionou' },
  testou: { saiu: 'saiu', quase: 'quase', nao: 'não tentou' },
};

let mesVisto = null; // primeiro dia do mês, "AAAA-MM-01"
let diaSelecionado = null;

export function renderCalendario(el, irPara) {
  const h = hoje();
  mesVisto ??= h.slice(0, 8) + '01';
  diaSelecionado ??= h;
  const inicio = deChave(mesVisto);
  const ano = inicio.getFullYear(), mes = inicio.getMonth();
  const primeiroDiaSemana = (inicio.getDay() + 6) % 7;
  const celulas = [];
  const diasNoMes = new Date(ano, mes + 1, 0).getDate();
  const total = Math.ceil((primeiroDiaSemana + diasNoMes) / 7) * 7;
  for (let i = 0; i < total; i++) celulas.push(paraChave(new Date(ano, mes, 1 - primeiroDiaSemana + i, 12)));
  const est = E.obter();
  const diasTreino = new Set(est.treinos.map((t) => t.data));
  // Inclui os anos já arquivados (formato v2): analisesFeitasNoDia soma o resumo anual.
  const diasEstudo = new Set(celulas.filter((c) => E.analisesFeitasNoDia(c) > 0));
  const diasMob = new Set(est.mobilidade.sessoes.map((s) => s.data));
  const diasRascunho = diasComRascunho();
  const doMes = (c) => c.startsWith(mesVisto.slice(0, 7));
  const treinosMes = est.treinos.filter((t) => doMes(t.data)).length;
  const estudosMes = celulas.filter((c) => doMes(c) && diasEstudo.has(c)).length;
  const mobMes = est.mobilidade.sessoes.filter((s) => doMes(s.data)).length;

  el.innerHTML = `
    <h2 class="titulo-tela">Calendário</h2>
    <p class="subtitulo">Seu ritmo no tatame.</p>
    <div class="cartao">
      <div class="cal-cabeca">
        <button type="button" class="icone-botao" data-mes="-1" aria-label="Mês anterior">${ICONES.voltar}</button>
        <h3 aria-live="polite">${inicial(nomeMes(mes))} de ${ano}</h3>
        <button type="button" class="icone-botao" data-mes="1" aria-label="Próximo mês">${ICONES.seta}</button>
      </div>
      <div class="cal-grade" aria-label="Dias do mês">
        ${['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'].map((d) => `<div class="cal-semana" aria-hidden="true">${d}</div>`).join('')}
        ${celulas.map((c) => {
          const t = diasTreino.has(c), s = diasEstudo.has(c), m = diasMob.has(c), o = c <= h && E.diaCumprido(c);
          const rot = `${dataLonga(c)}${t ? ', treino' : ''}${s ? ', estudo' : ''}${m ? ', mobilidade' : ''}${o ? ', contou na sequência' : ''}${diasRascunho.has(c) ? ', treino não terminado' : ''}`;
          return `<button type="button" class="cal-dia${doMes(c) ? '' : ' fora'}${c === h ? ' hoje' : ''}${o ? ' ofensiva-dia' : ''}" data-dia="${c}" aria-pressed="${c === diaSelecionado}" aria-label="${esc(rot)}">
            <span>${Number(c.slice(8))}</span><span class="marcas" aria-hidden="true">${t ? '<i class="m-treino"></i>' : ''}${s ? '<i class="m-estudo"></i>' : ''}${m ? '<i class="m-mob"></i>' : ''}${diasRascunho.has(c) ? '<i class="m-rascunho"></i>' : ''}</span></button>`;
        }).join('')}
      </div>
      <div class="legenda"><span><i class="m-treino" aria-hidden="true"></i>Treino</span><span><i class="m-estudo" aria-hidden="true"></i>Estudo</span><span><i class="m-mob" aria-hidden="true"></i>Mobilidade</span><span><i class="m-ofensiva" aria-hidden="true"></i>Contou na sequência</span>${diasRascunho.size ? '<span><i class="m-rascunho" aria-hidden="true"></i>Não terminado</span>' : ''}
        <span class="cal-compacto">No mês · Treinos ${treinosMes} · Dias de estudo ${estudosMes} · Mobilidade ${mobMes}</span>
      </div>
    </div>
    <div class="cal-painel">
      <div data-dia-detalhe></div>
      <section class="cartao cal-total">
        <h3>Resumo de ${esc(nomeMes(mes))}</h3>
        <dl>
          <div><dt>Treinos</dt><dd>${treinosMes}</dd></div>
          <div><dt>Dias de estudo</dt><dd>${estudosMes}</dd></div>
          <div><dt>Sessões de mobilidade</dt><dd>${mobMes}</dd></div>
        </dl>
      </section>
    </div>`;

  el.querySelectorAll('[data-mes]').forEach((b) => b.addEventListener('click', () => {
    const d = deChave(mesVisto);
    d.setMonth(d.getMonth() + Number(b.dataset.mes));
    mesVisto = paraChave(d).slice(0, 8) + '01';
    renderCalendario(el, irPara);
  }));
  el.querySelectorAll('[data-dia]').forEach((b) => b.addEventListener('click', () => {
    diaSelecionado = b.dataset.dia;
    el.querySelectorAll('[data-dia]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    detalhe(el.querySelector('[data-dia-detalhe]'), el, irPara);
  }));
  detalhe(el.querySelector('[data-dia-detalhe]'), el, irPara);
}

/** Resumo do placar do rola no dia: começo, placar e o que entrou de cada lado. */
function placarHtml(p) {
  const semDefesa = [...new Set(p.sofri.map((x) => tecnica(x.tecnicaId)?.id).filter((id) => id && !E.defesasDe(id).length))];
  return `<div class="placar-dia">
    <p class="sem-margem"><strong>Placar do rola:</strong> ${esc(resumoPlacar(p))}</p>
    ${p.eu.length ? `<p class="sem-margem"><span class="marca-txt ok">${ICONES.check}</span>${esc(ladoPlacarTexto(p.eu, 'eu'))}</p>` : ''}
    ${p.sofri.length ? `<p class="sem-margem"><span class="marca-txt nao">${ICONES.x}</span>${esc(ladoPlacarTexto(p.sofri, 'sofri'))}</p>` : ''}
    ${semDefesa.map((id) => `<p class="apoio sem-margem">Defesa de ${esc(tecnica(id).nome)}: ${linksGuiasDefesa(id) || 'em breve na base'}.</p>`).join('')}
  </div>`;
}

function detalhe(caixa, el, irPara) {
  const d = diaSelecionado;
  const treinos = E.treinosDoDia(d);
  const analises = E.analisesDoDia(d);
  const plano = E.plano(d);
  const futuro = d > hoje();
  const rascunho = futuro ? null : rascunhoNovo(d);
  // O treino pode ter mudado de dia: o calendário acompanha.
  const depois = (data) => {
    if (data) { diaSelecionado = data; mesVisto = data.slice(0, 8) + '01'; }
    renderCalendario(el, irPara);
  };
  caixa.innerHTML = `
    <div class="cartao">
      <div class="cartao-cabeca"><h3>${esc(inicial(dataLonga(d)))}</h3></div>
      ${plano?.tecnicaId ? `<p class="sutil">Plano: <strong>${esc(tecnica(plano.tecnicaId)?.nome ?? 'técnica fora da base')}</strong></p>` : ''}
      ${treinos.length ? treinos.map((t) => `
        <div class="dominio-linha dia-registro">
          <div class="linha"><strong>${esc(t.tipos.map((x) => ROTULOS.tipo[x] ?? x).join(' + '))}</strong><span class="sutil">${esc(ROTULOS.kimono[t.kimono] ?? '')} · ${esc(ROTULOS.intensidade[t.intensidade] ?? '')} · ${Number(t.duracaoMin) || 0} min</span>
            <span class="espaco"></span><button type="button" class="botao discreto" data-editar="${esc(t.id)}">${rascunhoDoTreino(t.id) ? 'Continuar edição' : 'Editar'}</button></div>
          ${rascunhoDoTreino(t.id) ? '<p class="sutil pequeno">Há alterações não salvas neste aparelho.</p>' : ''}
          ${t.tecnicaIds.length ? `<p>${t.tecnicaIds.length > 1 ? 'Posições' : 'Posição'} do dia: ${t.tecnicaIds.filter(tecnica).map((id) => `<a href="#/tecnica/${esc(id)}">${esc(tecnica(id).nome)}</a>`).join(', ')}</p>` : ''}
          ${t.funcionouRola ? `<p><span class="marca-txt ok">${ICONES.check}</span>No rola: ${esc(t.funcionouRola)}</p>` : ''}
          ${t.placar ? placarHtml(t.placar) : ''}
          ${E.contaNaSequencia(t) ? '' : '<p class="sutil pequeno">Registrado depois do dia: não conta na sequência de dias.</p>'}
          ${t.plano?.tecnicaId ? `<p><strong>Planejado x realizado:</strong> ${esc(tecnica(t.plano.tecnicaId)?.nome ?? 'técnica fora da base')} — ${t.plano.testou ? esc(ROTULOS.testou[t.plano.testou] ?? '') : `${esc(ROTULOS.tentou[t.plano.tentou] ?? 'sem resposta')}${t.plano.funcionou ? `, ${esc(ROTULOS.funcionou[t.plano.funcionou])}` : ''}`}</p>` : ''}
          ${t.funcionou ? `<p><span class="marca-txt ok">${ICONES.check}</span>${esc(t.funcionou)}</p>` : ''}
          ${t.naoFuncionou || t.naoFuncionouIds?.length ? `<p><span class="marca-txt nao">${ICONES.x}</span>${esc(t.naoFuncionou)} ${(t.naoFuncionouIds ?? []).filter(tecnica).map((id) => `<span class="selo">${esc(tecnica(id).nome)}</span>`).join(' ')}</p>` : ''}
          ${t.duvidas ? `<p><span class="marca-txt">${ICONES.pergunta}</span>${esc(t.duvidas)}</p>` : ''}
          ${E.notaDoTreino(t.id) ? `<p class="nota-texto"><strong>Caderno:</strong> ${esc(E.notaDoTreino(t.id).texto)}</p>` : ''}
          ${t.dor === 'sim' ? `<p class="selo obrigatoria">Dor/lesão${t.dorLocal ? `: ${esc(t.dorLocal)}` : ''}</p>` : ''}
        </div>`).join('') : `<p class="sutil">${futuro ? 'Dia futuro.' : 'Nenhum treino registrado.'}</p>`}
      ${analises.length ? `<p class="sutil mt-3">Estudo: ${E.analisesFeitasNoDia(d)} de ${E.metaAnalisesDoDia(d)} análises da meta${E.analisesFeitasNoDia(d) >= E.metaAnalisesDoDia(d) ? ' (cumprida)' : ''} — ${analises.filter((a) => a.aprovada).length} aprovada(s).</p>` : ''}
      ${E.mobilidadeDoDia(d).map((s) => `<p class="sutil mt-2">Mobilidade: nível ${+s.nivel}, ${+s.feitos}/${+s.total} exercícios, ${+s.minutos} min.</p>`).join('')}
      ${futuro ? '' : `<button type="button" class="botao largo mt-3" data-novo>${rascunho ? 'Continuar treino não terminado' : `${ICONES.mais} Registrar treino`}</button>`}
    </div>`;
  caixa.querySelector('[data-novo]')?.addEventListener('click', () => abrirTreino(d, null, depois));
  caixa.querySelectorAll('[data-editar]').forEach((b) => b.addEventListener('click', () => {
    const t = E.obter().treinos.find((x) => x.id === b.dataset.editar);
    abrirTreino(d, t, depois);
  }));
}
