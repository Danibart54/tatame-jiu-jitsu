// Compare somente quadros que a receita atribui ao mesmo passo.
// Para cada erro, prefira o instante correspondente da execução correta.
export function paresDoPasso(seq, poses) {
  const erros = seq.erro.quadros;
  const pares = [];
  for (const [i, erro] of erros.entries()) {
    const alternativas = seq.quadros.filter(
      (q) =>
        q.passo === erro.passo &&
        poses[q.pose] &&
        poses[erro.pose] &&
        JSON.stringify(poses[q.pose].voce) !== JSON.stringify(poses[erro.pose].voce),
    );
    if (!alternativas.length) continue;
    const alvo = (i * (seq.quadros.length - 1)) / Math.max(1, erros.length - 1);
    const distancia = (q) => Math.abs(seq.quadros.indexOf(q) - alvo);
    const certo = alternativas.sort((a, b) => distancia(a) - distancia(b))[0];
    pares.push({ erro, certo, passo: erro.passo });
  }
  return pares;
}
