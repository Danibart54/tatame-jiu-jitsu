import {join} from 'node:path';
import {setTimeout as esperar} from 'node:timers/promises';
import {analisarVideo} from './apis.mjs';
import {bloquear,lerEstado,gravarEstado,modeloAtual,pasta} from './cota.mjs';

export function fila(banco,dir=pasta,dormir=esperar) {
  const arquivo=join(dir,'fila.json');
  const ler=()=>lerEstado(arquivo,{pendentes:[]});
  function adicionar(ids) {
    const liberar=bloquear(dir,'fila');
    try {
      const anterior=ler();
      const pendentes=[...new Set(ids)].filter(id=>banco.obter(id).status==='disponivel');
      if (anterior.pendentes.length && (anterior.modelo!==modeloAtual() ||
          pendentes.some(id=>!anterior.pendentes.includes(id)) || anterior.pendentes.some(id=>!ids.includes(id))))
        throw Error('Já há um lote pendente. Use retomar ou cancelar-fila antes de adicionar outro.');
      if(!anterior.pendentes.length) gravarEstado(arquivo,{pendentes,modelo:modeloAtual()});
    } finally { liberar(); }
  }
  function cancelar() {
    const liberar=bloquear(dir,'fila');
    try { gravarEstado(arquivo,{pendentes:[]}); }
    finally { liberar(); }
  }
  async function rodar(aguardar=false) {
    const liberar=bloquear(dir,'executor');
    try {
      let repeticoes=0;
      while(true) {
        const liberarFila=bloquear(dir,'fila');
        let ate;
        try {
          const lote=ler(),id=lote.pendentes[0];
          if(!id) return;
          if(lote.modelo!==modeloAtual()) throw Error('Use o modelo da fila ou cancele o lote.');
          const v=banco.obter(id);
          if (v.status==='candidato') throw Error('Revalide o vídeo '+id+' antes de retomar.');
          if (v.status==='disponivel') {
            try {
              const r=await analisarVideo(v,dir);
              const salvo=banco.analisar(v,r);
              for(const aviso of salvo.avisos) console.warn(id,aviso);
              console.log(id,salvo.status,salvo.trechos.length,'trechos',salvo.uso);
            } catch(e) {
              if(!e.ate) throw Error(id+' • '+e.message);
              ate=e.ate;
              console.log(id,e.message,'• tentar a partir de',new Date(ate).toISOString());
              if(!aguardar || (e.status===429 && ++repeticoes>1))
                throw Error('Fila preservada. Execute retomar --aguardar quando houver cota.');
            }
          }
          if (!ate) {
            lote.pendentes.shift();
            gravarEstado(arquivo,lote);
            repeticoes=0;
          }
        } finally { liberarFila(); }
        if(ate) await dormir(Math.min(2147483647,Math.max(1000,ate-Date.now())));
      }
    } finally { liberar(); }
  }
  return {ler,adicionar,cancelar,rodar};
}
