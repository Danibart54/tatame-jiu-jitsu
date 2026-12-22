// Verifica a mesma geometria usada no HTML portátil, sem exigir DOM.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
const ler=nome=>readFileSync(new URL(nome,import.meta.url),'utf8');
const codigo=ler('index.html').split('<script>')[1].split('function desenhar')[0];
const {modelo,passos,erro}=runInNewContext(codigo+';({modelo,passos,erro})');
const ficha=JSON.parse(ler('../../public/data/tecnicas.json')).tecnicas.find(t=>t.id==='S01');
assert.deepEqual([...passos],ficha.passos);
assert.equal(erro,ficha.erro_comum);
const distancia=(a,b)=>Math.hypot(...a.map((n,i)=>n-b[i]));
for(const falha of [false,true]){
  let anterior;
  for(let i=0;i<=300;i++){
    const atual=modelo(i/100,falha);
    for(const c of [atual.azul,atual.laranja]){
      assert.ok(Math.abs(distancia(c.ombro,c.quadril)-130)<1e-6);
      assert.ok(c.cabeca[1]>=30);
    }
    for(const [k,{pontos,braco}] of atual.membros.entries()){
      for(const [j,p] of pontos.entries()){
        assert.ok(p.every(Number.isFinite) && p[1]>=13.99,'articulação fora do tatame');
        if(anterior) assert.ok(distancia(p,anterior.membros[k].pontos[j])<12,'salto de articulação');
        if(j) assert.ok(Math.abs(distancia(p,pontos[j-1])-(braco?[68,62]:[92,87])[j-1])<1e-6);
      }
    }
    const mao=atual.membros[2].pontos[2];
    if(falha && i>=170) assert.ok(mao[1]<=15,'a mão livre precisa apoiar');
    if(!falha && i<=200) assert.ok(distancia(mao,atual.membros[3].pontos[2])<1,'punho solto');
    if(i===300)assert.equal(atual.azul.ombro[1]>atual.laranja.ombro[1],!falha);
    anterior=atual;
  }
}
console.log('S01 · ficha e 602 amostras conferidas');
