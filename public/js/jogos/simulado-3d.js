// Simulado prático: situações do exame para ler no boneco.
import { embaralhar } from '../nucleo/ui.js';

// A primeira alternativa é o gabarito. O aluno vê as três em ordem aleatória.
export const cenas = [
  ['S03', 1, 'Saída', 'Você abriu espaço sob o controle lateral. Como criar uma barreira antes que ele volte a fechar?', 'Inserir o joelho entre os troncos', 'Estender os braços contra o peito', 'Voltar o quadril para baixo do peso', 'O joelho ocupa o espaço que a fuga de quadril abriu.'],
  ['S06', 0, 'Saída', 'No norte-sul, onde aplicar pressão para começar a girar de frente?', 'No quadril, mantendo os cotovelos próximos', 'Nos ombros, estendendo os dois braços', 'Nas costas, abraçando a cintura', 'A moldura no quadril dá espaço para girar e protege os braços.'],
  ['S07', 0, 'Próximo passo', 'Após desviar o joelho que pressiona sua barriga, como abrir caminho para repor a guarda?', 'Deslocar o quadril para o lado oposto à pressão', 'Girar de costas para o parceiro', 'Deslocar o quadril para baixo do joelho', 'A distância permite trazer o próprio joelho por dentro.'],
  ['S11', 0, 'Próximo passo', 'Você ficou de lado na montada e há espaço para usar o pé como apoio. Onde colocá-lo para afastar o parceiro?', 'No quadril dele', 'Atrás do tornozelo dele', 'Na parte externa do joelho dele', 'O apoio no quadril cria distância para recuperar a perna.'],
  ['S12', 2, 'Saída', 'Seu joelho já entrou sob o controle lateral. Como consolidar a meia guarda?', 'Envolver uma perna dele com as duas pernas', 'Cruzar os pés atrás da cintura dele', 'Virar de costas e buscar os dois tornozelos', 'Prender uma perna limita a passagem sem expor as costas.'],
  ['S13', 0, 'Próximo passo', 'Com o pescoço protegido no kesa-gatame, como preparar a ponte para inverter?', 'Aproximar o quadril do parceiro', 'Afastar o quadril dos dois troncos', 'Estender as pernas e apoiar os calcanhares', 'Trazer o quadril para perto ajuda a deslocar o peso na direção da cabeça dele.'],
  ['S14', 0, 'Saída', 'Na montada técnica, para onde girar com o cotovelo fechado?', 'De frente para o parceiro', 'De costas para o parceiro', 'De barriga para baixo, apoiando as mãos', 'De frente fica mais fácil capturar a perna de baixo sem ceder as costas.'],
  ['S15', 0, 'Saída', 'Antes da extensão do braço, suas mãos estão unidas. Como reduzir a alavanca?', 'Levar o peso à frente com as mãos unidas', 'Recuar o tronco puxando o braço em linha reta', 'Soltar as mãos para apoiar a mão livre atrás', 'O peso à frente limita a extensão. Só retire o braço quando houver folga.'],
  ['S17', 1, 'Próximo passo', 'Com postura e cotovelos fechados, como afastar o ombro do pescoço?', 'Recuar o ombro mantendo a postura', 'Projetar o ombro contra o próprio queixo', 'Baixar a cabeça e esticar o braço preso', 'Recuar o ombro reduz a pressão lateral antes da passagem.'],
  ['S23', 1, 'Saída', 'Você já virou de frente para o parceiro. Como desfazer o ângulo que ele usa na americana?', 'Alongar o braço em direção ao quadril', 'Conservar o braço dobrado junto à cabeça', 'Elevar o cotovelo mantendo o punho parado', 'Levar o braço para baixo desfaz a alavanca com o cotovelo dobrado.'],
  ['G02', 2, 'Finalização', 'O azul controla um braço contra o peito e passa a perna diante do rosto. Qual ataque ele está montando?', 'Armlock da guarda', 'Omoplata', 'Triângulo', 'O controle da cabeça com a perna e o braço isolado sobre o quadril preparam a extensão do cotovelo.'],
  ['G05', 2, 'Finalização', 'O parceiro ficou com um braço dentro e outro fora. Qual ataque usa o encaixe de uma perna atrás do joelho da outra?', 'Triângulo', 'Omoplata', 'Armlock da guarda', 'O ângulo do quadril permite fechar as pernas em torno do pescoço e de um braço.'],
  ['L01', 1, 'Finalização', 'O punho está preso ao chão, perto da cabeça, com o cotovelo dobrado. Qual chave usa essa figura quatro?', 'Americana', 'Kimura', 'Chave de braço reta', 'Na americana, o punho permanece apoiado enquanto o cotovelo sobe. Na kimura, a mão segue na direção das costas.']
];

export function prova() {
  const sorteadas = embaralhar(cenas);
  const tipos = [...new Set(cenas.map(c => c[2]))];
  const fixas = tipos.map(tipo => sorteadas.find(c => c[2] === tipo));
  return embaralhar([...new Set([...fixas, ...sorteadas])].slice(0,5));
}
