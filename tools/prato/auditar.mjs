// Executado na revisão do GitHub. Só abre a base pública.
import { readFileSync } from 'node:fs';
import { auditar, DIVERGENCIA } from '../../prato/src/regras/nutricao.ts';
import { calcular, medidasDe } from '../../prato/src/regras/alimentos.ts';
import { emGramas } from '../../prato/src/regras/conversa.ts';
const {alimentos}=JSON.parse(readFileSync(new URL('../../public/prato/data/alimentos.json',import.meta.url)));
const ids=new Set();
let erros=0, avisos=0, medidas=0;
for(const a of alimentos){
  if(!a.id || ids.has(a.id)) { console.error('ID ausente ou repetido',a.id); erros++; }
  ids.add(a.id);
  for(const aviso of auditar(a)) {
    console.log(a.id,a.n,aviso);
    if(aviso===DIVERGENCIA) avisos++; else erros++;
  }
  for(const [nome,g] of medidasDe(a)){
    medidas++;
    const q=emGramas(a,1,nome);
    if(Math.abs(g-q.gramas)>0.051 || Math.abs(calcular(a,g).kcal-a.g[0]*g/100)>0.500001){
      console.error(a.id,nome,'Conversão divergente'); erros++;
    }
  }
}
console.log({alimentos:ids.size,medidas,avisos,erros});
if(erros || !ids.size) process.exitCode=1;
