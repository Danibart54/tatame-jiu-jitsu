import { camera, renderizar } from './boneco3d.js';
import { mao } from './maos.js';

// Cada referência é uma variante ilustrativa ligada a um passo da ficha.
export const pegadas = {
  F09: [['manga',0],['gola',1]], R01: [['manga',0],['gola',0]],
  R04: [['calca',0]], R16: [['manga',0],['gola',0]], R18: [['manga',0]],
  P03: [['calca',0]], L19: [['gola',0],['calca',0]], G01: [['gola',0]],
  M08: [['propria',0]], G10: [['propria',0]],
};
const tipos = {
  manga: ['Manga', 'Segure uma dobra pelo lado de fora, perto do punho. Os dedos ficam fora da abertura da manga do parceiro.'],
  calca: ['Calça', 'Reúna uma dobra por fora da calça. Feche os dedos sobre o tecido, sem colocá-los dentro da barra.'],
  gola: ['Gola', 'Nesta variação, quatro dedos entram por trás da lapela e o polegar fica do lado de fora.'],
  propria: ['Própria manga', 'No Ezequiel, os dedos entram na manga do seu outro braço. O polegar fica do lado de fora.'],
};
const nomes = ['dedo0','dedo1','dedo2','dedo3','polegar'];
const escala = 6;
export function modelo(tipo, flexao, corte = false) {
  const partes = [];
  const ponto = ([x,y,z]) => [(y-3)*escala, x*escala, (z-4)*escala];
  const adicionar = (corpo,parte,a,b,ra,rb,tom) => partes.push({
    corpo, parte, a:ponto(a), b:ponto(b), ra:ra*escala, rb:rb*escala, tom,
    pele: parte === 'palma' || nomes.includes(parte),
  });
  const propria = tipo === 'propria', gola = tipo === 'gola';
  const tecido = propria ? [60,126,196] : [255,193,50];
  const linha = propria ? [189,220,249] : [255,234,157];
  const sombra = propria ? [26,71,125] : [184,114,17];

  // Punho e costura do kimono do aluno.
  adicionar(0,'punho',[0,-23,0],[0,-13,0],8.3,7.2);
  // Barra da manga e as duas linhas da costura.
  for (let j=0;j<32;j++) {
    const borda = (i,y,r) => [r*Math.cos(i*Math.PI/16),y,r*Math.sin(i*Math.PI/16)];
    for (const [y,r,espessura,tom] of [[-10.1,6.45,0.94,[20,64,113]],[-11.8,7.18,0.17,[165,207,244]],[-12.6,7.22,0.13,[165,207,244]]])
      adicionar(0,'punho',borda(j,y,r),borda(j+1,y,r),espessura,espessura,tom);
  }
  // Com a mão aberta a dobra fica à frente da palma.
  const solta = 1-flexao;
  if (propria) {
    // Antebraço do outro lado e abertura elíptica da manga. O corte
    // remove só a metade voltada à câmera e deixa a borda de trás.
    adicionar(0,'outro', [0,-23,-10], [0,27,-6], 6.9, 7.6, [124,166,210]);
    const aro = (i, y, r=1) => {
      const a=i*Math.PI/16;
      return [12*r*Math.cos(a),y+3+6*solta+Math.sin(a),-3.6+13.7*r*Math.sin(a)];
    };
    for (let i=corte?16:0;i<32;i++) {
      adicionar(0,'tecido',aro(i,3.6),aro(i,32),1.55,2.8,tecido);
      adicionar(0,'tecido',aro(i,3.6),aro(i+1,3.6),1.75,1.75,sombra);
      adicionar(0,'tecido',aro(i,6.2,1.127),aro(i+1,6.2,1.127),0.19,0.19,linha);
    }
  } else {
    const z = 5.25+solta*1.5;
    adicionar(1,'tecido',[-10,4.25,z],[10,4.25,z],1.55,1.55,tecido);
    if (gola && !corte) {
      for (let j=0;j<11;j++)
        adicionar(1,'paleto',[-22,6+j*2,-6],[22,6+j*2,-6],1.95,1.95,tecido);
    }
    for (const lado of [-1,1]) {
      // O tecido se abre em leque nos dois lados da mão.
      const dobra = (y1,z1,y2,z2,r1,r2,tom) => adicionar(1,'tecido',
        [lado*8,y1,z1],[lado*24,y2,z2],r1,r2,tom);
      if (gola) {
        // Lapela reforçada com pesponto duplo e o corpo do paletó ao fundo.
        if (!corte) for (let j=0;j<9;j++)
          adicionar(1,'paleto',[lado*9,4+j,-3],[lado*26,5+j*3,-4],1.4,2.2,tecido);
        for (let j=0;j<8;j++) dobra(2+j*0.95,z,1+j,5,1,1,tecido);
        dobra(2,z,1,5,1.25,1.25,sombra);
        for (const j of [1.4,2.3,6.2]) dobra(2+j*0.95,z+1,1+j,6,0.18,0.18,[140,83,16]);
      } else {
        const largura = tipo==='calca'?1.55:1;
        for (let j=-3;j<=3;j++)
          dobra(4.25+j*0.36,z-0.3*Math.abs(j),5+j*2.8*largura,3+Math.cos(j)*2,1.1,3.3,j===-2?sombra:tecido);
        for (const x of [11,11.8]) {
          const t=(x-8)/16;
          for(let j=-3;j<3;j++) {
            const costura = i=>[lado*x,4.25+i*0.36+t*(0.75+i*(2.8*largura-0.36)),
              z-0.3*Math.abs(i)+t*(3+Math.cos(i)*2-z+0.3*Math.abs(i))+1.08+t*2.2];
            adicionar(1,'costura',costura(j),costura(j+1),0.15,0.15,linha);
          }
        }
      }
    }
  }
  // O polegar se opõe à borda da própria manga, por fora da abertura.
  mao((parte,a,b,ra,rb) => {
    if (!propria || parte!=='polegar') adicionar(0,parte,a,b,ra,rb);
  }, propria ? flexao*0.27 : flexao);
  if (propria) {
    let a = [4,-4,2];
    for (const [i,dir] of [[2,2,4.6],[0,3.4,4],[-1.4,4,1.3]].entries()) {
      const d = dir.map((v,j)=>v+(j===0?3*solta:0));
      const b = a.map((v,j)=>v+d[j]*[5.4,5,4.2][i]/Math.hypot(...d));
      adicionar(0,'polegar',a,b,2.7-i*0.27,2.43-i*0.27);
      a=b;
    }
  }
  return partes;
}

export function imagemPegada(pose,tipo,fechada,verso,destacar=false) {
  const largura=640, altura=400;
  const angulos = tipo==='propria' ? [[-35,-25],[32,29]] :
    [[14,16],tipo==='gola' ? [120,32] : [132,29]];
  const [giro, inclinacao] = angulos[verso ? 1 : 0];
  const cam = camera({giro,altura:inclinacao});
  const partes=modelo(tipo,fechada ? 1 : 0.05,verso);
  if (destacar) for (const p of partes) {
    if (p.parte==='polegar') p.tom=[236,85,58];
  }
  const pixels=renderizar(pose,{largura,altura,sombra:false,
    quadro:{cam,x:0,y:0,escala:altura/(escala*33)},
    modelar: lista=>lista.splice(0,lista.length,...partes)});
  return {pixels, partes, largura, altura};
}

export function montarPegada(el, id, pose, ir) {
  const opcoes = pegadas[id];
  let indice=0, fechada=true, verso=false, destacar=false;
  el.innerHTML = `<summary>Pegada em 3D · ${opcoes.map(([t])=>tipos[t][0]).join(' e ')}</summary>
    <div class="pegada-corpo">
      <canvas width="640" height="400" role="img"></canvas>
      <div><div class="mov-extras" role="group" aria-label="Tecido">${opcoes.length>1 ?
        opcoes.map(([t],i)=>`<button class="chip" type="button" data-tecido="${i}">${tipos[t][0]}</button>`).join('') : ''}</div>
      <p role="status"></p>
      <div class="mov-extras"><button type="button" class="chip" data-abrir></button>
      <button type="button" class="chip" data-virar></button>
      <button type="button" class="chip" data-polegar aria-pressed="false">Destacar polegar</button>
      <button type="button" class="chip" data-passo></button></div></div>
    </div>`;
  const q = seletor=>el.querySelector(seletor);
  function mostrar() {
    const [tipo,k]=opcoes[indice], [nome,texto]=tipos[tipo];
    const {pixels,largura,altura}=imagemPegada(pose,tipo,fechada,verso,destacar);
    const canvas=q('canvas');
    canvas.getContext('2d').putImageData(new ImageData(pixels,largura,altura),0,0);
    const corte=(tipo==='propria'||tipo==='gola') && verso;
    canvas.setAttribute('aria-label', `${nome}, ${fechada?'mão fechada':'mão aberta'}, ${corte?'em corte':verso?'verso':'frente'}`);
    q('p').textContent=texto+(corte?' Parte do kimono foi ocultada para mostrar os dedos.':'');
    q('[data-polegar]').setAttribute('aria-pressed',String(destacar));
    q('[data-abrir]').textContent=fechada?'Abrir mão':'Fechar mão';
    q('[data-virar]').textContent=verso?'Ver frente':(tipo==='propria'||tipo==='gola')?'Ver em corte':'Ver verso';
    q('[data-passo]').textContent='Ver quadro '+(k+1);
    el.querySelectorAll('[data-tecido]').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===indice)));
  }
  el.ontoggle=()=>{ if(el.open) mostrar(); };
  el.querySelectorAll('[data-tecido]').forEach((b,i)=>b.onclick=()=>{indice=i;mostrar();});
  q('[data-abrir]').onclick=()=>{fechada=!fechada;mostrar();};
  q('[data-virar]').onclick=()=>{verso=!verso;mostrar();};
  q('[data-polegar]').onclick=()=>{destacar=!destacar;mostrar();};
  q('[data-passo]').onclick=()=>ir(opcoes[indice][1]);
}
