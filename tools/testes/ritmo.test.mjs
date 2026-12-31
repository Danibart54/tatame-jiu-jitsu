import test from 'node:test';
import assert from 'node:assert/strict';
import {saudeFila} from '../videos/disponibilidade.mjs';

test('painel conta dias parados, recortes publicados e falhas sem expor registros',()=>{
  const agora=Date.now(),lote={pendentes:['x','y'],servicoAte:agora+5000};
  const tecnicas=[{bloco:1,videos:[{youtube_id:'x'}]},{bloco:2,videos:[{recortes:[{}]}]},{bloco:11}];
  const medir=l=>saudeFila(l,lote,{},[{estado:503,em:agora},{estado:429,em:agora}],tecnicas,agora);
  assert.equal(medir([]).dias,null);
  const r=medir([{oficial:true,avaliadoEm:new Date(agora).toISOString()}]);
  assert.deepEqual([r.dias,r.exame,r.faltam,r.comCandidato,r.temporarias,r.limites,r.ate],[14,2,1,1,1,1,agora+5000]);
});
