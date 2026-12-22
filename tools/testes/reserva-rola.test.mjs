import {test} from 'node:test';
import assert from 'node:assert/strict';
import {modelo,reservarRola} from '../videos/reserva-rola.mjs';
import {validar} from '../analisar-rola.mjs';
import {lerMomentos} from '../../public/js/regras/revisar-rola.js';

function banco(){
  let remoto={fila:{modelo},cota:{inicio:1,limites:{modelo,rpm:5,tpm:250000,rpd:20,gratuito:true},historico:[]}};
  return ()=>{
    const dados=structuredClone(remoto);
    return {dados,salvar:()=>{remoto=structuredClone(dados);}};
  };
}

test('reserva antes do envio, mantém operações paralelas e não guarda o conteúdo',async()=>{
  const carregar=banco();
  await reservarRola(async()=>{
    const {dados,salvar}=carregar();
    assert.equal(dados.cota.historico[0].estado,'reservado');
    dados.fila.outro=1;
    salvar();
    return {usageMetadata:{totalTokenCount:55,promptTokenCount:40},candidates:['privado']};
  },carregar);
  const {dados}=carregar();
  assert.equal(dados.cota.historico[0].total,55);
  assert.equal(dados.fila.outro,1);
  assert.ok(!JSON.stringify(dados).includes('privado'));
});

test('sem reserva compartilhada, com cota cheia ou fora do plano gratuito nunca envia',async()=>{
  let chamadas=0;
  const consultar=async()=>{chamadas++};
  const carregar=banco();
  await assert.rejects(reservarRola(consultar,()=>({...carregar(),salvar(){throw Error('corrida')}})),/corrida/);
  const {dados,salvar}=carregar();
  dados.cota.limites.gratuito=false;
  salvar();
  await assert.rejects(reservarRola(consultar,carregar),/gratuita/);
  dados.cota.limites.gratuito=true;
  dados.cota.historico=Array.from({length:18},()=>({entrada:10,em:Date.now()}));
  salvar();
  await assert.rejects(reservarRola(consultar,carregar),/Teto/);
  assert.equal(chamadas,0);
});

test('429 pausa a fila compartilhada sem repetir o envio',async()=>{
  const carregar=banco(),ate=Date.now()+90000;
  await assert.rejects(reservarRola(async()=>{throw Object.assign(Error('limite'),{ate,status:429})},carregar));
  assert.equal(carregar().dados.cota.ate,ate);
  assert.equal(carregar().dados.cota.historico[0].estado,429);
});

test('relatório do CLI pode ser lido no aparelho e rejeita intervalos inválidos',()=>{
  const m={inicio_seg:0,fim_seg:4,tipo:'postura',observacao:'Rever base',tecnica_id:'G03'};
  const json=JSON.stringify({momentos:[m]});
  assert.deepEqual(lerMomentos(validar(json,6),6,new Map([['G03',{}]])),[m]);
  assert.throws(()=>validar(json,3));
});
