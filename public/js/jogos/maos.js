// Eixos locais da mão: x aponta para o polegar, y continua o antebraço,
// z sai da palma. A flexão é aplicada às falanges, mantendo seus comprimentos.
const sub = (a, b) => a.map((x, i) => x - b[i]);
const unit = a => { const d = Math.hypot(...a) || 1; return a.map(x => x / d); };
const cruz = ([x,y,z], [a,b,c]) => [y*c-z*b, z*a-x*c, x*b-y*a];
const produto = (a,b) => a.reduce((v,x,i) => v+x*b[i], 0);
const limitar = n => Math.max(0, Math.min(1, n));

export function mao(emitir, flexao) {
  // Palma, eminência tenar e borda do dedo mínimo.
  emitir('palma', [0,-7,0], [0,0,0], 5.3, 6.15);
  emitir('palma', [-4,1,0], [4,1,0], 3.5, 3.9);
  emitir('palma', [3,-5,1], [5,-1,1.3], 3, 2.7);
  emitir('palma', [-3,-5,0], [-5,0,0], 3, 2.6);
  for (const [i, comprimento] of [1,1.07,1,0.79].entries()) {
    const x = (1.5-i)*3.85;
    let a = [x, 2-(i===3?1.2:0), 0];
    const raios = [2.04,1.9,1.73,1.55].map(r => r * (i === 3 ? 0.89 : 1));
    for (const [j, tamanho] of [6.3,4.9,3.8].entries()) {
      const angulo = (0.05 + j*0.1) + flexao * [0.26,1.46,2.42][j];
      const dir = unit([x*0.027*(1-flexao),Math.cos(angulo),Math.sin(angulo)]);
      const b = a.map((v,k) => v + dir[k]*tamanho*comprimento);
      emitir('dedo'+i, a, b, raios[j], raios[j+1]);
      a = b;
    }
  }
  let a = [4,-4,2];
  for (const [i, tamanho] of [5.4,5,4.2].entries()) {
    const angulo = [0.55,0.87,1.17][i]+flexao*[0.51,1.27,1.66][i];
    const dir = unit([Math.cos(angulo),Math.sin(angulo),[1,0.65,0.16][i]*flexao+0.12]);
    const b = a.map((v,k) => v+dir[k]*tamanho);
    emitir('polegar',a,b,2.7-i*0.27,2.43-i*0.27);
    a = b;
  }
}

// Reaproveita somente as três flexões fixas. Nas distâncias intermediárias
// o ângulo continua sendo calculado sem arredondamento.
const formas = new Map();
function segmentosDaMao(flexao) {
  if (formas.has(flexao)) return formas.get(flexao);
  const segmentos = [];
  mao((nome,a,b,ra,rb)=>segmentos.push({a,b,ra,rb}),flexao);
  if (flexao===0.03 || flexao===0.22 || flexao===0.96) formas.set(flexao,segmentos);
  return segmentos;
}

// Os índices de profundidade dos dedos continuam pertencendo à mão original.
// A geometria auxiliar não entra no cálculo de colisões das poses.
export function modelarMaos(partes) {
  const originais = partes.slice(0,38);
  for (const [i, p] of originais.entries()) {
    if (!p.pele || !p.parte.startsWith('braco_')) continue;
    const y = unit(sub(p.b,p.a)), centro = p.a.map((v,k) => v+5*y[k]);
    let normal = [0,-1,0], distancia = centro[1];
    for (const q of originais) {
      if (q.corpo === p.corpo || q.parte === 'pano') continue;
      const eixo = sub(q.b,q.a);
      const t = limitar(produto(sub(centro,q.a),eixo)/(produto(eixo,eixo)||1));
      const vetor = sub(q.a.map((v,k) => v+t*eixo[k]),centro);
      const d = Math.hypot(...vetor)-q.ra-t*(q.rb-q.ra);
      if (d < distancia) { normal = unit(vetor); distancia = d; }
    }
    let lateral = cruz(y,normal);
    if (Math.hypot(...lateral)<0.08) lateral = cruz(y,Math.abs(y[0])<0.8?[1,0,0]:[0,0,1]);
    const z = unit(cruz(lateral,y)), x = unit(lateral).map(v=>p.parte.endsWith('_e')?v:-v);
    const local = ([a,b,c]) => centro.map((v,k)=>v+a*x[k]+b*y[k]+c*z[k]);
    const apoio = centro[1] <= 13;
    const flexao = apoio ? 0.03 : 0.22 + 0.74*limitar((24-distancia)/17);
    let primeira = true;
    for (const {a,b,ra,rb} of segmentosDaMao(flexao)) {
      const segmento = {...p,a:local(a),b:local(b),ra,rb,origem:i};
      if (primeira) partes[i] = segmento;
      else partes.push(segmento);
      primeira = false;
    }
  }
}

// Volume visual sobre os segmentos existentes. Cada detalhe conserva o índice
// da parte que o sustenta para o recorte da câmera de contato.
export function modelarCorpo(partes) {
  modelarMaos(partes);
  const mistura = (a,b,t) => a.map((x,i)=>x+(b[i]-x)*t);
  for (let inicio=0; inicio<38; inicio+=19) {
    const torso=partes[inicio]?.tronco;
    if (!torso) continue;
    const { q, cima, lado, frente }=torso;
    const local = (u,v,w) => q.map((x,i)=>x+lado[i]*u+cima[i]*v+frente[i]*w);
    const faixa = inicio ? [186,124,25] : [18,56,102];
    const volume = (id,a,b,ra,rb,tom) => {
      const origem=inicio+id;
      partes.push({...partes[origem],origem,a,b,ra,rb,tom,tronco:null});
    };
    for(const [sinal,base] of [[1,7],[-1,13]]) {
      const braco=partes[inicio+base], manga=partes[inicio+base+1], perna=partes[inicio+base+4];
      // Deltoide, panturrilha e acabamento do punho. As articulações não se deslocam.
      volume(base,braco.a,mistura(braco.a,braco.b,.23),16,16.5);
      volume(base+4,mistura(perna.a,perna.b,.22),mistura(perna.a,perna.b,.52),16.4,14);
      volume(base+1,mistura(manga.a,manga.b,.83),mistura(manga.a,manga.b,.88),11.5,11.1,faixa);
      // A gola acompanha a rotação do peito até o cruzamento das lapelas.
      volume(3,local(16*sinal,126,13),local(14*sinal,105,23),4,4.8,faixa);
      volume(2,local(14*sinal,105,23),local(0,42,24),4.8,4,faixa);
    }
  }
}
