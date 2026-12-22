// Metas de prática opcionais. Não alteram pontuação, domínio nem revisão do quiz.
import { hoje, somarDias } from './datas.js';
import { guiasDefesa } from './dados.js';
import { historicoRolas, lerPadroes } from './padroes.js';
import { diagnosticar } from './evolucao.js';

export function registrosMissoes(lista) {
  if (!Array.isArray(lista)) return [];
  return lista.filter(m => m && typeof m.chave === 'string' && typeof m.texto === 'string' &&
    Number.isInteger(m.meta) && m.meta >= 1 && m.meta <= 4 &&
    (m.feito === null || (Number.isInteger(m.feito) && m.feito >= 0 && m.feito <= m.meta))).slice(0, 3);
}

export function historicoMissoes(treinos, data = hoje()) {
  return treinos.filter(t => t.data && t.data <= data)
    .map(t => ({ data: t.data, criadoEm: t.criadoEm, itens: registrosMissoes(t.missoes).filter(m => m.feito !== null) }))
    .filter(t => t.itens.length)
    .sort((a, b) => b.data.localeCompare(a.data) || (Date.parse(b.criadoEm) || 0) - (Date.parse(a.criadoEm) || 0));
}

export function proximasMissoes(estado, tecnicas, data = hoje()) {
  const desde = somarDias(data, -29);
  const recente = r => r.data >= desde && r.data <= data;
  const treinos = (estado.treinos ?? []).filter(recente)
    .sort((a, b) => b.data.localeCompare(a.data) || (Date.parse(b.criadoEm) || 0) - (Date.parse(a.criadoEm) || 0));
  const analises = (estado.analises ?? []).filter(recente);
  const jogo = diagnosticar({ treinos, analises, progresso: estado.progresso ?? {}, tecnicas, data });
  const porId = new Map(tecnicas.map(t => [t.id, t]));
  const anteriores = historicoMissoes(treinos, data).flatMap(t => t.itens);
  const missoes = [];
  function propor(chave, texto, motivo, inicial, tecnicaId = null) {
    const anterior = anteriores.find(m => m.chave === chave);
    const meta = anterior ? Math.min(4, Math.max(1, anterior.meta + (anterior.feito === anterior.meta ? 1 : -1))) : inicial;
    missoes.push({ chave, texto, motivo, meta, feito: null, tecnicaId,
      anterior: anterior ? anterior.feito + '/' + anterior.meta : '' });
  }

  if (jogo?.defesaId) {
    propor('defesa-' + jogo.defesaId, 'Ensaiar ' + porId.get(jogo.defesaId).nome,
      'Para trabalhar a defesa contra ' + porId.get(jogo.ataqueId).nome, 1, jogo.defesaId);
  } else if (jogo) {
    const guia = guiasDefesa(jogo.ataqueId)[0];
    propor('orientacao-' + jogo.ataqueId, guia ? 'Ler e ensaiar ' + guia.nome : 'Pedir orientação sobre como evitar ' + porId.get(jogo.ataqueId).nome,
      guia ? 'Para trabalhar a defesa contra ' + porId.get(jogo.ataqueId).nome : 'Esse ataque ainda não tem uma defesa vinculada', 1, jogo.ataqueId);
    missoes[0].meta = 1;
  } else {
    propor('recuperar', 'Praticar recuperação da guarda', 'Trabalho de defesa', 2);
  }

  const dificuldade = treinos.find(t => t.rolas?.dificuldades?.length)?.rolas.dificuldades[0];
  const recorrente = lerPadroes(historicoRolas(treinos, data)).ataques.find(a => a.padrao && a.id && porId.has(a.id));
  if (recorrente) {
    const primeiro = recorrente.padrao.serie[0];
    const prevencao = {
      perda: 'Treinar a manutenção da guarda',
      passagem_sofrida: 'Ensaiar a reposição antes de consolidarem a passagem',
      controle_sofrido: 'Ensaiar uma saída do controle com o professor',
      isolamento: 'Treinar com o professor como evitar o isolamento do membro',
    };
    propor('prevenir-' + primeiro, prevencao[primeiro],
      'Padrão observado antes de ' + porId.get(recorrente.id).nome + ' em ' + recorrente.padrao.n + ' de ' + recorrente.total + ' registros', 2);
  } else if (dificuldade) {
    propor('posicao-' + dificuldade, 'Repetir uma saída orientada em ' + dificuldade,
      'Você marcou dificuldade nessa posição', 1);
  } else if (treinos.find(t => t.placar?.inicio)?.placar.inicio === 'cima') {
    propor('passagem', 'Tentar uma passagem de guarda', 'Último início por cima', 2);
  } else {
    propor('raspagem', 'Tentar uma raspagem', 'Trabalho de inversão', 2);
  }

  const opcoes = [
    [estado.planos?.[data]?.tecnicaId, 'No seu plano do dia'],
    ...treinos.flatMap(t => (t.naoFuncionouIds ?? []).map(id => [id, 'Não funcionou no treino'])),
    ...analises.slice().reverse().map(a => [a.tecnicaId, 'Estudada no quiz']),
  ];
  const alvo = opcoes.find(([id]) => porId.has(id) && id !== jogo?.defesaId && id !== jogo?.ataqueId);
  if (alvo) propor('estudo-' + alvo[0], 'Ensaiar a entrada de ' + porId.get(alvo[0]).nome, alvo[1], 1, alvo[0]);
  else propor('estudo', 'Repetir uma entrada ensinada na aula', 'Aplicação da aula', 1);
  return missoes;
}
