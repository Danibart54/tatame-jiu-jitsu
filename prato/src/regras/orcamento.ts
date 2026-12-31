export type Precos = Record<string, string>;
export interface ItemCusto {
  nome: string;
  gramas: number;
}
export function custoSemanal(itens: ItemCusto[], precos: Precos, casa: Set<string>) {
  let semana = 0,
    comprar = 0,
    contados = 0;
  for (const { nome, gramas } of itens) {
    const chave = 'item:' + nome;
    const texto = precos[chave];
    if (typeof texto !== 'string' || !/^\d{1,6}([.,]\d{1,2})?$/.test(texto.trim())) continue;
    const preco = Number(texto.replace(',', '.'));
    if (!(preco > 0 && gramas > 0)) continue;
    const custo = preco * (nome === 'Ovos' ? Math.ceil(gramas / 50) / 12 : gramas / 1000);
    semana += custo;
    if (!casa.has(nome)) comprar += custo;
    contados++;
  }
  return { contados, semana, comprar, dia: semana / 7, mes: (semana * 30) / 7 };
}
export function avaliarRitmo(meta: number, ritmo: number | null, dias: number, naMeta: number) {
  if (ritmo == null || dias < 10 || Math.abs(meta) < 0.05) return 'insuficiente';
  if (meta < 0 && ritmo < meta - 0.2) return 'rapido';
  if (naMeta / dias < 0.7) return 'rotina';
  if (Math.abs(ritmo) < 0.05) return 'parado';
  if (Math.abs(ritmo - meta) <= 0.2) return 'acompanhar';
  return 'rever';
}

export function codigoValido(codigo: string) {
  if (!/^(?:\d{8}|\d{12,14})$/.test(codigo) || /^0+$/.test(codigo)) return false;
  return [...codigo].reverse().reduce((s, d, i) => s + Number(d) * (i % 2 ? 3 : 1), 0) % 10 === 0;
}

// Uma sugestão usa a refeição pronta, sem somar calorias ao cardápio.
export function refeicoesDaAula(
  hora: string,
  refeicoes: { nome: string; treino?: string; itens: { kcal: number; p: number }[] }[],
) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) return [];
  return refeicoes
    .filter((x) => x.treino === 'antes' || x.treino === 'depois')
    .map((x) => ({
      nome: x.nome,
      turno: x.treino,
      hora,
      kcal: x.itens.reduce((s, i) => s + i.kcal, 0),
      p: x.itens.reduce((s, i) => s + i.p, 0),
    }));
}
export function auditarAjuste(
  estado: ReturnType<typeof avaliarRitmo>,
  objetivo: string,
  impedido: boolean,
  pendente: boolean,
) {
  if (impedido || pendente || objetivo === 'manter') return null;
  if (estado === 'rapido' && objetivo === 'perder') return 'rapido';
  if (estado === 'parado') return 'parado';
  return null;
}
export function compararRevisao(antes: number[], depois: number[]) {
  if (antes.length < 5 || depois.length < 5) return null;
  const media = (l: number[]) => l.filter((x) => Math.abs(x - 1) <= 0.100001).length / l.length;
  return { antes: media(antes), depois: media(depois) };
}
