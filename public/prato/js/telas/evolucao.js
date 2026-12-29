// Evolução: o que melhorar primeiro e os gráficos de peso, gordura, cintura, calorias e proteína.
import * as E from '../nucleo/estado.js';
import { hoje, somarDias, dataCurta, diferencaDias } from '../../../js/nucleo/datas.js';
import { esc, grafico, ICONES, n0, n1 } from '../nucleo/ui.js';
import { planoAtual } from '../nucleo/contexto.js';
import { analisar } from '../regras/melhorar.js';
import { serieGordura, serieMagra, tendencia } from '../regras/corpo.js';
import { ligarGasto, pontoHtml } from './hoje.js';
import { METODOS } from './corpo.js';
import { refazerIndice } from './comida.js';

const GRAFICOS = [['peso', 'Peso'], ['magra', 'Massa magra'], ['gordura', 'Gordura'], ['cintura', 'Cintura'], ['kcal', 'Calorias'], ['proteina', 'Proteína']];
let dias = 90, ver = 'peso';
export function desenhar(el) {
  refazerIndice();
  const h = hoje(), e = E.obter(), p = planoAtual(), a = analisar(e, p, h), ms = E.medidas(), pf = e.perfil, desde = somarDias(h, -dias), ok = p && !p.impedido;
  const falta = a.gasto.falta;
  el.innerHTML = `<h2 class="titulo-tela" tabindex="-1">Evolução</h2><div class="colunas"><div>
    <section class="cartao"><h3>O que melhorar</h3><p class="apoio">Pelos seus últimos 14 dias, ${a.dias === 1 ? '1 deles' : `${a.dias} deles`} com registro completo.</p>${a.pontos.map(pontoHtml).join('') || '<p>Nada pedindo mudança agora. Siga igual.</p>'}</section>
    ${a.boas.length ? `<section class="cartao"><h3>O que já vai bem</h3><ul class="boas">${a.boas.map((x) => `<li>${ICONES.check}<span>${esc(x)}</span></li>`).join('')}</ul></section>` : ''}
    <section class="cartao"><h3>Seu gasto de verdade</h3>${a.gasto.kcal ? `<p class="num num-m">${n0(a.gasto.kcal)} <span class="de">kcal por dia</span></p><p>É o que você comeu (${n0(a.gasto.comeu)} por dia) corrigido pela mudança do peso (${n1(a.gasto.ritmo)} kg por semana), em ${a.gasto.dias} dias.${ok ? ` O plano usa ${n0(p.gasto)}.` : ''}</p><p class="apoio">Esquecer de anotar deixa este número menor do que é.</p>` : `<p>Em vez de fórmula, dá para medir pelo que você come e pelo peso. ${falta ? `Faltam ${[falta.dias && `${falta.dias} ${falta.dias === 1 ? 'dia anotado' : 'dias anotados'} por inteiro`, falta.pesagens && `${falta.pesagens} ${falta.pesagens === 1 ? 'pesagem' : 'pesagens'}`].filter(Boolean).join(' e ') || 'pelo menos 13 dias entre a primeira e a última pesagem'}.` : ''}</p>`}</section></div>
    <div><section class="cartao"><div class="chips rolavel" role="group" aria-label="Gráfico">${GRAFICOS.map(([id, n]) => `<button type="button" class="chip" data-ver="${id}" aria-pressed="${id === ver}">${n}</button>`).join('')}</div><h3 class="mt-3">${GRAFICOS.find((x) => x[0] === ver)[1]}</h3><div data-g="${ver}"></div>
      ${['kcal', 'proteina'].includes(ver) ? '' : `<div class="segmento mt-3" role="group" aria-label="Período">${[[30, '30 dias'], [90, '3 meses'], [365, '1 ano']].map(([d, n]) => `<button type="button" class="chip" data-dias="${d}" aria-pressed="${d === dias}">${n}</button>`).join('')}</div>`}</section></div></div>`;
  const g = (id, cfg) => { if (id === ver) grafico(el.querySelector(`[data-g="${id}"]`), cfg); };
  // Linha do tempo por dia: buraco no registro aparece como buraco, e não como dois pontos colados.
  const porDia = (l, valor) => { if (!l.length) return { rotulos: [], valores: [] }; const n = diferencaDias(l[0].data, l.at(-1).data) + 1, m = new Map(l.map((x) => [x.data, x])), ds = Array.from({ length: n }, (_, i) => somarDias(l[0].data, i)); return { ds, rotulos: ds.map(dataCurta), valores: ds.map((d) => (m.has(d) ? valor(m.get(d)) : null)) }; };
  const kg = (v) => `${n1(v)} kg`, pc = (v) => `${n1(v)}%`, cm = (v) => `${n1(v)} cm`;
  const t = tendencia(ms.filter((m) => m.peso)).filter((x) => x.data >= desde), pd = porDia(t, (x) => x.peso), mt = new Map(t.map((x) => [x.data, x.media]));
  g('peso', { ...pd, linha: (pd.ds ?? []).map((d) => mt.get(d) ?? null), tipo: 'pontos', formato: kg, titulo: 'Peso por dia, com a tendência', coluna: 'Peso', nomePonto: 'Pesagem', meta: pf.metaPeso && t.length && Math.abs(pf.metaPeso - t.at(-1).peso) < 4 ? pf.metaPeso : 0, vazio: 'Escreva “peso 80,5” na conversa para começar.' });
  const sg = serieGordura(ms, pf)[0], gd = porDia((sg?.pontos ?? []).filter((x) => x.data >= desde), (x) => x.valor);
  g('gordura', { ...gd, tipo: 'pontos', formato: pc, titulo: `Gordura corporal, por ${METODOS[sg?.metodo] ?? 'fita'}`, coluna: `Gordura (${METODOS[sg?.metodo] ?? 'fita'})`, vazio: 'Meça cintura e pescoço em Corpo para ver a estimativa.' });
  const mg = porDia(serieMagra(sg?.pontos ?? [], ms.filter((m) => m.peso)).filter((x) => x.data >= desde), (x) => x.valor);
  g('magra', { ...mg, tipo: 'pontos', formato: kg, titulo: 'Massa magra: peso sem a gordura', coluna: 'Massa magra', vazio: 'Aparece quando houver peso e gordura medidos na mesma semana.' });
  const ci = porDia(ms.filter((m) => m.cintura && m.data >= desde), (m) => m.cintura);
  g('cintura', { ...ci, tipo: 'pontos', formato: cm, titulo: 'Cintura', coluna: 'Cintura', vazio: 'Sem medidas de cintura no período.' });
  const n = Math.min(dias, 30), ds = Array.from({ length: n }, (_, i) => somarDias(h, i - n + 1)), somas = new Map(ds.map((d) => [d, null]));
  for (const c of E.lista('comidas')) if (somas.has(c.data)) { const s = somas.get(c.data) ?? { kcal: 0, p: 0 }; s.kcal += c.kcal; s.p += c.p; somas.set(c.data, s); }
  const barras = (campo) => ({ rotulos: ds.map(dataCurta), valores: ds.map((d) => somas.get(d)?.[campo] ?? null), tipo: 'barra', zero: true, vazio: 'Nada anotado nos últimos 30 dias.' });
  g('kcal', { ...barras('kcal'), formato: n0, titulo: 'Calorias por dia, últimos 30 dias', coluna: 'kcal', meta: ok ? p.media.kcal : 0, nomeMeta: 'Média do plano' });
  g('proteina', { ...barras('p'), formato: (v) => `${n0(v)} g`, titulo: 'Proteína por dia, últimos 30 dias', coluna: 'Proteína', meta: ok ? p.media.p : 0 });
  el.querySelectorAll('[data-dias]').forEach((b) => { b.onclick = () => { dias = +b.dataset.dias; desenhar(el); }; });
  el.querySelectorAll('[data-ver]').forEach((b) => { b.onclick = () => { ver = b.dataset.ver; const x = b.parentElement.scrollLeft; desenhar(el); el.querySelector('[data-ver]').parentElement.scrollLeft = x; el.querySelector(`[data-ver="${ver}"]`).focus({ preventScroll: true }); }; });
  ligarGasto(el, () => desenhar(el));
}
