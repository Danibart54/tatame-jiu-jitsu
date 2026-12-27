// Esqueleto em três eixos, projeção lateral em SVG. Ângulos em graus.
const add=(a,b)=>a.map((v,i)=>v+b[i]), mul=(a,k)=>a.map(v=>v*k), sub=(a,b)=>add(a,mul(b,-1));
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), norm=a=>Math.sqrt(dot(a,a)), unit=a=>mul(a,1/(norm(a)||1));
const mix=(a,b,t)=>typeof a==='number'?a+(b-a)*t:a.map((v,i)=>mix(v,b[i],t));
const rad=Math.PI/180, sin=x=>Math.sin(rad*x), cos=x=>Math.cos(rad*x);
// x no comprimento do tatame, y altura, z em direção à câmera.
// A junta intermediária fica na interseção das duas esferas dos ossos.
function dobrar(origem,alvo,polo,a,b){
  const eixo=norm(sub(alvo,origem))<1e-6?[1,0,0]:unit(sub(alvo,origem));
  const d=Math.max(Math.abs(a-b)+18,Math.min(a+b-.3,norm(sub(alvo,origem))));
  const x=(a*a+d*d-b*b)/(2*d);
  const perpendicular=v=>unit(sub(v,mul(eixo,dot(eixo,v))));
  let lado=perpendicular(polo);
  if(norm(lado)<1e-6) lado=perpendicular(Math.abs(eixo[1])<.9?[0,1,0]:[0,0,1]);
  const centro=add(origem,mul(eixo,x)), raio=Math.sqrt(Math.max(0,a*a-x*x));
  const piso=a===68?14:20;
  if(centro[1]+lado[1]*raio<piso && Math.abs(eixo[1])<.999999){
    const cima=perpendicular([0,1,0]);
    const plano=unit([-eixo[2],0,eixo[0]]);
    const altura=Math.min(1,(piso-centro[1])/(raio*cima[1]));
    lado=add(mul(cima,altura),mul(plano,Math.sqrt(1-altura*altura)*(dot(lado,plano)<0?-1:1)));
  }
  return [origem,add(centro,mul(lado,raio)),add(origem,mul(eixo,d))];
}
export const partes=['perna_e','perna_d','braco_e','braco_d'];
export const pessoas=['voce','parceiro'];
export const camadas=pessoas.flatMap(p=>['tronco',...partes].map(m=>p+'.'+m));
const ossos=m=>m.startsWith('braco')?[68,62]:[92,87];
const graus=v=>[Math.atan2(v[1],v[0])/rad,Math.atan2(v[2],Math.hypot(v[0],v[1]))/rad];
const vetor=([a,b],n)=>mul([cos(a)*cos(b),sin(a)*cos(b),sin(b)],n);
// Direção do extremo, distância e direção de dobra (polo da junta).
function codificar([raiz,junta,fim]){
  const d=sub(fim,raiz),eixo=unit(d),meio=sub(junta,raiz);
  return [...graus(d),norm(d),...graus(sub(meio,mul(eixo,dot(meio,eixo))))];
}
export function capturar(modelo,giro){
  const pose={ordem:[]}, ordem=[];
  for(const p of pessoas){
    const eu=p==='voce',c=eu?modelo.azul:modelo.laranja;
    const a={tronco:graus(sub(c.ombro,c.quadril))[0],giro,cabeca:graus(sub(c.cabeca,c.ombro))[0]};
    pose[p]={quadril:c.quadril,angulos:a,pe:(eu?-1:1)*cos(giro)};
    ordem.push([(c.ombro[2]+c.quadril[2])/2,p+'.tronco']);
    for(const m of modelo.membros.filter(m=>m.azul===eu)){
      const nome=(m.braco?'braco':'perna')+(m.perto?'_e':'_d');
      a[nome]=codificar(m.pontos);
      const [r,j,f]=m.pontos;
      ordem.push([(r[2]+2*j[2]+f[2])/4+(m.braco?4:0)+(eu&&m.perto&&giro<60?28:0),p+'.'+nome]);
    }
  }
  pose.ordem=ordem.sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
  return pose;
}
// Rumo no plano do tatame. Os ângulos locais continuam relativos ao tronco.
function girar([x,y,z],r){
  return [x*cos(r)-z*sin(r),y,x*sin(r)+z*cos(r)];
}
export function esqueleto(pose){
  const membros=[],saida={membros};
  for(const p of pessoas){
    const {quadril,angulos:a}=pose[p],azul=p==='voce';
    const ombro=add(quadril,vetor([a.tronco,0],130));
    const cabeca=add(ombro,vetor([a.cabeca,0],47));
    const lateral=[-sin(a.tronco)*sin(a.giro),cos(a.tronco)*sin(a.giro),cos(a.giro)];
    const mundo=ponto=>add(quadril,girar(sub(ponto,quadril),a.rumo??0));
    saida[azul?'azul':'laranja']={quadril,ombro:mundo(ombro),cabeca:mundo(cabeca)};
    for(const nome of partes){
      const braco=nome.startsWith('braco'),perto=nome.endsWith('_e');
      const raiz=add(braco?ombro:quadril,mul(lateral,(braco?40:30)*(perto?1:-1)));
      const dados=a[nome],alvo=add(raiz,vetor(dados,dados[2]));
      alvo[1]=Math.max(14,alvo[1]);
      const pontos=dobrar(raiz,alvo,vetor(dados.slice(3),1),...ossos(nome));
      membros.push({id:p+'.'+nome,azul,braco,perto,pontos:pontos.map(mundo)});
    }
  }
  return saida;
}
const vezes=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const rodarEm=(v,n,g)=>add(add(mul(v,Math.cos(g)),mul(vezes(n,v),Math.sin(g))),mul(n,dot(n,v)*(1-Math.cos(g))));
// Um membro de uma pose a outra: a ponta vai pelo menor arco e a dobra gira em volta do próprio membro.
// Ângulo por ângulo, o joelho dava meia-volta de repente quando o membro passava pela vertical.
// `altura(t)` é a da raiz do membro: se o caminho curto levaria a junta para baixo do tatame, ela dá a volta por cima.
function prepararMembro(a,b,altura,braco){
  const u=vetor(a,1),v=vetor(b,1),fora=(p,e)=>{const q=sub(p,mul(e,dot(p,e)));return norm(q)>1e-6?unit(q):unit(vezes(e,Math.abs(e[1])<.9?[0,1,0]:[1,0,0]))};
  const pu=fora(vetor(a.slice(3),1),u),pv=fora(vetor(b.slice(3),1),v),g=Math.acos(Math.max(-1,Math.min(1,dot(u,v))));
  const n=norm(vezes(u,v))>1e-6?unit(vezes(u,v)):vezes(u,pu),volta=rodarEm(pv,n,-g),d=Math.atan2(dot(vezes(pu,volta),u),dot(pu,volta));
  const em=(t,d)=>{const eixo=rodarEm(u,n,t*g);return [eixo,rodarEm(rodarEm(pu,n,t*g),eixo,t*d)]};
  const [osso,piso]=braco?[68,14]:[92,20];
  // Encostada no tatame, a junta fica de um lado ou do outro do membro: trocar de lado ali seria um salto.
  const salta=d=>{
    let antes=0;
    for(let i=1;i<20;i++){
      const h=i/20,[eixo,polo]=em(h,d),meio=mix(a[2],b[2],h)/2;
      const baixo=altura(h)+eixo[1]*meio+polo[1]*Math.sqrt(Math.max(0,osso*osso-meio*meio))<piso;
      const lado=baixo?Math.sign(polo[2]*eixo[0]-polo[0]*eixo[2]):0;
      if(antes&&lado&&lado!==antes)return true;
      antes=lado;
    }
    return false;
  };
  const outra=d>0?d-2*Math.PI:d+2*Math.PI;
  const giro=salta(d)&&!salta(outra)?outra:d;
  return t=>{
    const [eixo,polo]=em(t,giro);
    return [...graus(eixo),mix(a[2],b[2],t),...graus(polo)];
  };
}
// Altura da raiz do membro no meio do caminho.
function raizY(x,y,t,k){
  const tr=interpolarAngulo(x.angulos.tronco,y.angulos.tronco,t),g=interpolarAngulo(x.angulos.giro,y.angulos.giro,t),braco=k.startsWith('braco');
  return mix(x.quadril[1],y.quadril[1],t)+(braco?130*sin(tr):0)+cos(tr)*sin(g)*(braco?40:30)*(k.endsWith('_e')?1:-1);
}
const interpolarAngulo=(a,b,t)=>a+t*((b-a+540)%360-180);
/** Quanto o tronco ou a cabeça afundam no tatame além do que o corpo cede. */
export function afundado(pose,p,e=esqueleto(pose)){
  const c=e[p==='voce'?'azul':'laranja'],raiz=(m,r)=>e.membros.filter(x=>x.id.startsWith(`${p}.${m}`)).map(x=>x.pontos[0][1]-r);
  return Math.max(0,-7-Math.min(c.cabeca[1]-36.5,c.ombro[1]-27.5,c.quadril[1]-27.5,...raiz('braco',19),...raiz('perna',21)));
}
// Ao reproduzir quadros fixos, os testes de colisão da trajetória dependem
// apenas das duas poses. Editores usam a versão sem memória para poses mutáveis.
export function interpolar(a,b,t,memoria){
  if(t<=0)return a;
  if(t>=1)return b;
  let caminhos;
  if(memoria){
    if(memoria.a!==a || memoria.b!==b) Object.assign(memoria,{a,b,caminhos:{}});
    caminhos=memoria.caminhos;
  }
  const pose=structuredClone(t<.5?a:b);
  for(const p of pessoas){
    const x=a[p],y=b[p];
    pose[p].quadril=mix(x.quadril,y.quadril,t);
    pose[p].angulos.rumo=interpolarAngulo(x.angulos.rumo??0,y.angulos.rumo??0,t);
    pose[p].pe=mix(x.pe,y.pe,t);
    for(const k of ['tronco','cabeca','giro',...partes]){
      const u=x.angulos[k],v=y.angulos[k];
      if(!Array.isArray(u)){pose[p].angulos[k]=interpolarAngulo(u,v,t);continue}
      const chave=p+'.'+k;
      const caminho=caminhos?.[chave]??prepararMembro(u,v,h=>raizY(x,y,h,k),k.startsWith('braco'));
      if(caminhos)caminhos[chave]=caminho;
      pose[p].angulos[k]=caminho(t);
    }
  }
  // No meio de um rolamento o corpo não atravessa o tatame.
  const e=esqueleto(pose);
  for(const p of pessoas){const y=afundado(pose,p,e);if(y)pose[p].quadril=[pose[p].quadril[0],pose[p].quadril[1]+y,pose[p].quadril[2]]}
  return pose;
}
export function mover(pose,p,nome,ponto,dx,dy){
  const c=pose[p],delta=[dx/1.19,-dy/1.07,0];
  if(nome==='quadril'){
    c.quadril=add(c.quadril,delta);
    return;
  }
  const a=c.angulos;
  if(nome==='ombro'){
    const antigo=a.tronco;
    a.tronco=graus(add(vetor([antigo,0],130),delta))[0];
    a.cabeca=interpolarAngulo(0,a.cabeca+a.tronco-antigo,1);
    return;
  }
  const [,j,f]=esqueleto(pose).membros.find(m=>m.id===p+'.'+nome).pontos;
  colocar(pose,p,nome,ponto===1?add(j,delta):j,ponto===2?add(f,delta):f);
}
// Leva a ponta de um membro a um ponto do tatame. A junta indica só o lado da dobra.
export function colocar(pose,p,nome,junta,fim){
  const a=pose[p].angulos;
  const r=esqueleto(pose).membros.find(m=>m.id===p+'.'+nome).pontos[0];
  const alvo=[fim[0],Math.max(14,fim[1]),fim[2]];
  a[nome]=codificar(dobrar(r,alvo,sub(junta,r),...ossos(nome)).map(v=>girar(sub(v,r),-(a.rumo??0))));
}
// As duas vistas dos jogos, no quadro de 640 x 404. São as mesmas câmeras do boneco em volume (vista3d.js).
export const VISTAS={lado:{giro:-10,altura:17.4,escala:1.19,cx:308,cy:338},cima:{giro:0,altura:90,escala:1.12,cx:308,cy:240}};
export const projetar=([x,y,z])=>[308+x*1.1719+z*.2066,338-x*.0618-y*1.1355+z*.3505];
// De cima: a cabeça fica do mesmo lado da vista principal e a câmera, embaixo.
export const projetarCima=([x,,z])=>[308+x*1.12,240+z*1.12];
const caminho=(p,q)=>'M'+p+'L'+q;
const linha=(d,cor,n,extra='')=>`<path d="${d}" fill="none" stroke="${cor}" stroke-width="${n}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
// Cores: membro perto, membro longe e contorno. Com destaque, o resto do corpo fica claro.
const cores={voce:['#285c96','#6484a5','#0b274c'],parceiro:['#ffc72e','#d9a81a','#5c4700']};
const claras={voce:['#8fabc9','#a9bdd2','#5d7a9c'],parceiro:['#f7ebc0','#eaddae','#a3925a']};
export function desenhar(pose,destaque=[]){
  const {azul,laranja,membros}=esqueleto(pose);
  const pecas=[];
  const tons=(eu,parte)=>{const p=eu?'voce':'parceiro';return (destaque.length&&!destaque.includes(p+'.'+parte)?claras:cores)[p]};
  function osso(p,q,n,eu,parte,camada,distante=false){
    const [perto,longe,borda]=tons(eu,parte);
    const d=caminho(projetar(p),projetar(q));
    pecas.push([camada,linha(d,borda,n+5)+linha(d,distante?longe:perto,n)+
      (eu?'':linha(d,borda,2.6,'stroke-dasharray="6 7"'))]);
  }
  for(const eu of [true,false]){
    const c=eu?azul:laranja;
    const {quadril:q,ombro:o,cabeca:h}=c;
    const z=pose.ordem.indexOf((eu?'voce':'parceiro')+'.tronco');
    osso(q,mix(q,o,.68),54,eu,'tronco',z);
    osso(mix(q,o,.60),o,67,eu,'tronco',z+.2);
    osso(o,h,25,eu,'tronco',z+.4);
    const [hx,hy]=projetar(h),[tom,,borda]=tons(eu,'tronco');
    pecas.push([z+.6,`<ellipse cx="${hx}" cy="${hy}" rx="30" ry="31" stroke-width="3" stroke="${borda}" fill="${tom}"/>`]);
    const centro=mix(q,o,.18);
    const eixo=unit(sub(o,q));
    const v=[-eixo[1],eixo[0],0];
    const faixa=caminho(projetar(add(centro,mul(v,24))),projetar(sub(centro,mul(v,24))));
    pecas.push([z+.8,linha(faixa,eu?'#fffdf9':borda,9)]);
  }
  for(const m of membros){
    const [p,j,f]=m.pontos;
    const z=(p[2]+2*j[2]+f[2])/4;
    const longe=z<0, indice=pose.ordem.indexOf(m.id), parte=m.id.split('.')[1];
    osso(p,j,m.braco?29:39,m.azul,parte,indice,longe);
    osso(j,f,m.braco?23:30,m.azul,parte,indice+.1,longe);
    if(m.braco)osso(f,add(f,[0,.2,0]),28,m.azul,parte,indice+.2,longe);
    else {
      const dir=pose[m.azul?"voce":"parceiro"].pe;
      osso(f,add(f,[dir*24,0,0]),21,m.azul,parte,indice+.2,longe);
    }
  }
  return pecas.sort((a,b)=>a[0]-b[0]).map(x=>x[1]).join('');
}

// Vista de cima. Quem está por cima fica translúcido para não esconder o outro.
export function desenharCima(pose,destaque=[]){
  const {azul,laranja,membros}=esqueleto(pose);
  const acima=azul.ombro[1]+azul.quadril[1]>laranja.ombro[1]+laranja.quadril[1];
  const corpo=eu=>{
    const p=eu?'voce':'parceiro',c=eu?azul:laranja,pecas=[];
    const tons=parte=>(destaque.length&&!destaque.includes(p+'.'+parte)?claras:cores)[p];
    const meus=membros.filter(m=>m.azul===eu);
    for(const m of meus){
      const [perto,,borda]=tons(m.id.split('.')[1]),[r,j,f]=m.pontos;
      const d='M'+[r,j,f].map(projetarCima).join('L');
      const n=m.braco?21:28;
      pecas.push([(r[1]+2*j[1]+f[1])/4,linha(d,borda,n+5)+linha(d,perto,n)+(eu?'':linha(d,borda,2.6,'stroke-dasharray="6 7"'))]);
    }
    const [perto,,borda]=tons('tronco');
    const raiz=nome=>projetarCima(meus.find(m=>m.id===p+'.'+nome).pontos[0]);
    const d='M'+['braco_e','braco_d','perna_d','perna_e'].map(raiz).join('L')+'Z';
    const [hx,hy]=projetarCima(c.cabeca);
    pecas.push([(c.quadril[1]+c.ombro[1])/2,`<path d="${d}" fill="${perto}" stroke="${borda}" stroke-width="33" stroke-linejoin="round"/><path d="${d}" fill="${perto}" stroke="${perto}" stroke-width="28" stroke-linejoin="round"/>`+
      linha('M'+raiz('perna_e')+'L'+raiz('perna_d'),eu?'#fffdf9':borda,8)]);
    pecas.push([c.cabeca[1],`<circle cx="${hx}" cy="${hy}" r="28" stroke-width="3" stroke="${borda}" fill="${perto}"/>`]);
    return `<g${eu===acima?' opacity=".74"':''}>${pecas.sort((a,b)=>a[0]-b[0]).map(x=>x[1]).join('')}</g>`;
  };
  return acima?corpo(false)+corpo(true):corpo(true)+corpo(false);
}

// Para que lado fica o peito: 1 ou -1. Sem o campo, você olha para um lado e o parceiro para o outro.
export const frenteDe=(pose,p)=>pose[p].frente??(p==='voce'?1:-1);
function porFrente(pose,p,f){if(f===(p==='voce'?1:-1))delete pose[p].frente;else pose[p].frente=f}
// Trocar os papéis preserva exatamente a estrutura dos dois corpos.
export function trocar(pose){
  const [a,b]=pessoas.map(p=>frenteDe(pose,p));
  [pose.voce,pose.parceiro]=[pose.parceiro,pose.voce];
  pose.ordem=pose.ordem.map(id=>id.replace(/^(voce|parceiro)/,p=>p==='voce'?'parceiro':'voce'));
  porFrente(pose,'voce',b);porFrente(pose,'parceiro',a);
  pose.panos?.forEach(x=>{x.de=x.de==='voce'?'parceiro':'voce'});
}
export function espelhar(pose){
  pose.panos?.forEach(x=>x.pontos.forEach(v=>{v[0]*=-1}));
  for(const p of pessoas){
    porFrente(pose,p,-frenteDe(pose,p));
    const c=pose[p],a=c.angulos;
    c.quadril[0]*=-1;
    c.pe*=-1;
    const inverter=v=>v>=0?180-v:-180-v;
    a.tronco=inverter(a.tronco);
    a.cabeca=inverter(a.cabeca);
    a.giro=-a.giro;
    if(a.rumo!=null)a.rumo=-a.rumo;
    for(const k of partes){
      a[k][0]=inverter(a[k][0]);
      a[k][3]=inverter(a[k][3]);
    }
  }
}

// Validação compartilhada entre a importação local e a geração do app.
export function validarAcervo(banco,tecnicas,posicoes){
  const exigir=(ok,texto)=>{if(!ok)throw Error('Boneco · '+texto)};
  const vetorOk=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
  const ids=new Set(posicoes.map(p=>p.id));
  const nomes=new Set();
  const lista=banco?.sequencias;
  exigir(banco?.poses && !Array.isArray(banco.poses) && Array.isArray(lista),'formato inválido');
  for(const [id,pose] of Object.entries(banco.poses)){
    exigir(/^[a-z][a-z0-9-]{0,64}$/.test(id)&&ids.has(pose?.posicao)&&pose.vista==='lado',id+' · posição inválida');
    exigir(Array.isArray(pose.ordem)&&pose.ordem.length===camadas.length&&camadas.every(x=>pose.ordem.includes(x)),id+' · camada inválida');
    for(const p of pessoas){
      const c=pose[p],a=c?.angulos;
      exigir([undefined,1,-1].includes(c?.frente),id+' · frente inválida');
      exigir(vetorOk(c?.quadril,3)&&c.quadril.every(x=>Math.abs(x)<=400)&&Number.isFinite(c.pe)&&Math.abs(c.pe)<=1,id+' · corpo inválido');
      exigir(Number.isFinite(a?.rumo??0)&&Math.abs(a?.rumo??0)<=180,id+' · rumo inválido');
      exigir(['giro','tronco','cabeca'].every(x=>Number.isFinite(a?.[x])&&Math.abs(a[x])<=180),id+' · inclinação inválida');
      for(const m of partes){
        const v=a[m],[l1,l2]=ossos(m);
        exigir(vetorOk(v,5)&&Math.abs(v[0])<=180&&Math.abs(v[1])<=90&&Math.abs(v[3])<=180&&Math.abs(v[4])<=90&&
          v[2]>=Math.abs(l1-l2)+18-1e-5&&v[2]<=l1+l2-.3+1e-5,id+' · articulação inválida em '+m);
      }
    }
    const esq=esqueleto(pose);
    exigir([esq.azul,esq.laranja].every(c=>c.cabeca[1]>=29 && c.quadril[1]>=20 && c.ombro[1]>=20)&&
      esq.membros.every(m=>m.pontos.every(p=>p[1]>=12)),id+' · corpo abaixo do tatame');
  }
  for(const s of lista){
    const t=tecnicas.find(t=>t.id===s.tecnica_id);
    exigir(t&&!nomes.has(t.id),'técnica desconhecida ou repetida');
    nomes.add(t.id);
    exigir(['rascunho','validado'].includes(s.estado),t.id+' · estado inválido');
    const fontes=Array.isArray(s.fontes)?s.fontes.map(x=>typeof x==='string'&&/^https:\/\/[\w.-]+\/\S+$/.test(x)&&x):[];
    // Sem duas fontes próprias, o boneco só pode ilustrar a ficha, e o app diz isso.
    exigir(s.origem==='ficha'&&!s.fontes||new Set(fontes.filter(Boolean)).size>=2&&fontes.every(Boolean),t.id+' · informe duas fontes distintas');
    exigir(typeof s.erro?.fim==='string'&&s.erro.fim.length>=20&&s.erro.fim.length<=110&&s.erro.fim.endsWith('.'),t.id+' · diga em uma frase onde o erro termina');
    exigir(s.camera===undefined||vetorOk(s.camera,2),t.id+' · câmera inválida');
    for(const seq of [s,s.erro]){
      exigir(Array.isArray(seq?.quadros)&&seq.quadros.length>=2&&seq.quadros.length<=100,t.id+' · sequência incompleta');
      for(const q of seq.quadros){
        exigir(typeof q.pose==='string'&&Object.hasOwn(banco.poses,q.pose),t.id+' · pose inexistente');
        exigir(Number.isInteger(q.passo)&&q.passo>=0&&q.passo<t.passos.length,t.id+' · passo fora da ficha');
        exigir(!q.destaque||Array.isArray(q.destaque)&&q.destaque.every(x=>camadas.includes(x)),t.id+' · membro desconhecido');
      }
    }
  }
  return banco;
}
