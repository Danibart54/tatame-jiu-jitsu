// Um gráfico, uma escala. Os mesmos números ficam na tabela embaixo. Medidas pensadas para a largura do celular.
import { useRef, useState } from 'react';
import { n0, n1 } from '../nucleo/util.ts';

const L = 360, A = 200, M = { e: 42, d: 10, t: 12, b: 24 };
const bonito = (x: number) => { const p = 10 ** Math.floor(Math.log10(x || 1)), n = x / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; };

/** `linha` é a média que acompanha os pontos; `meta`, a linha tracejada. */
export interface DadosGrafico { rotulos: string[]; valores: (number | null)[]; linha?: (number | null)[]; meta?: number; nomeMeta?: string; tipo: 'barra' | 'pontos'; formato: (v: number | null) => string; zero?: boolean; titulo: string; coluna: string; vazio?: string }
export function Grafico({ rotulos, valores, linha, meta, nomeMeta = 'Meta', tipo, formato, zero, titulo, coluna, vazio = 'Ainda sem dados.' }: DadosGrafico) {
  const [i0, marcar] = useState<number | null>(null), svg = useRef<SVGSVGElement>(null);
  if (!valores.some((v) => v != null)) return <p className="vazio">{vazio}</p>;
  const todos = [...valores, ...(linha ?? []), ...(meta ? [meta] : [])].filter((v): v is number => v != null);
  let min = zero ? 0 : Math.min(...todos), max = Math.max(...todos);
  if (max - min < 1) { max += 1; if (!zero) min -= 1; }
  const passo = bonito((max - min) / 4);
  min = Math.floor(min / passo) * passo; max = Math.ceil(max / passo) * passo;
  const n = valores.length, larg = L - M.e - M.d, alt = A - M.t - M.b, x = (i: number) => M.e + (tipo === 'barra' ? (i + 0.5) * larg / n : n === 1 ? larg / 2 : i * larg / (n - 1)), y = (v: number) => M.t + alt - (v - min) / (max - min) * alt;
  const marcas = Array.from({ length: Math.round((max - min) / passo) + 1 }, (_, i) => min + i * passo), cada = Math.ceil(n / 4), w = Math.min(24, larg / n * 0.7);
  const barra = (v: number, i: number) => { const h = M.t + alt - y(v), r = Math.min(4, h, w / 2), a = x(i) - w / 2; return `M${a},${M.t + alt}V${y(v) + r}Q${a},${y(v)} ${a + r},${y(v)}H${a + w - r}Q${a + w},${y(v)} ${a + w},${y(v) + r}V${M.t + alt}Z`; };
  const caminho = (linha ?? valores).reduce<string>((d, v, i) => (v == null ? d : `${d}${d ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`), '');
  const k = (svg.current?.getBoundingClientRect().width ?? L) / L, v0 = i0 == null ? null : valores[i0];
  return <>
    {(linha || meta) && <p className="legenda">{linha && <><span><i className="lg-ponto" />Pesagem</span><span><i className="lg-linha" />Tendência</span></>}{!!meta && <span><i className="lg-meta" />{nomeMeta}: {formato(meta)}</span>}</p>}
    <div className="grafico" onPointerLeave={() => marcar(null)}>
      <svg ref={svg} viewBox={`0 0 ${L} ${A}`} role="img" aria-label={titulo}>
        <g className="eixo">{marcas.map((v) => <g key={v}><line className="grade-linha" x1={M.e} x2={L - M.d} y1={y(v)} y2={y(v)} /><text x={M.e - 6} y={y(v) + 4} textAnchor="end">{(max >= 100 ? n0 : n1)(v)}</text></g>)}{rotulos.map((r, i) => i % cada === 0 && <text key={r} x={x(i)} y={A - 6} textAnchor={i ? 'middle' : 'start'}>{r}</text>)}</g>
        {tipo === 'barra' ? valores.map((v, i) => v != null && v > 0 && <path key={rotulos[i]} className="barra-serie" d={barra(v, i)} />) : <><path className="linha-serie" d={caminho} />{valores.map((v, i) => v != null && <circle key={rotulos[i]} className={linha ? 'ponto-fraco' : 'ponto'} cx={x(i)} cy={y(v)} r={linha ? 2.5 : 4} />)}</>}
        {!!meta && <line className="linha-meta" x1={M.e} x2={L - M.d} y1={y(meta)} y2={y(meta)} />}
        {valores.map((_, i) => <rect key={rotulos[i]} className="alvo" x={Math.max(M.e, x(i) - larg / n / 2)} y={M.t} width={larg / n} height={alt} onPointerEnter={() => marcar(i)} onPointerDown={() => marcar(i)} />)}
      </svg>
      {i0 != null && <div className="dica" style={{ left: Math.min(Math.max(x(i0), 90), L - 90) * k, top: (v0 == null ? M.t + alt / 2 : y(v0)) * k }}>{rotulos[i0]}: {v0 == null ? 'sem registro' : formato(v0)}{linha?.[i0] != null && ` · tendência ${formato(linha[i0])}`}</div>}
    </div>
    <details><summary className="pequeno">Ver os números</summary><table className="tabela-dados"><thead><tr><th>Data</th><th>{coluna}</th>{linha && <th>Tendência</th>}</tr></thead><tbody>{rotulos.map((r, i) => valores[i] != null && <tr key={r}><td>{r}</td><td>{formato(valores[i])}</td>{linha && <td>{formato(linha[i])}</td>}</tr>)}</tbody></table></details>
  </>;
}
