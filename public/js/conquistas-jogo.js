import { historicoRolas } from './padroes.js';

// Os marcos guardam apenas a data de conquista. Os apelidos ficam no treino original.
export function marcosJogo({ treinos = [], simulacoes = [] }, data) {
  const raspagens = new Set();
  const parceiros = new Map(), falhas = new Map();
  let defesas = 0, combinacoes = 0, insistencia = 0, diversidade = 0;
  for (const t of treinos) {
    if (!t.data || t.data > data) continue;
    for (const e of t.placar?.eu ?? []) {
      if (e.resultado === 'raspagem' && e.tecnicaId) raspagens.add(e.tecnicaId);
    }
  }
  for (const r of historicoRolas(treinos, data).reverse()) {
    for (const { tipo, tecnicaId: id } of r.eventos) {
      if (tipo === 'defesa') defesas++;
      if (tipo === 'combinacao') combinacoes++;
      if (!id) continue;
      if (tipo === 'raspagem') raspagens.add(id);
      const aplicou = ['finalizacao', 'raspagem', 'passagem', 'defesa', 'combinacao', 'recuperacao'].includes(tipo);
      if (tipo === 'tentativa' || aplicou) {
        const anteriores = falhas.get(id) ?? 0;
        // A sexta ação já é uma retomada, mesmo que ainda não tenha funcionado.
        insistencia = Math.max(insistencia, Math.min(5, anteriores) + 1);
        falhas.set(id, aplicou ? 0 : anteriores + 1);
      }
      if (aplicou && r.chave) {
        const grupo = parceiros.get(id) ?? new Set();
        grupo.add(r.chave);
        parceiros.set(id, grupo);
        diversidade = Math.max(diversidade, grupo.size);
      }
    }
  }
  const marcos = [
    ['muralha', 'Muralha', 'Registre 10 defesas bem-sucedidas.', defesas, 10],
    ['aranha', 'Aranha', 'Aplique 5 raspagens com técnicas diferentes.', raspagens.size, 5],
    ['estrategista', 'Estrategista', 'Complete 20 combates no simulador.', simulacoes.length, 20],
    ['transicoes', 'Mestre das transições', 'Registre 5 combinações aplicadas.', combinacoes, 5],
    ['persistencia', 'Persistência', 'Tente a mesma técnica de novo após 5 tentativas sem sucesso.', insistencia, 6],
    ['especialista', 'Especialista', 'Aplique a mesma técnica com 3 parceiros de apelidos diferentes.', diversidade, 3],
  ];
  return marcos.map(([id, nome, descricao, atual, meta]) => ({
    id: 'jogo-' + id, grupo: 'jogo', nome, descricao, atual, meta, teste: () => atual >= meta,
  }));
}
