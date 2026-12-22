import {controle} from '../videos/cota.mjs';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
let dir;
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { consultarVideos, analisarVideo } from '../videos/apis.mjs';

const youtube_id = 'abc12345_-0';
const video = { youtube_id, disponivel: true, duracao_seg: 120, tecnicas: [{ id: 'M01', nome: 'Montada' }] };
const trecho = { tecnica_id: 'M01', inicio_seg: 1, fim_seg: 29, evidencia: 'Controle do quadril', confianca: 'alta' };
const simular = (t, fn) => {
  const original = process.env;
  process.env = { ...original, YOUTUBE_API_KEY: 'teste-yt', GEMINI_API_KEY: 'teste-gem', GEMINI_MODEL: 'modelo' };
  dir=mkdtempSync(join(tmpdir(),'apis-tatame-'));
  controle(dir,()=>Date.now()-2*86400000).configurar({gratuito:true,rpm:100,rpd:100,tpm:2000000});
  t.after(() => { process.env = original; rmSync(dir,{recursive:true,force:true}); });
  return t.mock.method(globalThis, 'fetch', fn);
};
const gemini = (trechos,qualidade) => Response.json({
  candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify({ trechos,qualidade }) }] } }],
  usageMetadata: { totalTokenCount: 101, outro: 'ignorado' }
});

test('YouTube envia lotes únicos de até 50 e conserva ordem e ausências', async t => {
  const ids = Array.from({ length: 52 }, (_, i) => String(i).padStart(11, '0'));
  const chamadas = simular(t, async url => {
    const lote = url.searchParams.get('id').split(',');
    assert.ok(lote.length <= 50);
    return Response.json({ items: lote.reverse().filter(id => id !== ids[0]).map(id => ({
      id, snippet: { title: id, defaultAudioLanguage: 'pt-BR' },
      status: { privacyStatus: id === ids[1] ? 'private' : 'public', embeddable: id !== ids[2],
        uploadStatus: id === ids[3] ? 'uploaded' : 'processed' },
      contentDetails: {
        duration: id === ids[7] ? 'P0D' : 'PT1H2M3S',
        regionRestriction: id === ids[4] ? { blocked: ['BR'] } : id === ids[5] ? { allowed: [] } : {},
        contentRating: id === ids[6] ? { ytRating: 'ytAgeRestricted' } : {}
      }
    })) });
  });
  const sequencia = [...ids, ids[8]];
  const resultados = await consultarVideos(sequencia);
  assert.equal(chamadas.mock.callCount(), 2);
  assert.deepEqual(resultados.map(x => x.youtube_id), sequencia);
  assert.ok(resultados.slice(0, 8).every(x => !x.disponivel && x.motivo));
  assert.ok(resultados.slice(8).every(x => x.disponivel && x.duracao_seg === 3723 && x.idioma === 'pt-BR'));
});

test('Gemini recebe somente link, duração e técnicas e filtra a saída', async t => {
  const f = simular(t, async () => gemini([{ ...trecho, aprovado: true }]));
  const r = await analisarVideo({ ...video, privado: 'pessoal' },dir);
  const [url, req] = f.mock.calls[0].arguments;
  assert.match(url, /modelo:generateContent$/);
  assert.ok(!req.body.includes('pessoal'));
  assert.equal(JSON.parse(req.body).contents[0].parts[0].fileData.fileUri, 'https://www.youtube.com/watch?v=' + youtube_id);
  const campos = JSON.parse(req.body).generationConfig.responseSchema.properties.trechos.items.properties;
  assert.deepEqual(campos.tecnica_id.enum, ['M01']);
  assert.equal(campos.fim_seg.maximum, 120);
  assert.deepEqual(r, { avisos: [], qualidade:{}, auditoria:[], modelo: 'modelo', uso: { totalTokenCount: 101 }, trechos: [trecho] });
});

test('Não aceita tempo, referência, confiança ou evidência inválidos', async t => {
  let dados;
  simular(t, async () => gemini(dados));
  for (const erro of [{ inicio_seg: -1 }, { fim_seg: 1 }, { fim_seg: 121 }, { inicio_seg: 1.5 },
    { evidencia: '  ' }, { confianca: 'talvez' }, { tecnica_id: 'M02' }]) {
    dados = [{ ...trecho, ...erro }];
    const r = await analisarVideo(video,dir);
    assert.deepEqual(r.trechos, []);
    assert.match(r.avisos[0], /Trecho 1 descartado/);
    assert.ok(r.avisos[0].includes(Object.keys(erro)[0]));
  }
  dados = [trecho, { ...trecho, fim_seg: 130 }, { ...trecho, evidencia: 'X'.repeat(501) }];
  const r = await analisarVideo(video,dir);
  assert.deepEqual(r.trechos, [trecho]);
  assert.match(r.avisos[0], /Trecho 2 descartado .*fim_seg/);
  assert.match(r.avisos[1], /Trecho 3 descartado .*evidencia/);
  dados = [];
  assert.deepEqual((await analisarVideo(video,dir)).trechos, []);
});

test('Falhas de API não revelam a chave nem fingem indisponibilidade do vídeo', async t => {
  simular(t, async url => {
    if (String(url).includes('youtube')) throw Error(String(url));
    return new Response('teste-gem', { status: 403 });
  });
  await assert.rejects(consultarVideos([youtube_id]), /^Error: YouTube sem resposta\. Confira a conexão e tente novamente\.$/);
  await assert.rejects(analisarVideo(video,dir), e => /403/.test(e.message) && !e.message.includes('teste-gem'));
});

test('Não consome API sem credenciais, ID válido ou disponibilidade', async t => {
  const f = simular(t, async () => { throw Error('inesperado'); });
  await assert.rejects(consultarVideos(['x']), /inválido/);
  await assert.rejects(analisarVideo({ ...video, disponivel: false }), /disponibilidade/);
  delete process.env.YOUTUBE_API_KEY;
  delete process.env.GEMINI_API_KEY;
  await assert.rejects(consultarVideos([youtube_id]), /YOUTUBE_API_KEY/);
  await assert.rejects(analisarVideo(video,dir), /GEMINI_API_KEY/);
  assert.equal(f.mock.callCount(), 0);
});

test('429 do conector impede nova chamada inclusive depois de reabrir o controle',async t=>{
  const f=simular(t,async()=>Response.json({error:{details:[{quotaId:'RequestsPerDay'}]}},{status:429}));
  await assert.rejects(analisarVideo(video,dir),/429/);
  await assert.rejects(analisarVideo(video,dir),/429/);
  assert.equal(f.mock.callCount(),1);
  assert.equal(controle(dir).resumo().uso.rpd,1);
});

test('a mesma chamada coleta os seis critérios e descarta a nota enviada pelo modelo',async t=>{
  const criterios={compatibilidade:100,clareza:90,explicacao:80,detalhes:60,seguranca:100,audio:40};
  const nota={tecnica_id:'M01',criterios,justificativa:'Áudio baixo',nota:100};
  const f=simular(t,async()=>gemini([trecho],[nota]));
  const r=await analisarVideo(video,dir);
  assert.equal(f.mock.callCount(),1);
  assert.deepEqual(r.qualidade.M01,{criterios,nota:85,classe:'excelente',justificativa:'Áudio baixo'});
  const pedido=JSON.parse(f.mock.calls[0].arguments[1].body);
  assert.deepEqual(pedido.generationConfig.responseSchema.properties.qualidade.items.properties.criterios.required,Object.keys(criterios));
});

test('a janela longa com mais técnicas respeita a reserva de 15 mil para instruções, quiz e segurança',async t=>{
  const {default:catalogo}=await import('../../data/videos/catalogo.json',{with:{type:'json'}});
  const f=simular(t,async()=>gemini([],[]));
  const maior=Math.max(...Object.values(catalogo).map(v=>v.tecnicas.length));
  for(const v of Object.values(catalogo).filter(v=>v.tecnicas.length===maior)) {
    await analisarVideo({...v,disponivel:true,duracao_seg:1800},dir,{inicio:0,fim:1400});
    const body=f.mock.calls.at(-1).arguments[1].body;
    assert.ok(Buffer.byteLength(body)+4096<=15000);
  }
});
