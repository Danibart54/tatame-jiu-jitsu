// Estimativa didática da posição da massa. Sem medir forças ou pressão.
import { esqueleto, interpolar, colocar } from './boneco.js';

const entre = (a,b,t) => a.map((v,i)=>v+(b[i]-v)*t);
const distancia = (a,b) => Math.hypot(...a.map((v,i)=>v-b[i]));
export function equilibrio(pose) {
  const e=esqueleto(pose), c=e.azul;
  // Frações arredondadas: tronco 50%, cabeça 8%, cada braço 5%, cada perna 16%.
  const pesos=[[entre(c.quadril,c.ombro,0.48),0.50],[c.cabeca,0.08]];
  const apoios=[];
  function contato(p,r,nome) {
    if (p[1]<=r+7) apoios.push({p,nome});
  }
  contato(c.quadril,25,'quadril');
  contato(c.ombro,27,'ombros');
  for(const m of e.membros.filter(x=>x.azul)) {
    const [a,b,f]=m.pontos;
    pesos.push([entre(a,b,0.45),m.braco?0.03:0.10],[entre(b,f,0.45),m.braco?0.02:0.06]);
    contato(b,m.braco?13:16,m.braco?'cotovelo':'joelho');
    contato(f,11,m.braco?'mão':'pé');
  }
  const centro=[0,1,2].map(i=>pesos.reduce((s,[p,peso])=>s+p[i]*peso,0));
  return {centro,apoios};
}

// Os apoios de um par de quadros fixos são os mesmos em toda a transição.
function fixos(a,b) {
  const x=esqueleto(a), y=esqueleto(b), pontos=[];
  for (const [i,m] of x.membros.entries()) {
    const inicio=m.pontos[2], fim=y.membros[i].pontos[2];
    if (Math.max(inicio[1],fim[1])<=18 && distancia(inicio,fim)<=10) {
      const [quem,parte]=m.id.split('.');
      pontos.push({i,quem,parte,inicio,fim});
    }
  }
  return pontos;
}

// Mantém extremidades plantadas quando permanecem no mesmo lugar nos dois quadros.
// A junta continua resolvida com os mesmos comprimentos de osso do modelo.
export function transicao(a,b,t,memoria) {
  const p=interpolar(a,b,t,memoria);
  if (t<=0 || t>=1) return p;
  const cache = memoria?.apoios;
  const pontos = cache && cache.a===a && cache.b===b ? cache.pontos : fixos(a,b);
  if (memoria && pontos!==cache?.pontos) memoria.apoios={a,b,pontos};
  const e=pontos.length ? esqueleto(p) : null;
  for(const {i,quem,parte,inicio,fim} of pontos) {
    const m=e.membros[i];
    if(!m.azul && p.sozinho) continue;
    const alvo=entre(inicio,fim,t);
    const d=distancia(m.pontos[0],alvo);
    if (d>(m.braco?129:178) || d<25) continue;
    const peso=4*t*(1-t);
    const anterior=p[quem].angulos[parte];
    colocar(p,quem,parte,m.pontos[1],entre(m.pontos[2],alvo,peso));
    const junta=esqueleto(p).membros[i].pontos[1];
    if (distancia(junta,m.pontos[1])>12) p[quem].angulos[parte]=anterior;
  }
  // Cada nó da lapela segue a posição entre os quadros. A folga cai sob a
  // gravidade e diminui quando os pontos que seguram o pano se afastam.
  if(a.panos && b.panos) p.panos=p.panos.map((pano,i)=>{
    const u=a.panos[i],v=b.panos[i];
    if(!u || !v || u.de!==v.de || u.pontos.length!==v.pontos.length) return pano;
    const pts=u.pontos.map((q,j)=>entre(q,v.pontos[j],t));
    const pontos=[pts[0]];
    for(let j=1;j<pts.length;j++){
      const l=Math.max(distancia(u.pontos[j-1],u.pontos[j]),distancia(v.pontos[j-1],v.pontos[j]));
      const meio=entre(pts[j-1],pts[j],0.5);
      const sobra=Math.max(0,l-distancia(pts[j-1],pts[j]));
      const queda=Math.min(9,sobra*0.4)*4*t*(1-t);
      if(queda>0.2) { meio[1]=Math.max(7,meio[1]-queda); pontos.push(meio); }
      pontos.push(pts[j]);
    }
    return {...pano,pontos};
  });
  return p;
}
