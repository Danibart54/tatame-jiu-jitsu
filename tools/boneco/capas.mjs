// node tools/boneco/capas.mjs · escolhe a vista da miniatura sem gravar imagens no app.
import { readFileSync, writeFileSync } from 'node:fs';
import { enquadrar, lugar, naTela, renderizar } from '../../public/js/jogos/boneco3d.js';
import { posesMontadas, sequencias } from './montar.mjs';
import { modelarCorpo } from '../../public/js/jogos/maos.js';
import { folha } from './folha.mjs';

// O índice parte de zero e indica o instante que distingue cada técnica.
const roteiros = [
  ['Costas e montada', {C01:2,C05:1,C06:2,S21:0,C08:2,S24:1,C11:2,C13:2,M03:1,M10:2}],
  ['Passagens de guarda', {P01:2,P02:2,P04:2,P05:1,P07:3,P08:0,P10:2,P13:1,P14:1,P17:2}],
  ['Raspagens', {R02:2,R04:2,R05:3,R06:2,R09:3,R11:1,R17:2,R20:1,R23:0,R25:1}],
  ['Quedas e projeções', {Q01:2,Q05:1,Q08:2,Q09:1,Q10:1,Q13:1,Q15:2,Q16:1,Q17:1,Q18:1}],
  ['Obrigatórias e saídas', {D05:2,S01:2,S02:2,S04:2,S08:2,S09:2,S03:2,S06:2,S07:2,S11:2}]
];
// Ajustes visuais após comparar as silhuetas e a posição das mãos e dos pés.
const vistas = { C05:115, M10:-30, P17:170, R05:115, R06:-30, R20:-130, Q08:115, Q13:-130 };
const banco=JSON.parse(readFileSync(new URL('../../data/boneco/acervo.json',import.meta.url)));
const poses = {...posesMontadas(),...banco.poses}, seqs = [...sequencias(),...banco.sequencias];
const focos = JSON.parse(readFileSync(new URL('../../data/boneco/focos.json',import.meta.url)));
const largura=126, altura=84;
function escolher(pose, alvo, inicial) {
  const {em,raio} = lugar(pose,alvo);
  let maior = -Infinity, camera;
  for (const altura3d of (pose.voce.quadril[1]>100 ? [8,18,28] : [18,36,56,72])) for (let giro=-180;giro<180;giro+=15) {
    const quadro = enquadrar([pose],{giro,altura:altura3d},largura,altura);
    const {dono,profundidade} = renderizar(pose,{largura,altura,quadro,sombra:false});
    const [x,y,z] = naTela(quadro,em,largura,altura);
    const frente = profundidade[Math.floor(y)*largura+Math.floor(x)];
    const area = [0,0];
    for (const d of dono) if (d && d<=38) area[d<=19?0:1]++;
    // Favorece o contato livre, os dois corpos identificáveis e a orientação da ficha.
    const nota = -altura3d*2.5 + Math.min(...area) + .2*(area[0]+area[1]) -
      12*Math.max(0,frente-z-raio) - Math.abs((giro-inicial+540)%360-180)*.45;
    if (nota>maior) { maior=nota; camera=[giro,altura3d]; }
  }
  return camera;
}
const lotes=[], fotos=[];
for (const [nome,indices] of roteiros) {
  const itens={};
  for (const [id,n] of Object.entries(indices)) {
    const s=seqs.find(x=>x.tecnica_id===id), p=poses[s.quadros[n].pose];
    const camera=id in vistas ? [vistas[id],24] : escolher(p,focos[id][n][1],s.camera?.[0]??-26);
    itens[id]=[n,...camera];
    fotos.push([id,p,camera,{modelar:modelarCorpo}]);
  }
  lotes.push([nome,itens]);
}
const linhas=lotes.map(([nome,itens])=>'  ['+JSON.stringify(nome)+', {\n'+Object.entries(itens).map(([id,v])=>'    '+id+': '+JSON.stringify(v)).join(',\n')+'\n  }]');
writeFileSync(new URL('../../public/js/jogos/capas-exame.js',import.meta.url),
  '// Gerado por tools/boneco/capas.mjs · quadro, giro e altura.\nexport const lotes = [\n'+linhas.join(',\n')+'\n];\n');
writeFileSync(new URL('capas-05-08.png',import.meta.url),folha(fotos.slice(0,40),{colunas:5,tamanho:210}));
writeFileSync(new URL('capas-09.png',import.meta.url),folha(fotos.slice(40),{colunas:5,tamanho:210}));
