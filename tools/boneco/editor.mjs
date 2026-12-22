// Gera um HTML portátil, sem servidor ou dependências. Nunca lê fotos.
import {readFileSync,writeFileSync} from 'node:fs';
const ler=nome=>readFileSync(new URL(nome,import.meta.url),'utf8');
const inicial=JSON.parse(ler('../../data/boneco/acervo.json'));
inicial.sequencias.forEach(s=>s.estado="rascunho");
const {posicoes}=JSON.parse(ler('../../public/data/posicoes.json'));
const fichas=JSON.parse(ler('../../public/data/tecnicas.json')).tecnicas
  .filter(t=>inicial.sequencias.some(s=>s.tecnica_id===t.id)).map(({id,nome,passos,erro_comum})=>({id,nome,passos,erro_comum}));
const dados=JSON.stringify({inicial,posicoes:posicoes.map(({id,nome,par})=>({id,nome,par})),fichas}).replaceAll('<','\\u003c');
const motor=ler('../../public/js/jogos/boneco.js').replace(/^export /gm,'');
const html=ler('oficina.html').replace('/* MOTOR */',()=>motor).replace('/* DADOS */',()=> 'const {inicial,posicoes,fichas}='+dados+';');
writeFileSync(new URL('editor.html',import.meta.url),html);
