export const n = (x: number, um: string, varios: string) => `${x} ${x === 1 ? um : varios}`;
export const vezes = (x: number) => n(x, 'vez', 'vezes');
/** "a, b e c" */
export const enumerar = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} e ${xs.at(-1)}` : xs[0] ?? '');
export const maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
