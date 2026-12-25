// Candidatos privados. Só uma pergunta de vídeo pode virar vínculo e somente
// depois das duas revisões (trecho e quiz). Nenhuma função aqui grava no catálogo.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { auditarPedagogia } from './pedagogia.mjs';

const versao = g => createHash('sha256').update(JSON.stringify(g)).digest('hex');
const limpar = s => s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const tipos = ['objetivo','prerequisito','detalhe','erro','situacao','momento_video'];
let guias;
export function fonteGuias() {
  return guias ??= JSON.parse(readFileSync(new URL('../../data/guias.json',import.meta.url),'utf8'));
}

// Só usa os dados da ficha publicada, nunca a descrição recebida do YouTube.
export function prepararGuia(pedido, video, catalogo) {
  if (video.oficial !== false || video.tecnicas.length !== 1) return;
  const [t] = video.tecnicas;
  const guia = (catalogo ?? fonteGuias()).find(g => g.id === t.id && g.nome === t.nome);
  if (!guia) return;
  const {id,nome,posicao_partida,posicao_chegada,passos,cuidado} = guia;
  pedido.contents[0].parts.push({text:JSON.stringify({guia:{id,nome,posicao_partida,posicao_chegada,passos,cuidado}})});
  pedido.systemInstruction.parts.push({text:
    'Compare o guia com a execução observada. O guia não prova que o movimento aconteceu. '+
    'Em quiz_guia, retorne [] se a execução divergir ou não houver trecho de alta confiança. '+
    'Senão proponha uma questão de cada tipo em português. As cinco gerais devem valer sem vídeo, com base apenas no guia. '+
    'A de momento_video deve apontar uma ação claramente visível. Para ela use o início exato de um trecho observado. Para as gerais use -1. '+
    'A alternativa correta deve ser uma expressão literal de pelo menos três palavras do guia ou, para momento_video, da evidencia do trecho. '+
    'Nas cinco questões gerais teste ações distintas e varie o gabarito. Evite recortar frases que invertam uma negação. '+
    'Cada enunciado traz uma situação (posição e ação do parceiro) e pede decisão, causa ou consequência, nunca nome ou definição. '+
    'As erradas são ações técnicas que serviriam em outra situação, no mesmo estilo e tamanho da certa. Não as entregue com palavras como força, rápido, esperar, sempre ou nunca. '+
    'Use quatro alternativas plausíveis da mesma situação, uma única correta (índice 0 a 3), e quatro explicações distintas dos motivos. '+
    'O enunciado não deve antecipar a resposta. Não invente detalhes, não sugira ações perigosas, omita questões sem apoio.'});
  const quatro = {type:'ARRAY',minItems:4,maxItems:4,items:{type:'STRING'}};
  const properties = {tipo:{type:'STRING',enum:tipos}, inicio_seg:{type:'INTEGER'},
    enunciado:{type:'STRING'}, alternativas:quatro, correta:{type:'INTEGER',minimum:0,maximum:3}, explicacoes:quatro};
  const schema = pedido.generationConfig.responseSchema;
  schema.properties.quiz_guia = {type:'ARRAY',maxItems:6,items:{type:'OBJECT',properties,required:Object.keys(properties)}};
  schema.required.push('quiz_guia');
  return guia;
}

function texto(s) {
  return typeof s === 'string' && s.trim().length >= 6 && s.length <= 320 && !/[<>]|https?:\/\//i.test(s);
}
function quatro(itens) {
  return Array.isArray(itens) && itens.length === 4 && itens.every(texto) && new Set(itens.map(limpar)).size === 4;
}
function compativel(qualidade) {
  return qualidade?.nota >= 85 && qualidade.criterios?.compatibilidade >= 85 && qualidade.criterios?.seguranca >= 85;
}

function demonstracoesValidas(trechos,id) {
  return trechos.filter(t=>t.tecnica_id===id && t.confianca==='alta' &&
    Number.isSafeInteger(t.inicio_seg) && t.inicio_seg>=0 && Number.isSafeInteger(t.fim_seg) &&
    t.fim_seg>t.inicio_seg && t.fim_seg-t.inicio_seg<=30 && t.evidencia?.trim());
}

export function proporQuiz(itens, guia, youtube_id, trechos, qualidade) {
  if (!guia || !Array.isArray(itens) || !compativel(qualidade?.[guia.id])) return [];
  const bons = demonstracoesValidas(trechos,guia.id);
  if (!bons.length) return [];
  const resultado = [];
  for (const q of itens.slice(0,6)) {
    if (!tipos.includes(q?.tipo) || !texto(q.enunciado) || !quatro(q.alternativas) || !quatro(q.explicacoes) ||
        !Number.isInteger(q.correta) || q.correta<0 || q.correta>3) continue;
    const especifica = q.tipo === 'momento_video';
    const fontes = bons.filter(t=>t.inicio_seg===q.inicio_seg);
    if (especifica ? fontes.length!==1 : q.inicio_seg!==-1) continue;
    const [trecho] = fontes;
    const textos = especifica ? [trecho.evidencia] : [guia.posicao_partida,guia.posicao_chegada,...guia.passos,guia.cuidado];
    const resposta = limpar(q.alternativas[q.correta]);
    const fonteDe = frase => textos.find(t=>(' '+limpar(t)+' ').includes(' '+frase+' '));
    const apoio = fonteDe(resposta);
    if (!apoio || (!especifica && resultado.some(r=>r.pergunta.tipo!=='momento_video' &&
        limpar(r.pergunta.alternativas[r.pergunta.correta])===resposta)) || resposta.split(' ').length < 3 ||
        q.alternativas.some((a,i)=>i!==q.correta && fonteDe(limpar(a)))) continue;
    const pergunta = {id:guia.id+'-'+q.tipo,tipo:q.tipo,enunciado:q.enunciado.trim(),
      alternativas:q.alternativas.map(a=>a.trim()),correta:q.correta,explicacoes:q.explicacoes.map(e=>e.trim()),
      ...(especifica?{youtube_id,timestamp_seg:trecho.inicio_seg}:{})};
    if (auditarPedagogia([{...guia,perguntas:[pergunta]}])[0].alertas.length) continue;
    resultado.push({guia_id:guia.id,versao:versao(guia),video:youtube_id,pergunta,apoio,
      ...(especifica?{fim_seg:trecho.fim_seg}:{})});
  }
  return resultado;
}

// Revalidar após revisão de evidências ou alteração do guia. Não reutilizar uma
// resposta de outra janela cujo trecho tenha sido descartado na consolidação.
export function propostaAula(v, g) {
  if (!g || v.oficial !== false || !v.disponivel || !['analisado','revisao','aprovado'].includes(v.status) ||
      !compativel(v.qualidade?.[g.id])) return;
  const perguntas = [];
  for (const x of v.quizGuia ?? []) {
    const p = x.pergunta;
    if (x.video !== v.youtube_id || x.guia_id !== g.id || x.versao !== versao(g) ||
        !p || perguntas.some(y => y.pergunta.tipo === p.tipo || limpar(y.pergunta.enunciado)===limpar(p.enunciado))) continue;
    const [atual] = proporQuiz([{...p,inicio_seg:p.timestamp_seg ?? -1}],g,v.youtube_id,v.trechos,v.qualidade);
    if (atual && atual.apoio===x.apoio && atual.fim_seg===x.fim_seg) perguntas.push(atual);
  }
  // Uma análise antiga com trecho válido ainda pode sustentar o roteiro.
  // Nunca recupere perguntas de outra versão do guia ou de evidência removida.
  if (!perguntas.length && (v.quizGuia?.length || !demonstracoesValidas(v.trechos,g.id).length)) return;
  const completo = perguntas.length === tipos.length;
  return {perguntas,completo,trechoAprovado:v.status==='aprovado' && perguntas.some(x=>x.fim_seg!=null)};
}

// Combina apenas propostas revalidadas de uma mesma versão do guia. Uma aula
// pode ter cinco questões independentes e até uma específica por vídeo.
// Este objeto não é uma aprovação nem uma nova entrada no catálogo oficial.
export function consolidarAula(guia, videos) {
  if (!guia) return;
  const fontes=[];
  for (const v of videos) {
    if (!v.tecnicas.some(t=>t.id===guia.id && t.nome===guia.nome) ||
        fontes.some(f=>f.v.youtube_id===v.youtube_id)) continue;
    const aula=propostaAula(v,guia);
    if (aula) fontes.push({v,aula,nota:v.qualidade[guia.id].nota});
  }
  if (!fontes.length || fontes.length>2) return;
  fontes.sort((a,b)=>Number(b.aula.trechoAprovado)-Number(a.aula.trechoAprovado) ||
    b.aula.perguntas.length-a.aula.perguntas.length || b.nota-a.nota);
  const selecionadas=[], gerais=new Set(), textos=new Set(), respostas=new Set();
  for (const {aula} of fontes) for (const item of aula.perguntas) {
    const p=item.pergunta, especifica=p.tipo==='momento_video';
    const resposta=limpar(p.alternativas[p.correta]);
    if (textos.has(limpar(p.enunciado)) || (!especifica && (gerais.has(p.tipo) || respostas.has(resposta)))) continue;
    textos.add(limpar(p.enunciado));
    if (!especifica) {
      gerais.add(p.tipo);
      respostas.add(resposta);
    }
    selecionadas.push({...item,pergunta:especifica?{...p,id:p.id+'-'+p.youtube_id}:p});
  }
  const perguntas=selecionadas.map(x=>x.pergunta);
  const pendentes=tipos.filter(tipo=>!perguntas.some(p=>p.tipo===tipo));
  const {id,nome,grupo,posicao_partida,posicao_chegada,passos,cuidado}=guia;
  const demonstracoes=fontes.flatMap(({v,nota})=>{
    const x=selecionadas.find(x=>x.pergunta.youtube_id===v.youtube_id);
    const recorte=demonstracoesValidas(v.trechos,id).find(t=>!x ||
      (t.inicio_seg===x.pergunta.timestamp_seg && t.fim_seg===x.fim_seg && t.evidencia===x.apoio));
    if (!recorte) return [];
    const {inicio_seg,fim_seg,evidencia}=recorte;
    return [{youtube_id:v.youtube_id,nota,inicio_seg,fim_seg,evidencia,trechoAprovado:v.status==='aprovado'}];
  });
  return {
    estado:'rascunho privado',versaoGuia:versao(guia),guia:{id,nome,grupo,posicao_partida,posicao_chegada,passos,cuidado},
    demonstracoes,quiz:{id_tecnica:id,perguntas},pendentes,
    fontes:selecionadas.map(x=>({pergunta_id:x.pergunta.id,video:x.video,apoio:x.apoio})),
    completo:!pendentes.length,
  };
}
