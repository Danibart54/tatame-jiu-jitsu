import { hoje } from '@tatame/nucleo/datas.js';

/** O formulário e o modo de aula só baixam quando alguém os abre. */
export const abrirTreino = (data = hoje(), existente: any = null, aoSalvar?: (data?: string) => void, opcoes?: { tecnicaId?: string }) =>
  import('./registrar').then((m) => m.abrirRegistro(data, existente, aoSalvar, opcoes));
export const abrirModoTatame = (t: any) => import('./na-aula').then((m) => m.abrirNaAula(t));
