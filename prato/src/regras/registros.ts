import { campos } from './rotulos.ts';
export const grupos = ['esforco', 'marco', 'experimento', 'rotulos', 'suplementos', 'precos', 'relogio'] as const;
export type Grupo = (typeof grupos)[number];
export type Registro = { grupo: Grupo; chave: string; valor: unknown };
const objeto = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const dia = (x: unknown) =>
  typeof x === 'string' &&
  /^20\d\d-\d\d-\d\d$/.test(x) &&
  Number.isFinite(Date.parse(x)) &&
  new Date(x).toISOString().startsWith(x);
const hora = (x: unknown) => typeof x === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(x);
const inteiro = (x: unknown, min: number, max: number) =>
  typeof x === 'number' && Number.isInteger(x) && x >= min && x <= max;
export function idRegistro(grupo: Grupo, chave: string) {
  return (
    grupo + ':' + Array.from(new TextEncoder().encode(chave), (x) => x.toString(16).padStart(2, '0')).join('')
  );
}
export function validarRegistro(x: Record<string, unknown>): Registro | null {
  const { grupo, chave, valor: v } = x;
  if (typeof chave !== 'string' || !chave || chave.length > 180 || Object.hasOwn(Object.prototype, chave))
    return null;
  if (grupo === 'esforco' && inteiro(v, 0, 10)) return { grupo, chave, valor: v };
  if (grupo === 'precos' && chave.startsWith('item:') && typeof v === 'string' && v.length <= 20)
    return { grupo, chave, valor: v };
  if (!objeto(v)) return null;
  if (grupo === 'rotulos') {
    const valor = Object.fromEntries(
      campos
        .filter((c) => typeof v[c] === 'number' && Number(v[c]) >= 0 && Number(v[c]) <= 100000)
        .map((c) => [c, v[c]]),
    );
    return { grupo, chave, valor };
  }
  if (grupo === 'relogio' && dia(chave) && v.data === chave) {
    const valor: Record<string, unknown> = { data: chave };
    for (const [campo, max] of Object.entries({ passos: 200000, sono: 1440, bpm: 250, minutos: 1440 })) {
      if (v[campo] !== undefined) {
        if (!inteiro(v[campo], campo === 'bpm' ? 20 : 0, max)) return null;
        valor[campo] = v[campo];
      }
    }
    return Object.keys(valor).length > 1 ? { grupo, chave, valor } : null;
  }
  if (!dia(v.inicio)) return null;
  if (
    grupo === 'marco' &&
    chave === 'atual' &&
    inteiro(v.alvo, 1, 365) &&
    [30, 90, 180, 365].some((n) => n === v.dias)
  )
    return { grupo, chave, valor: { inicio: v.inicio, alvo: v.alvo, dias: v.dias } };
  if (
    grupo === 'experimento' &&
    chave === 'atual' &&
    typeof v.meta === 'string' &&
    v.meta.length <= 90 &&
    (v.n === 14 || v.n === 30)
  )
    return { grupo, chave, valor: { inicio: v.inicio, n: v.n, meta: v.meta } };
  if (
    grupo === 'suplementos' &&
    typeof v.nome === 'string' &&
    v.nome.length <= 60 &&
    hora(v.hora) &&
    chave === v.hora + ' ' + v.nome &&
    objeto(v.dias)
  ) {
    const dias = Object.fromEntries(Object.entries(v.dias).filter(([d, h]) => dia(d) && hora(h)));
    return { grupo, chave, valor: { inicio: v.inicio, nome: v.nome, hora: v.hora, dias } };
  }
  return null;
}
export function separar(grupo: Grupo, dados: unknown): Registro[] {
  const itens =
    grupo === 'suplementos'
      ? Array.isArray(dados)
        ? dados.filter(objeto).map((x) => [x.hora + ' ' + x.nome, x])
        : []
      : grupo === 'marco' || grupo === 'experimento'
        ? dados
          ? [['atual', dados]]
          : []
        : objeto(dados)
          ? Object.entries(dados)
          : [];
  return itens.flatMap(([chave, valor]) => validarRegistro({ grupo, chave, valor }) ?? []);
}
export function juntar<T>(grupo: Grupo, itens: Registro[], inicial: T): T {
  const dados = itens.filter((x) => x.grupo === grupo);
  if (!dados.length) return inicial;
  if (grupo === 'suplementos') return dados.map((x) => x.valor) as T;
  if (grupo === 'marco' || grupo === 'experimento') return dados[0].valor as T;
  return Object.fromEntries(dados.map((x) => [x.chave, x.valor])) as T;
}
