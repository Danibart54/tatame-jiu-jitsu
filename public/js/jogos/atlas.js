// Atlas das posições: a pose de cada posição do mapa, com os contatos que a seguram e o trabalho de cada um.
// Uma pose serve aos dois lados da posição: do outro lado, as cores trocam (você é sempre o azul).
import { trocar } from './boneco.js';

let pedido = null;
/** Baixa uma vez só; se falhar, a próxima tela tenta de novo. */
export const carregarAtlas = () => (pedido ??= fetch('data/atlas.json').then((r) => { if (!r.ok) throw Error(r.status); return r.json(); }).catch((e) => { pedido = null; throw e; }));

const outroLado = (ponto) => ponto.replace(/^(voce|parceiro)/, (p) => (p === 'voce' ? 'parceiro' : 'voce'));

/** A posição vista por quem está nela: { pose, camera, resumo, papeis, contatos }. */
export function posicaoNoAtlas(atlas, id) {
  const onde = atlas?.posicoes[id];
  if (!onde) return null;
  const { pose, camera, resumo, papeis, contatos } = atlas.poses[onde.pose];
  if (!onde.trocar) return { chave: onde.pose, pose, camera, resumo, papeis, contatos };
  const outra = structuredClone(pose);
  trocar(outra);
  return { chave: onde.pose, pose: outra, camera, resumo, papeis: { voce: papeis.parceiro, parceiro: papeis.voce }, contatos: contatos.map(({ ponto, texto }) => ({ ponto: outroLado(ponto), texto })) };
}

const PARTES = { cabeca: 'cabeça', peito: 'peito', quadril: 'quadril', ombro: 'ombro', mao: 'mão', cotovelo: 'cotovelo', joelho: 'joelho', canela: 'canela', pe: 'pé' };
/** "voce.mao_e" → "Sua mão"; "parceiro.quadril" → "Quadril dele". */
export function nomeContato(ponto) {
  const [quem, resto] = ponto.split('.'), chave = resto.split('_')[0], nome = PARTES[chave] ?? 'corpo';
  return quem === 'voce' ? `${['cabeca', 'mao', 'canela'].includes(chave) ? 'Sua' : 'Seu'} ${nome}` : `${nome[0].toUpperCase()}${nome.slice(1)} dele`;
}
