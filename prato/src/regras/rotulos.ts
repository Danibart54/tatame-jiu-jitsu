export const campos = [
  'Sódio',
  'Ferro',
  'Cálcio',
  'Potássio',
  'Vitamina C',
  'Vitamina D (µg)',
  'Fibra (g)',
  'Preço por kg (R$)',
] as const;
export type Ficha = Partial<Record<(typeof campos)[number], number>>;
export function somarCampo(
  itens: { alimentoId: string; gramas: number }[],
  campo: keyof Ficha,
  ler: (id: string) => Ficha,
) {
  let valor = 0,
    n = 0;
  for (const x of itens) {
    const v = ler(x.alimentoId)[campo];
    if (v != null && Number.isFinite(v) && v >= 0) {
      valor += (x.gramas * v) / 100;
      n++;
    }
  }
  return { valor, n };
}
export const custoProteina = (kg: number, proteina: number) =>
  kg > 0 && proteina > 0 ? (kg * 2.5) / proteina : null;
