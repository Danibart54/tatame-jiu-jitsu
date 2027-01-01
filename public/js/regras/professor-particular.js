// Orientação por regras locais. A conversa existe apenas enquanto a tela está aberta.
import { feita } from './descanso.js';
import { sugestoesComFoco } from './foco.js';
import { ataqueCitado, base, buscar, faseDe, guiasDefesa, serveNoFoco, tecnica, textoBusca } from '../nucleo/dados.js';
import { interpretar } from '../nucleo/linguagem.js';
import { hoje, somarDias } from '../nucleo/datas.js';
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
  function amostra(ataque, alvo) {
    const total = sofridas.get(ataque?.id);
    const ultima = quiz.filter(q => q.tecnicaId === alvo?.id && q.total > 0 && q.acertos >= 0 && q.acertos <= q.total)
      .sort((a,b) => b.data.localeCompare(a.data) || (b.ts ?? 0) - (a.ts ?? 0))[0];
    const frases = [];
    if (total) frases.push(`Você registrou “${ataque.nome}” contra você ${total} vez${total === 1 ? '' : 'es'} em ${treinos.length} treino${treinos.length === 1 ? '' : 's'}.`);
    if (ultima) frases.push(`Último quiz de “${alvo.nome}” com ${ultima.acertos} de ${ultima.total} acertos.`);
    return frases.length ? 'Últimos 30 dias · ' + frases.join(' ') : '';
  }
  return { amostra };
}

const semResposta = 'Não encontrei uma ficha segura para essa pergunta. Indique a posição e o golpe, por exemplo “Como defender o single leg?”.';
const seguranca = 'Pratique com supervisão. Se estiver preso ou sentir dor, sinalize a desistência. Solte ao primeiro sinal do parceiro.';

const GENERICO = /\b(estrangulamentos?|finaliz\w*|chaves?|golpes?|ataques?|submission)\b/;
const TEMAS = [
  [/\b(derrub\w*|quedas?|projetar)\b/, ['derrubar'], 'quedas'],
  [/\b(rasp\w*|inverter)\b/, ['inverter'], 'raspagens'],
  [/\b(passar|passo|passagem|passagens|passando)\b/, ['passar'], 'passagens'],
  [/\b(finaliz\w*|atac\w*|estrangul\w*)\b/, ['finalizar'], 'finalizações'],
  [/\b(sair|saio|saida|escapar|escape|fugir|recuperar|repor)\b/, ['sair', 'proteger'], 'saídas'],
];
const POSICOES = ['meia guarda profunda', 'meia guarda', 'guarda fechada', 'guarda aberta', 'guarda borboleta', 'guarda aranha',
  'guarda sentada', 'joelho na barriga', 'norte sul', '4 apoios', '100 kg', 'montada', 'costas', 'de la riva', 'em pe', 'guarda'];

// Pergunta com só posição ou tema: devolve até três fichas que partem dali, das mais básicas às avançadas.
function porTema(q, estado) {
  const s = textoBusca(q);
  if (/\b(?:tom|sofr|lev)\w* (?:\w+ )*passage(?:m|ns)\b|\bpass(?:am|aram|a) (?:sempre )?(?:\w+ )?minha guarda\b/.test(limpar(q)))
    return { fichas: porId(['P18', 'P19', 'P20']), titulo: 'manter a guarda' };
  const tema = TEMAS.find(([padrao]) => padrao.test(limpar(q)));
  if (!tema) return null;
  let [, tipos, titulo] = tema;
  const posicao = POSICOES.find(p => (' ' + s + ' ').includes(' ' + p + ' '));
  const embaixo = /\b(baixo|embaixo)\b/.test(limpar(q));
  // Quem está dentro da guarda sai dela passando; quem está por baixo na meia, raspando ou repondo.
  if (tipos[0] === 'sair' && /guarda/.test(posicao ?? '')) [tipos, titulo] = embaixo ? [['inverter', 'sair', 'proteger'], 'saídas'] : [['passar'], 'passagens'];
  if (!posicao && !['derrubar', 'passar', 'inverter'].includes(tipos[0])) return null;
  const nota = t => (t.obrigatoria ? 0 : 1) + t.nivel * 2 + (faseDe(t) === 'exame' ? 0 : 10);
  const fichas = base.tecnicas.filter(t => tipos.includes(t.objetivo_tipo) && serveNoFoco(t, estado.config?.foco) &&
    (!posicao || (' ' + textoBusca(t.posicao_partida) + ' ').includes(' ' + posicao + ' ')) &&
    !(posicao === 'guarda' && /^meia/.test(textoBusca(t.posicao_partida))))
    .sort((a, b) => nota(a) - nota(b)).slice(0, 3);
  return fichas.length ? { fichas, titulo: titulo + (posicao ? ' partindo de ' + posicao : '') } : null;
}

// Obrigatórias que ainda não passaram no quiz primeiro; depois, a ordem dos blocos do exame.
function paraExame(estado) {
  const p = id => estado.progresso?.[id] ?? {};
  const faltam = base.tecnicas.filter(t => faseDe(t) === 'exame' && !feita(p(t.id)))
    .sort((a, b) => Number(!!b.obrigatoria) - Number(!!a.obrigatoria) || a.bloco - b.bloco);
  const obrigatorias = faltam.filter(t => t.obrigatoria).length;
  if (!faltam.length) return { texto: 'Todas as técnicas do roteiro do exame estão feitas. Faça um exame simulado para provar no corpo.' };
  return {
    texto: obrigatorias ? `Comece pelas obrigatórias. ${obrigatorias === 1 ? 'Falta 1' : 'Faltam ' + obrigatorias} para passar no quiz, e no exame elas eliminam.`
      : `As obrigatórias estão feitas. Restam ${faltam.length} técnicas do roteiro.`,
    fontes: faltam.slice(0, 3),
    contexto: { id: faltam[0].id, opcoes: faltam.slice(1, 3).map(t => t.id) },
  };
}

export function responderProfessor(pergunta, estado = {}, contexto = {}, data = hoje()) {
  const q = limpar(pergunta);
  if (!q) return { texto: semResposta };
  if (/\b(dor|dores|machucado|lesionei|doendo|doi|lesao|machuquei|desmaiei|fratura|torci|estalo|tontura|formigamento|apaguei|falta de ar)\b/.test(q)) {
    return { texto: 'Interrompa o treino e avise seu professor. Procure avaliação médica. Se houver perda de consciência ou dificuldade para respirar, peça atendimento de emergência.' };
  }
  const foco = /^(?:o que (?:devo |posso )?(?:treinar|estudar|melhorar)(?: hoje)?|meu foco|meu historico|meu treino|como melhorar meu jogo)$/.test(q);
  const { amostra } = diagnostico(estado, data);
  const lacunas = /\b(lacunas?|pontos? fracos?|defesas? que (?:faltam|preciso estudar))\b/.test(q);
  if (foco || lacunas) {
    const plano = sugestoesComFoco(estado, [...base.porId.values()], data);
    if (lacunas) {
      const primeira = plano.lacunas[0];
      if (!primeira) return {
        texto: 'Ainda não identifiquei uma lacuna entre seus ataques e defesas. Uso as posições dominadas e os ataques que você aplicou em pelo menos dois treinos recentes.',
        registro: true,
      };
      const alvo = tecnica(primeira.defesaId);
      if (!alvo) return {
        texto: primeira.motivo + (primeira.guiaId ? ' Leia os três passos antes do próximo treino.' : ' Leve o ataque ao professor para estudar uma resposta.'),
        guia: guiasDefesa(primeira.ataqueId)[0],
        fontes: [tecnica(primeira.ataqueId)],
      };
      return {
        texto: primeira.motivo + ' Estude “' + alvo.nome + '” e identifique quando interromper a entrada.',
        seguranca: alvo.seguranca || seguranca, fontes: [alvo],
        contexto: { id: alvo.id, ataque: primeira.ataqueId, opcoes: [] },
      };
    }
    const s = plano.sugestoes[0];
    if (!s) return {
      texto: 'Faça um quiz ou registre uma técnica no treino para receber uma sugestão no seu foco de estudo.',
      registro: true,
    };
    const alvo = tecnica(s.id);
    if (s.tipo === 'orientacao') return {texto: s.motivo + ' ' + s.acao, guia: s.guiaId ? guiasDefesa(s.id)[0] : undefined, fontes: [alvo]};
    const historico = s.tipo === 'defesa' ? amostra(tecnica(s.ataqueId), alvo) : '';
    return {
      texto: 'Comece por “' + alvo.nome + '”. ' + s.acao,
      amostra: historico || s.motivo, fontes: [alvo], seguranca: alvo.seguranca || seguranca,
      contexto: { id: alvo.id, ataque: s.ataqueId || (ligadas(alvo, 'defesa').length ? alvo.id : undefined),
        opcoes: plano.sugestoes.slice(1).filter(o => o.tipo !== 'orientacao' && o.ataqueId === s.ataqueId).map(o => o.id) },
    };
  }
  if (/\b(exame|graduacao|obrigatorias?)\b/.test(q)) return paraExame(estado);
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
    const defender = defesa || leitura.intencao === 'defesa';
    const origens = defesa ? [anterior] : porId(leitura.ataques);
    ataque = origens[0] ?? (defender && (!leitura.alvos.length || leitura.termo.startsWith('saida ')) ? ataqueCitado(pergunta) : undefined);
    if (defender && ataque) {
      alvos = ligadas(ataque, 'defesa');
      const guia = alvos.length ? undefined : guiasDefesa(ataque.id)[0];
      if (guia) return {
        texto: `Para se defender de “${ataque.nome}”, siga o guia “${guia.nome}”.`,
        amostra: amostra(ataque), passos: guia.passos, guia, fontes: [ataque], seguranca: guia.cuidado,
      };
      if (!alvos.length) return {
        texto: `A ficha “${ataque.nome}” não tem defesa vinculada. Mostre essa situação ao professor antes de experimentar uma resposta.`,
        amostra: amostra(ataque), fontes: [ataque], seguranca,
      };
    } else {
      // Sem saber o golpe, a semelhança de palavras poderia indicar a defesa errada.
      if ((defender || /\bfinalizad[oa]\b/.test(q)) && !leitura.alvos.length && GENERICO.test(q)) return {
        texto: 'Qual golpe? A defesa muda de um para outro. Escreva o nome ou toque em um dos mais comuns.',
        perguntas: ['mata-leão', 'triângulo', 'guilhotina', 'armlock', 'gola cruzada'].map(g => 'Como defender ' + g + '?'),
      };
      alvos = buscar(pergunta, 5).filter(t => !defender || leitura.alvos.includes(t.id) || ['proteger','sair'].includes(t.objetivo_tipo));
      if (!alvos.length) {
        const tema = porTema(pergunta, estado);
        if (tema) return {
          texto: `Para ${tema.titulo === 'manter a guarda' ? tema.titulo : 'estudar ' + tema.titulo}, comece por “${tema.fichas[0].nome}”. ${tema.fichas[0].objetivo}.`.replace(/\.{2,}/g, '.'),
          seguranca: tema.fichas[0].seguranca || seguranca, fontes: tema.fichas,
          contexto: { id: tema.fichas[0].id, opcoes: tema.fichas.slice(1).map(t => t.id) },
        };
      }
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
