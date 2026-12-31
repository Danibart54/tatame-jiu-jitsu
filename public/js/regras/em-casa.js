// Aula em casa: 15 minutos de movimentos sem parceiro, escolhidos pelo que deu trabalho nos rolas. Treino livre: não conta para nada.
import { diferencaDias, somarDias } from '../nucleo/datas.js';

/** Movimentos do bloco 1 que se fazem sozinho. `chao`: pede tatame ou colchonete. */
export const SOLOS = [
  { id: 'F03', serve: ['Montada', '100 kg', 'Norte-sul'] }, { id: 'F05', serve: ['Montada', '100 kg'] }, { id: 'F04', serve: ['Guarda aberta', 'Em pé', 'Meia-guarda'] }, { id: 'F06', serve: ['Guarda aberta', 'Meia-guarda'] },
  { id: 'F14', serve: ['Guarda fechada', 'Guarda aberta', '100 kg'] }, { id: 'F07', serve: ['Em pé'] }, { id: 'F13', serve: ['Em pé', 'Tartaruga'], chao: true },
  { id: 'F10', serve: ['Em pé'], chao: true }, { id: 'F11', serve: ['Em pé'], chao: true }, { id: 'F01', serve: ['Tartaruga', 'Costas'], chao: true }, { id: 'F02', serve: ['Tartaruga'], chao: true },
];
export const QUANTOS = 5, FAZ = 80, PARA = 15;

/** { itens: [{ id, motivo }], dor } — cinco movimentos: os que ajudam no que você marcou primeiro, e o resto em rodízio por dia. */
export function montarAula(estado, data, { colchonete = true } = {}) {
  const desde = somarDias(data, -29), treinos = (estado.treinos ?? []).filter((t) => t.data >= desde && t.data <= data), onde = new Map();
  for (const t of treinos) { for (const p of t.rolas?.dificuldades ?? []) onde.set(p, (onde.get(p) ?? 0) + 1); for (const x of t.placar?.sofri ?? []) if (x.posicao) onde.set(x.posicao, (onde.get(x.posicao) ?? 0) + 1); }
  const giro = diferencaDias('2026-01-01', data), livres = SOLOS.filter((s) => colchonete || !s.chao);
  const pontos = (s) => s.serve.reduce((n, p) => n + (onde.get(p) ?? 0), 0), vez = (s) => (livres.indexOf(s) - giro % livres.length + livres.length) % livres.length;
  const itens = [...livres].sort((a, b) => pontos(b) - pontos(a) || vez(a) - vez(b)).slice(0, QUANTOS).map((s) => { const p = s.serve.filter((x) => onde.has(x)).sort((a, b) => onde.get(b) - onde.get(a))[0]; return { id: s.id, motivo: p ? `Ajuda em ${p}, onde você teve trabalho` : 'Base para tudo' }; });
  const dor = estado.alem?.dias?.[data]?.dor === 2 || treinos.some((t) => t.dor === 'sim' && diferencaDias(t.data, data) <= 3);
  return { itens, dor };
}
/** As fases do relógio. `item` diz qual boneco mostrar (−1 no aquecimento). */
export function fasesDaAula(itens, nome, dica) {
  const fases = [{ nome: 'Prepare-se', seg: 10, tipo: 'preparo', dica: 'Tire o que possa machucar de perto.', item: -1 }, { nome: 'Aquecer', seg: 60, tipo: 'faz', dica: 'Pescoço, ombros, quadril e joelhos em círculos lentos.', item: -1 }, { nome: 'Aquecer', seg: 60, tipo: 'faz', dica: 'Marche no lugar e agache devagar, sem forçar.', item: -1 }];
  for (let v = 1; v <= 2; v++) itens.forEach((x, i) => {
    fases.push({ nome: 'Descanse', seg: PARA, tipo: 'descanso', dica: `Agora: ${nome(x.id)}`, item: i }, { nome: nome(x.id), seg: v === 1 ? FAZ : FAZ / 2, tipo: 'faz', dica: dica(x.id, v), volta: v === 1 ? 'Devagar e certo' : 'Agora no ritmo', item: i });
  });
  return fases;
}
