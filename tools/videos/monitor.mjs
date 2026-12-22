// Consulta apenas videos.list (até 50 IDs por unidade). Não requer orçamento do Gemini.
import {join} from 'node:path';
import {gravarEstado} from './cota.mjs';
import {consultarVideos} from './apis.mjs';

export async function monitorarVideos(banco,lote,dir,checkpoint,verificar=consultarVideos) {
  const resultado={verificados:0,indisponiveis:0,recuperados:0,falhas:0};
  const agora=Date.now();
  const idade=v=>Date.parse(v.verificado)||0;
  const antigos=banco.listar().filter(v=>v.status!=='rejeitado' &&
    v.decisoes?.at(-1)?.status!=='rejeitado' &&
    (v.status==='candidato'||idade(v)>agora||agora-idade(v)>=86400000))
    .sort((a,b)=>Number(b.oficial)-Number(a.oficial)||idade(a)-idade(b));
  // Limita o gasto e dá preferência às fontes que já aparecem no site.
  for(let i=0;i<Math.min(500,antigos.length);i+=50) {
    const alvos=antigos.slice(i,i+50);
    let dados;
    try {
      dados=await verificar(alvos.map(v=>v.youtube_id));
      if(dados.length!==alvos.length || alvos.some((v,j)=>dados[j]?.youtube_id!==v.youtube_id ||
        typeof dados[j]?.disponivel!=='boolean')) throw Error('Consulta incompleta');
    } catch {
      // Falha de transporte ou cota não é informação sobre disponibilidade.
      resultado.falhas++;
      break;
    }
    const salvos=banco.verificar(alvos,dados);
    for(const [j,v] of salvos.entries()) {
      const anterior=alvos[j];
      resultado.verificados++;
      const id=v.youtube_id;
      if(!v.disponivel) {
        resultado.indisponiveis++;
        delete lote.parciais?.[id];
        delete lote.janelasExtras?.[id];
        delete lote.tentativas?.[id];
        if(anterior.oficial) {
          lote.pendentes=lote.pendentes.filter(x=>x!==id);
          (lote.falhas??={})[id]??='YouTube indisponível';
        }
        // alvos() identifica o status indisponivel e agenda substituição sem duplicar pesquisas.
        continue;
      }
      if(lote.falhas?.[id]==='YouTube indisponível') {
        delete lote.falhas[id];
        resultado.recuperados++;
      }
      if(lote.errosExtras?.[id]==='Vídeo indisponível') delete lote.errosExtras[id];
      if(anterior.duracao_seg!==v.duracao_seg || anterior.titulo!==v.titulo || anterior.vinculo!==v.vinculo) {
        delete lote.parciais?.[id];
        delete lote.janelasExtras?.[id];
      }
      if(anterior.oficial && !v.modelo && !v.revisado &&
          v.status==='disponivel' && !lote.falhas?.[id] && !lote.pendentes.includes(id))
        lote.pendentes.push(id);
    }
    gravarEstado(join(dir,'fila.json'),lote);
    checkpoint();
  }
  return resultado;
}
