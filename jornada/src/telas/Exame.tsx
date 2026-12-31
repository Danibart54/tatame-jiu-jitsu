// Semana do exame: o dia de hoje, o que levar e os dias que faltam.
import * as E from '../../../prato/src/nucleo/estado.ts';
import { Icone } from '../../../prato/src/pecas/base.tsx';
import { dataLonga, hoje, somarDias } from '../../../public/js/nucleo/datas.js';
import { ligacoes, planoPronto } from '../dados.ts';
import { faltaPouco, LEVAR, planejarReta, type Tecnica } from '../regras/reta.ts';
import * as T from '../tatame.ts';
import { usarAjuste } from './Hoje.tsx';

const MALA = 'exame';
export default function Exame() {
  const h = hoje(), exame = T.exame()?.data ?? null, falta = faltaPouco(exame, h);
  if (falta == null) return <><section className="palco" aria-labelledby="titulo"><div className="palco-dentro"><h2 className="titulo-tela" id="titulo" tabIndex={-1}>Semana do exame</h2></div></section><section className="cartao"><h3>{exame ? 'Ainda não chegou' : 'Sem exame marcado'}</h3><p>{exame ? `Esta tela abre nos últimos 7 dias. O exame é ${dataLonga(exame)}.` : 'Marque a data no Tatame, e nos últimos 7 dias tudo aparece aqui.'}</p><a className="botao" href="/#/planejamento/exame">Plano do exame</a></section></>;
  const obrigatorias: Tecnica[] = T.obrigatorias(), cortando = (planoPronto()?.mudanca ?? 0) < 0, d = planejarReta(falta, obrigatorias, cortando), ajuste = ligacoes().find((l) => l.id === 'exame'), feitos = E.lista('compras').find((c) => c.id === MALA)?.marcados ?? [];
  return <>
    <section className="palco" aria-labelledby="titulo"><div className="palco-dentro"><h2 className="titulo-tela" id="titulo" tabIndex={-1}>{d.titulo}</h2><p className="palco-frase">{falta ? dataLonga(exame!) : 'Você se preparou. Agora é mostrar.'}</p></div></section>
    <section className="cartao" data-reta={falta}><h3>Hoje</h3><dl className="folha-reta"><div><dt>Estudo</dt><dd>{d.estudo}{d.tecnicas.length > 0 && <ul>{d.tecnicas.map((t) => <li key={t.id}><a href={`/#/tecnica/${t.id}`}>{t.nome}</a>{t.dominada && ' (dominada)'}</li>)}</ul>}</dd></div><div><dt>Treino</dt><dd>{d.treino}</dd></div><div><dt>Comida</dt><dd>{d.comida}{ajuste?.ajuste && <button type="button" className="botao secundario" onClick={() => usarAjuste(ajuste)}>{ajuste.ajuste.texto}</button>}</dd></div><div><dt>Sono</dt><dd>{d.sono}</dd></div></dl><a className="atalho" href="/#/folha"><span><strong>Folha do exame</strong><span className="apoio">O roteiro inteiro em uma lista.</span></span><Icone n="seta" /></a></section>
    <section className="cartao"><div className="cartao-cabeca"><h3>O que levar</h3><span className="apoio">{feitos.filter((x) => LEVAR.some(([id]) => id === x)).length} de {LEVAR.length}</span></div><ul className="mala">{LEVAR.map(([id, nome]) => <li key={id}><label><input type="checkbox" data-mala={id} checked={feitos.includes(id)} onChange={(e) => E.guardar('compras', { marcados: e.target.checked ? [...feitos, id] : feitos.filter((x) => x !== id) }, MALA)} />{nome}</label></li>)}</ul></section>
    {falta > 0 && <section className="cartao"><h3>Os próximos dias</h3>{Array.from({ length: falta }, (_, i) => falta - 1 - i).map((f) => { const x = planejarReta(f, obrigatorias, cortando); return <details key={f}><summary>{dataLonga(somarDias(h, falta - f)).split(',')[0]}, {f ? `falta${f === 1 ? '' : 'm'} ${f}` : 'o exame'}</summary><p>{x.tecnicas.length ? x.tecnicas.map((t) => t.nome).join(' e ') : x.estudo}</p><p className="apoio">{x.treino} {x.comida}</p></details>; })}</section>}
    <p className="apoio">Orientações gerais. Dor, lesão ou dúvida de saúde é com profissional.</p></>;
}
