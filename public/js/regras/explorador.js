// Somente leitura. Os pedidos são sugestões para revisão manual, sem consultas externas.
const ordem = ['alta','media','baixa'];
const ataques = new Set(['finalizar','derrubar','passar','inverter']);

function agruparBuscas(buscas) {
  const grupos = new Map();
  for (const busca of buscas) {
    const termo = typeof busca?.termo === 'string' ? busca.termo.trim().replace(/\s+/g,' ') : '';
    if (!termo || termo.length > 120 || /@|:\/\/|[\u0000-\u001f]/.test(termo)) continue;
    const vezes = busca.vezes ?? 1;
    if (!Number.isSafeInteger(vezes) || vezes < 1) continue;
    const chave = termo.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
    const grupo = grupos.get(chave) ?? {termo,vezes:0};
    grupo.vezes = Math.min(Number.MAX_SAFE_INTEGER,grupo.vezes + vezes);
    grupos.set(chave,grupo);
  }
  return [...grupos.values()];
}

export function explorar(tecnicas,buscas=[]) {
  const agente = 'pesquisador-videos';
  const pedidos = agruparBuscas(buscas).map(({termo,vezes}) => ({
    tipo:'busca',tecnica_id:null,nome:termo,termo,vezes,agente,
    prioridade:vezes >= 3 ? 'alta' : vezes === 2 ? 'media' : 'baixa',
    motivo:vezes === 1 ? 'Uma busca sem resultado.' : vezes+' buscas sem resultado.',
    acao:'Conferir sinônimos e nomes alternativos antes de pesquisar vídeos.'
  }));
  const ids = new Set(tecnicas.map(t=>t.id).filter(Boolean));
  const grupos = new Map();
  for (const t of tecnicas) {
    const nome = t.posicao_partida || 'Sem posição cadastrada';
    const p = grupos.get(nome) ?? {nome,tecnicas:0,ataques:0,comDefesa:0,comVariacao:0,videos:new Set()};
    grupos.set(nome,p);
    p.tecnicas++;
    for (const v of t.videos ?? []) if (v.youtube_id) p.videos.add(v.youtube_id);
    const tem = (...tipos) => t.ligacoes?.some(l=>tipos.includes(l.tipo) && l.id!==t.id && ids.has(l.id));
    const variacao = tem('variacao','familia');
    if (variacao) p.comVariacao++;
    if (!ataques.has(t.objetivo_tipo)) continue;
    p.ataques++;
    const ficha = {tecnica_id:t.id,nome:t.nome || t.id,vezes:0,agente};
    const assunto = [ficha.nome,t.posicao_partida,'jiu-jitsu'].filter(Boolean).join(' ');
    if (tem('defesa')) p.comDefesa++;
    else pedidos.push({...ficha,tipo:'defesa',termo:'Defesa de '+assunto,
      prioridade:t.objetivo_tipo==='finalizar' ? 'alta' : 'media',
      motivo:'Sem defesa vinculada ao ataque.',
      acao:'Localizar uma resposta e conferir a ligação nos dois sentidos.'});
    if (!variacao && t.posicao_partida && t.nome) pedidos.push({...ficha,
      tipo:'variacao',termo:'Variações de '+assunto,prioridade:'baixa',
      motivo:'Ataque sem vínculo de variação ou família.',
      acao:'Conferir se há uma variante aplicável e comparar os detalhes com o professor.'});
  }
  const posicoes = [...grupos.values()].map(p=>({...p,videos:p.videos.size}))
    .sort((a,b)=>(b.ataques-b.comDefesa)-(a.ataques-a.comDefesa) || a.nome.localeCompare(b.nome,'pt-BR'));
  pedidos.sort((a,b)=>ordem.indexOf(a.prioridade)-ordem.indexOf(b.prioridade) ||
    b.vezes-a.vezes || a.termo.localeCompare(b.termo,'pt-BR'));
  return {pedidos,posicoes};
}
