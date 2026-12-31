// As telas do app e a aba de cada uma. A interface, os testes e os medidores leem daqui: tela nova entra sozinha em todos.
export const ABAS = ['hoje', 'estudar', 'jogar', 'calendario', 'progresso'];

export const ROTAS = {
  hoje: 'hoje', planejamento: 'hoje', mobilidade: 'hoje', pretreino: 'hoje', semana: 'hoje', alem: 'hoje',
  estudar: 'estudar', trilha: 'estudar', tecnica: 'estudar', analise: 'estudar', professor: 'estudar', guias: 'estudar', guia: 'estudar',
  arvore: 'estudar', laboratorio: 'estudar', simulado: 'estudar', folha: 'estudar', ciclo: 'estudar', emcasa: 'estudar', caderno: 'estudar', lutas: 'estudar', posicoes: 'estudar', posicao: 'estudar', filme: 'estudar',
  jogar: 'jogar', luta: 'jogar', baralho: 'jogar', cadeia: 'jogar', domino: 'jogar', principio: 'jogar', simulador: 'jogar', conserta: 'jogar',
  sombra: 'jogar', contato: 'jogar', antes: 'jogar', peso: 'jogar', roleta: 'jogar', filmar: 'jogar', sinta: 'jogar',
  calendario: 'calendario', progresso: 'progresso',
};

/** Assuntos de Além do tatame: cada um é uma tela (#/alem/<id>). */
export const ALEM = ['corpo', 'respirar', 'forca', 'habito', 'mente', 'lutas', 'cultura', 'nomes', 'rounds'];

/** "#/tecnica/S01#movimento" → { rota: 'tecnica', param: 'S01', ancora: 'movimento' }. Endereço desconhecido abre Hoje. */
export function lerRota(hash) {
  const [caminho, ancora = ''] = String(hash).replace(/^#\/?/, '').split('#');
  const [rota, param] = (caminho || 'hoje').split('/');
  return { rota: Object.hasOwn(ROTAS, rota) ? rota : 'hoje', param, ancora };
}
