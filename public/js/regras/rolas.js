export const FAIXAS = { branca: 'Branca', azul: 'Azul', roxa: 'Roxa', marrom: 'Marrom', preta: 'Preta' };
export const POSICOES_FINAL = ['Guarda fechada', 'Guarda aberta', 'Meia-guarda', '100 kg', 'Montada', 'Costas', 'Norte-sul', 'Tartaruga', 'Em pé', 'Emaranhamento de pernas', 'Outra'];

// O placar diário e as sequências têm escopos diferentes. Não somar um ao outro.
export const EVENTOS_ROLA = {
  perda: 'Perdi a guarda', passagem_sofrida: 'Passaram minha guarda',
  controle_sofrido: 'Fiquei sob controle', isolamento: 'Isolaram um membro',
  finalizacao_sofrida: 'Fui finalizado', defesa: 'Defendi', recuperacao: 'Recuperei a guarda',
  tentativa: 'Tentei sem sucesso', raspagem: 'Raspei', passagem: 'Passei a guarda',
  combinacao: 'Apliquei uma combinação', finalizacao: 'Finalizei',
};

const lista = x => Array.isArray(x) ? x : [];

function normalizarDetalhe(d, atualizarId) {
  const apelido = typeof d?.apelido === 'string' ? d.apelido.trim().replace(/\s+/g, ' ').slice(0, 32) : '';
  const eventos = [];
  for (const e of lista(d?.eventos)) {
    if (typeof e?.tipo !== 'string' || !Object.hasOwn(EVENTOS_ROLA, e.tipo)) continue;
    const evento = { tipo: e.tipo };
    if (typeof e.tecnicaId === 'string' && e.tecnicaId.trim()) evento.tecnicaId = atualizarId(e.tecnicaId.trim());
    if (POSICOES_FINAL.includes(e.posicao)) evento.posicao = e.posicao;
    eventos.push(evento);
  }
  return { apelido, eventos };
}

export function normalizarRolas(r, atualizarId = id => id) {
  const faixas = lista(r?.faixas).map(f => typeof f === 'string' && Object.hasOwn(FAIXAS, f) ? f : '');
  const detalhes = faixas.map((_, i) => normalizarDetalhe(r.detalhes?.[i], atualizarId));
  const dificuldades = [...new Set(lista(r?.dificuldades).filter(p => POSICOES_FINAL.includes(p)))];
  const totais = new Map(), resultados = new Map();
  for (const x of lista(r?.tentativas)) {
    if (!Number.isSafeInteger(x?.total) || x.total <= 0 || typeof x.tecnicaId !== 'string' || !x.tecnicaId.trim()) continue;
    const id = atualizarId(x.tecnicaId);
    totais.set(id, (totais.get(id) ?? 0) + x.total);
    if (['raspagem', 'passagem', 'queda'].includes(x.resultado)) resultados.set(id, x.resultado);
  }
  const tentativas = Array.from(totais, ([tecnicaId, total]) => ({
    tecnicaId, total, ...(resultados.has(tecnicaId) ? { resultado: resultados.get(tecnicaId) } : {}),
  }));
  return faixas.length || dificuldades.length || tentativas.length ? { faixas, detalhes, dificuldades, tentativas } : null;
}

export function sucessosDe(placar, id, resultado = 'finalizacao') {
  return (placar?.eu ?? []).filter(x => x.resultado === resultado && x.tecnicaId === id).length;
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
    for (const { tecnicaId, total, resultado } of r?.tentativas ?? []) {
      const sucessos = sucessosDe(t.placar, tecnicaId, resultado);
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

// Uma fonte por treino. O placar identificado prevalece e os detalhes cobrem dias
// sem golpe identificado. Nenhum lance do placar é atribuído a um parceiro.
export function finalizacoesSofridas(t) {
  const placar = (t?.placar?.sofri ?? []).filter(e => e.resultado === 'finalizacao');
  if (placar.some(e => e.tecnicaId)) return placar;
  const eventos = (t?.rolas?.detalhes ?? []).flatMap(r => r.eventos ?? [])
    .filter(e => e.tipo === 'finalizacao_sofrida')
    .map(e => ({ resultado: 'finalizacao', tecnicaId: e.tecnicaId }));
  return eventos.length ? eventos : placar;
}
