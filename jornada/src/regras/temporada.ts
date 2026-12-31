export function carga(treinos: { id: string; duracaoMin?: number }[], esforco: Record<string, number>) {
  let n = 0,
    soma = 0;
  for (const t of treinos) {
    const r = esforco[t.id];
    if (t.duracaoMin && t.duracaoMin > 0 && Number.isInteger(r) && r >= 1 && r <= 10) {
      soma += t.duracaoMin * r;
      n++;
    }
  }
  return { n, total: treinos.length, valor: n ? soma : null };
}
export function estabilidade(a: { total: number; acertos: number; pesos: number[] }, b: typeof a) {
  const media = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length;
  return {
    tecnica: a.total >= 15 && b.total >= 15 && Math.abs(a.acertos / a.total - b.acertos / b.total) < 0.03,
    peso:
      a.pesos.length >= 3 &&
      b.pesos.length >= 3 &&
      Math.abs(media(a.pesos) - media(b.pesos)) < media(b.pesos) * 0.005,
  };
}
