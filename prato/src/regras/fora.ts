// Comer fora: o que pedir em cada lugar, com porção comum e quanto dela cabe hoje. Porção de restaurante é sempre estimativa.
import type { Porcao } from '../tipos.ts';
import { alimento, item } from './alimentos.ts';
import { temNele } from './refeicoes.ts';

type Pedido = { nome: string; itens: [id: string, gramas: number][] };
export const LUGARES: { id: string; nome: string; dica: string; pedidos: Pedido[] }[] = [
  { id: 'quilo', nome: 'Por quilo', dica: 'Metade do prato de salada e legumes, uma carne grelhada do tamanho da mão e o resto de arroz com feijão. Molho por cima só se fizer falta.', pedidos: [
    { nome: 'Arroz, feijão, frango e salada', itens: [['t3', 125], ['t561', 130], ['t410', 120], ['r35', 100], ['t100', 60]] }, { nome: 'Carne grelhada, batata e salada', itens: [['t377', 120], ['t94', 100], ['r35', 100], ['t109', 60]] },
    { nome: 'Peixe, arroz e legumes', itens: [['t308', 120], ['t3', 125], ['t546', 100], ['r35', 100]] }, { nome: 'Ovo, arroz, feijão e salada', itens: [['t490', 100], ['t3', 125], ['t561', 130], ['r35', 100]] }, { nome: 'Grão-de-bico, arroz e legumes', itens: [['u13', 140], ['t3', 125], ['t546', 100], ['r35', 100]] }] },
  { id: 'churrasco', nome: 'Churrasco', dica: 'Comece pela salada e pelo vinagrete. Fraldinha, maminha e frango têm menos gordura que costela e linguiça.', pedidos: [
    { nome: 'Fraldinha, arroz, vinagrete e salada', itens: [['u73', 180], ['t3', 100], ['r34', 40], ['r35', 100]] }, { nome: 'Frango e coração, farofa e salada', itens: [['t413', 130], ['t395', 48], ['t131', 30], ['r35', 100]] },
    { nome: 'Picanha, arroz, farofa e vinagrete', itens: [['t381', 150], ['t3', 100], ['t131', 30], ['r34', 40]] }, { nome: 'Linguiça de frango no pão com vinagrete', itens: [['t420', 60], ['t53', 50], ['r34', 40]] }] },
  { id: 'lanche', nome: 'Padaria ou lanchonete', dica: 'Pão com ovo ou queijo quente sustenta mais que salgado frito, por parecido em calorias.', pedidos: [
    { nome: 'Pão na chapa com 2 ovos e café', itens: [['r8', 56], ['t490', 100], ['t471', 50]] }, { nome: 'Misto quente e suco de laranja', itens: [['r9', 109], ['t215', 240]] }, { nome: 'Sanduíche de frango e fruta', itens: [['u49', 200], ['t182', 75]] },
    { nome: 'Vitamina de banana e pão de queijo', itens: [['r38', 280], ['t140', 40]] }, { nome: 'Uma coxinha e suco', itens: [['t386', 100], ['t215', 240]] }, { nome: 'Salada de frutas', itens: [['r37', 250]] }] },
  { id: 'hamburguer', nome: 'Hamburgueria', dica: 'Um hambúrguer simples cabe na maioria dos dias. O que pesa é a batata grande com refrigerante.', pedidos: [
    { nome: 'X-salada', itens: [['r12', 190]] }, { nome: 'X-salada e batata pequena', itens: [['r12', 190], ['t93', 80]] }, { nome: 'Hambúrguer duplo', itens: [['u112', 215]] }, { nome: 'X-tudo', itens: [['r15', 290]] }, { nome: 'Salada caesar com frango', itens: [['r36', 178]] }] },
  { id: 'pizza', nome: 'Pizzaria', dica: 'Decida as fatias antes da primeira. Salada antes ajuda a parar nelas.', pedidos: [
    { nome: '2 fatias de queijo e salada', itens: [['u27', 214], ['r35', 100]] }, { nome: '2 fatias de frango com requeijão', itens: [['r57', 260]] }, { nome: '3 fatias de queijo', itens: [['u27', 321]] }, { nome: '3 fatias de calabresa', itens: [['u35', 333]] }] },
  { id: 'japones', nome: 'Japonês', dica: 'Sashimi e temaki enchem com proteína. No rodízio, frituras e cream cheese são o que mais soma.', pedidos: [
    { nome: '10 fatias de sashimi e 4 sushis', itens: [['u77', 150], ['r62', 100]] }, { nome: 'Um temaki de salmão', itens: [['r63', 188]] }, { nome: '8 sushis de salmão', itens: [['r62', 200]] }, { nome: 'Poke de salmão', itens: [['r65', 370]] }] },
  { id: 'italiano', nome: 'Massas', dica: 'Molho de tomate ou bolonhesa em vez de molho branco, e uma proteína junto.', pedidos: [
    { nome: 'Macarrão à bolonhesa', itens: [['t542', 330]] }, { nome: 'Macarrão ao sugo com frango', itens: [['r31', 250], ['t410', 120]] }, { nome: 'Lasanha à bolonhesa e salada', itens: [['u38', 250], ['r35', 100]] }, { nome: 'Macarrão ao molho branco', itens: [['r32', 270]] }] },
];
export interface Opcao { nome: string; itens: Porcao[]; kcal: number; p: number; /** cabe: até 10% acima do que sobra para a refeição. */ cabe: boolean }
/** Os pedidos do lugar, do que mais combina com o que falta para o que menos combina. */
export function pedirEm(id: string, falta: { kcal: number; p: number }, evitar: string[]): Opcao[] {
  const l = LUGARES.find((x) => x.id === id);
  return (l?.pedidos ?? []).filter((x) => x.itens.every(([i]) => alimento(i) && !evitar.includes(i) && !temFora(i).some((t) => evitar.includes(t)))).map(({ nome, itens }) => {
    const li = itens.map(([i, g]) => item(alimento(i)!, g)), kcal = Math.round(li.reduce((s, i) => s + i.kcal, 0)), p = Math.round(li.reduce((s, i) => s + i.p, 0));
    return { nome, itens: li, kcal, p, cabe: kcal <= falta.kcal * 1.1 };
  }).sort((a, b) => Number(b.cabe) - Number(a.cabe) || (a.cabe ? b.p - a.p : a.kcal - b.kcal));
}
// Pratos prontos que não estão no cardápio também precisam dizer o que levam.
const B = 'carne animal', TEM: Record<string, string> = {
  r8: 'gluten lactose animal', r9: `${B} porco gluten lactose`, u49: `${B} gluten`, r38: 'lactose animal', t140: 'lactose ovo animal', t386: `${B} gluten`, r12: `${B} carnevermelha gluten lactose`, u112: `${B} carnevermelha gluten lactose`, r15: `${B} carnevermelha porco gluten lactose ovo`, r36: `${B} lactose ovo gluten`,
  u27: 'gluten lactose animal', r57: `${B} gluten lactose`, u35: `${B} porco gluten lactose`, u77: `${B} peixe`, r62: `${B} peixe`, r63: `${B} peixe`, r65: `${B} peixe`, t542: `${B} carnevermelha gluten`, r31: 'gluten', u38: `${B} carnevermelha gluten lactose`, r32: 'gluten lactose animal', t308: `${B} peixe`, t381: `${B} carnevermelha`, t395: B,
};
export const temFora = (id: string) => (TEM[id] ? TEM[id].split(' ') : temNele(id));
