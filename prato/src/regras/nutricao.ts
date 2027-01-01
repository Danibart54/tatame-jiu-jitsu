import type { Alimento, AlimentoMeu, Nutrientes, Porcao } from '../tipos.ts';
import { alimento, calcular, item } from './alimentos.ts';
import { temNele } from './refeicoes.ts';

const campos = ['kcal','p','c','g','fibra'] as const;
// Não arredondar cada ingrediente antes de somar a receita.
export function ingrediente(a:Alimento,gramas:number):Porcao {
  const [kcal,p,c,g,fibra]=a.g.map(v=>v*gramas/100);
  return {nome:a.n,alimentoId:a.id,gramas,kcal,p,c,g,fibra};
}
export function receita(nome: string, ingredientes: Porcao[], rendimento: number, porcoes: number): AlimentoMeu | null {
  if (!nome.trim() || !ingredientes.length || ingredientes.length > 30 ||
      !(rendimento > 0 && rendimento <= 50000) || !Number.isInteger(porcoes) || porcoes < 1 ||
      porcoes > 100 || rendimento / porcoes < 1 || rendimento / porcoes > 3000) return null;
  if (ingredientes.some(i => !(i.gramas > 0 && i.gramas <= 5000) ||
      campos.some(k => !Number.isFinite(i[k]) || i[k] < 0))) return null;
  const por100 = (k: keyof Nutrientes) => ingredientes.reduce((s,i)=>s+i[k],0)*100/rendimento;
  if (por100('kcal') > 910 || por100('p')+por100('c')+por100('g') > 102) return null;
  return { nome:nome.trim(), porcao:rendimento/porcoes, fonte:'Receita', codigo:'',
    kcal:por100('kcal'), p:por100('p'), c:por100('c'), g:por100('g'), fibra:por100('fibra'),
    preparo:{ingredientes,rendimento,porcoes} };
}

export function equivalente(kcal:number, a:Alimento) {
  if (!(a.g[0] > 0 && kcal > 0)) return null;
  const g = Math.round(kcal*100/a.g[0]);
  return g >= 1 && g <= 5000 ? item(a,g) : null;
}
const familias = [
  ['t3','t1','t5','u59','t91','t88','t129','u8','u61','u69'],
  ['t561','t567','t563','t577','u13'],
  ['t410','t408','t377','t326','t432','t488','t584'],
  ['t182','t179','t226','t225','t214']
];
export function alternativas(i:Porcao, evitar:string[]) {
  const grupo = familias.find(ids=>ids.includes(i.alimentoId)) ?? [];
  return grupo.flatMap(id=>{
    const a=alimento(id);
    if (!a || id===i.alimentoId || evitar.includes(id) || temNele(id).some(x=>evitar.includes(x))) return [];
    const troca=equivalente(i.kcal,a);
    return troca && !auditar(a).length && Math.abs(troca.kcal-i.kcal)<=Math.max(2,i.kcal*0.05) && troca.gramas <= 600 ? [troca] : [];
  }).sort((a,b)=>distanciaNutricional(i,a)-distanciaNutricional(i,b));
}

// A conta 4/4/9 é uma triagem. Fibras, polióis e arredondamento podem explicar diferenças.
export const DIVERGENCIA = 'Calorias e macronutrientes divergem. Confira o rótulo ou a fonte.';
export function auditar(a:Alimento) {
  const alertas:string[]=[];
  const [k,p,c,g,f]=a.g, macros=4*(p+c)+9*g;
  if (a.g.length !== 5 || a.g.some(v=>!Number.isFinite(v)||v<0) || k>910 || p+c+g>103 || f>100)
    alertas.push('Confira se os nutrientes foram convertidos para 100 g.');
  if (!['u24','u28','r67','t472','t474'].includes(a.id) && Math.abs(k-macros)>Math.max(25,0.2*k+2*f))
    alertas.push(DIVERGENCIA);
  if ([a.d ?? 100,...Object.values(a.m ?? {})].some(v=>!Number.isFinite(v)||v<=0||v>5000))
    alertas.push('Medida caseira ou tamanho da porção inválido.');
  return alertas;
}
export function conferirItem(i:Porcao) {
  const a=alimento(i.alimentoId);
  if (!a) return 'Sem referência atual para conferir o item.';
  const atual=calcular(a,i.gramas);
  if (!(i.gramas>0) || campos.some(k=>Math.abs(atual[k]-i[k])>(k==='kcal'?1:0.2)))
    return 'O registro difere da tabela atual. Verifique a porção e possíveis mudanças na receita.';
  return auditar(a)[0];
}

// Compara a energia de cada macro para não dar o mesmo peso a um grama de gordura e de proteína.
export function distanciaNutricional(a: Nutrientes,b: Nutrientes) {
  return Math.abs(a.kcal-b.kcal)+4*Math.abs(a.p-b.p)+4*Math.abs(a.c-b.c)+9*Math.abs(a.g-b.g);
}
export function revisarTabela(lista:Alimento[]) {
  return lista.flatMap(a=>{
    const avisos=auditar(a);
    return avisos.length ? [{id:a.id,nome:a.n,avisos}] : [];
  });
}
