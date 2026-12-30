// Triagem geométrica. O apoio do parceiro pode sustentar um corpo fora do chão.
// Por isso altura e saltos são sinais para revisão e não reprovação técnica.
import {readFileSync,readdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {expandir} from '../../public/js/jogos/acervo.js';
import {transicao as interpolar} from '../../public/js/jogos/apoios.js';
import {esqueleto} from '../../public/js/jogos/boneco.js';
const ler=nome=>JSON.parse(readFileSync(new URL('../../public/data/'+nome+'.json',import.meta.url),'utf8'));
const distancia=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
export function medir(poses,quadros) {
  let salto=0,piso=Infinity,amostras=0,anterior,semApoio=0;
  for(let i=0;i<quadros.length;i++) {
    const a=poses[quadros[Math.max(i-1,0)].pose],b=poses[quadros[i].pose];
    for(let j=i?1:12;j<=12;j++) {
      const pose=interpolar(a,b,j/12),e=esqueleto(pose);
      const pontos=[e.azul.quadril,e.azul.ombro,e.azul.cabeca];
      if(!pose.sozinho) pontos.push(e.laranja.quadril,e.laranja.ombro,e.laranja.cabeca);
      for(const m of e.membros) if(m.azul || !pose.sozinho) pontos.push(...m.pontos);
      if(!pontos.flat().every(Number.isFinite)) throw Error('Coordenada inválida');
      const menor=Math.min(...pontos.map(p=>p[1]));
      piso=Math.min(piso,menor);
      if(menor>40) semApoio++;
      if(anterior?.length===pontos.length)
        salto=Math.max(salto,...pontos.map((p,k)=>distancia(p,anterior[k])));
      anterior=pontos;
      amostras++;
    }
  }
  return {amostras,piso,salto,semApoio};
}
export function biomecanica() {
  const relatorio=[];
  // Um arquivo por bloco publicado: bloco novo entra sozinho.
  for(const nome of readdirSync(new URL('../../public/data/',import.meta.url)).filter(f=>/^bonecos-\d\d\.json$/.test(f)).sort()) {
    const bloco=ler(nome.slice(0,-5));
    const poses=Object.fromEntries(Object.entries(bloco.poses).map(([k,p])=>[k,expandir(p)]));
    for(const s of bloco.sequencias) {
      const execucao=medir(poses,s.quadros),erro=medir(poses,s.erro.quadros);
      const avisos=[];
      for(const [modo,r] of Object.entries({execucao,erro})) {
        if(r.piso < -8) avisos.push(modo+' · abaixo do chão');
        if(r.salto>130) avisos.push(modo+' · deslocamento maior que um tronco');
        if(r.semApoio) avisos.push(modo+' · conferir apoio');
      }
      relatorio.push({id:s.tecnica_id,esquema:s.origem==='ficha',execucao,erro,avisos});
    }
  }
  return relatorio;
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  const r=biomecanica();
  if(process.argv.includes('--json')) console.log(JSON.stringify(r));
  else {
  console.log(r.length,'técnicas,',r.reduce((s,x)=>s+x.execucao.amostras+x.erro.amostras,0),'amostras,',r.filter(x=>x.avisos.length).length,'com alerta');
  for(const x of r) if(x.avisos.length) console.log(x.id,x.avisos.join(', '));
  }
}
