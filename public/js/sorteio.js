// Sorteio com semente: a mesma semente dá sempre a mesma ordem (jogo do dia igual em todo aparelho, testes repetíveis).
export function semear(texto) {
  let n = 2166136261;
  for (const c of String(texto)) n = Math.imul(n ^ c.codePointAt(0), 16777619);
  return n >>> 0;
}

export function sorteador(semente) {
  let n = semente >>> 0;
  const acaso = () => {
    n = (n + 0x6D2B79F5) >>> 0;
    let x = Math.imul(n ^ (n >>> 15), n | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
  const misturar = (lista) => {
    const a = [...lista];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(acaso() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  return { acaso, misturar, um: (lista) => lista[Math.floor(acaso() * lista.length)] };
}
