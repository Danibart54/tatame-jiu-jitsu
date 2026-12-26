// Relatório local. Não chama APIs e não muda o selo de duas fontes.
import {readFileSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {curadoria} from '../videos/curadoria.mjs';
import {pendentes,filtrar} from './confrontar.mjs';
const raiz=fileURLToPath(new URL('../../',import.meta.url));
const ler=p=>JSON.parse(readFileSync(join(raiz,p)));

export function triagem(tecnicas,lista,lote) {
  const blocos=new Map();
  for(const t of tecnicas) if(!blocos.has(t.bloco))
    blocos.set(t.bloco,ler('public/data/bonecos-'+String(t.bloco).padStart(2,'0')+'.json').sequencias);
  const elegiveis=Map.groupBy(pendentes(tecnicas,lista),x=>x.t.id);
  const resultado=[];
  for(const t of tecnicas) {
    const s=blocos.get(t.bloco).find(s=>s.tecnica_id===t.id);
    if(s?.origem!=='ficha') continue;
    const itens=elegiveis.get(t.id)??[];
    const retorno=itens.map(i=>lote.biomecanica?.[i.hash]).filter(x=>x?.id===t.id).map(x=>filtrar(x.parecer)).filter(Boolean);
    const divergencias=[...new Set(retorno.flatMap(p=>Object.keys(p).filter(k=>p[k]==='diverge')))];
    const completo=retorno.some(p=>Object.values(p).every(v=>v==='compativel'));
    const aguarda=itens.some(i=>!lote.biomecanica?.[i.hash] && (lote.biomecanicaFalhas?.[i.hash]??0)<3);
    const estado=divergencias.length?'diverge':completo?'compativel':aguarda?'fila':itens.length?'inconclusivo':'semTrecho';
    resultado.push({id:t.id,exame:t.bloco<=10,estado,trechos:itens.length,divergencias});
  }
  const estados=['diverge','compativel','fila','inconclusivo','semTrecho'];
  const resumo=Object.fromEntries(estados.map(e=>[e,resultado.filter(x=>x.estado===e).length]));
  return {resumo:{total:resultado.length,exame:resultado.filter(x=>x.exame).length,...resumo},resultado};
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  const dir=process.argv.includes('--remoto')?'videos/remoto':'videos';
  const r=triagem(ler('public/data/tecnicas.json').tecnicas,curadoria(raiz,join(raiz,dir)).listar(),ler(dir+'/fila.json'));
  console.log(JSON.stringify(process.argv.includes('--detalhar')?r:r.resumo,null,2));
}
