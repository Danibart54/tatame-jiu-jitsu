// Evolução: um gráfico por vez, o que melhorar primeiro e o gasto medido em você.
import { useState } from 'react';
import * as E from '../nucleo/estado.js';
import { hoje, somarDias, dataCurta, diferencaDias } from '../../../public/js/nucleo/datas.js';
import { n0, n1 } from '../nucleo/util.js';
import { planoAtual } from '../nucleo/contexto.js';
import { analisar } from '../regras/melhorar.js';
import { serieGordura, serieMagra, tendencia } from '../regras/corpo.js';
import { Icone, Segmento } from '../pecas/base.jsx';
import { Grafico } from '../pecas/Grafico.jsx';
import { Ponto } from './Hoje.jsx';
import { METODOS } from './Corpo.jsx';

const GRAFICOS = [['peso', 'Peso'], ['magra', 'Massa magra'], ['gordura', 'Gordura'], ['cintura', 'Cintura'], ['kcal', 'Calorias'], ['proteina', 'Proteína']];
// Linha do tempo por dia: buraco no registro aparece como buraco, e não como dois pontos colados.
function porDia(l, valor) {
  if (!l.length) return { ds: [], rotulos: [], valores: [] };
  const m = new Map(l.map((x) => [x.data, x])), ds = Array.from({ length: diferencaDias(l[0].data, l.at(-1).data) + 1 }, (_, i) => somarDias(l[0].data, i));
  return { ds, rotulos: ds.map(dataCurta), valores: ds.map((d) => (m.has(d) ? valor(m.get(d)) : null)) };
}
function dados(ver, dias, h, p) {
  const ms = E.medidas(), pf = E.obter().perfil, dentro = (x) => x.data >= somarDias(h, -dias), sg = serieGordura(ms, pf)[0], kg = (v) => `${n1(v)} kg`, val = (x) => x.valor;
  if (ver === 'peso') { const t = tendencia(ms.filter((m) => m.peso)).filter(dentro), { ds, ...pd } = porDia(t, (x) => x.peso), mt = new Map(t.map((x) => [x.data, x.media])); return { ...pd, linha: ds.map((d) => mt.get(d) ?? null), tipo: 'pontos', formato: kg, titulo: 'Peso por dia, com a tendência', coluna: 'Peso', meta: pf.metaPeso && t.length && Math.abs(pf.metaPeso - t.at(-1).peso) < 4 ? pf.metaPeso : 0, vazio: 'Escreva “peso 80,5” na conversa para começar.' }; }
  const pontos = (l, f, o) => { const { ds, ...pd } = porDia(l.filter(dentro), f); return { ...pd, tipo: 'pontos', ...o }; };
  if (ver === 'magra') return pontos(serieMagra(sg?.pontos ?? [], ms.filter((m) => m.peso)), val, { formato: kg, titulo: 'Massa magra: peso sem a gordura', coluna: 'Massa magra', vazio: 'Aparece quando houver peso e gordura medidos na mesma semana.' });
  if (ver === 'gordura') return pontos(sg?.pontos ?? [], val, { formato: (v) => `${n1(v)}%`, titulo: `Gordura corporal, por ${METODOS[sg?.metodo] ?? 'fita'}`, coluna: `Gordura (${METODOS[sg?.metodo] ?? 'fita'})`, vazio: 'Meça cintura e pescoço em Corpo para ver a estimativa.' });
  if (ver === 'cintura') return pontos(ms.filter((m) => m.cintura), (m) => m.cintura, { formato: (v) => `${n1(v)} cm`, titulo: 'Cintura', coluna: 'Cintura', vazio: 'Sem medidas de cintura no período.' });
  const campo = ver === 'kcal' ? 'kcal' : 'p', ds = Array.from({ length: 30 }, (_, i) => somarDias(h, i - 29)), somas = new Map(ds.map((d) => [d, null]));
  for (const c of E.lista('comidas')) if (somas.has(c.data)) somas.set(c.data, (somas.get(c.data) ?? 0) + c[campo]);
  return { rotulos: ds.map(dataCurta), valores: ds.map((d) => somas.get(d)), tipo: 'barra', zero: true, vazio: 'Nada anotado nos últimos 30 dias.', meta: p && !p.impedido ? p.media[campo] : 0, ...(ver === 'kcal' ? { formato: n0, titulo: 'Calorias por dia, últimos 30 dias', coluna: 'kcal', nomeMeta: 'Média do plano' } : { formato: (v) => `${n0(v)} g`, titulo: 'Proteína por dia, últimos 30 dias', coluna: 'Proteína' }) };
}

export default function Evolucao() {
  const [ver, setVer] = useState('peso'), [dias, setDias] = useState(90), h = hoje(), p = planoAtual(), a = analisar(E.obter(), p, h), g = a.gasto, f = g.falta;
  const partes = f && [f.dias > 0 && `${f.dias} ${f.dias === 1 ? 'dia anotado' : 'dias anotados'} por inteiro`, f.pesagens > 0 && `${f.pesagens} ${f.pesagens === 1 ? 'pesagem' : 'pesagens'}`].filter(Boolean).join(' e ');
  return <><h2 className="titulo-tela" tabIndex={-1}>Evolução</h2><div className="colunas"><div>
    <section className="cartao"><div className="chips rolavel" role="group" aria-label="Gráfico">{GRAFICOS.map(([id, n]) => <button key={id} type="button" className="chip" data-ver={id} aria-pressed={id === ver} onClick={(e) => { setVer(id); e.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest' }); }}>{n}</button>)}</div><h3 className="mt-3">{GRAFICOS.find((x) => x[0] === ver)[1]}</h3><Grafico key={ver} {...dados(ver, dias, h, p)} />
      {!['kcal', 'proteina'].includes(ver) && <Segmento className="mt-3" rotulo="Período" opcoes={[[30, '30 dias'], [90, '3 meses'], [365, '1 ano']]} valor={dias} aoEscolher={setDias} />}</section>
  </div><div>
    <section className="cartao"><h3>O que melhorar</h3><p className="apoio">Pelos seus últimos 14 dias, {a.dias === 1 ? '1 deles' : `${a.dias} deles`} com registro completo.</p>{a.pontos.length ? a.pontos.map((x) => <Ponto key={x.id} p={x} />) : <p>Nada pedindo mudança agora. Siga igual.</p>}</section>
    {a.boas.length > 0 && <section className="cartao"><h3>O que já vai bem</h3><ul className="boas">{a.boas.map((x) => <li key={x}><Icone n="check" /><span>{x}</span></li>)}</ul></section>}
    <section className="cartao"><h3>Seu gasto de verdade</h3>{g.kcal ? <><p className="num num-m">{n0(g.kcal)} <span className="de">kcal por dia</span></p><p>É o que você comeu ({n0(g.comeu)} por dia) corrigido pela mudança do peso ({n1(g.ritmo)} kg por semana), em {g.dias} dias.{p && !p.impedido && ` O plano usa ${n0(p.gasto)}.`}</p><p className="apoio">Esquecer de anotar deixa este número menor do que é.</p></> : <p>Em vez de fórmula, dá para medir pelo que você come e pelo peso. Faltam {partes || 'pelo menos 13 dias entre a primeira e a última pesagem'}.</p>}</section>
  </div></div></>;
}
