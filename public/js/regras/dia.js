// O que estudar hoje: a técnica em destaque, as sugestões e a fila do quiz pré-aula.
import { descansa, feita } from './descanso.js';
import { lerLocal, gravarLocal } from '../nucleo/armazenamento.js';
import { base, nomeBloco, serveNoFoco, tecnica } from '../nucleo/dados.js';
import { hoje, inicioSemana, rodizioDiario } from '../nucleo/datas.js';
import * as E from '../nucleo/estado.js';
import * as S from '../nucleo/sincronizacao.js';
import { regra } from '../jogos/regra-do-dia.js';
import { exameAtivo, planoExame } from './exame.js';
import { orientarAluno } from './treinador.js';
import { conferencias } from './manutencao.js';

let visitante;
function perfilDiario() {
  const uid = S.usuarioAtual()?.uid;
  if (uid) return 'conta-' + uid;
  if (!visitante) {
    const chave = 'tatame.rodizio.v1';
    const salvo = typeof window !== 'undefined' && lerLocal(chave);
    visitante = typeof salvo === 'string' && salvo ? salvo : Math.random().toString(36).slice(2);
    if (!salvo && typeof window !== 'undefined') gravarLocal(chave, visitante);
  }
  return 'local-' + visitante;
}

// Uma permutação estável por conta. A data desloca a fila sem repetir o lote anterior.
function ordenarPorPerfil(lista, perfil) {
  let semente = 2166136261;
  for (const c of perfil) semente = Math.imul(semente ^ c.codePointAt(0), 16777619);
  const ordem = [...lista];
  for (let i = ordem.length - 1; i > 0; i--) {
    semente = (Math.imul(semente, 1664525) + 1013904223) >>> 0;
    const j = Math.floor(semente / 4294967296 * (i + 1));
    [ordem[i], ordem[j]] = [ordem[j], ordem[i]];
  }
  return ordem;
}

// A seleção avança sete posições a cada meia-noite (maior meta do pré-aula).
// A ordem é calculada antes de remover as já feitas, sem deslocar a fila restante.
export function selecaoDoDia(planoId, data = hoje(), perfil = perfilDiario()) {
  const { config, trilhaAtual } = E.obter();
  const plano = tecnica(planoId);
  const feitas = new Set(E.analisesDoDia(data).map(a => a.tecnicaId));
  const foco = ordenarPorPerfil(base.tecnicas.filter(t => serveNoFoco(t, config.foco)), perfil);
  // Já passou no quiz? Não volta ao destaque nem ao rodízio (pedido do dono, 01/01/2027): quem cobra são as revisões.
  const passou = id => feita(E.obter().progresso?.[id]), descansando = id => descansa(E.obter().progresso?.[id], data);
  const naOrdem = rodizioDiario(foco, data, 7).filter(t => !feitas.has(t.id)), novas = naOrdem.filter(t => !passou(t.id));
  const disponiveis = novas.length ? novas : naOrdem.filter(t => !descansando(t.id));
  // Uma vaga do rodízio aproveita dificuldades recentes sem mudar o destaque ou a meta.
  const pausa = E.obter().pausas?.[inicioSemana(data)]?.ativa;
  const sinais = pausa ? [] : orientarAluno(E.obter(), base.tecnicas, data, Infinity).sugestoes
    .filter(s => ['defesa', 'dificuldade', 'quiz'].includes(s.tipo) && !feitas.has(s.id));
  const motivos = new Map(sinais.map(s => [s.id, s.motivo]));
  const opcoes = new Map();
  function reforcar() {
    const alvo = rodizioDiario(sinais.slice(0, 3), data).find(s => !opcoes.has(s.id));
    if (alvo) incluir(alvo.id, alvo.motivo);
  }
  function incluir(id, motivo) {
    const t = tecnica(id);
    if (!t || feitas.has(id) || opcoes.has(id)) return;
    // Passou há menos de 30 dias: só volta se a pessoa escolheu para hoje.
    if (t !== plano && descansando(id)) return;
    if (t !== plano && !serveNoFoco(t, config.foco)) return;
    if (motivo === 'Plano do exame' && motivos.has(id)) motivo += ' · ' + motivos.get(id);
    opcoes.set(id, { id, motivo });
  }
  const pendentes = E.revisoesPendentes(data);
  // Com o exame marcado, o que falta do dia vem antes do rodízio.
  const doExame = planoExame(E.obter(), base.tecnicas, data)?.hoje.fila ?? [];
  // Sem exame marcado, a obrigatória dominada há muito tempo volta aqui: uma por vez, para não tomar o dia.
  const conferir = exameAtivo(E.obter(), data) || E.obter().pausas?.[inicioSemana(data)]?.ativa ? null
    : conferencias(E.obter(), base.tecnicas, data).find(t => serveNoFoco(t, config.foco));
  if (plano) {
    incluir(plano.id, 'Plano do dia');
    doExame.forEach(id => incluir(id, 'Plano do exame'));
    incluir(conferir?.id, 'Conferir se ainda lembra');
    const bloco = rodizioDiario(foco.filter(t => t.bloco === plano.bloco &&
      t !== plano && t.id !== plano.continuacao), data).filter(t => !feitas.has(t.id));
    const ligadas = rodizioDiario(plano.conexoes ?? [], data);
    incluir(plano.continuacao, 'Continuação se o parceiro defender');
    reforcar();
    incluir(bloco[0]?.id, 'Mesmo bloco do plano');
    incluir(ligadas[0], 'Conectada na mesma trilha');
    pendentes.filter(id => tecnica(id)?.bloco === plano.bloco)
      .forEach(id => incluir(id, 'Revisão pendente do mesmo bloco'));
    ligadas.forEach(id => incluir(id, 'Conectada na mesma trilha'));
    bloco.forEach(t => incluir(t.id, 'Mesmo bloco do plano'));
  } else {
    // O que sobrou de ontem na fila do exame não fica parado no destaque: cada dia começa por outra.
    // Primeiro o que nunca passou; a revisão do exame segue na fila, sem tomar o destaque.
    const abertas = doExame.filter(id => !feitas.has(id) && !passou(id)).sort();
    if (!abertas.length) incluir(disponiveis[0]?.id, 'Sugestão do dia');
    incluir(rodizioDiario(abertas, data)[0], 'Plano do exame');
    doExame.forEach(id => incluir(id, 'Plano do exame'));
    incluir(disponiveis[0]?.id, 'Sugestão do dia');
    incluir(conferir?.id, 'Conferir se ainda lembra');
    const tr = trilhaAtual && base.trilhaPorId.get(trilhaAtual.id);
    if (tr) incluir(tr.ids[trilhaAtual.indice], 'Próxima da trilha “' + tr.nome + '”');
    const revisao = pendentes.find(id => !opcoes.has(id) && !feitas.has(id)
      && tecnica(id) && serveNoFoco(tecnica(id), config.foco));
    incluir(revisao, 'Revisão pendente');
    reforcar();
    incluir(disponiveis[1]?.id, 'Prática do dia');
  }
  pendentes.forEach(id => incluir(id, 'Revisão pendente'));
  disponiveis.forEach(t => incluir(t.id, nomeBloco(t.bloco)));
  const fila = [...opcoes.keys()];
  const destaque = plano ?? tecnica(fila[0]) ?? foco[0] ?? base.tecnicas[0];
  const sugestoes = [...opcoes.values()].filter(s => s.id !== destaque?.id).slice(0, 4);
  return { destaque, sugestoes, fila };
}

export const sugestoes = (planoId, data) => selecaoDoDia(planoId, data).sugestoes;
export const filaPreAula = (planoId, tamanho = E.tamanhoSequencia(), data) =>
  selecaoDoDia(planoId, data).fila.slice(0, tamanho);

/** A regra aceita para o dia, pronta para o registro do treino. */
export const regraAceita = (data) => {
  const r = E.plano(data)?.regra;
  return r?.aceita && regra(r.id) ? { id: r.id, cumpriu: '', descobriu: '' } : null;
};
