// Reproduz apenas a triagem sobre as mesmas evidências. Não envia vídeos nem grava decisões.
import {coordenador} from './coordenador.mjs';
import {auditar} from './auditoria.mjs';
import {alvos} from './pesquisador.mjs';
import {isDeepStrictEqual} from 'node:util';

export function pilotoAgentes(tecnicas,lista) {
  const amostra=lista.filter(v=>v.oficial && v.disponivel && v.modelo && !v.revisado);
  const inicio=performance.now();
  const anterior=amostra.map(v=>{
    const fichas=tecnicas.filter(t=>v.tecnicas.some(x=>x.id===t.id));
    const perguntas=auditar(fichas,[v]).filter(q=>!q.youtube_id || q.youtube_id===v.youtube_id);
    return {id:v.youtube_id,alternativas:alvos([v]).map(a=>a.tecnica_id),
      quiz:Object.fromEntries(Object.entries(Object.groupBy(perguntas,q=>q.status)).map(([k,g])=>[k,g.length]))};
  });
  const meio=performance.now();
  const equipe=coordenador({tecnicas});
  const resultado=equipe.revisar(amostra);
  const atual=resultado.map(r=>({id:r.video,alternativas:r.tecnicas,quiz:r.quiz.contagens}));
  const fim=performance.now();
  const total=equipe.tarefas.length;
  const repeticao=equipe.revisar(amostra);
  const duplicadas=equipe.tarefas.filter(t=>t.tentativas>1).length+equipe.tarefas.length-total;
  const decisoes=lista.flatMap(v=>v.decisoes??[]);
  return {videos:amostra.length,tarefas:total,duplicadas,
    mesmaTriagem:isDeepStrictEqual(anterior,atual),retomadaIdentica:isDeepStrictEqual(repeticao,resultado),
    vinculosParaPesquisa:atual.reduce((n,r)=>n+r.alternativas.length,0),
    tempoMs:{anterior:meio-inicio,coordenado:fim-meio,retomada:performance.now()-fim},
    chamadasGemini:0,tokensNovos:0,
    correcoesRegistradas:decisoes.length?decisoes.filter(d=>d.status==='aprovado' && !isDeepStrictEqual(d.antes,d.trechos)).length:null};
}
