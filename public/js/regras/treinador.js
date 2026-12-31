// Leitura local do histórico. Não muda metas, notas ou o calendário de revisões.
import { guiasDefesa, serveNoFoco } from '../nucleo/dados.js';
import { diferencaDias, somarDias } from '../nucleo/datas.js';
import { finalizacoesSofridas } from './rolas.js';

const treinosTexto = n => n === 1 ? '1 treino' : n + ' treinos';
const vezesTexto = n => n === 1 ? '1 vez' : n + ' vezes';
const tiposAtaque = new Set(['finalizar', 'derrubar', 'inverter', 'passar']);
const somar = (mapa, id) => mapa.set(id, (mapa.get(id) ?? 0) + 1);

// Um treino pode ter vários lances do mesmo golpe. Conta como uma sessão
// ao estimar recorrência, mesmo se também foi registrado no plano e no rola.
function lerTreinos(treinos, porId) {
  const sofridas = new Map(), sucessos = new Map(), dificuldades = new Map(), quando = new Map();
  const marcar = (tipo, id, data) => { const k = tipo + id; if (!(quando.get(k) > data)) quando.set(k, data); };
  for (const t of treinos) {
    const outros = (t.placar?.sofri ?? []).filter(x => x.resultado !== 'finalizacao');
    const golpes = new Map();
    for (const x of [...finalizacoesSofridas(t), ...outros]) if (x.tecnicaId) somar(golpes, x.tecnicaId);
    const falhas = new Set(t.naoFuncionouIds ?? []);
    const feitos = new Set((t.placar?.eu ?? []).map(x => x.tecnicaId).filter(Boolean));
    const temFinal = (t.placar?.eu ?? []).some(x => x.tecnicaId && x.resultado === 'finalizacao');
    for (const rola of t.rolas?.detalhes ?? []) {
      for (const e of rola.eventos ?? []) {
        if (!e.tecnicaId) continue;
        if (e.tipo === 'tentativa') falhas.add(e.tecnicaId);
        // Em “Defendi”, alguns alunos escolhem o golpe sofrido. Esse lance
        // não demonstra que tenham aplicado o próprio ataque com sucesso.
        if (e.tipo === 'defesa' && ['proteger', 'sair'].includes(porId.get(e.tecnicaId)?.objetivo_tipo))
          feitos.add(e.tecnicaId);
        if (e.tipo === 'finalizacao' && !temFinal) feitos.add(e.tecnicaId);
        const objetivo = porId.get(e.tecnicaId)?.objetivo_tipo;
        if ((e.tipo === 'raspagem' && objetivo === 'inverter') ||
            (e.tipo === 'passagem' && objetivo === 'passar')) feitos.add(e.tecnicaId);
        if (e.tipo === 'passagem_sofrida' && objetivo === 'passar' &&
            !outros.some(x => x.tecnicaId === e.tecnicaId)) somar(golpes, e.tecnicaId);
      }
    }
    for (const [id, vezes] of golpes) {
      const linha = sofridas.get(id) ?? { sessoes: 0, vezes: 0 };
      linha.sessoes++;
      linha.vezes += vezes;
      sofridas.set(id, linha);
      marcar('sofrida', id, t.data);
    }

    const p = t.plano;
    if (p?.tecnicaId && p.tentou !== 'nao' && p.testou !== 'nao') {
      if (p.testou === 'saiu' || p.funcionou === 'sim') {
        falhas.delete(p.tecnicaId);
        feitos.add(p.tecnicaId);
      } else if (p.testou === 'quase' || ['nao', 'parcial'].includes(p.funcionou)) falhas.add(p.tecnicaId);
    }
    for (const id of feitos) { somar(sucessos, id); marcar('sucesso', id, t.data); }
    for (const id of falhas) { somar(dificuldades, id); marcar('dificuldade', id, t.data); }
  }
  return { sofridas, sucessos, dificuldades, quando };
}

function defesas(ataque, porId) {
  return (ataque.ligacoes ?? [])
    .filter(l => l.tipo === 'defesa' && l.id !== ataque.id && ataque.sugestoesJogo?.includes(l.id))
    .map(l => porId.get(l.id))
    .filter(t => t && (ataque.modalidade === 'ambos' || serveNoFoco(t, ataque.modalidade)))
    .sort((a,b) => a.nivel - b.nivel);
}

export function orientarAluno(estado, tecnicas, dia, limite = 3) {
  const inicio = somarDias(dia, -29);
  const recente = x => x.data >= inicio && x.data <= dia;
  const porId = new Map(tecnicas.filter(t => serveNoFoco(t, estado.config?.foco)).map(t => [t.id, t]));
  const { sofridas, sucessos, dificuldades, quando } = lerTreinos((estado.treinos ?? []).filter(recente), porId);
  const ultimo = new Map();
  for (const q of estado.analises ?? []) {
    if (!recente(q) || !Number.isInteger(q.total) || q.total <= 0 ||
        !Number.isInteger(q.acertos) || q.acertos < 0 || q.acertos > q.total) continue;
    const antes = ultimo.get(q.tecnicaId);
    if (!antes || q.data > antes.data || (q.data === antes.data && (q.ts ?? 0) >= (antes.ts ?? 0)))
      ultimo.set(q.tecnicaId, q);
  }
  const progresso = id => {
    const p = estado.progresso?.[id];
    return p && !(p.ultima > dia || p.dominadaEm > dia) ? p : {};
  };
  // Uma resposta conhecida já dá cobertura, mesmo com outras variações sem estudo.
  const coberta = t => {
    const p = progresso(t.id);
    const q = ultimo.get(t.id);
    return p.dominada || sucessos.has(t.id) || (q ? q.acertos >= 0.8 * q.total : p.aprovacoes > 0);
  };

  const opcoes = [], lacunas = [];
  // `desde` é o dia do registro que gerou a sugestão: o foco usa para espaçar as voltas.
  function sugerir(prioridade, peso, tipo, id, desde, motivo, acao, ataqueId, guiaId) {
    opcoes.push({ prioridade, peso, item: { tipo, id, desde, motivo, acao, ...(ataqueId ? { ataqueId } : {}), ...(guiaId ? { guiaId } : {}) } });
  }
  for (const t of porId.values()) {
    const { id, nome } = t;
    const p = progresso(id), q = ultimo.get(id);
    const sofrida = sofridas.get(id);
    const treinosComSucesso = sucessos.get(id) ?? 0;
    const forte = p.dominada || treinosComSucesso >= 2;
    const respostas = defesas(t, porId);
    const alvo = respostas.find(x => !coberta(x)) ?? respostas[0];
    // Sem técnica com vídeo e quiz, um guia em texto já ensina a primeira reação.
    const guia = alvo ? undefined : guiasDefesa(id)[0];
    const semDefesa = guia ? 'A defesa está no guia “' + guia.nome + '”.' : t.ligacoes?.some(l => l.tipo === 'defesa')
      ? 'Não há defesa liberada para essa técnica no foco selecionado.'
      : 'A biblioteca ainda não tem defesa vinculada a esse ataque.';

    if (sofrida) {
      const { sessoes, vezes } = sofrida;
      const motivo = 'Você registrou “' + nome + '” contra você ' + vezesTexto(vezes) +
        ' em ' + treinosTexto(sessoes) + ' nos últimos 30 dias.';
      if (alvo) sugerir(0, sessoes, 'defesa', alvo.id, quando.get('sofrida' + id), motivo,
        'Estude a primeira reação e peça ao professor para conferir o momento de agir.', id);
      else sugerir(1, sessoes, 'orientacao', id, quando.get('sofrida' + id), motivo + ' ' + semDefesa,
        guia ? 'Leia os três passos do guia e teste devagar no próximo treino.' :
          'Mostre a situação ao seu professor e peça uma opção de defesa.', id, guia?.id);
    }

    if (dificuldades.has(id)) sugerir(2, dificuldades.get(id), 'dificuldade', id, quando.get('dificuldade' + id),
      'Você marcou dificuldade em ' + treinosTexto(dificuldades.get(id)) + ' nos últimos 30 dias.',
      'Compare o ponto em que travou com o erro comum da ficha e leve a dúvida ao treino.');
    if (q && q.acertos < 0.8 * q.total) sugerir(3, 1 - q.acertos / q.total, 'quiz', id, q.data,
      'Você acertou ' + q.acertos + ' de ' + q.total + ' no último quiz desta técnica.',
      'Releia os pontos de atenção e refaça o quiz para conferir o ajuste.');

    if (forte && tiposAtaque.has(t.objetivo_tipo) && !respostas.some(coberta)) {
      const contexto = p.dominada ? 'Você dominou “' + nome + '” nas revisões.' :
        'Você registrou sucesso com “' + nome + '” em ' + treinosTexto(treinosComSucesso) + ' nos últimos 30 dias.';
      const desdeForte = p.dominadaEm ?? quando.get('sucesso' + id);
      const estudada = alvo && (progresso(alvo.id).tentativas || ultimo.has(alvo.id));
      const status = estudada ? 'A defesa vinculada ainda precisa de revisão.' :
        'Ainda não há estudo registrado para esta defesa.';
      const motivo = contexto + ' ' + (alvo ? status : semDefesa);
      lacunas.push({ ataqueId: id, defesaId: alvo?.id ?? null, ...(guia ? { guiaId: guia.id } : {}), motivo });
      if (alvo) sugerir(4, treinosComSucesso, 'lacuna', alvo.id, desdeForte, motivo,
        'Inverta os papéis e identifique como a defesa interrompe a entrada.', id);
      else sugerir(7, treinosComSucesso, 'orientacao', id, desdeForte, motivo,
        guia ? 'Leia o guia e identifique como a defesa interrompe a entrada.' :
          'Leve o ataque ao professor para estudar uma resposta adequada à sua posição.', id, guia?.id);
    }
    if (!p.dominada && p.revisao?.proxima && p.revisao.proxima <= dia)
      sugerir(5, diferencaDias(p.revisao.proxima, dia), 'revisao', id, somarDias(p.revisao.proxima, -1),
        'A revisão desta técnica já está disponível.', 'Tente recordar os passos antes de consultar a ficha.');
    else if (q && q.acertos >= 0.8 * q.total)
      sugerir(6, q.ts ?? 0, 'aplicacao', id, q.data, 'Você acertou ' + q.acertos + ' de ' + q.total + ' no último quiz.',
        'Teste sua decisão no laboratório e confira a reação do parceiro.');
  }

  const sugestoes = [];
  for (const { item } of opcoes.sort((a,b) => a.prioridade - b.prioridade || b.peso - a.peso)) {
    if (!sugestoes.some(s => s.id === item.id)) sugestoes.push(item);
    if (sugestoes.length === limite) break;
  }
  lacunas.sort((a,b) => Number(!!b.defesaId) - Number(!!a.defesaId));
  return { sugestoes, lacunas };
}
