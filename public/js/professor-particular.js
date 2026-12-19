// Orientação por regras locais. A conversa existe apenas enquanto a tela está aberta.
import { buscar, tecnica } from './dados.js';
import { interpretar } from './linguagem.js';
import { hoje, somarDias } from './datas.js';
import { finalizacoesSofridas } from './rolas.js';

const limpar = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const unicos = xs => [...new Set(xs.filter(Boolean))];
const ligadas = (t, tipo) => (t?.ligacoes ?? []).filter(l => l.tipo === tipo && l.id !== t.id).map(l => tecnica(l.id)).filter(Boolean);
const porId = ids => unicos(ids.map(tecnica));

// Contagem do placar identificado ou do detalhe, sem somar as mesmas finalizações.
function diagnostico(estado, data) {
  const inicio = somarDias(data, -29);
  const periodo = t => t.data >= inicio && t.data <= data;
  const treinos = (estado.treinos ?? []).filter(periodo);
  const sofridas = new Map();
  for (const t of treinos) {
    const outros = (t.placar?.sofri ?? []).filter(e => e.resultado !== 'finalizacao');
    for (const e of [...finalizacoesSofridas(t), ...outros]) {
      const id = tecnica(e.tecnicaId)?.id;
      if (id) sofridas.set(id, (sofridas.get(id) ?? 0) + 1);
    }
  }
  const quiz = (estado.analises ?? []).filter(periodo);
  const frequente = [...sofridas].sort((a,b) => b[1] - a[1])[0]?.[0];
  function amostra(ataque, alvo) {
    const total = sofridas.get(ataque?.id);
    const ultima = quiz.filter(q => q.tecnicaId === alvo?.id && q.total > 0 && q.acertos >= 0 && q.acertos <= q.total)
      .sort((a,b) => b.data.localeCompare(a.data) || (b.ts ?? 0) - (a.ts ?? 0))[0];
    const frases = [];
    if (total) frases.push(`Você registrou “${ataque.nome}” contra você ${total} vez${total === 1 ? '' : 'es'} em ${treinos.length} treino${treinos.length === 1 ? '' : 's'}.`);
    if (ultima) frases.push(`Último quiz de “${alvo.nome}” com ${ultima.acertos} de ${ultima.total} acertos.`);
    return frases.length ? 'Últimos 30 dias · ' + frases.join(' ') : '';
  }
  return { frequente, amostra };
}

const semResposta = 'Não encontrei uma ficha segura para essa pergunta. Indique a posição e o golpe, por exemplo “Como defender o single leg?”.';
const seguranca = 'Pratique com supervisão. Se estiver preso ou sentir dor, sinalize a desistência. Solte ao primeiro sinal do parceiro.';

export function responderProfessor(pergunta, estado = {}, contexto = {}, data = hoje()) {
  const q = limpar(pergunta);
  if (!q) return { texto: semResposta };
  if (/\b(dor|dores|machucado|lesionei|doendo|doi|lesao|machuquei|desmaiei|fratura|torci|estalo|tontura|formigamento|apaguei|falta de ar)\b/.test(q)) {
    return { texto: 'Interrompa o treino e avise seu professor. Procure avaliação médica. Se houver perda de consciência ou dificuldade para respirar, peça atendimento de emergência.' };
  }
  const foco = /^(?:o que (?:devo |posso )?(?:treinar|estudar|melhorar)(?: hoje)?|meu foco|meu historico|meu treino|como melhorar meu jogo)$/.test(q);
  const { frequente, amostra } = diagnostico(estado, data);
  if (foco && !frequente) return {
    texto: 'Ainda não encontrei golpes sofridos com técnica identificada nos últimos 30 dias. Registre o golpe no placar do treino ou descreva aqui o que aconteceu.',
    registro: true,
  };
  const anterior = tecnica(contexto.id);
  const seguir = anterior && /^(?:e )?(?:depois|o que vem depois|qual a continuacao|como continuar)$/.test(q);
  const detalhes = anterior && /^(?:e )?(?:o )?(?:passo a passo|como faco|como fazer|como treino|mostre os passos|mais detalhes|detalhes|como praticar)$/.test(q);
  const erro = anterior && /^(?:e )?(?:qual )?(?:o )?(?:erro comum|erro|o que evitar|erros|erros comuns)$/.test(q);
  const defesa = anterior && /^(?:e )?(?:a )?(?:defesa|como defender|como eu defendo|como me defendo)$/.test(q);
  const alternativa = anterior && /^(?:e )?(?:outra|outra opcao|outra defesa|outra tecnica|alternativa)$/.test(q);
  let alvos = [], ataque;
  if (seguir) {
    alvos = unicos([...ligadas(anterior, 'continuacao'), tecnica(anterior.continuacao)]);
    if (!alvos.length) return { texto: 'Esta ficha não traz uma continuação. Confira a sequência com seu professor.', contexto };
  } else if (detalhes || erro || alternativa) {
    alvos = porId([contexto.id, ...(contexto.opcoes ?? [])]);
    if (alternativa && alvos.length < 2) return { texto: 'Não encontrei outra opção para esse contexto. Em que posição você estava?', contexto };
    if (alternativa) alvos.push(alvos.shift());
    ataque = tecnica(contexto.ataque);
  } else {
    const leitura = interpretar(pergunta);
    const defender = defesa || foco || leitura.intencao === 'defesa';
    const origens = foco ? [tecnica(frequente)] : defesa ? [anterior] : porId(leitura.ataques);
    ataque = origens[0];
    if (defender && ataque) {
      alvos = ligadas(ataque, 'defesa');
      if (!alvos.length) return {
        texto: `A ficha “${ataque.nome}” não tem defesa vinculada. Mostre essa situação ao professor antes de experimentar uma resposta.`,
        amostra: amostra(ataque), fontes: [ataque], seguranca,
      };
    } else {
      alvos = buscar(pergunta, 5).filter(t => !defender || ['proteger','sair'].includes(t.objetivo_tipo));
      if (defender) ataque = ligadas(alvos[0], 'ataque')[0];
    }
  }
  const alvo = alvos[0];
  if (!alvo) return { texto: semResposta };
  if (ligadas(alvo, 'defesa').length && !ligadas(ataque, 'defesa').includes(alvo)) ataque = alvo;
  const pista = alvo.pontos_atencao?.[0];
  const texto = erro ? (alvo.erro_comum ? 'Erro comum · ' + alvo.erro_comum : 'A ficha não detalha um erro comum.') :
    [seguir ? 'A continuação indicada é' : 'Comece por', alvo.nome + '.', alvo.objetivo + '.', pista ? 'Observe este detalhe · ' + pista + '.' : ''].join(' ').trim().replace(/\.{2,}/g, '.');
  return {
    texto, amostra: amostra(ataque, alvo),
    passos: detalhes ? alvo.passos : undefined,
    seguranca: alvo.seguranca || seguranca,
    fontes: alvos.slice(0, 3),
    contexto: { id: alvo.id, ataque: ataque?.id, opcoes: alvos.slice(1, 3).map(t => t.id) },
  };
}
