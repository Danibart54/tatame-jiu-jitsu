// Executado na revisão do GitHub. Só abre a base pública.
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import { auditar, DIVERGENCIA } from '../../prato/src/regras/nutricao.ts';
import { calcular, medidasDe } from '../../prato/src/regras/alimentos.ts';
import { emGramas } from '../../prato/src/regras/conversa.ts';
export function auditarTabela() {
  const sinais=[];
  const {alimentos}=JSON.parse(readFileSync(new URL('../../public/prato/data/alimentos.json',import.meta.url)));
  const ids=new Set();
  let erros=0, avisos=0, medidas=0;
  for(const a of alimentos){
    if(!a.id || ids.has(a.id)) { sinais.push(['ID ausente ou repetido',a.id]); erros++; }
    ids.add(a.id);
    for(const aviso of auditar(a)) {
      sinais.push([a.id,a.n,aviso]);
      if(aviso===DIVERGENCIA) avisos++; else erros++;
    }
    for(const [nome,g] of medidasDe(a)){
      medidas++;
      const q=emGramas(a,1,nome);
      if(Math.abs(g-q.gramas)>0.051 || Math.abs(calcular(a,g).kcal-a.g[0]*g/100)>0.500001){
        sinais.push([a.id,nome,'Conversão divergente']); erros++;
      }
    }
  }
  if(!ids.size) erros++;
  return {sinais, resumo:{alimentos:ids.size,medidas,avisos,erros}};
}

if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  const {sinais,resumo}=auditarTabela();
  for(const sinal of sinais) console.log(...sinal);
  console.log(resumo);
  if(resumo.erros) process.exitCode=1;
}
