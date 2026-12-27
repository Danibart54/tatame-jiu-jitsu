import { test } from 'node:test';
import assert from 'node:assert/strict';
import { acelerar, cancelarVolume, resolucao, volumeAtivo } from '../../public/js/jogos/renderizador.js';

test('o renderizador descarta atrasos e restaura a tela parada mesmo se a GPU falhar', t => {
  const pedidos = [], exibidos = [], fechados = [];
  let worker, retomadas = 0;
  const originais = ['Worker','ImageBitmapRenderingContext','OffscreenCanvas','document'].map(k=>[k,globalThis[k]]);
  t.after(()=>{
    for(const [k,v] of originais) {
      if(v===undefined) delete globalThis[k];
      else globalThis[k]=v;
    }
  });
  globalThis.Worker = class {
    constructor(){ worker=this; }
    postMessage(m){ pedidos.push(m); }
    terminate(){}
  };
  globalThis.OffscreenCanvas = globalThis.ImageBitmapRenderingContext = class {};
  globalThis.document = {createElement:()=>({
    setAttribute(){},
    getContext:()=>({ transferFromImageBitmap:imagem=>exibidos.push(imagem.id) }),
    remove(){this.isConnected=false;},
  })};
  const tela = {isConnected:true,style:{},after(c){ c.isConnected=true; }};
  const mandar = pose => acelerar(tela,pose,{},[],340,220,()=>retomadas++);
  const receber = id => worker.onmessage({data:{id,imagem:{id,width:340,height:220,close(){fechados.push(id);}}}});
  for(let i=1;i<=10;i++) assert.ok(mandar(i));
  assert.deepEqual(pedidos.map(p=>p.pose),[1,2]);
  receber(1);
  assert.deepEqual(pedidos.map(p=>p.pose),[1,2,10]);
  assert.equal(tela.style.visibility,'hidden');
  cancelarVolume(tela);
  receber(2);
  receber(3);
  assert.deepEqual(exibidos,[1]);
  assert.deepEqual(fechados,[1,2,3]);
  assert.equal(tela.style.visibility,'');
  mandar(11);
  worker.onerror();
  assert.equal(retomadas,1);
  assert.equal(volumeAtivo(),false);
  assert.equal(mandar(12),false);
  assert.equal(resolucao(tela,320,2),1);
  assert.ok(resolucao(tela,1280,2)*1280<=900);
});
