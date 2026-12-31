import {aulasAutomaticas,exportarAlternativas} from '../videos/aulas-auto.mjs';
import {ampliar} from '../videos/expansao.mjs';
import {portuguesPendente} from '../videos/substituicoes.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {fonteGuias,proporQuiz,propostaAula} from '../videos/aulas-guias.mjs';
import {analisarVideo} from '../videos/apis.mjs';
import {curadoria} from '../videos/curadoria.mjs';
import {consolidarResultados} from '../videos/acervo.mjs';
import {controle,gravarEstado} from '../videos/cota.mjs';
import {pesos} from '../videos/qualidade.mjs';
import {temExtras} from '../videos/substituicoes.mjs';
import {expansao} from '../videos/expansao.mjs';

// Guia congelado: o GU01 virou técnica, e estes testes dependem do texto dele, não de estar na base.
const guia={"id": "GU01", "nome": "Entrada na guarda polvo (octopus)", "grupo": "Guardas e raspagens", "posicao_partida": "Meia guarda de lado", "posicao_chegada": "Guarda polvo", "passos": ["Quando o passador virar o tronco para suas pernas, passe o braço por cima das costas dele.", "Apoie o antebraço livre no chão e sente ao lado do quadril dele.", "Abrace a cintura e acompanhe o movimento com o peito junto às costas."], "cuidado": "Se ele recuperar a posição de frente, recomponha o escudo em vez de esticar o ombro."};
fonteGuias().push(guia); // o código procura o guia nesta lista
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

test('combina duas propostas parciais sem reanalisar e sem misturar versões do guia',t=>{
  const semRede=t.mock.method(globalThis,'fetch',()=>assert.fail('Sem rede'));
  const preparar=(id,questoes)=>({youtube_id:id,oficial:false,modelo:'teste',status:'analisado',disponivel:true,
    tecnicas:[guia],qualidade,trechos:[trecho],quizGuia:proporQuiz(questoes,guia,id,[trecho],qualidade)});
  const perguntas=[
    ['objetivo','Aonde conduzir o peito no fim da sequência?','junto às costas'],
    ['prerequisito','Que mudança do passador permite iniciar a entrada?','virar o tronco para suas pernas'],
    ['detalhe','Qual apoio utilizar durante a transição?','Apoie o antebraço livre no chão'],
    ['erro','Como agir se o parceiro já voltou a ficar de frente?','recomponha o escudo'],
    ['situacao','Como manter a conexão após sentar?','Abrace a cintura'],
  ].map(([tipo,enunciado,resposta])=>({...q,tipo,enunciado,inicio_seg:-1,alternativas:[resposta,...q.alternativas.slice(1)]}));
  const a=preparar(youtube_id,[q,...perguntas.slice(0,2)]);
  const b=preparar('abcdefghij2',perguntas.slice(2));
  const lote={expansao:[a.youtube_id,b.youtube_id]};
  const propostas=expansao([a,b],lote);
  const r=propostas[0].aula.consolidada;
  assert.equal(propostas[1].aula.consolidada,undefined);
  assert.equal(r.estado,'rascunho privado');
  assert.deepEqual(r.pendentes,[]);
  assert.equal(r.completo,true);
  assert.equal(r.quiz.perguntas.length,6);
  assert.equal(r.demonstracoes.length,2);
  assert.equal(r.demonstracoes[0].trechoAprovado,false);
  assert.deepEqual(r.guia.passos,guia.passos);
  assert.equal(expansao([a,{...b,status:'rejeitado'}],lote)[0].aula.consolidada.completo,false);
  assert.equal(expansao([a,b],{...lote,errosExtras:{[b.youtube_id]:'revisar'}})[0].aula.consolidada.completo,false);
  assert.equal(expansao([a,b],lote,[{...guia,cuidado:'Revisado.'}])[0].aula,undefined);
  const antiga=expansao([{...a,quizGuia:[]}],lote)[0].aula.consolidada;
  assert.equal(antiga.demonstracoes.length,1);
  assert.equal(antiga.quiz.perguntas.length,0);
  assert.equal(semRede.mock.callCount(),0);
});

test('aula automática exige quiz completo, versão atual e trecho de alta qualidade',()=>{
  const g={...guia,defende:['G01']};
  const perguntas=[
    ['objetivo','Aonde conduzir o peito no fim da sequência?','junto às costas'],
    ['prerequisito','Que mudança do passador permite iniciar a entrada?','virar o tronco para suas pernas'],
    ['detalhe','Qual apoio utilizar durante a transição?','Apoie o antebraço livre no chão'],
    ['erro','Como agir se o parceiro já voltou a ficar de frente?','recomponha o escudo'],
    ['situacao','Como manter a conexão após sentar?','Abrace a cintura'],
  ].map(([tipo,enunciado,resposta])=>({...q,tipo,enunciado,inicio_seg:-1,alternativas:[resposta,...q.alternativas.slice(1)]}));

  for(const k of ['alternativas','explicacoes']) perguntas[1][k]=[...perguntas[1][k]].reverse();
  perguntas[1].correta=3;
  const v={youtube_id,oficial:false,modelo:'teste',status:'analisado',disponivel:true,duracao_seg:60,
    idioma:'pt-BR',verificado:new Date().toISOString(),tecnicas:[g],qualidade,trechos:[trecho],
    quizGuia:proporQuiz([q,...perguntas],g,youtube_id,[trecho],qualidade)};
  const lote={expansao:[youtube_id]};
  const aula=aulasAutomaticas([v],lote,[g])[g.id];
  assert.equal(aula?.perguntas.length,6);
  assert.deepEqual(aula.videos,[{youtube_id,inicio_seg:8,fim_seg:19,idioma:'pt'}]);
  assert.deepEqual(aulasAutomaticas([v],lote,[{...g,cuidado:'Alterado'}]),{});
  for (const patch of [{avisos:['Dúvida']},{status:'rejeitado'},{duracao_seg:10},{verificado:'2020-01-01'},
      {quizGuia:v.quizGuia.slice(1)},{qualidade:{}},{trechos:[{...trecho,confianca:'baixa'}]}])
    assert.deepEqual(aulasAutomaticas([{...v,...patch}],lote,[g]),{});
});

test('alternativas priorizam português e respeitam duas vagas, exceto reposição',()=>{
  const v={youtube_id,oficial:false,modelo:'teste',status:'analisado',disponivel:true,duracao_seg:60,
    idioma:'pt-BR',verificado:new Date().toISOString(),tecnicas:[guia],qualidade,trechos:[trecho]};
  const t={...guia,videos:[{youtube_id:'12345678901',idioma:'en'}]};
  assert.equal(portuguesPendente([],{},[t]).tecnica_id,t.id);
  const lote={pesquisas:[{tecnica_id:t.id,candidatos:[youtube_id]}]};
  assert.equal(portuguesPendente([v],lote,[t]),undefined);
  const esperado={youtube_id,inicio_seg:8,fim_seg:19,idioma:'pt'};
  assert.deepEqual(exportarAlternativas([v],lote,[t]),{[t.id]:[esperado]});
  assert.deepEqual(exportarAlternativas([{...v,idioma:'en'}],lote,[t]),{});
  const revisao={...t,bloco:1,videos:[{...t.videos[0],idioma:'pt',revisao:true}]};
  assert.deepEqual(exportarAlternativas([v],lote,[revisao]),{[t.id]:[esperado]});
  revisao.videos[0].recortes=[{inicio_seg:1,fim_seg:8}];
  assert.deepEqual(exportarAlternativas([v],lote,[revisao]),{});
  t.videos.push({youtube_id:'23456789012',idioma:'pt'});
  assert.deepEqual(exportarAlternativas([v],lote,[t]),{});
  const ausente={...t.videos[0],oficial:true,status:'indisponivel',tecnicas:[guia]};
  for(const criterio of ['seguranca','compatibilidade']) {
    const fraca={...ausente,status:'analisado',trechos:[trecho],qualidade:{[t.id]:{nota:89,criterios:{[criterio]:69}}}};
    assert.deepEqual(exportarAlternativas([v,fraca],lote,[t]),{[t.id]:[{...esperado,substitui:ausente.youtube_id}]});
    assert.deepEqual(exportarAlternativas([v,{...fraca,revisado:'manual'}],lote,[t]),{});
    assert.deepEqual(exportarAlternativas([{...v,analiseVencida:true},fraca],lote,[t]),{});
  }
  for(const fonte of [{...ausente,status:'indisponivel'}, {...ausente,status:'analisado',trechos:[],qualidade:{[t.id]:{nota:45}}}]) {
    assert.deepEqual(exportarAlternativas([v,fonte],lote,[t]),{[t.id]:[{...esperado,substitui:ausente.youtube_id}]});
  }
});

test('lote de defesas associa os IDs provisórios aos guias da biblioteca',async()=>{
  const ler=nome=>JSON.parse(readFileSync(new URL('../../'+nome,import.meta.url)));
  const pedidos=ler('inbox/pedidos/2026-12-21-lote-defesas.json');
  const videos=Object.values(ler('data/videos/catalogo.json')).map(x=>({...x,oficial:true}));
  const lote={};
  const banco={listar:()=>videos,candidato:(youtube_id,id,nome)=>videos.push({youtube_id,tecnicas:[{id,nome}]}),verificar:()=>{}};
  const comGuia=new Set(ler('data/guias.json').flatMap(g=>g.defende??[])),recusados=[];
  await ampliar(banco,lote,pedidos,async ids=>ids.map(youtube_id=>({youtube_id,disponivel:true})),i=>recusados.push(pedidos[i-1]));
  assert.ok(recusados.every(p=>!comGuia.has(p.ataque_id))); // só fica de fora a defesa que já virou técnica
  // Defesa que já virou técnica tem o vídeo no catálogo oficial e sai da fila dos guias.
  const oficiais=new Set(videos.filter(v=>v.oficial).map(v=>v.youtube_id));
  const esperadas=new Set(pedidos.filter(p=>!oficiais.has(p.youtube_id) && comGuia.has(p.ataque_id)).map(p=>p.id));
  assert.ok(esperadas.size);
  assert.equal(Object.keys(lote.defesas).length,esperadas.size);
  assert.ok(Object.keys(lote.defesas).every(id=>id.startsWith('ES')));
});

test('migração de defesa não duplica nem reaproveita parecer de outro código',async()=>{
  const {vincularDefesas}=await import('../videos/expansao.mjs');
  const guia={id:'ES34',nome:'Defesa',defende:['F01']};
  const dados={curadoria:{a:{youtube_id:'a',candidato:{tecnicas:[{id:'DF01'}]},vinculo:'velho'}},
    fila:{defesas:{DF01:'F01'},expansao:['a']}};
  assert.equal(vincularDefesas(dados,[guia,guia]),0);
  const avaliado=structuredClone(dados);
  avaliado.curadoria.a.modelo='teste';
  assert.equal(vincularDefesas(avaliado,[guia]),0);
  assert.equal(vincularDefesas(dados,[guia]),1);
  assert.deepEqual(dados.fila.defesas,{ES34:'F01'});
  assert.equal(dados.curadoria.a.vinculo,undefined);
  assert.equal(vincularDefesas(dados,[guia]),0);
});
