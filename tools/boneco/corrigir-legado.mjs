// As seis sequências originais vêm do editor. Busca local limitada: primeiro
// o polo de dobra, depois pequenos ajustes nos extremos. Não desloca o tronco.
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {invasoes} from './compor.mjs';
import {esqueleto} from '../../public/js/jogos/boneco.js';
const distancia=(a,b)=>Math.hypot(...a.map((v,k)=>v-b[k]));
const conflitos=p=>[...invasoes(p,12)].filter(([,d])=>Math.round(d)>16);
export function corrigirLegado(original) {
  let pose=structuredClone(original);
  const e=esqueleto(original);
  const custo=p=>{
    const novo=esqueleto(p);
    let valor=0;
    for (const [i,m] of novo.membros.entries()) {
      const d=distancia(m.pontos[2],e.membros[i].pontos[2]);
      const j=distancia(m.pontos[1],e.membros[i].pontos[1]);
      if (d>14 || j>25 || m.pontos[2][1]<Math.min(13,e.membros[i].pontos[2][1])-0.1) return Infinity;
      valor+=0.04*d*d+0.01*j*j;
    }
    for (const d of invasoes(p,12).values()) valor+=Math.max(0,d-15)**2*10+d*0.03;
    return valor;
  };
  let nota=custo(pose);
  for(let volta=0;volta<7;volta++) {
    const ids=new Set(conflitos(pose).flatMap(([nome])=>nome.split(' × ')));
    if(!ids.size) break;
    let melhor=pose;
    for (const id of ids) {
      const [quem,membro]=id.split('.');
      if(membro==='tronco') continue;
      for(const i of [3,4,0,1,2]) for(const delta of [-12,-6,-3,3,6,12]) {
        const teste=structuredClone(pose),a=teste[quem].angulos[membro];
        a[i]=+(a[i]+delta).toFixed(6);
        if(i===2 && (a[i]<25 || a[i]>(membro.startsWith('braco')?129:178))) continue;
        if(i!==2 && Math.abs(a[i])>(i===1||i===4?90:180)) continue;
        const n=custo(teste);
        if(n<nota) { nota=n; melhor=teste; }
      }
    }
    if(melhor===pose) break;
    pose=melhor;
  }
  // Quando a raiz da perna entra no tronco, a dobra sozinha não resolve.
  // Desliza a base do parceiro no plano, sem elevar os apoios.
  if (conflitos(pose).length) {
    let melhor=pose;
    for(let x=-10;x<=10;x++) for(let z=-10;z<=10;z++) {
      if(Math.hypot(x,z)>10) continue;
      const teste=structuredClone(original);
      for(const [p,lado] of [['voce',-1],['parceiro',1]]) {
        teste[p].quadril[0]+=lado*x;
        teste[p].quadril[2]+=lado*z;
      }
      if(conflitos(teste).length) continue;
      const n=custo(teste);
      if(n<nota) {nota=n;melhor=teste;}
    }
    pose=melhor;
  }
  return conflitos(pose).length ? original : pose;
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  const arquivo=new URL('../../data/boneco/acervo.json',import.meta.url);
  const banco=JSON.parse(readFileSync(arquivo));
  const ids=new Set(banco.sequencias.flatMap(s=>[...s.quadros,...s.erro.quadros].map(q=>q.pose)));
  for(const id of ids) {
    const p=banco.poses[id];
    if(!conflitos(p).length) continue;
    banco.poses[id]=corrigirLegado(p);
    console.log(id,banco.poses[id]===p?'mantido':'ajustado');
  }
  if(process.argv.includes('--aplicar')) writeFileSync(arquivo,JSON.stringify(banco,null,2)+'\n');
}
