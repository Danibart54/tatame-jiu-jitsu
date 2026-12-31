import { lazy, type ComponentType } from 'react';
import Hoje from './hoje';

export type Props = { param?: string; ancora: string; chave: string };
const uma = (m: Promise<Record<string, any>>, nome: string) => m.then((x) => ({ default: x[nome] as ComponentType<Props> }));

/** Cada tela é um arquivo que só baixa quando alguém a abre. As rotas e as abas estão em public/js/nucleo/rotas.js. */
export const TELAS: Record<string, ComponentType<any>> = {
  hoje: Hoje,
  planejamento: lazy(() => import('./planejamento')),
  filme: lazy(() => import('./filme')),
  mobilidade: lazy(() => import('./mobilidade')),
  professor: lazy(() => import('./professor')),
  analise: lazy(() => import('./analise')),
  arvore: lazy(() => import('./arvore')),
  laboratorio: lazy(() => import('./laboratorio')),
  simulador: lazy(() => import('./simulador')),
  cadeia: lazy(() => import('./cadeia')),
  jogar: lazy(() => import('./jogar')),
  luta: lazy(() => import('./luta')),
  principio: lazy(() => import('./principio')),
  conserta: lazy(() => import('./conserta')),
  pretreino: lazy(() => import('./pretreino')),
  semana: lazy(() => import('./semana')),
  sinta: lazy(() => import('./sinta')),
  filmar: lazy(() => import('./filmar')),
  domino: lazy(() => import('./domino')),
  roleta: lazy(() => import('./roleta')),
  caderno: lazy(() => import('./caderno')),
  alem: lazy(() => import('./alem')),
  simulado: lazy(() => import('./simulado')),
  folha: lazy(() => import('./folha')),
  lutas: lazy(() => import('./lutas')),
  posicoes: lazy(() => import('./posicoes')),
  calendario: lazy(() => import('./calendario')),
  progresso: lazy(() => import('./progresso')),
  estudar: lazy(() => import('./estudar')),
  trilha: lazy(() => import('./trilha')),
  tecnica: lazy(() => import('./tecnica')),
  guias: lazy(() => import('./guias')),
  guia: lazy(() => uma(import('./guias'), 'Guia')),
  baralho: lazy(() => uma(import('./jogar'), 'Baralho')),
  posicao: lazy(() => uma(import('./posicoes'), 'Posicao')),
  sombra: lazy(() => uma(import('./leitura'), 'TelaSombra')),
  contato: lazy(() => uma(import('./leitura'), 'TelaContato')),
  antes: lazy(() => uma(import('./leitura'), 'TelaAntes')),
  peso: lazy(() => uma(import('./leitura'), 'TelaPeso')),
};
