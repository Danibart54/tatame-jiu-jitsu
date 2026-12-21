import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {proporQuiz,propostaAula} from './aulas-guias.mjs';
import {analisarVideo} from './apis.mjs';
import {curadoria} from './curadoria.mjs';
import {consolidarResultados} from './acervo.mjs';
import {controle,gravarEstado} from './cota.mjs';
import {pesos} from './qualidade.mjs';
import {temExtras} from './substituicoes.mjs';
import {expansao} from './expansao.mjs';

const [guia]=JSON.parse(readFileSync(new URL('../../data/guias.json',import.meta.url)));
const youtube_id='abcdefghijk';
const trecho={tecnica_id:guia.id,inicio_seg:8,fim_seg:19,confianca:'alta',evidencia:'O atleta apoia o antebraço livre no chão antes de sentar.'};
const criterios=Object.fromEntries(Object.keys(pesos).map(k=>[k,92]));
const nota={nota:92,criterios};
const qualidade={[guia.id]:nota};
const q={tipo:'momento_video',inicio_seg:8,enunciado:'Qual ação sustenta a subida quando o passador vira de lado?',
  correta:0,alternativas:['Apoia o antebraço livre no chão','Puxa a faixa com as duas mãos','Recua a perna de baixo','Gira o tronco em direção ao joelho'],
  explicacoes:['O apoio cria uma base para sentar ao lado do quadril.','As duas pegadas retiram o apoio necessário para subir.',
    'Recuar a perna libera o controle da meia guarda.','Essa rotação afasta o peito das costas do parceiro.']};

test('aula de guia usa uma reserva, salva rascunho privado e não exporta candidato',async t=>{
  const raiz=mkdtempSync(join(tmpdir(),'aula-guia-'));
  const ambiente=process.env;
  process.env={...ambiente,GEMINI_API_KEY:'teste',GEMINI_MODEL:'gemini-3.6-flash'};
  t.after(()=>{process.env=ambiente; rmSync(raiz,{recursive:true,force:true});});
  const dir=join(raiz,'videos');
  mkdirSync(join(raiz,'public/data'),{recursive:true});
  gravarEstado(join(raiz,'public/data/tecnicas.json'),{tecnicas:[]});
  const b=curadoria(raiz);
  b.gerar();
  gravarEstado(join(raiz,'data/videos/analises.json'),{});
  b.candidato(youtube_id,guia.id,guia.nome);
  b.verificar(b.listar(),[{youtube_id,disponivel:true,duracao_seg:70,titulo:'Teste'}]);
  controle(dir,()=>Date.now()-2*86400000).configurar({gratuito:true,rpm:5,rpd:20,tpm:250000});
  const f=t.mock.method(globalThis,'fetch',async(url,req)=>{
    const pedido=JSON.parse(req.body);
    assert.ok(pedido.generationConfig.responseSchema.properties.quiz_guia);
    assert.ok(req.body.includes(guia.passos[0]));
    assert.ok(!req.body.includes('aluno_privado'));
    const dados={trechos:[trecho],qualidade:[{tecnica_id:guia.id,criterios,justificativa:'Apoio visível'}],
      quiz_guia:[{...q,aprovado:true},{...q,tipo:'detalhe',inicio_seg:-1,enunciado:'Qual apoio facilita levar o quadril para fora?',alternativas:['Apoie o antebraço livre no chão',...q.alternativas.slice(1)]}]};
    return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(dados)}]}}],usageMetadata:{totalTokenCount:100}});
  });
  const original=b.obter(youtube_id);
  const r=await analisarVideo({...original,aluno:'aluno_privado'},dir);
  const v=b.analisar(original,consolidarResultados([r]));
  const [candidato]=expansao([v],{expansao:[youtube_id]},[guia]);
  assert.equal(f.mock.callCount(),1);
  assert.equal(controle(dir).resumo().uso.rpd,1);
  assert.equal(candidato.aula.completo,false);
  assert.equal(candidato.aula.trechoAprovado,false);
  assert.equal(candidato.aula.perguntas.length,2);
  const [video,geral]=candidato.aula.perguntas.map(x=>x.pergunta);
  assert.equal(video.timestamp_seg,8);
  assert.equal(video.youtube_id,youtube_id);
  assert.equal(video.aprovado,undefined);
  assert.equal(geral.youtube_id,undefined);
  assert.equal(b.exportar(),0);
  const aprovado=b.revisar({...v,status:'aprovado',confirmado:true});
  assert.equal(propostaAula(aprovado,guia).trechoAprovado,true);
  assert.equal(b.exportar(),0);
  assert.equal(propostaAula({...v,status:'rejeitado'},guia),undefined);
  assert.equal(propostaAula({...v,trechos:[]},guia),undefined);
  assert.equal(propostaAula(v,{...guia,cuidado:'Outro cuidado'}),undefined);
  assert.equal(propostaAula({...v,trechos:[{...trecho,evidencia:'Outra ação.'}]},guia).perguntas.length,1);
});

test('recusa gabarito inventado, sem evidência válida, baixa segurança ou explicações repetidas',()=>{
  const ler=(pergunta=q,evidencia=trecho,notas=qualidade)=>proporQuiz([pergunta],guia,youtube_id,[evidencia],notas);
  assert.equal(ler().length,1);
  for(const pergunta of [{...q,correta:1},{...q,inicio_seg:9},{...q,explicacoes:Array(4).fill('Igual em todas')},
    {...q,tipo:'erro',inicio_seg:-1,correta:2},{...q,correta:'0'},
    {...q,alternativas:[...q.alternativas.slice(0,3),'No chão antes de sentar']}]) assert.deepEqual(ler(pergunta),[]);
  for(const t of [{...trecho,confianca:'baixa'},{...trecho,fim_seg:50},{...trecho,tecnica_id:'WQ77'}]) assert.deepEqual(ler(q,t),[]);
  assert.deepEqual(ler(q,trecho,{[guia.id]:{...nota,criterios:{...criterios,seguranca:40}}}),[]);
});

test('uma segunda pesquisa de guia só acontece sem fonte compatível e respeita revisão anterior',()=>{
  const busca={guia:true,tecnica_id:guia.id,candidatos:[youtube_id]};
  const lote={pesquisas:[busca]};
  const v={youtube_id,oficial:false,tecnicas:[guia],trechos:[],modelo:'teste',avaliadoEm:'2026-12-21'};
  assert.ok(temExtras([v],lote,[guia]));
  assert.ok(!temExtras([{...v,revisado:'2026-12-22',status:'rejeitado'}],lote,[guia]));
  assert.ok(!temExtras([{...v,trechos:[trecho],qualidade}],lote,[guia]));
  assert.ok(!temExtras([v],{pesquisas:[busca,busca]},[guia]));
});
