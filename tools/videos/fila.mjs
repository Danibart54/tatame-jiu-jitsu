import {join} from 'node:path';
import {setTimeout as esperar} from 'node:timers/promises';
import {ordenar,processar,falhaTemporaria,pausarServico} from './acervo.mjs';
import {analisarVideo} from './apis.mjs';
import {controle,bloquear,lerEstado,gravarEstado,modeloAtual,pasta} from './cota.mjs';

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
  function acervo() {
    const liberar=bloquear(dir,'fila');
    try {
      const anterior=ler();
      if (anterior.acervo) return;
      if (modeloAtual()!=='gemini-3.6-flash' || !controle(dir).resumo().limites)
        throw Error('Confirme o modelo e os limites gratuitos antes de preparar o acervo.');
      const lista=banco.listar();
      const pendentes=ordenar(lista,anterior.pendentes);
      if(anterior.pendentes.some(id=>!pendentes.includes(id)))
        throw Error('Finalize a fila de candidatos antes do acervo.');
      gravarEstado(arquivo,{acervo:true,modelo:modeloAtual(),pendentes,
        parciais:{},falhas:{},tentativas:{},inicio:Date.now()});
    } finally { liberar(); }
  }
  function cancelar() {
    const liberar=bloquear(dir,'fila');
    try { gravarEstado(arquivo,{pendentes:[]}); }
    finally { liberar(); }
  }
  async function rodar(aguardar=false,checkpoint=()=>{},equipe) {
    const liberar=bloquear(dir,'executor');
    try {
      let repeticoes=0;
      while(true) {
        const liberarFila=bloquear(dir,'fila');
        let ate;
        try {
          const lote=ler(),id=lote.pendentes[0];
          lote.pendentes=[...new Set(lote.pendentes)];
          if(!id || lote.servicoAte>Date.now()) return;
          if(lote.modelo!==modeloAtual()) throw Error('Use o modelo da fila ou cancele o lote.');
          if(lote.acervo) {
            const salvar=()=>{ gravarEstado(arquivo,lote); checkpoint(); };
            try {
              await processar(banco,lote,dir,salvar,equipe);
              delete lote.parciais[id];
              delete lote.tentativas[id];
              lote.pendentes.shift();
              salvar();
              repeticoes=0;
            } catch(e) {
              if(e.ate) {
                ate=e.ate;
                if(e.status===429 && ++repeticoes>1) {
                  // A cota pode ser compartilhada com clientes fora desta instalação.
                  ate=Math.max(ate,controle(dir).resumo().renova+2000);
                }
              } else if(falhaTemporaria(e)) {
                const n=lote.tentativas[id]=(lote.tentativas[id]||0)+1;
                if(n===1) ate=Date.now()+60000;
                else {
                  // Interromper a rodada, preservando os recortes já pagos com cota.
                  lote.pendentes.push(lote.pendentes.shift());
                  delete lote.tentativas[id];
                  pausarServico(lote);
                  salvar();
                  return;
                }
                salvar();
              } else if(e.respostaInvalida) {
                lote.falhas[id]=e.message;
                lote.pendentes.shift();
                salvar();
              } else throw e;
              console.log(id,e.message,ate?new Date(ate).toISOString():'revisão manual');
              if(ate && !aguardar) throw Error('Fila salva. Use retomar --aguardar.');
            }
          } else {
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
          }
        } finally { liberarFila(); }
        if(ate) await dormir(Math.min(2147483647,Math.max(1000,ate-Date.now())));
      }
    } finally { liberar(); }
  }
  return {ler,adicionar,acervo,cancelar,rodar};
}
