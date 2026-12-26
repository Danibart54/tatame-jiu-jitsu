import {selecionarPratica} from '../../public/js/regras/comparar.js';

export function cobertura(tecnicas) {
  let trechos=0,ligados=0,comTrecho=0;
  const semAula=[];
  for(const t of tecnicas) {
    const antes=trechos;
    for(const v of t.videos) for(const r of v.recortes??[]) {
      trechos++;
      if(selecionarPratica(t,v,{inicio:r.inicio_seg,fim:r.fim_seg}).especifica) ligados++;
    }
    if(antes!==trechos) comTrecho++;
    else if(t.bloco<=10 && !t.fontesExtras?.length && t.videos.every(v=>v.revisao)) semAula.push(t.id);
  }
  return {trechos,ligados,comTrecho,semAula};
}
