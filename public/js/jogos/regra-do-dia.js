// "Só uma regra hoje": uma restrição para levar ao treino. Nenhuma pede velocidade, força ou explosão.
// tipos: objetivos do foco do dia que combinam com a regra; leve: serve também com dor ou lesão recente.
import { rodizioDiario, somarDias } from '../nucleo/datas.js';

export const REGRAS = [
  { id: 'por-baixo', texto: 'Comece todo rola por baixo.', porque: 'Obriga você a usar as saídas e a guarda desde o início.', tipos: ['sair', 'proteger', 'inverter'] },
  { id: 'lado-fraco-raspar', texto: 'Raspe só para o seu lado mais fraco.', porque: 'O lado esquecido aparece quando o bom não vale.', tipos: ['inverter'] },
  { id: 'segurar-tres', texto: 'Não finalize: chegue à posição e segure por 3 segundos.', porque: 'Posição antes da finalização.', tipos: ['controlar', 'passar'], leve: true },
  { id: 'tres-respiracoes', texto: 'Antes de atacar, respire três vezes na posição.', porque: 'Mostra se o controle existe ou se você só estava com pressa.', tipos: ['finalizar', 'controlar'], leve: true },
  { id: 'lado-fraco-passar', texto: 'Passe a guarda só pelo lado que você menos usa.', porque: 'Tira a passagem do automático.', tipos: ['passar'] },
  { id: 'primeira-pegada', texto: 'Faça sempre a primeira pegada.', porque: 'Quem pega primeiro escolhe o jogo.', tipos: ['derrubar', 'inverter', 'finalizar'] },
  { id: 'cotovelos', texto: 'Por baixo, mantenha os cotovelos colados no corpo.', porque: 'Cotovelo aberto é o começo de muita finalização.', tipos: ['proteger', 'sair'], leve: true },
  { id: 'uma-finalizacao', texto: 'Use uma finalização só o treino inteiro.', porque: 'Repetir contra parceiros diferentes mostra onde ela falha.', tipos: ['finalizar'] },
  { id: 'repor-primeiro', texto: 'Passaram sua guarda? Reponha antes de tentar outra coisa.', porque: 'Cria o hábito de voltar para um lugar seguro.', tipos: ['sair', 'proteger'] },
  { id: 'dois-ataques', texto: 'Ligue dois ataques: se o primeiro falhar, vá direto ao segundo.', porque: 'A defesa dele abre o próximo caminho.', tipos: ['finalizar', 'inverter'] },
  { id: 'pernas-dele', texto: 'Só avance na passagem com as pernas dele controladas.', porque: 'Pressa sem controle devolve a guarda.', tipos: ['passar'] },
  { id: 'desequilibrio', texto: 'Em pé, tire o equilíbrio dele antes de cada entrada.', porque: 'Queda sem desequilíbrio vira disputa de força.', tipos: ['derrubar'] },
  { id: 'so-entrada', texto: 'Treine a entrada da queda e pare antes de derrubar.', porque: 'Muitas repetições limpas, com pouco impacto.', tipos: ['derrubar'], leve: true },
  { id: 'moldura', texto: 'Por baixo, monte a moldura antes de mexer o quadril.', porque: 'Sem espaço, a fuga de quadril não anda.', tipos: ['sair', 'proteger'], leve: true },
  { id: 'peso-nao-braco', texto: 'Por cima, segure com o peso e o quadril, não com os braços.', porque: 'Você cansa menos e fica com as mãos livres.', tipos: ['controlar', 'passar'] },
  { id: 'so-raspagem', texto: 'Da guarda, só vale raspar.', porque: 'Sem a finalização na cabeça, você presta atenção na base dele.', tipos: ['inverter'] },
  { id: 'pior-posicao', texto: 'Uma vez por rola, comece na posição que você mais evita.', porque: 'O que você evita é o que mais cresce.', tipos: ['sair', 'proteger', 'controlar'] },
  { id: 'meia-forca', texto: 'Role na metade do ritmo. Precisou de força? Pare e ajuste.', porque: 'O erro aparece quando a força sai.', tipos: ['controlar', 'finalizar', 'inverter', 'passar'], leve: true },
  { id: 'dizer-golpe', texto: 'Quando te pegarem, diga o nome do golpe em voz alta.', porque: 'Dar nome ao golpe ajuda a lembrar e a pedir a defesa.', tipos: ['proteger', 'sair'], leve: true },
  { id: 'perguntar', texto: 'No fim de cada rola, pergunte ao parceiro o que mais incomodou.', porque: 'Ele sente o que você não vê.', tipos: ['finalizar', 'controlar', 'derrubar'], leve: true },
];

export const CUMPRIU = { sim: 'Cumpri', parte: 'Em parte', nao: 'Não deu' };
export const regra = (id) => REGRAS.find((r) => r.id === id) ?? null;

/** Dor marcada em treino dos últimos 14 dias: só regras leves. */
export const comDor = (treinos, data) => (treinos ?? []).some((t) => t.dor === 'sim' && t.data <= data && t.data > somarDias(data, -14));

/** Fila do dia: primeiro as que combinam com o foco. A primeira é a sugerida; a segunda, a da troca. */
export function filaRegras(data, tipoFoco, dor = false) {
  const possiveis = REGRAS.filter((r) => !dor || r.leve);
  const combinam = possiveis.filter((r) => r.tipos.includes(tipoFoco));
  return [...rodizioDiario(combinam, data), ...rodizioDiario(possiveis.filter((r) => !combinam.includes(r)), data)];
}

/** Só valores conhecidos; sem resposta nem descoberta, nada é guardado no treino. */
export function normalizarRegra(r) {
  if (!r || !regra(r.id)) return null;
  const cumpriu = CUMPRIU[r.cumpriu] ? r.cumpriu : '';
  const descobriu = String(r.descobriu ?? '').trim().slice(0, 200);
  return cumpriu || descobriu ? { id: r.id, cumpriu, descobriu } : null;
}

/** O que já foi descoberto, do mais novo para o mais antigo. */
export const descobertas = (treinos) => (treinos ?? []).filter((t) => regra(t.regra?.id) && t.regra.descobriu)
  .sort((a, b) => b.data.localeCompare(a.data)).map((t) => ({ data: t.data, regra: regra(t.regra.id), texto: t.regra.descobriu }));
