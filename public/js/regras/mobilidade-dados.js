// Rotina de flexibilidade e mobilidade para jiu-jitsu: 1 a 2 sessões por semana,
// em 4 níveis que começam fáceis e aumentam aos poucos.

export const CUIDADO_GERAL = 'Vá até uma tensão leve, nunca até a dor. Respire devagar e não balance no limite. Se tiver lesão, dor que irradia ou formigamento, pare e procure um profissional de saúde.';

/** Biblioteca de exercícios. alvo: para que serve no jiu-jitsu. */
export const EXERCICIOS = {
  respiracao: { nome: 'Respiração deitado', alvo: 'Relaxar e começar devagar', passos: ['Deite de costas com os joelhos dobrados', 'Puxe o ar pelo nariz enchendo a barriga', 'Solte o ar devagar pela boca, mais longo que a entrada'], dica: 'Ombros soltos no chão.' },
  gatoVaca: { nome: 'Gato e vaca', alvo: 'Coluna solta para a ponte e para a postura na guarda', passos: ['Fique de 4 apoios, mãos embaixo dos ombros', 'Arredonde as costas olhando para o umbigo', 'Depois afunde a barriga e olhe para frente'], dica: 'Movimento lento, uma vértebra de cada vez.' },
  rotacaoToracica: { nome: 'Rotação torácica em 4 apoios', alvo: 'Girar o tronco para fugir de quadril e pegar as costas', passos: ['De 4 apoios, coloque uma mão atrás da cabeça', 'Gire o cotovelo para baixo, perto do braço de apoio', 'Depois gire abrindo o cotovelo para o teto'], dica: 'O quadril fica parado; quem gira é o peito.' },
  pescoco: { nome: 'Mobilidade de pescoço', alvo: 'Pescoço preparado para pressão e rolamentos', passos: ['Sentado, coluna reta', 'Olhe devagar para um lado e para o outro', 'Incline a orelha para o ombro, dos dois lados', 'Leve o queixo ao peito e volte'], dica: 'Amplitude confortável, sem forçar.', cuidado: 'Não faça círculos rápidos nem ponte de pescoço nesta rotina.' },
  joelhoParede: { nome: 'Tornozelo: joelho na parede', alvo: 'Tornozelo para a base e as guardas de pé no quadril', passos: ['De frente para a parede, um pé a um palmo dela', 'Leve o joelho à frente até encostar na parede', 'O calcanhar não sai do chão; volte e repita'], dica: 'Se ficou fácil, afaste o pé um pouco.' },
  cocoras: { nome: 'Agachamento de cócoras', alvo: 'Quadril e tornozelo para a base baixa', passos: ['Pés na largura dos ombros, pontas um pouco para fora', 'Desça até o fundo segurando num apoio se precisar', 'Peito alto, cotovelos empurrando os joelhos para fora'], dica: 'Pode colocar algo baixo embaixo dos calcanhares no começo.' },
  borboleta: { nome: 'Borboleta sentada', alvo: 'Parte de dentro da coxa para a guarda fechada e a borboleta', passos: ['Sentado, junte as solas dos pés', 'Segure os pés e deixe os joelhos caírem', 'Incline o tronco à frente com a coluna reta'], dica: 'Não empurre os joelhos com as mãos.' },
  noventa: { nome: 'Postura 90/90', alvo: 'Rotação do quadril para a guarda e para trocar de perna', passos: ['Sentado, uma perna à frente e outra ao lado, as duas dobradas a 90 graus', 'Coluna alta, incline um pouco sobre a perna da frente', 'Troque o lado girando os joelhos'], dica: 'Use as mãos no chão atrás de você no começo.' },
  noventaAtivo: { nome: '90/90 com troca sem as mãos', alvo: 'Quadril forte e solto para recompor a guarda', passos: ['Comece no 90/90', 'Gire os joelhos para o outro lado sem apoiar as mãos', 'Mantenha o peito alto durante a troca'], dica: 'Devagar e controlado; se precisar, toque o chão com uma mão.' },
  afundoRotacao: { nome: 'Afundo com rotação', alvo: 'Quadril, posterior e tronco juntos (base e levantada técnica)', passos: ['Dê um passo longo à frente e apoie as mãos no chão por dentro do pé', 'Leve o cotovelo de dentro em direção ao chão', 'Gire o tronco abrindo o braço para o teto'], dica: 'Joelho de trás pode ficar no chão.' },
  pombo: { nome: 'Pombo (alongamento de glúteo)', alvo: 'Glúteo e rotação externa para triângulo e guarda', passos: ['De 4 apoios, leve um joelho à frente, entre as mãos', 'Estique a outra perna para trás', 'Desça o tronco até sentir o glúteo'], dica: 'Use uma almofada embaixo do quadril se o joelho reclamar.', cuidado: 'Sem dor no joelho da frente.' },
  posterior: { nome: 'Alongamento de posterior', alvo: 'Posterior da coxa para a guarda alta e a omoplata', passos: ['Em pé, um calcanhar à frente apoiado no chão', 'Joelho da frente levemente dobrado', 'Incline o tronco à frente com a coluna reta'], dica: 'Pense em levar o umbigo à coxa, não a cabeça ao joelho.' },
  ponteQuadril: { nome: 'Ponte de quadril', alvo: 'Glúteo e quadril para a barrigada (upa)', passos: ['Deitado, pés no chão perto do quadril', 'Suba o quadril até alinhar com os joelhos', 'Segure 2 segundos e desça devagar'], dica: 'Empurre pelos calcanhares.' },
  faixa: { nome: 'Deslocamento de ombro com a faixa', alvo: 'Ombros soltos contra kimura, americana e para as pegadas', passos: ['Segure a faixa bem aberta com as duas mãos', 'Leve os braços esticados à frente, por cima da cabeça e para trás', 'Volte pelo mesmo caminho'], dica: 'Quanto mais aberta a pegada, mais fácil.', cuidado: 'Se o ombro estalar com dor, abra mais as mãos.' },
  peitoral: { nome: 'Alongamento de peitoral na parede', alvo: 'Peito e frente do ombro (postura e moldura)', passos: ['Apoie o antebraço na parede, cotovelo na altura do ombro', 'Gire o corpo para o lado oposto', 'Sinta a frente do ombro e do peito'], dica: 'Ombro longe da orelha.' },
  ombroCars: { nome: 'Círculo controlado do ombro', alvo: 'Ombro saudável com amplitude toda', passos: ['Em pé, braço esticado ao lado do corpo', 'Leve o braço à frente, por cima da cabeça e para trás, o mais amplo possível', 'Volte pelo caminho inverso devagar'], dica: 'O resto do corpo fica parado.' },
  quadrilCars: { nome: 'Círculo controlado do quadril', alvo: 'Quadril com controle em toda a amplitude', passos: ['De 4 apoios, levante um joelho para o lado', 'Leve o joelho para trás, para cima e para frente desenhando um círculo grande', 'Volte pelo caminho inverso'], dica: 'Tronco parado; o movimento é só do quadril.' },
  cossack: { nome: 'Agachamento lateral (cossack)', alvo: 'Parte de dentro da coxa e base lateral', passos: ['Pés bem afastados', 'Desça sobre uma perna, a outra fica esticada com a ponta do pé para cima', 'Passe para o outro lado sem subir totalmente'], dica: 'Segure um apoio no começo.' },
  sapo: { nome: 'Sapo (frog)', alvo: 'Abertura de quadril para a guarda e o lockdown', passos: ['De 4 apoios, afaste os joelhos para os lados', 'Pés alinhados com os joelhos', 'Leve o quadril para trás devagar'], dica: 'Joelhos em cima de algo macio.' },
  sapoBalanco: { nome: 'Sapo com balanço', alvo: 'Abertura de quadril com movimento', passos: ['Na posição do sapo', 'Balance o quadril para trás e para frente devagar', 'A cada ida, um pouco mais fundo'], dica: 'Ritmo lento, respirando.' },
  ponteRotacao: { nome: 'Ponte com rotação', alvo: 'Coluna e ombros para a barrigada e a virada de quatro', passos: ['Sentado com as mãos atrás e os pés no chão', 'Suba o quadril e gire passando um braço por cima do corpo', 'Encoste a mão no chão do outro lado e volte'], dica: 'Olhe para a mão que vai ao chão.' },
  ponteCostas: { nome: 'Ponte de costas sobre as mãos', alvo: 'Coluna para pontes fortes e para a ponte da raspagem', passos: ['Deitado, mãos no chão ao lado das orelhas e pés perto do quadril', 'Empurre e suba o quadril e o peito', 'Fique 2 a 3 segundos e desça devagar'], dica: 'Se ainda não sobe, fique na ponte de quadril com as mãos no chão.', cuidado: 'A cabeça não apoia no chão em nenhum momento.' },
  granby: { nome: 'Rolamento de ombro (granby)', alvo: 'Rolar sobre os ombros para recompor a guarda e para a inversão', passos: ['De joelhos, leve um ombro ao chão olhando para o lado', 'Role sobre o ombro passando o quadril por cima', 'Termine de frente, de joelhos'], dica: 'A cabeça vira para o lado; o peso fica no ombro.', cuidado: 'Nunca role por cima da cabeça ou do pescoço.' },
  inversao: { nome: 'Inversão para a guarda', alvo: 'Preparação para a guarda invertida e o berimbolo', passos: ['Deitado, leve os joelhos ao peito', 'Gire sobre os ombros levando as pernas para o lado', 'Volte de frente com os pés no ar'], dica: 'Pouca amplitude no começo.', cuidado: 'Peso nos ombros, pescoço solto e sem carga.' },
  relaxamento: { nome: 'Relaxamento final', alvo: 'Voltar à calma', passos: ['Deite de costas e solte o corpo', 'Respire devagar por um minuto', 'Note como está o quadril e os ombros'], dica: 'Anote como foi a sessão no app.' },
};

/** Cada nível é uma sessão completa. dose: repetições (rep) ou segundos (seg); lados: fazer dos dois lados. */
export const NIVEIS_MOBILIDADE = [
  {
    nivel: 1, nome: 'Fácil', minutos: 15, descricao: 'Amplitude confortável, poucas repetições. Para criar o hábito.',
    itens: [
      { ex: 'respiracao', seg: 60 }, { ex: 'gatoVaca', rep: 8 }, { ex: 'rotacaoToracica', rep: 5, lados: true },
      { ex: 'pescoco', rep: 4 }, { ex: 'joelhoParede', rep: 8, lados: true }, { ex: 'borboleta', seg: 40 },
      { ex: 'noventa', seg: 30, lados: true }, { ex: 'cocoras', seg: 30, series: 2 }, { ex: 'ponteQuadril', rep: 10 },
    ],
  },
  {
    nivel: 2, nome: 'Moderado', minutos: 20, descricao: 'Mais tempo em cada posição e alongamentos de quadril e ombro.',
    itens: [
      { ex: 'gatoVaca', rep: 10 }, { ex: 'rotacaoToracica', rep: 8, lados: true }, { ex: 'faixa', rep: 10 },
      { ex: 'afundoRotacao', rep: 5, lados: true }, { ex: 'pombo', seg: 45, lados: true }, { ex: 'posterior', seg: 40, lados: true },
      { ex: 'noventaAtivo', rep: 6 }, { ex: 'cocoras', seg: 45, series: 2 }, { ex: 'ponteQuadril', rep: 12 }, { ex: 'relaxamento', seg: 60 },
    ],
  },
  {
    nivel: 3, nome: 'Intermediário', minutos: 25, descricao: 'Mobilidade ativa: controlar a amplitude, não só alongar.',
    itens: [
      { ex: 'gatoVaca', rep: 10 }, { ex: 'ombroCars', rep: 4, lados: true }, { ex: 'quadrilCars', rep: 4, lados: true },
      { ex: 'faixa', rep: 12 }, { ex: 'peitoral', seg: 45, lados: true }, { ex: 'cossack', rep: 6, lados: true },
      { ex: 'sapo', seg: 60 }, { ex: 'pombo', seg: 60, lados: true }, { ex: 'noventaAtivo', rep: 8 },
      { ex: 'ponteRotacao', rep: 6, lados: true }, { ex: 'cocoras', seg: 60, series: 2 }, { ex: 'relaxamento', seg: 60 },
    ],
  },
  {
    nivel: 4, nome: 'Avançado', minutos: 30, descricao: 'Amplitudes maiores e movimentos do jiu-jitsu: rolamentos de ombro e inversões.',
    itens: [
      { ex: 'gatoVaca', rep: 10 }, { ex: 'ombroCars', rep: 5, lados: true }, { ex: 'quadrilCars', rep: 5, lados: true },
      { ex: 'afundoRotacao', rep: 6, lados: true }, { ex: 'cossack', rep: 8, lados: true }, { ex: 'sapoBalanco', rep: 10 },
      { ex: 'pombo', seg: 75, lados: true }, { ex: 'noventaAtivo', rep: 10 }, { ex: 'ponteRotacao', rep: 8, lados: true },
      { ex: 'ponteCostas', rep: 5 }, { ex: 'granby', rep: 4, lados: true }, { ex: 'inversao', rep: 4, lados: true },
      { ex: 'relaxamento', seg: 90 },
    ],
  },
];

/** Regra de progressão: depois de 4 sessões no nível, com as 2 últimas sem "difícil", sugere subir. */
export const SESSOES_PARA_SUBIR = 4;

export function doseTexto(item) {
  const base = item.seg ? `${item.seg} s` : `${item.rep} repetições`;
  const series = item.series ? `${item.series} × ` : '';
  return `${series}${base}${item.lados ? ' de cada lado' : ''}`;
}

/** Duração estimada em segundos (para o timer dos itens por repetição, ~4 s por repetição). */
export function duracaoItem(item) {
  const uma = item.seg ?? item.rep * 4;
  return uma * (item.series ?? 1) * (item.lados ? 2 : 1);
}
