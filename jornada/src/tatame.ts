import { somarDias } from '../../public/js/nucleo/datas.js';
import { finalizacoesSofridas } from '../../public/js/regras/rolas.js';
import { calcularDNA } from '../../public/js/regras/dna.js';
// O Tatame visto da Jornada: os mesmos módulos que o site usa, com tipos só do que o painel precisa.
// Nada é recalculado aqui: sequência, meta e foco são as regras do Tatame, e gravar passa pelas funções dele.
import * as T from '../../public/js/nucleo/estado.js';
import * as S from '../../public/js/nucleo/sincronizacao.js';
import { criarArmazenamento, lerLocal, registrarErro } from '../../public/js/nucleo/armazenamento.js';
import { base, carregarBase, nomeBloco } from '../../public/js/nucleo/dados.js';
import { paraChave } from '../../public/js/nucleo/datas.js';
import { focoDoDia } from '../../public/js/regras/foco.js';
import { exameAtivo } from '../../public/js/regras/exame.js';
import type { Dia } from '../../prato/src/tipos.ts';

export interface Treino { id: string; data: Dia; duracaoMin?: number; intensidade?: string; dor?: string; tipos?: string[] }
export interface Corpo { sono?: number; energia?: number; dor?: number }
export interface Foco { id: string; tipo: string; motivo: string; acao: string; nome: string }
export interface Semana { treinos: number; estudos: number; mobilidade: number; metaTreinos: number; metaEstudos: number; metaMobilidade: number; cumprida: boolean; pausa: string | null }
export interface SemanaSerie { seg: Dia; treinos: number; horas: number; dominadas: number; acerto: number | null }
interface EstadoTatame { progresso:Record<string,{dominada?:boolean;dominadaEm?:Dia}>; treinos: Treino[]; analises: { data: Dia; tecnicaId: string; acertos:number; total:number; revisao?:boolean; treino?:boolean }[]; pesos: { data: Dia; kg: number }[]; alem: { dias: Record<Dia, Corpo> }; config: { exame?: unknown } }

const estado = () => T.obter() as unknown as EstadoTatame;
export const mudouFora = () => lerLocal('tatame.progresso.v1')?.atualizadoEm !== T.obter().atualizadoEm;
export const treinos = () => estado().treinos;
export const treinosDoDia = (d: Dia) => treinos().filter((t) => t.data === d);
export const pesos = () => estado().pesos;
export const corpoDoDia = (d: Dia): Corpo => estado().alem.dias[d] ?? {};
export const analisesDoDia = (d: Dia) => new Set(estado().analises.filter((a) => a.data === d).map((a) => a.tecnicaId)).size;
export const contou = (d: Dia): boolean => T.diaCumprido(d);
export const sequencia = () => T.sequenciaDias() as { atual: number; recorde: number; hojeFeito: boolean };
export const meta = () => ({ feitas: T.analisesFeitasNoDia() as number, total: T.metaAnalisesDoDia() as number });
export const semana = (seg: Dia) => T.resumoSemana(seg) as Semana;
export const series = (n: number) => T.seriesSemanais(n) as SemanaSerie[];
export const prontidao = () => T.prontidaoExame() as { acerto: number; perguntas: number; estudadas: number; feitas: number; total: number; pronto: boolean; faltam: unknown[]; obrigatorias: unknown[] };
export const exame = () => exameAtivo(T.obter()) as { data: Dia } | null;
export function foco(d: Dia): Foco | null {
  try {
    const f = focoDoDia(T.obter(), base.tecnicas, d) as Omit<Foco, 'nome'> | null, t = f && (base.porId as Map<string, { nome: string }>).get(f.id);
    return f && t ? { ...f, nome: t.nome } : null;
  } catch (e) { registrarErro(e, 'jornada: foco'); return null; }
}

export const responderCorpo = (d: Dia, c: Corpo) => T.marcarDiaAlem(d, c);
/** O mesmo treino que o formulário do Tatame grava, só com o essencial. Os detalhes ficam para lá. */
export const salvarTreino = (t: { data: Dia; tipos: string[]; duracaoMin: string; intensidade: string; dor: string; kimono: string }) => T.salvarTreino({ tecnicaIds: [], dorLocal: '', funcionou: '', funcionouRola: '', naoFuncionou: '', naoFuncionouIds: [], duvidas: '', ...t }) as Treino;
export const apagarTreino = (id: string) => T.excluirTreino(id);

export const conta = () => S.usuarioAtual() as { uid: string; nome: string | null; email: string | null } | null;
export const situacao = () => S.textoSituacao() as string;
export const entrar = () => S.entrar() as Promise<void>;
export const sair = () => S.sair() as Promise<void>;

/** Abre na mesma ordem do Tatame: registros, base, ids unidos e anos encerrados. */
export async function abrir(aoMudar: () => void) {
  T.iniciar(S.comSincronizacao(criarArmazenamento()));
  await carregarBase('/');
  T.aplicarRedirecionamentos(base.redirecionados);
  try { T.fecharAnosEncerrados(); } catch (e) { registrarErro(e, 'jornada: fechar anos'); }
  T.aoSalvar(aoMudar);
  T.aoMudarDeFora(aoMudar);
  S.aoMudarSituacao(aoMudar);
}
export const sincronizar = () => S.iniciarSincronizacao();

export function placarDasDatas(datas:string[]) {
  const em=new Set(datas);
  const sessoes=treinos().filter(t=>em.has(t.data) && 'placar' in t && t.placar);
  const placar=T.finalizacoes(sessoes);
  return {n:sessoes.length,fez:placar.eu.total,sofreu:placar.sofri.total};
}

export function desempenho(inicio:Dia,fim:Dia){
  const ficha=(id:string)=>(base.porId as Map<string,{nome:string;bloco:number}>).get(id);
  const sessoes=treinos().filter(t=>t.data>=inicio && t.data<=fim);
  const placar=T.finalizacoes(sessoes) as Record<'eu'|'sofri',{total:number;golpes:[string,number][];posicoes:[string,number][]}>;
  const destacar=(lado:typeof placar.eu)=>{
    const golpe=lado.golpes.find(([id])=>ficha(id));
    return {total:lado.total, principal:golpe?{nome:ficha(golpe[0])!.nome,n:golpe[1]}:null,posicao:lado.posicoes[0]};
  };
  const grupos=new Map<string,{nome:string;acertos:number;total:number}>();
  let total=0,acertos=0,revisadas=0,retidas=0;
  for(const a of estado().analises){
    if(a.data<inicio || a.data>fim || !a.total) continue;
    total+=a.total; acertos+=a.acertos;
    if(a.revisao){revisadas+=a.total;retidas+=a.acertos;}
    const nome=nomeBloco(ficha(a.tecnicaId)?.bloco ?? -1)||'Outras técnicas';
    const g=grupos.get(nome)??{nome,acertos:0,total:0};
    g.acertos+=a.acertos; g.total+=a.total; grupos.set(nome,g);
  }
  return {fez:destacar(placar.eu),sofreu:destacar(placar.sofri),placares:sessoes.filter(t=>'placar' in t && t.placar).length,
    total,acertos,revisadas,retidas,grupos:[...grupos.values()].sort((a,b)=>a.acertos/a.total-b.acertos/b.total)};
}

export function novosDominios(inicio:Dia,fim:Dia){
  return Object.values(estado().progresso).filter(p=>p.dominada && p.dominadaEm && p.dominadaEm>=inicio && p.dominadaEm<=fim).length;
}
/** As obrigatórias do exame, com o que já passou no quiz. */
export const feita = (id: string) => T.feita(id) as boolean;
export const obrigatorias = () => (T.prontidaoExame().obrigatorias as { id: string; nome: string }[]).map((t) => ({ id: t.id, nome: t.nome, feita: T.feita(t.id) as boolean }));
export const dominadasEm = (): Dia[] => Object.values(estado().progresso).flatMap((p) => (p.dominada && p.dominadaEm ? [p.dominadaEm] : []));
/** O quiz do ano, esteja ele aberto ou já no arquivo anual. */
export function quizDoAno(ano: string) {
  const arquivado = (T.obter() as { analisesArquivadas?: { anos?: Record<string, { dias?: Record<string, [string, number, number]> }> } }).analisesArquivadas?.anos?.[ano]?.dias ?? {}, r = { acertos: 0, perguntas: 0, dias: Object.keys(arquivado) };
  for (const [, ac, q] of Object.values(arquivado)) { r.acertos += ac; r.perguntas += q; }
  for (const a of estado().analises) if (a.data.startsWith(ano)) { r.acertos += a.acertos; r.perguntas += a.total; r.dias.push(a.data); }
  return r;
}
export function golpesDoAno(ano: string): [string, number][] {
  const p = T.finalizacoes(treinos().filter((t) => t.data.startsWith(ano))) as { eu: { golpes: [string, number][] } };
  return p.eu.golpes.flatMap(([id, n]): [string, number][] => { const t = (base.porId as Map<string, { nome: string }>).get(id); return t ? [[t.nome, n]] : []; });
}
/** Cópia de segurança: as mesmas funções do backup do Tatame. */
export const exportar = () => T.exportar() as string;
export const importar = (texto: string) => T.importar(texto);
export const conferirCopia = (texto: string) => { T.lerBackup(texto); };
/** Traz da nuvem o detalhe dos anos arquivados; devolve os que não vieram. */
export const trazerAnos = () => S.baixarArquivos() as Promise<string[]>;
export const diaDe = (iso: string): Dia => paraChave(new Date(iso));

export function dna(data:Dia) {
  const desde = somarDias(data,-89);
  const sessoes = treinos().filter(t=>t.data>=desde && t.data<=data);
  const perdas = sessoes.map(t=>({placar:{sofri:finalizacoesSofridas(t)}}));
  const {sofri} = T.finalizacoes(perdas) as {sofri:{golpes:[string,number][]}};
  const [id,n] = sofri.golpes.find(([id])=>base.porId.has(id)) ?? [];
  const defesa = id ? {nome:base.porId.get(id).nome,n} : null;
  const radar = calcularDNA(T.obter(),base.tecnicas,data) as unknown as {
  perfil: { nome:string; sessoes:number };
  eixos: { nome:string; pratica:number|null; relatos:number; teoria:number|null; perguntas:number }[];
};
  return {...radar,defesa};
}
