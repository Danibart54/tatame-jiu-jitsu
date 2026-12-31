// Palavras do jiu-jitsu que aparecem nas perguntas e quem começa não tem como adivinhar. A “pegada de kimura” se chamava “figura 4” até 31/12/2026.
// O texto diz só como a coisa é, nunca para que serve: a explicação não pode entregar a resposta. Fontes em decisions/2026-12-30.md.
import { base, tecnica } from '../nucleo/dados.js';

/** `foto`: quadro do boneco conferido que mostra o termo de perto. `ficha`: o termo é uma técnica do acervo. `pos`: é uma posição do mapa. */
export const TERMOS = [
  { id: 'pegada-kimura', nome: 'Pegada de kimura', padrao: /pegada de kimura/i, foto: { tecnica: 'G04', quadro: 2, foco: ['', 'v.antebraco_e', -20, 45, false, ['voce.braco_e', 'voce.braco_d', 'parceiro.braco_e']] },
    texto: 'Uma mão segura o punho dele; o outro braço passa pelo braço dele e segura o seu próprio punho. No pé é igual: a primeira mão segura o pé em vez do punho.' },
  { id: 'underhook', nome: 'Underhook', padrao: /underhooks?/i, foto: { tecnica: 'R17', quadro: 0, foco: ['', 'v.antebraco_e', 60, 30, false, ['voce.braco_e']] }, texto: 'Braço por baixo: o seu braço entra por baixo da axila dele, com a mão nas costas ou no ombro.' },
  { id: 'overhook', nome: 'Overhook (whizzer)', padrao: /overhooks?|whizzer/i, texto: 'Braço por cima: o seu braço passa por cima do braço dele e o abraça.' },
  { id: 'crossface', nome: 'Crossface', padrao: /crossface/i, texto: 'Quem está por cima passa o braço por trás da cabeça e encosta o ombro no rosto do outro, que fica virado para o lado.' },
  { id: 'ganchos', nome: 'Ganchos', padrao: /\bganchos?\b/i, foto: { tecnica: 'C05', quadro: 2, foco: ['', 'v.canela_e', 20, 18, false, ['voce.perna_e', 'voce.perna_d']] }, texto: 'O pé encaixado como um gancho na perna do outro, quase sempre por dentro da coxa.' },
  { id: 'over-under', nome: 'Over-under', padrao: /over-?under/i, texto: 'Um braço por cima e o outro por baixo dos braços ou das pernas dele.' },
  { id: 'moldura', nome: 'Moldura (frame)', padrao: /molduras?|\bframes?\b/i, ficha: 'F12', foto: { tecnica: 'F12', quadro: 2 } },
  { id: 'cinto', nome: 'Cinto de segurança', padrao: /cinto de segurança|seat ?belt/i, ficha: 'C05' },
  { id: 'sprawl', nome: 'Sprawl', padrao: /sprawl/i, ficha: 'F13' },
  { id: 'toreando', nome: 'Toreando', padrao: /toreando/i, ficha: 'P03' },
  { id: 'arm-drag', nome: 'Arm drag', padrao: /arm drag/i, ficha: 'NE05' },
  { id: 'snap-down', nome: 'Snap down', padrao: /snap ?down/i, ficha: 'NE03' },
  { id: 'berimbolo', nome: 'Berimbolo', padrao: /berimbolo/i, ficha: 'RA01' },
  { id: 'body-lock', nome: 'Body lock', padrao: /body lock/i, ficha: 'NE12' },
  { id: 'double-leg', nome: 'Double leg (baiana)', padrao: /double leg|\bbaiana\b/i, ficha: 'Q06' },
  { id: 'single-leg', nome: 'Single leg', padrao: /single[- ]leg(?![- ]x)/i, ficha: 'Q07' },
  ...[['Reverse De La Riva', /reverse de la riva/i, 'reverse-de-la-riva-por-baixo'], ['De La Riva', /(?<!reverse )de la riva/i, 'de-la-riva-por-baixo'], ['Single-leg X', /single[- ]leg[- ]x/i, 'single-leg-x-por-baixo'], ['Guarda X', /guarda x|x-guard/i, 'guarda-x-por-baixo'], ['K-guard', /k-?guard/i, 'k-guard-por-baixo'],
    ['Guarda laço', /guarda laço|\blasso\b/i, 'guarda-laco-por-baixo'], ['Worm guard', /worm guard/i, 'worm-guard-por-baixo'], ['Guarda borboleta', /borboleta/i, 'guarda-borboleta-por-baixo'], ['Lockdown', /lockdown/i, 'lockdown-por-baixo'], ['Meia guarda profunda', /meia[- ]guarda profunda/i, 'meia-guarda-profunda-por-baixo'],
    ['Headquarters', /headquarters|\bHQ\b/, 'headquarters-por-cima'], ['Leg drag', /leg drag/i, 'leg-drag-por-cima'], ['Ashi garami', /ashi/i, 'ashi-garami-atacando'], ['Saddle', /saddle/i, 'saddle-atacando'], ['50/50', /50\/50|cinquenta/i, '50-50'], ['Truck', /\btruck\b/i, 'truck-por-cima'], ['Crab ride', /crab ride/i, 'crab-ride-por-cima'],
    ['Kesa-gatame', /kesa/i, 'kesa-gatame-por-cima'], ['Crucifixo', /crucifixo/i, 'crucifixo-por-cima'], ['Norte-sul', /norte-sul/i, 'norte-sul-por-cima']].map(([nome, padrao, pos]) => ({ id: pos, nome, padrao, pos })),
];
/** A pergunta é justamente o que o termo é: a explicação só aparece depois da resposta. */
export const SO_DEPOIS = { 'CA05-Q7': ['pegada-kimura'] };
const familia = (pos = '') => pos.replace(/-(?:por-baixo|por-cima|atacando|defendendo)$/, '');

/** Termos do enunciado primeiro, depois os das alternativas. Fora o que a tela já mostra: a própria técnica e a posição da cena. */
export function termosDaPergunta(p, { t, pos, respondida = false } = {}) {
  const alternativas = (p.alternativas ?? []).join(' \n '), escondidos = respondida ? [] : SO_DEPOIS[p.id] ?? [];
  const serve = (x) => !escondidos.includes(x.id) && !(x.ficha && (x.ficha === t?.id || !tecnica(x.ficha))) && !(x.pos && familia(x.pos) === familia(pos)) && !(t && x.ficha && x.padrao.test(t.nome));
  const achar = (texto) => TERMOS.filter((x) => x.padrao.test(texto) && serve(x));
  return [...new Set([...achar(p.enunciado ?? ''), ...achar(alternativas)])].slice(0, 3)
    .map((x) => ({ ...x, texto: x.texto ?? (x.ficha ? `${tecnica(x.ficha).objetivo}.`.replace(/\.+$/, '.') : base.posicoes?.find((y) => y.id === x.pos)?.nome ?? '') }));
}

const MANDA_VER = /^Observe o vídeo \d+ em \d+(?::\d+)+\.\s*/;
/** "Observe o vídeo 2 em 1:27" só ajuda com o vídeo na tela: devolve o texto sem a ordem e o trecho para tocar. */
export function vistaDaPergunta(p) {
  const pede = MANDA_VER.test(p.enunciado ?? '') || (p.tipo === 'momento_video' && p.youtube_id), certo = p.revisoes_video?.find((v) => v.youtube_id === p.youtube_id);
  return { texto: (p.enunciado ?? '').replace(MANDA_VER, ''), trecho: pede && p.youtube_id ? certo ?? { youtube_id: p.youtube_id, inicio_seg: p.timestamp_seg ?? 0 } : null };
}
