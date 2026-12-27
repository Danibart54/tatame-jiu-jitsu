// Uma superfície compartilhada para os movimentos. A vista parada e os marcadores
// com teste de profundidade continuam usando o renderizador de referência.
import { partes3d } from './boneco3d.js';
import { modelarMaos } from './maos.js';

const vertice = `#version 300 es
layout(location=0) in vec4 inicio;
layout(location=1) in vec4 fim;
layout(location=2) in vec4 tipo;
layout(location=3) in vec3 tinta;
uniform mat3 camera;
uniform vec2 centro, fator;
out vec2 ponto;
flat out vec4 a, b, info;
flat out vec3 cor;
void main(){
  a=vec4(camera*inicio.xyz,inicio.w);
  b=vec4(camera*fim.xyz,fim.w);
  info=tipo;
  cor=tinta;
  vec2 canto=vec2(gl_VertexID & 1,gl_VertexID >> 1);
  ponto=mix(min(a.xy-a.w,b.xy-b.w),max(a.xy+a.w,b.xy+b.w),canto);
  gl_Position=vec4((ponto-centro)*fator,0.,1.);
}`;

const fragmento = `#version 300 es
precision highp float;
in vec2 ponto;
flat in vec4 a, b, info;
flat in vec3 cor;
uniform mat3 camera;
uniform vec3 quadril[2];
uniform mat3 tronco[2];
out vec4 pixel;
void main(){
  // Interseção ortográfica com o cone arredondado entre as duas articulações.
  vec3 eixo=b.xyz-a.xyz;
  vec2 p=ponto-a.xy, q=ponto-b.xy;
  float dr=a.w-b.w, d=dot(eixo,eixo)-dr*dr;
  float k=d-eixo.z*eixo.z;
  float u=dot(eixo.xy,p)-a.w*dr;
  float h1=a.w*a.w-dot(p,p), h2=b.w*b.w-dot(q,q);
  float z=-1e5;
  vec3 normal;
  if(k>0.00001){
    float delta=d*(u*u+k*h1);
    if(delta>=0.){
      float t=(eixo.z*u+sqrt(delta))/k;
      float y=u+eixo.z*t;
      if(y>0. && y<d){
        z=a.z+t;
        normal=vec3(p,t)-eixo*(y/d);
      }
    }
  }
  if(z < -1e4){
    if(max(h1,h2)<0.) discard;
    float za=h1>=0.?a.z+sqrt(h1):-1e5;
    float zb=h2>=0.?b.z+sqrt(h2):-1e5;
    z=max(za,zb);
    normal=za>zb?vec3(p,z-a.z):vec3(q,z-b.z);
  }
  gl_FragDepth=0.5-z/4096.;
  vec3 tom=cor;
  int i=int(info.x);
  if(info.y>0.){
    vec3 local=transpose(tronco[i])*(transpose(camera)*vec3(ponto,z)-quadril[i]);
    if(local.y>14. && local.y<27.) tom=i==0?vec3(255,253,249):vec3(28,30,38);
    else if(local.y>=27. && local.z>4. && abs(abs(local.x)-(local.y-27.)*.2)<4.2)
      tom=i==0?vec3(21,58,106):vec3(190,150,24);
  }
  vec3 n=normalize(normal);
  float luz=dot(n,normalize(vec3(-.42,.78,.5)));
  tom*=.70+.34*smoothstep(-.15,.50,luz)+.05*smoothstep(.86,1.,luz);
  vec3 borda=i==0?vec3(8,28,56):vec3(84,58,0);
  tom=mix(borda,tom,smoothstep(.08,.36,n.z));
  pixel=vec4(mix(tom,vec3(236,234,228),info.z)/255.,1.);
}`;

function criar() {
  const tela = new OffscreenCanvas(1,1);
  const gl = tela.getContext('webgl2', { antialias:false, depth:true });
  if (!gl) return null;
  const programa = gl.createProgram();
  for (const [tipo, texto] of [[gl.VERTEX_SHADER,vertice],[gl.FRAGMENT_SHADER,fragmento]]) {
    const shader = gl.createShader(tipo);
    gl.shaderSource(shader,texto);
    gl.compileShader(shader);
    gl.attachShader(programa,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(programa);
  if (!gl.getProgramParameter(programa,gl.LINK_STATUS)) return null;
  gl.useProgram(programa);
  gl.enable(gl.DEPTH_TEST);
  const local = nome => gl.getUniformLocation(programa,nome);
  const camera = local('camera'), centro = local('centro'), fator = local('fator');
  const quadris = [0,1].map(i=>local(`quadril[${i}]`));
  const eixos = [0,1].map(i=>local(`tronco[${i}]`));
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  for (let i=0;i<4;i++) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,i===3?3:4,gl.FLOAT,false,60,i*16);
    gl.vertexAttribDivisor(i,1);
  }
  let dados = new Float32Array(15*160);
  return (canvas,pose,{cam,escala,x,y},destaque) => {
    if (gl.isContextLost()) return false;
    const {width:w,height:h} = canvas;
    if (tela.width!==w || tela.height!==h) { tela.width=w; tela.height=h; }
    gl.viewport(0,0,w,h);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix3fv(camera,false,[0,1,2].flatMap(i=>[cam.direita[i],cam.cima[i],cam.perto[i]]));
    gl.uniform2f(centro,x,y);
    gl.uniform2f(fator,2*escala/w,2*escala/h);
    const partes=partes3d(pose);
    modelarMaos(partes);
    if (dados.length<partes.length*15) dados=new Float32Array(partes.length*15);
    const vistos=new Set();
    let j=0;
    for (const p of partes) {
      const i=p.corpo,t=p.tronco;
      if (t && !vistos.has(i)) {
        vistos.add(i);
        gl.uniform3fv(quadris[i],t.q);
        gl.uniformMatrix3fv(eixos[i],false,[...t.lado,...t.cima,...t.frente]);
      }
      const apagado=destaque.length && !destaque.includes((i?'parceiro.':'voce.')+p.parte);
      const tinta=p.tom ?? (p.pele ? (i?[255,236,184]:[152,190,226]) : (i?[255,199,46]:[38,92,156]));
      dados.set([...p.a,p.ra,...p.b,p.rb,i,t?1:0,apagado ? 0.52 : 0,0,...tinta],j);
      j+=15;
    }
    gl.bufferData(gl.ARRAY_BUFFER,dados,gl.STREAM_DRAW,0,j);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,partes.length);
    if (gl.isContextLost()) return false;
    return tela.transferToImageBitmap();
  };
}

const pintar = criar();
self.onmessage = ({ data }) => {
  const { id, pose, quadro, destaque } = data;
  const imagem = pintar?.(data,pose,quadro,destaque);
  self.postMessage({id,imagem},imagem ? [imagem] : []);
};
