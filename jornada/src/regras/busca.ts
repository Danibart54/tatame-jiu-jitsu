// Busca única: técnicas e guias do Tatame, comidas do Prato e as telas dos três apps, em grupos.
// Junta o que cada app já sabe procurar. Não aprende nem guarda o que a pessoa escreveu.
import { TELAS_NA_BUSCA } from '../../../app/src/casca/mapa.ts';
import type { Alimento, Dia } from '../../../prato/src/tipos.ts';

export type App = 'tatame' | 'prato' | 'jornada';
export interface Link { app: App; href: string; nome: string; meta: string }
export interface Comida { alimento: Alimento; ultima: Dia | null; vezes: number }
export interface Achados { telas: Link[]; tecnicas: Link[]; comidas: Comida[]; nada: boolean }
interface Ficha { id: string; nome: string; posicao_partida: string }
export interface Fontes {
  tecnicas: (q: string, max: number) => Ficha[]; guias: (q: string) => { id: string; nome: string }[];
  comidas: (q: string, max: number) => { alimento: Alimento; certeza: number }[]; diario: { data: Dia; alimentoId: string }[];
  feita: (id: string) => boolean;
}

const t = (app: App, href: string, nome: string, meta: string): Link => ({ app, href, nome, meta });
export const TELAS: Link[] = [
  t('jornada', '#/evolucao', 'Evolução', 'Treino, comida e corpo juntos'), t('jornada', '#/semana', 'Semana fechada', 'O resumo de segunda a domingo'), t('jornada', '#/relatorio', 'Relatório do mês', 'Para mandar ao nutricionista ou professor'),
  t('jornada', '#/exame', 'Semana do exame', 'O que fazer nos últimos 7 dias'), t('jornada', '#/ese', 'E se?', 'Simule outro ritmo ou mais treinos'), t('jornada', '#/ano', 'Seu ano', 'Tudo somado'), t('jornada', '#/copia', 'Cópia de segurança', 'Backup dos três em um arquivo'),
  t('prato', '/prato/#/hoje', 'Comida de hoje', 'Diário, água e o que falta comer'), t('prato', '/prato/#/plano', 'Cardápio da semana', 'Plano, lista de compras, marmita e cozinha'), t('prato', '/prato/#/conversa', 'Anotar comida', 'Escreva ou fale o que comeu'),
  t('prato', '/prato/#/corpo', 'Corpo', 'Peso e medidas'), t('prato', '/prato/#/checkin', 'Check-in', 'Peso, fita e fotos a cada 14 dias'), t('prato', '/prato/#/perfil', 'Perfil da dieta', 'Objetivo, altura, rotina e restrições'), t('prato', '/prato/#/fontes', 'Fontes da nutrição', 'De onde vêm as contas'),
  t('tatame', '/#/hoje', 'Hoje no Tatame', 'Foco do dia, quiz e missões'), t('tatame', '/#/estudar', 'Estudar', 'Técnicas e trilhas'), t('tatame', '/#/jogar', 'Jogar', 'Jogos com suas técnicas'), t('tatame', '/#/calendario', 'Calendário de treinos', 'Registrar e rever treinos'), t('tatame', '/#/folha', 'Folha do exame', 'O roteiro em uma lista'), t('tatame', '/#/ciclo', 'Ciclo de duas semanas', 'Um tema por vez'),
  ...TELAS_NA_BUSCA.map((x) => t('tatame', `/${x.href}`, x.nome, x.meta)),
];
/** Sem nada escrito: atalhos para o que não está nas abas. */
export const ATALHOS = ['/prato/#/plano', '/#/folha', '/#/caderno', '#/relatorio', '/prato/#/checkin', '#/copia'].map((h) => TELAS.find((x) => x.href === h)!);
const limpo = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/ +/g, ' ').trim();
/** Todas as palavras precisam começar alguma palavra do nome ou da descrição. Nome vem antes. */
function telasDe(q: string): Link[] {
  const ps = limpo(q).split(' ').filter((p) => p.length > 1);
  if (!ps.length) return [];
  const bate = (texto: string) => { const l = limpo(texto).split(' '); return ps.every((p) => l.some((x) => x.startsWith(p))); };
  return TELAS.filter((x) => bate(`${x.nome} ${x.meta}`)).sort((a, b) => Number(bate(b.nome)) - Number(bate(a.nome))).slice(0, 5);
}
export const MAXIMO = 8;
export function procurar(texto: string, f: Fontes): Achados {
  const q = texto.trim().slice(0, 200);
  if (limpo(q).length < 2) return { telas: [], tecnicas: [], comidas: [], nada: false };
  const telas = telasDe(q);
  const tecnicas = [...f.tecnicas(q, MAXIMO).map((x) => t('tatame', `/#/tecnica/${x.id}`, x.nome, `${x.posicao_partida}${f.feita(x.id) ? ' · feita' : ''}`)), ...f.guias(q).slice(0, 3).map((x) => t('tatame', `/#/guia/${x.id}`, x.nome, 'Guia de estudo'))].slice(0, MAXIMO);
  const comidas = f.comidas(q, 6).filter((x) => x.certeza >= 0.45).map(({ alimento }) => { const dias = f.diario.filter((c) => c.alimentoId === alimento.id).map((c) => c.data).sort(); return { alimento, ultima: dias.at(-1) ?? null, vezes: dias.length }; });
  return { telas, tecnicas, comidas, nada: !telas.length && !tecnicas.length && !comidas.length };
}
