import { finalizacoesSofridas } from './rolas.js';
import { abrirChaves } from '../nucleo/chaves.js';
// A dificuldade é uma heurística por tipo de pergunta. O banco aprovado não tem
// graus de dificuldade. A seleção final e as regras de revisão ficam em montarQuiz.
import { diferencaDias, hoje, somarDias } from '../nucleo/datas.js';

export function perfilQuiz(t, estado, tecnicas, data = hoje()) {
  const { analises = [], treinos = [], progresso = {} } = estado;
  const p = progresso[t.id] ?? {};
  const recentes = analises.filter(a => a.tecnicaId === t.id && a.data <= data).slice(-2);
  const ultima = recentes.at(-1);
  const dias = p.ultima && diferencaDias(p.ultima, data);
  const desde = somarDias(data, -29);
  const ataques = new Set(tecnicas.filter(a => a.ligacoes?.some(l => l.tipo === 'defesa' && l.id === t.id)).map(a => a.id));
  const defesa = treinos.some(r => r.data >= desde && r.data <= data &&
    finalizacoesSofridas(r).some(x => ataques.has(x.tecnicaId)));

  // Algumas perguntas de todos os tipos continuam entrando por sorteio. A
  // preferência dura uma rodada, para não repetir sempre o mesmo subconjunto.
  const anteriores = new Set(ultima?.perguntas ?? abrirChaves(t.id, estado.analisesArquivadas?.tecnicas?.[t.id]?.vistas));
  function foco(nome, motivo, tipos) {
    return {
      nome, motivo,
      prioridade: q => Number(tipos.includes(q.tipo)) + Number(!anteriores.has(q.chave)),
    };
  }
  if (dias >= 30) return foco('Retenção', 'Após ' + dias + ' dias, tente lembrar os princípios e aplicá-los antes de abrir a ficha.',
    ['principio', 'situacao', 'erro']);
  if (defesa) return foco('Defesa', 'Você registrou uma finalização ligada a esta defesa nos últimos 30 dias. Observe a primeira reação e os erros que abrem espaço.',
    ['situacao', 'erro', 'prerequisito']);
  if (ultima?.aprovada === false) return foco('Fundamentos', 'Na última tentativa faltaram acertos. Retome o objetivo, a primeira ação e o princípio.',
    ['objetivo', 'prerequisito', 'principio']);
  if (p.dominada) return foco('Transições', 'Você já dominou esta técnica. Pense em como continuar se o parceiro reagir e compare as opções.',
    ['continuacao', 'situacao', 'comparacao']);
  if (recentes.length === 2 && recentes.every(a => a.aprovada)) return foco('Desafio', 'Depois de duas aprovações seguidas, procure os detalhes que mudam a decisão no rola.',
    ['detalhe', 'comparacao', 'situacao']);
  return null;
}
