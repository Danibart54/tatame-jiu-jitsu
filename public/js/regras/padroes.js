// Só eventos atribuídos a um rola. O placar do dia não informa a quem pertencem.
export function historicoRolas(treinos, ate) {
  const lista = [];
  for (const t of treinos) {
    if (!t.data || t.data > ate) continue;
    for (const [i, detalhe] of (t.rolas?.detalhes ?? []).entries()) {
      const apelido = (detalhe?.apelido ?? '').trim().normalize('NFC').replace(/\s+/g, ' ');
      const eventos = detalhe?.eventos ?? [];
      if (!apelido && !eventos.length) continue;
      lista.push({
        apelido, chave: apelido.toLocaleLowerCase('pt-BR'), eventos,
        faixa: t.rolas.faixas?.[i], data: t.data, numero: i + 1, criado: String(t.criadoEm ?? ''),
      });
    }
  }
  return lista.sort((a, b) => b.data.localeCompare(a.data) || b.criado.localeCompare(a.criado) || b.numero - a.numero);
}

const dificuldades = new Set(['perda', 'passagem_sofrida', 'controle_sofrido', 'isolamento']);
const somar = (mapa, k) => mapa.set(k, (mapa.get(k) ?? 0) + 1);
const frequentes = mapa => [...mapa].sort((a, b) => b[1] - a[1]);

// Conta no máximo uma ocorrência de cada trecho por finalização. Uma recuperação,
// defesa ou qualquer lance fora da sequência interrompe o encadeamento.
export function lerPadroes(rolas) {
  const problemas = new Map();
  const golpes = new Map();
  let feitas = 0, sofridas = 0, comEventos = 0;
  for (const { eventos } of rolas) {
    if (eventos.length) comEventos++;
    let serie = [];
    for (const { tipo, tecnicaId } of eventos) {
      if (dificuldades.has(tipo)) {
        somar(problemas, tipo);
        serie.push(tipo);
        if (serie.length > 4) serie.shift();
        continue;
      }
      if (tipo === 'finalizacao') feitas++;
      if (tipo === 'finalizacao_sofrida') {
        sofridas++;
        const id = tecnicaId || null;
        const golpe = golpes.get(id) ?? { id, total: 0, trechos: new Map() };
        golpe.total++;
        const unicos = new Set();
        for (let i = 0; i < serie.length; i++) {
          for (let j = i + 1; j <= serie.length; j++) unicos.add(serie.slice(i, j).join(' '));
        }
        for (const trecho of unicos) somar(golpe.trechos, trecho);
        golpes.set(id, golpe);
      }
      serie = [];
    }
  }
  const ataques = [...golpes.values()].map(({ id, total, trechos }) => {
    const opcoes = frequentes(trechos).filter(([, n]) => n >= 2)
      .map(([chave, n]) => ({ serie: chave.split(' '), n }));
    // Preferir a cadeia mais longa em caso de empate na frequência.
    opcoes.sort((a, b) => b.n - a.n || b.serie.length - a.serie.length);
    return { id, total, padrao: opcoes[0] ?? null };
  }).sort((a, b) => b.total - a.total);
  return { feitas, sofridas, comEventos, ataques, dificuldades: frequentes(problemas) };
}

// Cada sequência conta no máximo uma vez por rola, mesmo com repetições.
export function padroesPositivos(rolas) {
  const totais = new Map();
  for (const { eventos } of rolas) {
    const vistos = new Set();
    const anteriores = [];
    for (const { tipo, tecnicaId } of eventos) {
      if (['defesa','recuperacao','raspagem','passagem','combinacao'].includes(tipo)) {
        anteriores.push([tipo, tecnicaId]);
        if (anteriores.length > 3) anteriores.shift();
        continue;
      }
      if (tipo === 'finalizacao' && anteriores.length) {
        vistos.add(JSON.stringify([...anteriores, [tipo, tecnicaId]]));
      }
      anteriores.length = 0;
    }
    for (const chave of vistos) totais.set(chave, (totais.get(chave) ?? 0) + 1);
  }
  return [...totais].filter(([, n]) => n >= 2).sort((a,b) => b[1] - a[1])
    .map(([chave, n]) => ({ serie: JSON.parse(chave), n }));
}
