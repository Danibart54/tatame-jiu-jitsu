import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync,mkdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {compararDados,inspecionarConteudo} from '../videos/fiscal.mjs';

const geral={enunciado:'Onde apoiar?',alternativas:['Pé','Mão','Braço','Joelho']};
const guia={id:'A',videos:[{youtube_id:'video'}],perguntas:[geral]};
const recorte={youtube_id:'video',tecnica_id:'A',inicio_seg:4,fim_seg:12};
const analises={video:{status:'aprovado',trechos:[{...recorte,inicio_seg:2,evidencia:'Movimento observado'}]}};

test('bloqueia pacotes ausentes, extras e alterados mesmo com versão idêntica, sem escrever na entrega',t=>{
  const dir=mkdtempSync(join(tmpdir(),'teste-fiscal-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const gerados=join(dir,'gerados'), enviados=join(dir,'publicados');
  for(const pasta of [gerados,enviados]) {
    mkdirSync(pasta);
    writeFileSync(join(pasta,'biblioteca.json'),'{"versao":"1"}');
    writeFileSync(join(pasta,'quiz-0.json'),'{"versao":"1","perguntas":{}}');
  }
  assert.deepEqual(compararDados(gerados,enviados).erros,[]);
  rmSync(join(enviados,'quiz-0.json'));
  writeFileSync(join(enviados,'biblioteca.json'),'{"versao":"1","alterado":true}');
  writeFileSync(join(enviados,'extra.json'),'{}');
  assert.deepEqual(compararDados(gerados,enviados).erros,[
    'biblioteca.json · arquivo desatualizado','quiz-0.json · arquivo ausente','extra.json · arquivo fora da geração'
  ]);
  assert.equal(readFileSync(join(enviados,'extra.json'),'utf8'),'{}');
});

test('bloqueia repetição de questão e de alternativa ignorando pontuação e ordem',()=>{
  const outra={...guia,id:'B',perguntas:[{...geral,enunciado:'Onde APOIAR!',alternativas:geral.alternativas.toReversed()}]};
  const erros=inspecionarConteudo({tecnicas:[guia,outra]},{});
  assert.match(erros[0],/idêntica/);
  outra.perguntas[0].alternativas[0]='PE!';
  assert.match(inspecionarConteudo({tecnicas:[outra]},{})[0],/alternativas repetidas/);
  assert.match(inspecionarConteudo({tecnicas:[{...guia,perguntas:[geral,geral]}]},{})[0],/enunciado repetido/);
});

test('revisão exige vídeo da ficha, técnica, intervalo válido e evidência aprovada',()=>{
  const conferir=(refs,a=analises)=>inspecionarConteudo({tecnicas:[{...guia,perguntas:[{...geral,revisoes_video:refs}]}]},a);
  assert.deepEqual(conferir([]),[]);
  assert.deepEqual(conferir([recorte]),[]);
  assert.equal(conferir([recorte,recorte]).length,1);
  for(const mudanca of [{inicio_seg:1},{inicio_seg:12},{fim_seg:13},{tecnica_id:'B'},{youtube_id:'outro'}])
    assert.equal(conferir([{...recorte,...mudanca}]).length,1);
  assert.equal(conferir([recorte],{video:{...analises.video,status:'revisao'}}).length,1);
  const especifica={...geral,youtube_id:'video',timestamp_seg:4};
  assert.match(inspecionarConteudo({tecnicas:[{...guia,perguntas:[especifica]}]},analises)[0],/falta o recorte/);
});

test('distingue variações de posição e bloqueia a mesma sequência copiada para outro nome',()=>{
  const t={...guia,posicao_partida:'Guarda',posicao_chegada:'Montada',passos:['Controlar o braço','Girar']};
  const g={...t,id:'B',nome:'Outro nome'};
  assert.match(inspecionarConteudo({tecnicas:[t],guias:[g]},{} )[0],/mesmos passos/);
  assert.deepEqual(inspecionarConteudo({tecnicas:[t],guias:[{...g,posicao_chegada:'Lateral'}]},{}),[]);
});
