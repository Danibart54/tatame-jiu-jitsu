// O que dá para fazer com o que tem em casa. Usa as mesmas refeições do cardápio; nada de receita inventada.
import type { Grupo, Perfil, RefeicaoId } from '../tipos.ts';
import { alimento } from './alimentos.ts';
import { refeicoesPara } from './cardapio.ts';
import { temNele, type Modelo } from './refeicoes.ts';

/** O que aparece para marcar, por parte da cozinha. Sal, alho, óleo e molho de tomate contam como sempre à mão. */
export const DESPENSA: [string, string[]][] = [
  ['Geladeira', ['u41', 't461', 't463', 't469', 'u10', 't468', 'u2', 'u23', 't448', 'u6', 't447', 't584']],
  ['Carnes e peixes', ['t410', 't408', 't413', 't326', 't377', 't432', 'u32', 'u14', 't318', 't417', 't420', 't425']],
  ['Armário', ['t3', 't1', 'u8', 'u61', 't533', 'r6', 't7', 'u16', 'r76', 'u7', 't588', 'u4']],
  ['Pães', ['t53', 't52', 'u62', 'u19']], ['Feijões', ['t561', 't567', 't577', 'u13']],
  ['Raízes', ['t88', 't91', 't129']],
  ['Verduras e legumes', ['t78', 't152', 't157', 't142', 't110', 't100', 't109', 't72', 't64', 't116']],
  ['Frutas', ['t182', 't222', 't226', 't214', 't239', 't164', 'u30']],
];
const SEMPRE = new Set(['t260', 't272', 't159']);
/** Comidas que são a mesma coisa em casa: quem tem ovo tem mexido, frito e cozido. */
const IGUAIS: string[][] = [['u41', 't490', 't488'], ['t410', 't408'], ['t88', 'u31'], ['t91', 'u87', 'u33'], ['u2', 'u1', 'u3'], ['t448', 't449'], ['u6', 'u5'], ['t182', 't179'], ['t226', 't225'], ['t52', 'u63', 't48', 'u45']];
/** Preparos que dependem de mais de uma coisa. */
const PEDE: Record<string, string[]> = { r7: ['u41', 'r6'], r19: ['u41', 't182', 't7'], r18: ['t326', 'u41', 'u2'], t538: ['t410', 't447'], t537: ['t377', 't447'] };

/** O que a pessoa marcou, mais o que é a mesma coisa e o que nunca falta. */
export const tudoQueTenho = (tenho: string[]) => new Set([...tenho, ...IGUAIS.filter((g) => g.some((id) => tenho.includes(id))).flat(), ...SEMPRE]);
/** Vale para a lista de compras: ali só conta o que a pessoa marcou. */
export const marqueiEmCasa = (tenho: string[]) => { const t = tudoQueTenho(tenho); for (const id of SEMPRE) t.delete(id); return t; };
export interface Ideia { modelo: Modelo; refeicao: RefeicaoId; escolhas: [Grupo, string][]; falta: string | null }
export function ideiasDeCasa(tenho: string[], refeicao: RefeicaoId, perfil: Pick<Perfil, 'evitar'>): Ideia[] {
  const tem = tudoQueTenho(tenho), da = (id: string) => (PEDE[id] ? PEDE[id].every((x) => tem.has(x)) : tem.has(id));
  const semCarne = perfil.evitar.some((x) => x === 'carne' || x === 'animal'), pode = (id: string) => !!alimento(id) && !perfil.evitar.includes(id) && !temNele(id).some((x) => perfil.evitar.includes(x));
  return refeicoesPara(refeicao, perfil.evitar).flatMap((modelo): Ideia[] => {
    const escolhas: [Grupo, string][] = [], faltam: string[] = []; let proprios = 0;
    for (const p of modelo.partes) {
      const id = p.ids.find((x) => pode(x) && da(x));
      if (id) { escolhas.push([p.grupo, id]); if (!SEMPRE.has(id)) proprios++; } else if (p.faixa[1] > 0 && !(p.grupo === 'extra' && !semCarne)) { const x = p.ids.find(pode)!; faltam.push(...(PEDE[x]?.filter((y) => !tem.has(y)) ?? [x]).map((y) => alimento(y)!.n)); }
    }
    // Uma coisa faltando ainda é ideia: dá para passar no mercado.
    return proprios >= 2 && faltam.length <= 1 ? [{ modelo, refeicao, escolhas, falta: faltam[0] ?? null }] : [];
  }).sort((a, b) => Number(!!a.falta) - Number(!!b.falta) || b.escolhas.length - a.escolhas.length);
}
