// Auditor visual. As correções são rascunhos reproduzíveis para ajustar.mjs.
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { receitas, posesMontadas, montar, sequencias } from './montar.mjs';
import { medir, herdar, invasoes } from './compor.mjs';
import { compactar, expandir } from '../../public/js/jogos/acervo.js';
import { ajustar } from './ajustar.mjs';

const arquivo = new URL('../../data/boneco/movimentos.json',import.meta.url);
export function filtrar(avisos) {
  return avisos.filter(a=>{
    const distancia = / a (\d+) de /.exec(a);
    if (distancia) return +distancia[1]>24;
    const colisao = / entra (\d+)/.exec(a);
    if (colisao) return +colisao[1]>16;
    return true;
  });
}
export function auditar(ids=[]) {
  const banco=JSON.parse(readFileSync(new URL('../../data/boneco/acervo.json',import.meta.url)));
  const todas=receitas(), poses={...posesMontadas(),...banco.poses};
  const saida=[];
  for(const s of [...sequencias(),...banco.sequencias]) {
    if(ids.length && !ids.includes(s.tecnica_id)) continue;
    for(const {pose} of [...s.quadros,...s.erro.quadros]) {
      const sinais=todas[pose] ? medir(herdar(todas,pose),poses[pose]) :
        Array.from(invasoes(poses[pose],12),([k,v])=>k+' entra '+Math.round(v));
      saida.push({id:s.tecnica_id,pose,avisos:filtrar(sinais),receita:!!todas[pose]});
    }
  }
  return saida;
}

// Preserva alvos anatômicos. Move só coordenadas absolutas, até 20 unidades.
// Recompõe todos os descendentes e descarta mudanças que saem do lote.
export async function corrigir(ids) {
  if (!ids.length) throw Error('Informe os IDs do lote');
  const texto=readFileSync(arquivo,'utf8'),mov=JSON.parse(texto),originais=receitas();
  const poses=posesMontadas(), alteracoes={};
  const quadros=auditar(ids).filter(x=>x.receita);
  const elegiveis=new Set(quadros.map(x=>x.pose));
  for (const {id,pose,avisos} of quadros) {
    if (!avisos.length) continue;
    const [,tipo,n]=/-(erro-)?(\d+)$/.exec(pose);
    const q=mov[id][tipo?'erro':'quadros'][+n], k=(tipo?'x':'q')+n;
    const atual=herdar(originais,pose), opcoes=[], lote={};
    const alvos=['q',...Object.keys(q.voce??{}).filter(x=>/^(mao|pe)_/.test(x))];
    for (const alvo of alvos) {
      const v=atual.voce[alvo];
      if(!Array.isArray(v)) continue;
      for(const delta of [[0,12,0],[0,0,20],[0,0,-20],[-20,0,0],[20,0,0],[0,-10,0],[0,12,12]]) {
        const proposta=structuredClone(q);
        (proposta.voce??={})[alvo]=v.map((x,j)=>x+delta[j]);
        const r={...originais,[pose]:{...originais[pose],voce:proposta.voce}};
        lote['v'+opcoes.length]=herdar(r,pose);
        opcoes.push(proposta);
      }
    }
    // Um punho herdado pode precisar acompanhar o deslocamento da base.
    for(const a of avisos) {
      const lado=/parceiro\.mao_[ed] a \d+ de v\.punho_([ed])/.exec(a)?.[1];
      if(!lado || !Array.isArray(atual.voce['mao_'+lado]) || !Array.isArray(atual.voce.q)) continue;
      const proposta=structuredClone(q);
      proposta.voce={...proposta.voce,q:atual.voce.q.map((v,i)=>v+(i===1?12:0)),
        ['mao_'+lado]:atual.voce['mao_'+lado].map((v,i)=>v+(i===1?20:0))};
      lote['v'+opcoes.length]=herdar({...originais,[pose]:{...originais[pose],voce:proposta.voce}},pose);
      opcoes.push(proposta);
    }
    if(!opcoes.length) continue;
    const resultados=await montar(Object.keys(lote),lote);
    const melhor=opcoes.find((_,i)=>!filtrar(medir(lote['v'+i],expandir(compactar(resultados['v'+i].pose)))).length);
    if(melhor) (alteracoes[id]??={})[k]=melhor;
  }
  const final=receitas(undefined,JSON.parse(ajustar(texto,alteracoes)));
  const mudou=Object.keys(poses).filter(p=>JSON.stringify(herdar(final,p))!==JSON.stringify(herdar(originais,p)));
  if(mudou.some(p=>!elegiveis.has(p))) throw Error('Mudança fora do lote. Isole as receitas compartilhadas.');
  if(!mudou.length) return {};
  const novas=await montar(mudou,final);
  for(const p of mudou) {
    const depois=filtrar(medir(herdar(final,p),expandir(compactar(novas[p].pose))));
    if(depois.length) throw Error('Correção inconclusiva em '+p+' · '+depois.join(', '));
  }
  return alteracoes;
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  const [pedido='',saida]=process.argv.slice(2);
  const ids=pedido.split(',').filter(Boolean);
  const lista=auditar(ids), alertas=lista.filter(x=>x.avisos.length);
  if(!lista.length) throw Error('Lote desconhecido');
  for(const x of alertas) console.log(x.id,x.pose,x.avisos.join(' | '));
  console.log(new Set(lista.map(x=>x.id)).size,'técnicas,',lista.length,'quadros,',alertas.length,'com sinais geométricos');
  if(saida) writeFileSync(saida,JSON.stringify(await corrigir(ids),null,2)+'\n',{flag:'wx'});
}
