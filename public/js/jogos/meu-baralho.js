// O baralho do aluno: cartas liberadas pelo quiz e as que ele escolheu.
import { serveNoFoco } from '../nucleo/dados.js';
import * as E from '../nucleo/estado.js';
import * as B from './baralho.js';

const NOMES_TIPO = { proteger: 'Proteger', sair: 'Sair', controlar: 'Controlar', derrubar: 'Derrubar', inverter: 'Raspar', finalizar: 'Finalizar', passar: 'Passar' };
export const tipoCarta = (t) => NOMES_TIPO[t.objetivo_tipo] ?? '';

function cartasLiberadas() {
  const { progresso, config } = E.obter(), vencidas = E.revisoesPendentes();
  return B.liberadas(progresso, (t) => serveNoFoco(t, config.foco)).map((t) => B.carta(t.id, progresso, vencidas));
}

/** O baralho escolhido, só com cartas ainda liberadas. Sem escolha (ou com poucas), o app monta. */
export function baralhoAtual() {
  const livres = cartasLiberadas();
  const daqui = (ids) => ids.map((id) => livres.find((c) => c.id === id)).filter(Boolean).slice(0, B.TAMANHO);
  const escolhidas = daqui(E.obter().jogos.baralho.ids);
  const automatico = escolhidas.length < B.MINIMO;
  return { livres, automatico, cartas: automatico ? daqui(B.montarSozinho(livres)) : escolhidas };
}
