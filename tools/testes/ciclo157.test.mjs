import test from 'node:test';
import assert from 'node:assert/strict';
import { leituraJogo } from '../../public/js/regras/leitura.js';
import { priorizarErros } from '../../public/js/regras/simulado.js';
import { revisarTabela, distanciaNutricional } from '../../prato/src/regras/nutricao.ts';
import { recorteTreinos, focoSemanal } from '../../jornada/src/regras/agentes.ts';
import { situacaoOperacional } from '../videos/central.mjs';
import { coordenador } from '../videos/coordenador.mjs';
import { auditarPedagogia } from '../videos/pedagogia.mjs';

test('perfil, reincidência por sessão e sequência somente com ligação autorizada',()=>{
  const tecnicas=[{id:'A',objetivo_tipo:'finalizar',ligacoes:[{tipo:'defesa',id:'D'}],sugestoesJogo:['D']},
    {id:'D'},{id:'P',objetivo_tipo:'passar',ligacoes:[{tipo:'continuacao',id:'B'}],sugestoesJogo:['B']},
    {id:'B',ligacoes:[{tipo:'continuacao',id:'P'}],sugestoesJogo:['P']}];
  const golpe={tecnicaId:'A',resultado:'finalizacao'};
  const treinos=['2026-03-31','2026-03-30','2026-03-29','2026-03-01','2026-04-01'].map(data=>({
    data,placar:{eu:[{tecnicaId:'P',resultado:'passagem'}],sofri:[golpe,golpe]}}));
  const ler=()=>leituraJogo({treinos},tecnicas,'2026-03-31');
  const r=ler();
  assert.equal(r.atual.nome,'Passador');
  assert.deepEqual(r.alertas[0].n,[1,3]);
  assert.equal(r.alertas[0].defesa.id,'D');
  assert.deepEqual(r.combo.passos.map(t=>t.id),['P','B']);
  tecnicas[2].sugestoesJogo=[];
  assert.equal(ler().combo,undefined);
});
test('simulado pondera dias distintos de erro sem repetir nem adicionar fichas',()=>{
  const lista=[{id:'A'},{id:'B'}];
  const analises=['A1','A1','B1','B2'].map(([tecnicaId,d])=>({tecnicaId,data:'2026-02-0'+d,acertos:1,total:3}));
  assert.deepEqual(priorizarErros(lista,{analises},'2026-02-01','2026-02-28'),[lista[1],lista[0]]);
});
test('triagem sinaliza energia incoerente e valoriza proximidade de macros',()=>{
  assert.equal(revisarTabela([{id:'x',g:[600,1,0,0,0]}]).length,1);
  const a={kcal:100,p:25,g:0,c:0};
  assert.ok(distanciaNutricional(a,{...a,kcal:101})<distanciaNutricional(a,{...a,c:25,p:0}));
});
test('dias sem peso ficam fora do recorte e dor tem prioridade sobre metas',()=>{
  const dias=['01','02','03','04'].map(d=>({data:'2026-01-'+d,treinos:1,sono:0,energia:0,dor:2,valido:true,comeu:{kcal:1500},minutos:50}));
  const pesos=dias.slice(0,3).map(d=>({data:d.data,peso:80}));
  assert.equal(recorteTreinos(dias,pesos).n,3);
  assert.equal(recorteTreinos(dias,pesos.slice(1)).kcal,null);
  assert.match(focoSemanal(dias),/profissional/);
});
test('painel desconta saldo local e distingue janelas de reservas incertas',()=>{
  const r=situacaoOperacional({pendentes:['a','a'],parciais:{a:{resultados:[{}]}}},[{estado:'incerta'}],
    {limites:{rpd:18,tpm:225000},uso:{rpd:16,tpm:1000}});
  assert.deepEqual(r,{pendentes:1,parciais:1,incertas:1,falhas:0,rpd:2,tpm:224000,ate:null});
});
test('verificações simultâneas dividem a chamada e liberam a chave depois',async()=>{
  let n=0;
  const c=coordenador({tecnicas:[],conectores:{verificar:async()=>{n++;return [];}}});
  await Promise.all([c.verificar(['a']),c.verificar(['a'])]);
  assert.equal(n,1);
  await c.verificar(['a']);
  assert.equal(n,2);
});
test('auditoria encontra distratores distintos só pelo artigo',()=>{
  const [r]=auditarPedagogia([{id:'X',perguntas:[{enunciado:'Como estabilizar?',alternativas:['segure o braço','segure braço','avance','recue'],correta:0}]}]);
  assert.ok(r.alertas.some(x=>x.includes('apenas por artigos')));
});
