// Gera um HTML portátil, sem servidor ou dependências. Nunca lê fotos.
import {readFileSync,writeFileSync} from 'node:fs';
const ler=nome=>readFileSync(new URL(nome,import.meta.url),'utf8');
const inicial=JSON.parse(ler('../../data/boneco/acervo.json'));
inicial.sequencias.forEach(s=>s.estado="rascunho");
const {posicoes}=JSON.parse(ler('../../public/data/posicoes.json'));
const {id,passos,erro_comum}=JSON.parse(ler('../../public/data/tecnicas.json')).tecnicas.find(t=>t.id==='S01');
const dados=JSON.stringify({inicial,posicoes:posicoes.map(({id,nome,par})=>({id,nome,par})),ficha:{id,passos,erro_comum}}).replaceAll('<','\\u003c');
const motor=ler('../../public/js/boneco.js').replace(/^export /gm,'');
const html=ler('oficina.html').replace('/* MOTOR */',()=>motor).replace('/* DADOS */',()=> 'const {inicial,posicoes,ficha}='+dados+';');
writeFileSync(new URL('editor.html',import.meta.url),html);
