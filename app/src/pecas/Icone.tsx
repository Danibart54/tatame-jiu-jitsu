import { ICONES } from '@tatame/nucleo/ui.js';

/** O traço de cada ícone sai do mesmo conjunto usado pelo núcleo e pelo Prato. */
const tracos = Object.fromEntries(Object.entries(ICONES as Record<string, string>).map(([nome, svg]) => [nome, /d="([^"]+)"/.exec(svg)![1]]));
const EXTRAS: Record<string, string> = {
  hoje: 'M3 11 12 3l9 8M5 10v11h5v-7h4v7h5V10',
  estudar: 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  jogar: 'M3 7l9-4 6 14-9 4zM17 6h4v12h-3',
  calendario: 'M3 5h18v16H3zM3 10h18M8 3v4M16 3v4',
  progresso: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  busca: 'M10.500 3a7.500 7.500 0 1 0 .01 0M16 16l5 5',
  pessoa: 'M12 4a4 4 0 1 0 .01 0M4 21c1.500-4 4.500-6 8-6s6.500 2 8 6',
  tocar: 'M7 4v16l13-8z',
  trocar: 'M4 8h13l-3-3M20 16H7l3 3',
};
export type NomeIcone = string;
export function Icone({ nome, className = 'size-6', grosso = 2 }: { nome: NomeIcone; className?: string; grosso?: number }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={grosso} strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`}>
      <path d={EXTRAS[nome] ?? tracos[nome]} />
    </svg>
  );
}
