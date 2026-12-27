// Compara a silhueta da animação com o desenho parado em ângulos distintos.
import { abrirNavegador } from './navegador.mjs';
import assert from 'node:assert/strict';

const {origem,enviar,js,ate,fechar}=await abrirNavegador({trocar:(a,d)=>a.endsWith('index.html')?Buffer.from('<!doctype html><title>Teste 3D</title>'):d});
try {
  await enviar('Page.navigate',{url:origem+'/index.html'});
  assert.ok(await ate('document.readyState==="complete" && location.protocol==="http:"'));
  const resultados = await js(`(async()=>{
    const {carregarBonecos}=await import('/js/jogos/acervo.js');
    const {enquadrar,renderizar}=await import('/js/jogos/boneco3d.js');
    const {modelarCorpo}=await import('/js/jogos/maos.js');
    const worker=new Worker('/js/jogos/volume-gl.js',{type:'module'});
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
    const width=canvas.width=360,height=canvas.height=238;
    const resultados=[];
    try {
      for(const [bloco,id,giro,altura] of [[5,'G04',-34,24],[3,'S20',50,53],[8,'M07',-95,53],[3,'S04',0,88]]){
        const banco=await carregarBonecos(bloco);
        const s=banco.sequencias.find(x=>x.tecnica_id===id);
        const pose=banco.poses[s.quadros[1].pose],quadro=enquadrar([pose],{giro,altura},width,height);
        const imagem=await new Promise((ok,erro)=>{
          const prazo=setTimeout(()=>erro(Error('Tempo esgotado')),10000);
          worker.onmessage=e=>{clearTimeout(prazo);ok(e.data.imagem)};
          worker.onerror=()=>erro(Error('Falha no worker'));
          worker.postMessage({id,pose,quadro,width,height,destaque:[]});
        });
        if(!imagem) throw Error('WebGL 2 indisponível');
        ctx.clearRect(0,0,width,height);
        ctx.drawImage(imagem,0,0);
        imagem.close();
        const a=ctx.getImageData(0,0,width,height).data;
        const b=renderizar(pose,{largura:width,altura:height,quadro,sombra:false,modelar:modelarCorpo});
        let total=0,diferentes=0,cores=0,sombra=0;
        for(let i=0;i<a.length;i+=4){
          if(a[i+3]>0 && a[i+3]<255) sombra++;
          if(a[i+3]<255&&!b[i+3])continue;
          total++;
          if(a[i+3]!==b[i+3])diferentes++;
          // Faixas neutras e contornos não identificam o atleta pela cor.
          const amarelo=a[i]-a[i+2], dono=b.dono[i/4];
          if(dono && Math.abs(amarelo)>24 && (amarelo>0)!==(dono>19))cores++;
        }
        resultados.push({id,total,diferentes,cores,sombra});
      }
      return resultados;
    } finally {worker.terminate()}
  })()`);
  console.table(resultados);
  for(const r of resultados){
    assert.ok(r.sombra>0,r.id+' · sombra de contato');
    assert.ok(r.total>1000 && r.diferentes/r.total<.01,r.id+' · silhueta');
    assert.ok(r.cores/r.total<.01,r.id+' · cor do atleta visível');
  }
} finally {await fechar()}
