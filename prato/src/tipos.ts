// Os tipos que atravessam o app. O nome é o mesmo que se usa nas telas.

/** Data como "AAAA-MM-DD", no fuso de quem usa. */
export type Dia = string;
export type Sexo = 'h' | 'm';
export type Objetivo = 'perder' | 'manter' | 'ganhar';
export type Ritmo = 'leve' | 'normal' | 'firme';
export type Rotina = 'sentado' | 'misto' | 'ativo';
export type TipoDia = 'treino' | 'descanso';
export type RefeicaoId = 'cafe' | 'lanche1' | 'almoco' | 'lanche2' | 'jantar' | 'ceia';

export interface Nutrientes { kcal: number; p: number; c: number; g: number; fibra: number }
/** Por 100 g: kcal, proteína, carboidrato, gordura e fibra. */
export type Por100 = [number, number, number, number, number];

export interface Alimento { sodio?:number; id: string; n: string; g: Por100; a?: string[]; t?: string; cat?: string; m?: Record<string, number>; d?: number; meu?: boolean; codigo?: string }
/** Uma quantidade de um alimento, já com a conta feita. */
export interface Porcao extends Nutrientes { alimentoId: string; nome: string; gramas: number }

export interface Editado { editadoEm: string; excluido?: undefined }
export interface Apagado { excluido: true; editadoEm: string }
export type Guardado<T> = (T & Editado) | Apagado;

export interface Comida extends Porcao { estimada?: boolean; data: Dia; refeicao: RefeicaoId; origem: string }
export interface Medida { data: Dia; peso?: number; cintura?: number; pescoco?: number; quadril?: number; gordura?: number; metodo?: string }
export interface AlimentoMeu extends Nutrientes { preparo?: { ingredientes: Porcao[]; rendimento: number; porcoes: number }; nome: string; porcao: number; codigo: string; fonte: string }
export type Atividade = 'caminhada' | 'corrida' | 'bicicleta' | 'ergometrica' | 'eliptico' | 'remo' | 'escada' | 'corda' | 'natacao' | 'outro';
export type NivelCardio = 'leve' | 'moderado' | 'forte';
/** `kcal`: o que gastou além do repouso, com o peso daquele dia. */
export interface Cardio { data: Dia; atividade: Atividade; nivel: NivelCardio; minutos: number; kcal: number }
export type PontoRevisto = 'fome' | 'muita' | 'enjoei' | 'trabalho' | 'caro' | 'refeicoes' | 'energia' | 'parado' | 'rapido';
/** O que incomodou no plano, o que a pessoa escreveu e o que ela aceitou mudar. */
export interface Revisao { data: Dia; pontos: PontoRevisto[]; texto: string; mudancas: string[] }
export interface Pronta { nome: string; itens: Porcao[] }
export interface Perfil {
  sexo: Sexo | ''; nascimento: Dia; altura: number; objetivo: Objetivo | ''; ritmo: Ritmo; rotina: Rotina; treinosSemana: number; minutosTreino: number; metaPeso: number;
  condicoes: string[]; evitar: string[]; refeicoesDia: 3 | 4 | 5; gastoMedido: number; metaCardio: number;
  /** Como o cardápio é montado: `volume`, `poucas` e `conta` (regras/rever.ts); `variacao` troca o conjunto de comidas. */
  jeito: string[]; variacao: number;
  /** Dias de treino, de 0 (segunda) a 6 (domingo), e a hora da aula, `HH:MM`. Vazios: o app espalha os treinos. */
  diasTreino: number[]; horaTreino: string;
  /** Só os dias com hora diferente da comum: `{ '5': '10:00' }`. */
  horasDia: Record<string, string>;
  /** Propostas do cardápio que a pessoa mandou deixar como está (regras/aprender.ts). */
  dispensadas: string[]; editadoEm: string;
}
export interface Colecoes { temporada: import("./regras/registros.ts").Registro; metas: Metas & { gasto?:number; fibra: number; agua: number; cardio: number; peso: number; tipo: TipoDia; objetivo: Objetivo }; comidas: Comida; medidas: Medida; agua: { ml: number }; alimentos: AlimentoMeu; prontas: Pronta; dias: { tipo: TipoDia | '' }; cardios: Cardio; revisoes: Revisao; compras: { marcados: string[] } }
export type Colecao = keyof Colecoes;
export type Estado = { versao: number; perfil: Perfil; cardapio: { trocas: Record<string, string>; editadoEm: string }; atualizadoEm: string } & { [C in Colecao]: Record<string, Guardado<Colecoes[C]>> };
/** Item de uma coleção com o id junto. */
export type ComId<T> = T & Editado & { id: string };

export interface Metas { kcal: number; p: number; c: number; g: number }
export interface Gasto { repouso: number; semTreino: number; treino: number; media: number }
export interface Plano {
  impedido?: undefined; objetivo: Objetivo; media: Metas; treino: Metas; descanso: Metas; fibra: number; agua: Record<TipoDia, number>; gasto: number; estimado: Gasto; medido: boolean;
  magra: number | null; gordura: number | null; faltaFita: boolean; mudanca: number; porSemana: number; piso: number; pisoTreino: number; pisoDescanso: number; avisos: string[]; carboPorKg: Record<TipoDia, number>;
}
export interface Impedido { impedido: string[] }

export interface Ponto { data: Dia; valor: number }
export interface Serie { metodo: string; pontos: Ponto[] }
export interface Pesagem { data: Dia; peso: number }
export interface RitmoPeso { semana: number; pesagens: number; dias: number }
export interface GastoReal { inicio?:Dia; fim?:Dia; aviso?:string; kcal?: number; comeu?: number; ritmo?: number; dias?: number; falta?: { dias: number; pesagens: number } }

export interface Melhora { forca: number; id: string; titulo: string; motivo: string; acao: string; href?: string; usarGasto?: number }
export interface ItemCardapio extends Porcao { chave: string; grupo: Grupo; /** O que cabe no lugar dele nesta refeição. */ opcoes: string[] }
/** Uma refeição inteira: o prato, o que vai nele e como fazer. */
export interface RefeicaoCardapio { id: RefeicaoId; modelo: string; nome: string; como: string; itens: ItemCardapio[]; treino?: 'antes' | 'depois' }
export type Grupo = 'prato' | 'extra' | 'manha' | 'tarde' | 'carbo' | 'pao' | 'feijao' | 'legume' | 'folha' | 'fruta' | 'gordura' | 'lanchinho' | 'queijo' | 'bebida' | 'whey' | 'cereal' | 'molho';
export interface DiaCardapio { refeicoes: RefeicaoCardapio[]; total: Nutrientes; falta: { kcal: number; p: number } }
export interface DiaSemana extends DiaCardapio { id: string; nome: string; treino: boolean }
export interface Sugestao { refeicao: RefeicaoId; nome: string; itens: Porcao[] }

/** O que o chat (ou a foto) entendeu de um alimento. Sem `alimento`, não está na tabela. */
export interface NaoAchei { texto: string; alimento: null; opcoes: Alimento[]; quantidade: number | null; medida: string | null }
export interface Entendido extends Porcao { texto: string; alimento: Alimento; opcoes: Alimento[]; estimada?: boolean; duvida?: boolean; quantidade?: number | null; medida?: string | null }
export type Lido = NaoAchei | Entendido;
export type Mensagem =
  | { tipo: 'rever'; aviso: string } | { tipo: 'varios'; partes: string[] }
  | { tipo: 'nada' | 'desfazer' | 'ajuda' | 'resumo' } | { tipo: 'peso'; kg: number } | { tipo: 'agua'; ml: number } | { tipo: 'cardio'; atividade: Atividade; nivel: NivelCardio; minutos: number } | { tipo: 'sugestao'; refeicao: RefeicaoId } | { tipo: 'pergunta'; texto: string }
  | { tipo: 'comida'; refeicao: RefeicaoId; itens: Lido[] };
