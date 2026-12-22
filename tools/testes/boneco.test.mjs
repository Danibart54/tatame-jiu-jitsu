import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {esqueleto,interpolar,espelhar,trocar,mover,desenhar,desenharCima} from '../../public/js/jogos/boneco.js';

const {poses,sequencias}=JSON.parse(readFileSync(new URL('../../data/boneco/acervo.json',import.meta.url)));
const distancia=(a,b)=>Math.hypot(...a.map((n,i)=>n-b[i]));
test('os segmentos mantêm o comprimento entre poses e o membro não atravessa o piso',()=>{
  for(const s of sequencias)for(const {quadros} of [s,s.erro]){
    for(const [i,q] of quadros.slice(1).entries()){
      const a=poses[quadros[i].pose],b=poses[q.pose];
      let anterior;
      for(let k=0;k<=100;k++){
        const pose=interpolar(a,b,k/100);
        assert.deepEqual(pose.ordem,k<50?a.ordem:b.ordem);
        const m=esqueleto(pose);
        const juntas=m.membros.flatMap(x=>x.pontos);
        if(anterior)juntas.forEach((p,j)=>assert.ok(distancia(p,anterior[j])<12,'salto de articulação em '+q.pose));
        anterior=juntas;
        for(const {pontos:[r,j,f],braco} of m.membros){
          assert.ok(Math.abs(distancia(r,j)-(braco?68:92))<.001);
          assert.ok(Math.abs(distancia(j,f)-(braco?62:87))<.001);
          assert.ok(Math.min(r[1],j[1],f[1])>=12);
        }
      }
    }
  }
});
test('espelhar e trocar papéis são reversíveis e uma cópia pode ser ajustada',()=>{
  for(const a of Object.values(poses)){
    const p=structuredClone(a);
    trocar(p);trocar(p);
    assert.deepEqual(p,a);
    espelhar(p);espelhar(p);
    const antes=esqueleto(a),depois=esqueleto(p);
    antes.membros.forEach((m,i)=>m.pontos.forEach((v,j)=>assert.ok(distancia(v,depois.membros[i].pontos[j])<.001)));
    mover(p,'voce','quadril',0,6,0);
    assert.notEqual(a.voce.quadril[0],p.voce.quadril[0]);
    mover(p,'parceiro','braco_e',2,30,20);
    assert.doesNotMatch(desenhar(p),/NaN|undefined|Infinity/);
  }
});

test('na fuga, o quadril sai para longe do parceiro e o ombro quase não anda',()=>{
  for(const [a,b] of [['s02-1','s02-2'],['d05-1','d05-2'],['s04-0','s04-1']]){
    const x=esqueleto(poses[a]),y=esqueleto(poses[b]);
    assert.ok(Math.abs(y.azul.quadril[2]-x.azul.quadril[2])>=45,b+' · o quadril não saiu para o lado');
    assert.ok(distancia(x.azul.ombro,y.azul.ombro)<25,b+' · o corpo inteiro deslizou');
    // Nos 100 kg e no kesa o parceiro está do outro lado; na montada, a perna que sai é a de perto.
    if(b!=='s02-2')assert.ok(Math.abs(y.azul.quadril[2]-x.laranja.quadril[2])>Math.abs(x.azul.quadril[2]-x.laranja.quadril[2])+40,b);
    else assert.ok(y.azul.quadril[2]<x.azul.quadril[2]);
  }
});
test('o destaque clareia o resto do corpo e a vista de cima desenha todas as poses',()=>{
  for(const p of Object.values(poses)){
    assert.doesNotMatch(desenharCima(p,['voce.tronco']),/NaN|undefined|Infinity/);
    assert.notEqual(desenhar(p,['voce.braco_e']),desenhar(p));
  }
  for(const s of sequencias)for(const {quadros} of [s,s.erro])for(const q of quadros)assert.ok(q.destaque?.length,s.tecnica_id+' sem destaque');
});
test('as seis fichas do exame têm execução completa, erro distinto e posições compatíveis',()=>{
  const ler=nome=>JSON.parse(readFileSync(new URL('../../public/data/'+nome+'.json',import.meta.url)));
  const banco=ler('bonecos'),base=ler('tecnicas'),cat=ler('posicoes');
  for(const id of ['S01','S02','S04','S08','S09','D05']){
    const t=base.tecnicas.find(t=>t.id===id);
    const s=banco.sequencias.find(s=>s.tecnica_id===id);
    assert.ok(base.tecnicasComBoneco.includes(id)&&s);
    assert.deepEqual([...new Set(s.quadros.map(q=>q.passo))],t.passos.map((_,i)=>i));
    const pos=q=>banco.poses[q.pose].posicao;
    assert.equal(pos(s.quadros[0]),cat.textos[t.posicao_partida]);
    assert.equal(pos(s.quadros.at(-1)),cat.textos[t.posicao_chegada]);
    assert.notEqual(desenhar(banco.poses[s.quadros.at(-1).pose]),desenhar(banco.poses[s.erro.quadros.at(-1).pose]));
  }
});
