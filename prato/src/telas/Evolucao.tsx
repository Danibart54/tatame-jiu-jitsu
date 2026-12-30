// Evolução: um gráfico por vez, o que melhorar primeiro e o gasto medido em você.
import { useState } from 'react';
import type { Dia, Impedido, Pesagem, Plano, Ponto as PontoSerie } from '../tipos.ts';
import * as E from '../nucleo/estado.ts';
import { hoje, somarDias, dataCurta, diferencaDias } from '../../../public/js/nucleo/datas.js';
import { n0, n1 } from '../nucleo/util.ts';
import { planoAtual } from '../nucleo/contexto.ts';
import { limitarGasto } from '../regras/plano.ts';
import { analisar } from '../regras/melhorar.ts';
import { semanaCardio } from '../regras/cardio.ts';
import { serieGordura, serieMagra, tendencia } from '../regras/corpo.ts';
import { toast } from '../pecas/loja.ts';
import { confirmar, Icone, Segmento } from '../pecas/base.tsx';
import { Grafico, type DadosGrafico } from '../pecas/Grafico.tsx';
import { Ponto } from './Hoje.tsx';
import { METODOS } from './Corpo.tsx';

type Ver = 'peso' | 'magra' | 'gordura' | 'cintura' | 'kcal' | 'proteina' | 'cardio';
const GRAFICOS: [Ver, string][] = [['peso', 'Peso'], ['magra', 'Massa magra'], ['gordura', 'Gordura'], ['cintura', 'Cintura'], ['kcal', 'Calorias'], ['proteina', 'Proteína'], ['cardio', 'Cardio']];
// Linha do tempo por dia: buraco no registro aparece como buraco, e não como dois pontos colados.
function porDia<T extends { data: Dia }>(l: T[], valor: (x: T) => number) {
  if (!l.length) return { ds: [], rotulos: [], valores: [] };
  const m = new Map(l.map((x) => [x.data, x])), ds = Array.from({ length: diferencaDias(l[0].data, l[l.length - 1].data) + 1 }, (_, i) => somarDias(l[0].data, i));
  return { ds, rotulos: ds.map(dataCurta), valores: ds.map((d) => { const x = m.get(d); return x ? valor(x) : null; }) };
}
function dados(ver: Ver, dias: number, h: Dia, p: Plano | Impedido | null): DadosGrafico {
  const ms = E.medidas(), pf = E.obter().perfil, dentro = (x: { data: Dia }) => x.data >= somarDias(h, -dias), sg = serieGordura(ms, pf)[0], kg = (v: number | null) => `${n1(v)} kg`, val = (x: PontoSerie) => x.valor, pesos = ms.flatMap((m): Pesagem[] => (m.peso ? [{ data: m.data, peso: m.peso }] : []));
  if (ver === 'peso') { const t = tendencia(pesos).filter(dentro), { ds, ...pd } = porDia(t, (x) => x.peso), mt = new Map(t.map((x) => [x.data, x.media])); return { ...pd, linha: ds.map((d) => mt.get(d) ?? null), tipo: 'pontos', formato: kg, titulo: 'Peso por dia, com a tendência', coluna: 'Peso', meta: pf.metaPeso && t.length && Math.abs(pf.metaPeso - t[t.length - 1].peso) < 4 ? pf.metaPeso : 0, vazio: 'Escreva “peso 80,5” na conversa para começar.' }; }
  const pontos = <T extends { data: Dia }>(l: T[], f: (x: T) => number, o: Pick<DadosGrafico, 'formato' | 'titulo' | 'coluna' | 'vazio'>): DadosGrafico => { const { ds, ...pd } = porDia(l.filter(dentro), f); return { ...pd, tipo: 'pontos', ...o }; };
  if (ver === 'magra') return pontos(serieMagra(sg?.pontos ?? [], pesos), val, { formato: kg, titulo: 'Massa magra: peso sem a gordura', coluna: 'Massa magra', vazio: 'Aparece quando houver peso e gordura medidos na mesma semana.' });
  if (ver === 'gordura') return pontos(sg?.pontos ?? [], val, { formato: (v) => `${n1(v)}%`, titulo: `Gordura corporal, por ${METODOS[sg?.metodo ?? ''] ?? 'fita'}`, coluna: `Gordura (${METODOS[sg?.metodo ?? ''] ?? 'fita'})`, vazio: 'Meça cintura e pescoço em Corpo para ver a estimativa.' });
  if (ver === 'cintura') return pontos(ms.flatMap((m) => (m.cintura ? [{ data: m.data, valor: m.cintura }] : [])), val, { formato: (v) => `${n1(v)} cm`, titulo: 'Cintura', coluna: 'Cintura', vazio: 'Sem medidas de cintura no período.' });
  if (ver === 'cardio') {
    const l = E.lista('cardios'), s = Array.from({ length: 12 }, (_, i) => semanaCardio(l, somarDias(h, -7 * (11 - i))));
    return { rotulos: s.map((x) => dataCurta(x.seg)), valores: l.length ? s.map((x) => x.vale) : [], tipo: 'barra', zero: true, meta: pf.metaCardio, formato: (v) => `${n0(v)} min`, titulo: 'Minutos de cardio por semana, últimas 12. Minuto forte vale dois.', coluna: 'Minutos', vazio: 'Registre um cardio em Hoje ou escreva “corri 30 min” na conversa.' };
  }
  const campo = ver === 'kcal' ? 'kcal' as const : 'p' as const, ds = Array.from({ length: 30 }, (_, i) => somarDias(h, i - 29)), somas = new Map<Dia, number | null>(ds.map((d) => [d, null]));
  for (const c of E.lista('comidas')) if (somas.has(c.data)) somas.set(c.data, (somas.get(c.data) ?? 0) + c[campo]);
  return { rotulos: ds.map(dataCurta), valores: ds.map((d) => somas.get(d) ?? null), tipo: 'barra', zero: true, vazio: 'Nada anotado nos últimos 30 dias.', meta: p && !p.impedido ? p.media[campo] : 0, ...(ver === 'kcal' ? { formato: n0, titulo: 'Calorias por dia, últimos 30 dias', coluna: 'kcal', nomeMeta: 'Média do plano' } : { formato: (v) => `${n0(v)} g`, titulo: 'Proteína por dia, últimos 30 dias', coluna: 'Proteína' }) };
}

export default function Evolucao() {
  const [ver, setVer] = useState<Ver>('peso'), [dias, setDias] = useState(90), h = hoje(), p = planoAtual(), a = analisar(E.obter(), p, h), g = a.gasto, f = g.falta;
  const ajuste = p && !p.impedido && g.kcal ? Math.round(limitarGasto(p.estimado.media,g.kcal)) : 0;
  const partes = f && [f.dias > 0 && `${f.dias} ${f.dias === 1 ? 'dia anotado' : 'dias anotados'} por inteiro`, f.pesagens > 0 && `${f.pesagens} ${f.pesagens === 1 ? 'pesagem' : 'pesagens'}`].filter(Boolean).join(' e ');
  return <><h2 className="titulo-tela" tabIndex={-1}>Evolução</h2><div className="colunas"><div>
    <section className="cartao"><div className="chips rolavel" role="group" aria-label="Gráfico">{GRAFICOS.map(([id, n]) => <button key={id} type="button" className="chip" data-ver={id} aria-pressed={id === ver} onClick={(e) => { setVer(id); e.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest' }); }}>{n}</button>)}</div><h3 className="mt-3">{GRAFICOS.find((x) => x[0] === ver)![1]}</h3><Grafico key={ver} {...dados(ver, dias, h, p)} />
      {!['kcal', 'proteina', 'cardio'].includes(ver) && <Segmento className="mt-3" rotulo="Período" opcoes={[[30, '30 dias'], [90, '3 meses'], [365, '1 ano']]} valor={dias} aoEscolher={setDias} />}</section>
  </div><div>
    <section className="cartao"><h3>O que melhorar</h3><p className="apoio">Pelos seus últimos 14 dias, {a.dias === 1 ? '1 deles' : `${a.dias} deles`} com registro completo.</p>{a.pontos.length ? a.pontos.map((x) => <Ponto key={x.id} p={x} />) : <p>Nada pedindo mudança agora. Siga igual.</p>}</section>
    {a.boas.length > 0 && <section className="cartao"><h3>O que já vai bem</h3><ul className="boas">{a.boas.map((x) => <li key={x}><Icone n="check" /><span>{x}</span></li>)}</ul></section>}
    <section className="cartao"><h3>Gasto diário estimado</h3><p className="apoio">O cálculo acompanha de 14 a 28 dias, com pelo menos quatro pesagens e registros de alimentação em 70% dos dias.</p>{g.aviso ? <p>{g.aviso}</p> : g.kcal ? <><p className="num num-m">{n0(g.kcal)} <span className="de">kcal por dia</span></p><p>É o que você comeu ({n0(g.comeu)} por dia) corrigido pela mudança do peso ({n1(g.ritmo)} kg por semana), em {g.dias} dias.{p && !p.impedido && ` O plano usa ${n0(p.gasto)}.`}</p><p className="apoio">De {dataCurta(g.inicio!)} a {dataCurta(g.fim!)}. Registros incompletos e variações de água podem distorcer a estimativa.</p>
      {!!ajuste && p && !p.impedido && Math.abs(ajuste-p.gasto)>120 && <button className="botao secundario" type="button" onClick={async()=>{
        if(await confirmar('Recalcular o plano?', 'O gasto de referência passa de '+n0(p.gasto)+' para '+n0(ajuste)+' kcal por dia. O ajuste é limitado a 20% da fórmula. Você pode voltar à fórmula no Perfil.', 'Aplicar')){
          E.definirPerfil({gastoMedido:ajuste}); toast('Plano atualizado.');
        }
      }}>Usar gasto de {n0(ajuste)} kcal</button>}</> : <p>Para estimar pelo seu histórico, faltam {partes || 'pelo menos 13 dias entre a primeira e a última pesagem'}.</p>}</section>
    <a className="entrada" href="/jornada/#/evolucao"><span className="marca-ic"><Icone n="evolucao" /></span><span><strong>Jornada</strong><span className="desc">Seu treino e sua comida na mesma linha do tempo.</span></span><Icone n="seta" /></a>
  </div></div></>;
}
