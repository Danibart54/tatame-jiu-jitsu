import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {inspecionar} from '../videos/projeto.mjs';

function exemplo(t) {
  const raiz=mkdtempSync(join(tmpdir(),'tatame-projeto-'));
  t.after(()=>rmSync(raiz,{recursive:true,force:true}));
  function gravar(arquivo,dados) {
    const caminho=join(raiz,arquivo);
    mkdirSync(dirname(caminho),{recursive:true});
    writeFileSync(caminho,typeof dados==='string'?dados:JSON.stringify(dados));
  }
  const tecnicas=[
    {id:'G01',nome:'Triângulo',ligacoes:[{id:'G02'}]},
    {id:'G02',nome:'Armlock',ligacoes:[{id:'G01'}]}
  ];
  gravar('firebase.json',{hosting:{public:'public'}});
  gravar('public/index.html','<html lang="pt-BR"><meta content="width=device-width"><main><img alt=""></main></html>');
  gravar('public/css/app.css',':focus-visible {outline:solid}');
  gravar('public/js/estado.js','export const valor=1');
  gravar('public/js/telas/hoje.js',"import {valor} from '../estado.js';");
  gravar('public/data/tecnicas.json',{tecnicas,redirecionados:{G03:'G01'}});
  gravar('public/data/trilhas.json',{sequencia:[{id:'seq',ids:['G01','G02']}],principio:[],bloco:[]});
  gravar('public/sw.js',"const ARQUIVOS=['./','index.html','css/app.css','js/estado.js','js/telas/hoje.js','data/tecnicas.json','data/trilhas.json'];");
  return {gravar,tecnicas,revisar:()=>inspecionar(raiz)};
}

test('revisão de projeto produz três assinaturas estáveis, independentes da duração e da fila privada',t=>{
  const {gravar,revisar}=exemplo(t);
  const antes=revisar();
  assert.deepEqual(antes.map(r=>r.agente),['arquiteto-projeto','designer-visual','organizador-base']);
  for(const item of antes) {
    assert.equal(item.resultado.total,0);
    assert.ok(item.duracaoMs>=0 && item.entrada.arquivos>0);
    assert.match(item.assinatura,/^[a-f0-9]{64}$/);
  }
  const mudancas=()=>revisar().filter((r,i)=>r.assinatura!==antes[i].assinatura).map(r=>r.etapa);
  gravar('videos/curadoria.json','privado');
  assert.deepEqual(mudancas(),[]);
  gravar('public/css/app.css','body {transition:all 1s}');
  assert.deepEqual(mudancas(),['interface']);
  gravar('public/data/trilhas.json',{sequencia:[{id:'seq',ids:['G88']}],principio:[],bloco:[]});
  assert.deepEqual(mudancas(),['interface','organizar']);
});

test('arquiteto detecta publicação ampla, cache desatualizado e dependências inválidas sem executar o módulo',t=>{
  const {gravar,revisar}=exemplo(t);
  gravar('firebase.json',{hosting:{public:'.'}});
  gravar('public/js/estado.js',"import './telas/hoje.js'; import './apagado.js'; throw Error();");
  gravar('public/js/novo.js','');
  const [tarefa]=revisar();
  const texto=tarefa.resultado.alertas.join('\n');
  for(const trecho of ['firebase.json','telas/hoje.js','apagado.js','novo.js']) assert.ok(texto.includes(trecho));
  assert.equal(tarefa.resultado.bloqueantes,3);
});

test('designer aponta problemas de acessibilidade no HTML, CSS e mídia gerada por tela',t=>{
  const {gravar,revisar}=exemplo(t);
  gravar('public/index.html','<html><meta content="width=device-width,user-scalable=no"><img src="a.svg"></html>');
  gravar('public/js/telas/hoje.js','const player="<iframe></iframe>";');
  gravar('public/css/app.css',':root{--sol:#ffff00} body {font-size:13px; transition:all 1s}');
  const {resultado}=revisar()[1];
  const texto=resultado.alertas.join('\n');
  for(const trecho of ['lang','main','ampliar','alt','iframe','foco','movimento reduzido','16 px','--sol']) assert.ok(texto.includes(trecho));
  assert.equal(resultado.bloqueantes,0);
});

test('organizador verifica IDs estáveis, nomes coincidentes, grafo, trilhas e JSON quebrado',t=>{
  const {tecnicas,gravar,revisar}=exemplo(t);
  tecnicas[0].ligacoes[0].id='G99';
  tecnicas[1].nome='Triangulo';
  gravar('public/data/tecnicas.json',{tecnicas,redirecionados:{G01:'G02'}});
  gravar('public/data/trilhas.json',{sequencia:[{id:'seq',ids:['G88']}],principio:[],bloco:[]});
  const {resultado}=revisar()[2];
  assert.equal(resultado.bloqueantes,3);
  const texto=resultado.alertas.join('\n');
  for(const trecho of ['G99','Compare','redirecionamento','G88']) assert.ok(texto.includes(trecho));
  gravar('public/data/tecnicas.json','{');
  assert.match(revisar()[2].resultado.alertas[0],/JSON inválido/);
});
