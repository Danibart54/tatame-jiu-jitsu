// Os eventos continuam no placar do treino. Faixa é individual por rola,
// mas o placar não identifica o adversário de cada evento.
export const FAIXAS = { branca: 'Branca', azul: 'Azul', roxa: 'Roxa', marrom: 'Marrom', preta: 'Preta' };
export const POSICOES_FINAL = ['Guarda fechada', 'Guarda aberta', 'Meia-guarda', '100 kg', 'Montada', 'Costas', 'Norte-sul', 'Tartaruga', 'Em pé', 'Emaranhamento de pernas', 'Outra'];

const lista = x => Array.isArray(x) ? x : [];

export function normalizarRolas(r, atualizarId = id => id) {
  const faixas = lista(r?.faixas).map(f => typeof f === 'string' && Object.hasOwn(FAIXAS, f) ? f : '');
  const dificuldades = [...new Set(lista(r?.dificuldades).filter(p => POSICOES_FINAL.includes(p)))];
  const totais = new Map();
  for (const x of lista(r?.tentativas)) {
    if (!Number.isSafeInteger(x?.total) || x.total <= 0 || typeof x.tecnicaId !== 'string' || !x.tecnicaId.trim()) continue;
    const id = atualizarId(x.tecnicaId);
    totais.set(id, (totais.get(id) ?? 0) + x.total);
  }
  const tentativas = Array.from(totais, ([tecnicaId, total]) => ({ tecnicaId, total }));
  return faixas.length || dificuldades.length || tentativas.length ? { faixas, dificuldades, tentativas } : null;
}

export function sucessosDe(placar, id) {
  return (placar?.eu ?? []).filter(x => x.resultado === 'finalizacao' && x.tecnicaId === id).length;
}

export function resumoRolas(treinos) {
  const faixas = new Map(), dificuldades = new Map(), porGolpe = new Map();
  const somar = (mapa, item) => mapa.set(item, (mapa.get(item) ?? 0) + 1);
  const placar = { eu: {}, sofri: {} };
  let quantidade = 0, comQuantidade = 0, comPlacar = 0;
  for (const t of treinos) {
    const r = normalizarRolas(t.rolas);
    if (r?.faixas.length) comQuantidade++;
    for (const faixa of r?.faixas ?? []) {
      quantidade++;
      somar(faixas, faixa);
    }
    for (const posicao of r?.dificuldades ?? []) somar(dificuldades, posicao);
    if (t.placar) comPlacar++;
    for (const lado of ['eu', 'sofri']) {
      for (const { resultado } of t.placar?.[lado] ?? []) {
        if (['raspagem', 'passagem', 'finalizacao'].includes(resultado)) {
          placar[lado][resultado] = (placar[lado][resultado] ?? 0) + 1;
        }
      }
    }
    // Sem total informado para esse golpe neste treino, não há denominador.
    for (const { tecnicaId, total } of r?.tentativas ?? []) {
      const sucessos = sucessosDe(t.placar, tecnicaId);
      if (sucessos > total) continue;
      const linha = porGolpe.get(tecnicaId) ?? { tecnicaId, tentativas: 0, sucessos: 0, treinos: 0 };
      linha.tentativas += total;
      linha.sucessos += sucessos;
      linha.treinos++;
      porGolpe.set(tecnicaId, linha);
    }
  }
  const eficiencia = [...porGolpe.values()].sort((a, b) => b.tentativas - a.tentativas)
    .map(x => ({ ...x, percentual: Math.round(100 * x.sucessos / x.tentativas) }));
  return { quantidade, comQuantidade, comPlacar, placar, eficiencia,
    faixas: [...faixas], dificuldades: [...dificuldades].sort((a, b) => b[1] - a[1]) };
}
