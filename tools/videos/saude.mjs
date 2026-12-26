import {selecionarPratica} from '../../public/js/regras/comparar.js';

export function cobertura(tecnicas) {
  let trechos=0,ligados=0,comTrecho=0;
  const semAula=[];
  for(const t of tecnicas) {
    const antes=trechos;
    // Mesma lista de fontes ativas do player sem o vídeo pessoal.
    const trocados=new Set((t.fontesExtras??[]).map(v=>v.substitui).filter(Boolean));
    const ativos=[...t.videos.filter(v=>!trocados.has(v.youtube_id)),...(t.fontesExtras??[])];
    for(const v of ativos) for(const r of v.recortes??[]) {
      trechos++;
      if(selecionarPratica(t,v,{inicio:r.inicio_seg,fim:r.fim_seg}).especifica) ligados++;
    }
    if(antes!==trechos) comTrecho++;
    else if(t.bloco<=10 && ativos.length && ativos.every(v=>v.revisao)) semAula.push(t.id);
  }
  return {trechos,ligados,comTrecho,semAula};
}
