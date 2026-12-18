import {readdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {historicoAgentes} from './coordenador.mjs';
import {lerEstado,pasta} from './cota.mjs';

const normalizar = s => s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();

// Consulta as fontes originais. Não cria uma segunda base de decisões ou de trechos.
export function memoria(lista,lote,termo='',dir=pasta) {
  const filtro=normalizar(termo.trim());
  const fontes=[];
  for(const pasta of ['decisions','docs/adr']) {
    const base=new URL('../../'+pasta+'/',import.meta.url);
    for(const nome of readdirSync(base).filter(n=>n.endsWith('.md')).sort()) {
      const linhas=readFileSync(new URL(nome,base),'utf8').split(/\r?\n/);
      const trechos=linhas.filter(l=>l && normalizar(l).includes(filtro)).slice(0,4);
      if(!filtro || trechos.length || normalizar(nome).includes(filtro))
        fontes.push({fonte:pasta+'/'+nome,titulo:linhas[0],...(filtro?{trechos}:{})});
    }
  }
  const {historico}=lerEstado(join(dir,'cota.json'),{historico:[]});
  const tarefas=historicoAgentes(dir);
  const videos=[];
  for(const v of lista) {
    const id=v.youtube_id;
    const pedidos=historico.filter(h=>h.id===id);
    const falha=lote.falhas?.[id]??lote.errosExtras?.[id];
    const registro={id,tecnicas:v.tecnicas,status:v.status,modelo:v.modelo,motivo:v.motivo,
      avisos:v.avisos,decisoes:v.decisoes,qualidade:v.qualidade,falha,
      erros:pedidos.filter(h=>h.estado!=='recebido').map(({em,estado})=>({em,estado})),
      pesquisas:(lote.pesquisas??[]).filter(p=>p.youtube_id===id || p.candidatos?.includes(id)),tentativas:lote.tentativas?.[id],
      tokens:pedidos.reduce((n,h)=>n+(h.total??0),0),semMedicao:pedidos.filter(h=>!h.total).length};
    if(filtro) {
      registro.tarefas=tarefas.filter(t=>t.entrada.video===id || t.entrada.videos?.includes(id));
      if(!normalizar(JSON.stringify([registro,v.titulo,v.trechos,v.complemento,v.auditoria,pedidos])).includes(filtro)) continue;
      Object.assign(registro,{trechos:v.trechos,complemento:v.complemento,auditoria:v.auditoria,pedidos});
    } else if(!pedidos.length && !v.modelo && !v.revisado && !falha && !v.motivo) continue;
    videos.push(registro);
  }
  return {fontes,videos};
}
