// Candidatos privados. Só uma pergunta de vídeo pode virar vínculo e somente
// depois das duas revisões (trecho e quiz). Nenhuma função aqui grava no catálogo.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { auditarPedagogia } from './pedagogia.mjs';

const versao = g => createHash('sha256').update(JSON.stringify(g)).digest('hex');
const limpar = s => s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const tipos = ['objetivo','prerequisito','detalhe','erro','situacao','momento_video'];
let guias;
function fonte() {
  return guias ??= JSON.parse(readFileSync(new URL('../../data/guias.json',import.meta.url),'utf8'));
}

// Só usa os dados da ficha publicada, nunca a descrição recebida do YouTube.
export function prepararGuia(pedido, video, catalogo) {
  if (video.oficial !== false || video.tecnicas.length !== 1) return;
  const [t] = video.tecnicas;
  const guia = (catalogo ?? fonte()).find(g => g.id === t.id && g.nome === t.nome);
  if (!guia) return;
  const {id,nome,posicao_partida,posicao_chegada,passos,cuidado} = guia;
  pedido.contents[0].parts.push({text:JSON.stringify({guia:{id,nome,posicao_partida,posicao_chegada,passos,cuidado}})});
  pedido.systemInstruction.parts.push({text:
    'Compare o guia com a execução observada. O guia não prova que o movimento aconteceu. '+
    'Em quiz_guia, retorne [] se a execução divergir ou não houver trecho de alta confiança. '+
    'Senão proponha uma questão de cada tipo em português. As cinco gerais devem valer sem vídeo, com base apenas no guia. '+
    'A de momento_video deve apontar uma ação claramente visível. Para ela use o início exato de um trecho observado. Para as gerais use -1. '+
    'A alternativa correta deve ser uma expressão literal de pelo menos três palavras do guia ou, para momento_video, da evidencia do trecho. '+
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

export function proporQuiz(itens, guia, youtube_id, trechos, qualidade) {
  if (!guia || !Array.isArray(itens) || !compativel(qualidade?.[guia.id])) return [];
  const bons = trechos.filter(t=>t.tecnica_id===guia.id && t.confianca==='alta' &&
    Number.isSafeInteger(t.inicio_seg) && t.inicio_seg>=0 && Number.isSafeInteger(t.fim_seg) &&
    t.fim_seg>t.inicio_seg && t.fim_seg-t.inicio_seg<=30 && t.evidencia?.trim());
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
    if (!apoio || resposta.split(' ').length < 3 ||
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
  if (!perguntas.length) return;
  const completo = perguntas.length === tipos.length;
  return {perguntas,completo,trechoAprovado:v.status==='aprovado' && perguntas.some(x=>x.fim_seg!=null)};
}
