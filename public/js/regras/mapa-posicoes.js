// Seu jogo em um mapa: o placar dos treinos por lugar do rola. Só lê; não conta para nada.
import { posicaoDoTexto, tecnica, tecnicasPartindo } from '../nucleo/dados.js';
import { somarDias } from '../nucleo/datas.js';
import { finalizacoesSofridas } from './rolas.js';

/** `temas`: o ciclo para trabalhar quando você manda dali e quando é onde você trava. */
export const LUGARES = [
  { id: 'em-pe', nome: 'Em pé', onde: 'em pé', temas: ['quedas', 'defesa'] }, { id: 'guarda', nome: 'Sua guarda', onde: 'na sua guarda', temas: ['raspagem', 'guarda'] }, { id: 'passando', nome: 'Na guarda dele', onde: 'na guarda dele', temas: ['passagem', 'passagem'] },
  { id: 'lado', nome: '100 kg e laterais', onde: 'no 100 kg e nas laterais', temas: ['controle', 'saidas'] }, { id: 'montada', nome: 'Montada', onde: 'na montada', temas: ['controle', 'saidas'] }, { id: 'costas', nome: 'Costas', onde: 'nas costas', temas: ['costas', 'saidas'] },
  { id: 'quatro', nome: '4 apoios e gravata', onde: 'nos 4 apoios e na gravata', temas: ['costas', 'defesa'] }, { id: 'pernas', nome: 'Pernas', onde: 'nas pernas', temas: ['pernas', 'pernas'] },
];
const POR_NOME = { 'Guarda fechada': 'guarda', 'Guarda aberta': 'guarda', 'Meia-guarda': 'guarda', '100 kg': 'lado', Montada: 'montada', Costas: 'costas', 'Norte-sul': 'lado', Tartaruga: 'quatro', 'Em pé': 'em-pe', 'Emaranhamento de pernas': 'pernas' };
/** O lugar de uma posição do catálogo, visto por quem está nela. */
export function lugarDe(p) {
  if (!p || p.especial) return null;
  if (/^em-pe/.test(p.id)) return 'em-pe';
  if (/ashi|saddle|50-50|single-leg-x/.test(p.id)) return 'pernas';
  if (/4-apoios|gravata/.test(p.id)) return 'quatro';
  if (/montada/.test(p.id)) return 'montada';
  if (/costas|truck|crab|triangulo-de-corpo/.test(p.id) || p.faixa_mapa === 'costas') return 'costas';
  return { guarda: 'guarda', passagem: 'passando', controle: 'lado' }[p.faixa_mapa] ?? null;
}
const TROCA = { guarda: 'passando', passando: 'guarda' };
const FIXO = { queda: ['em-pe', 'em-pe'], raspagem: ['guarda', 'passando'], passagem: ['passando', 'guarda'], montada: ['montada', 'montada'], costas: ['costas', 'costas'] };
/** Onde você estava quando o lance aconteceu. Golpe sofrido sai da posição dele, e você estava do outro lado. */
function ondeFoi(x, lado) {
  if (FIXO[x.resultado]) return FIXO[x.resultado][lado === 'eu' ? 0 : 1];
  const l = lugarDe(posicaoDoTexto(tecnica(x.tecnicaId)?.posicao_partida)) ?? POR_NOME[x.posicao] ?? null;
  return lado === 'eu' ? l : TROCA[l] ?? l;
}

export const MINIMO = 5;
export function mapaDoRola(estado, data, dias = 90) {
  const desde = dias ? somarDias(data, 1 - dias) : '', treinos = (estado.treinos ?? []).filter((t) => t.data >= desde && t.data <= data), l = new Map(LUGARES.map((x) => [x.id, { ...x, deu: 0, levou: 0, travou: 0, seus: new Map(), dele: new Map() }]));
  let total = 0, semLugar = 0;
  const somar = (m, id) => id && tecnica(id) && m.set(tecnica(id).id, (m.get(tecnica(id).id) ?? 0) + 1);
  for (const t of treinos) {
    for (const x of t.placar?.eu ?? []) { const o = l.get(ondeFoi(x, 'eu')); if (!o) { semLugar++; continue; } o.deu++; total++; somar(o.seus, x.tecnicaId); }
    for (const x of [...(t.placar?.sofri ?? []).filter((y) => y.resultado !== 'finalizacao'), ...finalizacoesSofridas(t)]) { const o = l.get(ondeFoi(x, 'sofri')); if (!o) { semLugar++; continue; } o.levou++; total++; somar(o.dele, x.tecnicaId); }
    for (const p of t.rolas?.dificuldades ?? []) { const o = l.get(POR_NOME[p]); if (o) { o.travou++; total++; } }
  }
  const lugares = [...l.values()].map((o) => {
    const contra = o.levou + o.travou, situacao = !o.deu && !contra ? 'vazio' : o.deu >= 3 && o.deu >= 2 * contra ? 'forte' : contra >= 3 && contra >= 2 * o.deu ? 'trava' : 'disputa', ordem = (m) => [...m].sort((a, b) => b[1] - a[1]).slice(0, 3);
    return { ...o, contra, situacao, seus: ordem(o.seus), dele: ordem(o.dele), tema: o.temas[situacao === 'trava' ? 1 : 0] };
  });
  const maior = (s, k) => lugares.filter((x) => x.situacao === s).sort((a, b) => b[k] - a[k])[0] ?? null;
  return { lugares, treinos: treinos.length, total, semLugar, pouco: total < MINIMO, forte: maior('forte', 'deu'), trava: maior('trava', 'contra') };
}
/** Três fichas para estudar dali: as que faltam passar no quiz, das mais simples às mais difíceis. */
export function estudarDaqui(estado, posicoes, lugar, situacao) {
  const quer = situacao === 'trava' ? ['sair', 'proteger'] : null, l = posicoes.filter((p) => lugarDe(p) === lugar).flatMap((p) => tecnicasPartindo(p.id));
  return [...new Map(l.map((t) => [t.id, t])).values()].filter((t) => !estado.progresso?.[t.id]?.aprovacoes && !estado.progresso?.[t.id]?.dominada)
    .sort((a, b) => Number(!!quer && !quer.includes(a.objetivo_tipo)) - Number(!!quer && !quer.includes(b.objetivo_tipo)) || Number(!!b.obrigatoria) - Number(!!a.obrigatoria) || a.bloco - b.bloco || a.nivel - b.nivel).slice(0, 3);
}

// Compare sessões com registro em vez de inferir uma taxa de defesa sem
// saber quantas vezes o adversário tentou. Vários lances contam uma vez por treino.
export function evolucaoLugar(estado, data, dias, id) {
  if (![30, 90].includes(dias) || !LUGARES.some(l => l.id === id)) return null;
  function janela(fim) {
    const inicio = somarDias(fim, 1 - dias);
    let treinos = 0, ataques = 0, sofridos = 0, defesas = 0;
    for (const t of estado.treinos ?? []) {
      if (!t.data || t.data < inicio || t.data > fim) continue;
      treinos++;
      if (t.placar?.eu?.some(x => ondeFoi(x, 'eu') === id)) ataques++;
      const contra = [...(t.placar?.sofri ?? []).filter(x => x.resultado !== 'finalizacao'), ...finalizacoesSofridas(t)];
      if (contra.some(x => ondeFoi(x, 'sofri') === id)) sofridos++;
      if (t.rolas?.detalhes?.some(r => r.eventos?.some(e => {
        if (e.tipo !== 'defesa') return false;
        const ficha = tecnica(e.tecnicaId);
        if (!ficha) return false;
        const lado = ['sair','proteger'].includes(ficha.objetivo_tipo) ? 'eu' : 'sofri';
        return ondeFoi(e, lado) === id;
      }))) defesas++;
    }
    return { treinos, ataques, sofridos, defesas };
  }
  const atual = janela(data), anterior = janela(somarDias(data,-dias));
  return { atual, anterior, comparavel: Math.min(atual.treinos, anterior.treinos) >= MINIMO };
}
