// Os placares ordenam os pontos de partida. Só as ligações da base formam caminhos.
export function grafoJogo(itens, treinos, data, resolver) {
  const nos = new Map(itens.map((item) => [item.tecnica.id, {
    ...item, eu: 0, sofri: 0, defesa: [], continuacao: [],
  }]));
  const buscar = (id) => id ? nos.get(id) ?? nos.get(resolver(id)?.id) : undefined;
  for (const treino of treinos) {
    if (treino.data > data) continue;
    for (const lado of ['eu', 'sofri']) {
      for (const evento of treino.placar?.[lado] ?? []) {
        const no = buscar(evento.tecnicaId);
        if (no) no[lado]++;
      }
    }
  }
  for (const no of nos.values()) {
    // Em fichas antigas a continuação só aparece no campo simples. Uma ligação
    // tipada para o mesmo alvo tem precedência (por exemplo, defesa ou variação).
    const ligacoes = no.tecnica.ligacoes ?? [];
    const proxima = buscar(no.tecnica.continuacao);
    if (proxima && proxima !== no && !ligacoes.some(l => buscar(l.id) === proxima)) {
      no.continuacao.push(proxima.tecnica.id);
    }
    for (const { tipo, id } of ligacoes) {
      if (tipo !== 'defesa' && tipo !== 'continuacao') continue;
      const alvo = buscar(id);
      if (alvo && alvo !== no && !no[tipo].includes(alvo.tecnica.id)) no[tipo].push(alvo.tecnica.id);
    }
  }
  return nos;
}

export function partidas(nos, filtro) {
  const peso = (no) => filtro === 'todos' ? no.eu + no.sofri : no[filtro];
  return [...nos.values()].filter((no) => filtro === 'todos' || peso(no))
    .sort((a, b) => peso(b) - peso(a) || a.tecnica.nome.localeCompare(b.tecnica.nome, 'pt-BR'));
}
