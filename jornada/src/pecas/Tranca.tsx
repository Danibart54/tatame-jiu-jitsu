// A trança: um fio para o Tatame, outro para o Prato. No dia em que você cuidou dos dois, eles se cruzam.
// O fio do Tatame tem a costura da faixa: dá para saber qual é qual sem depender da cor.
import type { Dia } from '../../../prato/src/tipos.ts';
import { dataLonga } from '../../../public/js/nucleo/datas.js';
import type { DiaJunto } from '../regras/dias.ts';

const W = 48, ALTO = 30, BAIXO = 74, A = 104, LETRAS = 'DSTQQSS';
const reto = (x: number, y: number) => `M${x} ${y}H${x + W}`;
const cruza = (x: number, de: number, para: number) => `M${x} ${de}C${x + W * 0.55} ${de} ${x + W * 0.45} ${para} ${x + W} ${para}`;
type Fio = 'tatame' | 'prato';
const Trecho = ({ fio, d, cheio, cima }: { fio: Fio; d: string; cheio: boolean; cima?: boolean }) => <>{cima && <path className="sombra-fio" d={d} />}<path className={`fio ${fio}${cheio ? '' : ' falta'}`} d={d} />{cheio && fio === 'tatame' && <path className="costura" d={d} />}</>;
export const resumoDoDia = (d: DiaJunto) => (d.tatame && d.prato ? 'Tatame e Prato' : d.tatame ? 'só Tatame' : d.prato ? 'só Prato' : 'nenhum dos dois');

export function Tranca({ dias, dia, aoEscolher }: { dias: DiaJunto[]; dia: Dia; aoEscolher: (d: Dia) => void }) {
  let emCima = true, voltas = 0; // emCima: o fio do Tatame está no alto
  const trechos = dias.map((d, i) => {
    const x = i * W, t = emCima ? ALTO : BAIXO, p = emCima ? BAIXO : ALTO;
    if (!d.tatame || !d.prato) return <g key={d.data}><Trecho fio="tatame" d={reto(x, t)} cheio={d.tatame} /><Trecho fio="prato" d={reto(x, p)} cheio={d.prato} /></g>;
    emCima = !emCima;
    const a = <Trecho key="t" fio="tatame" d={cruza(x, t, p)} cheio cima={voltas % 2 === 0} />, b = <Trecho key="p" fio="prato" d={cruza(x, p, t)} cheio cima={voltas % 2 === 1} />;
    return <g key={d.data}>{voltas++ % 2 ? [a, b] : [b, a]}</g>;
  });
  return <div className="tranca" style={{ '--n': dias.length } as React.CSSProperties}>
    <svg viewBox={`0 0 ${dias.length * W} ${A}`} aria-hidden="true">{trechos}</svg>
    <ol>{dias.map((d) => <li key={d.data}><button type="button" data-dia={d.data} aria-pressed={d.data === dia} aria-label={`${dataLonga(d.data)}: ${resumoDoDia(d)}`} onClick={() => aoEscolher(d.data)}><span>{LETRAS[new Date(`${d.data}T12:00`).getDay()]}</span><strong>{+d.data.slice(8)}</strong></button></li>)}</ol>
  </div>;
}
export const MarcaJornada = () => <svg viewBox="8 24 84 54" aria-hidden="true"><g fill="none" strokeWidth="13" strokeLinecap="round"><path d="M16 68C34 68 32 34 50 34" stroke="var(--prato)" /><path d="M16 34C34 34 32 68 50 68S66 34 84 34" stroke="var(--noite)" strokeWidth="21" /><path d="M16 34C34 34 32 68 50 68S66 34 84 34" stroke="var(--tatame)" /><path d="M50 34C68 34 66 68 84 68" stroke="var(--noite)" strokeWidth="21" /><path d="M50 34C68 34 66 68 84 68" stroke="var(--prato)" /></g></svg>;
export const AmostraFio = ({ fio }: { fio: Fio }) => <svg className="amostra" viewBox="0 0 34 14" aria-hidden="true"><path className={`fio ${fio}`} d="M7 7H27" />{fio === 'tatame' && <path className="costura" d="M7 7H27" />}</svg>;
