// Triagem por vínculos publicados. Uma lacuna pede revisão humana e nunca cria uma técnica.
import {alvos} from './pesquisador.mjs';

const normalizar=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const prioridades=['alta','media','baixa'];
const responsavel={
  essencial:'verificador-integridade',defesa:'curador-posicoes',saida:'curador-posicoes',
  continuacao:'organizador-base',qualidade:'pesquisador-videos',video:'pesquisador-videos',
  repeticao:'professor-quiz',quiz:'professor-quiz'
};

export function detectarLacunas(tecnicas,lista=[],posicoes=[],sequencias=[]) {
  const saida=[],porId=new Map(tecnicas.map(t=>[t.id,t]));
  const perguntas=new Map();
  function apontar(t,tipo,prioridade,motivo,acao) {
    saida.push({tecnica_id:t.id,nome:t.nome,tipo,prioridade,motivo,acao,agente:responsavel[tipo]});
  }
  // Mesmos seis requisitos do verificador de integridade, mais as referências de exame.
  const obrigatorias=['D05','S01','S02','S04','S08','S09'];
  const essenciais=new Set([...obrigatorias,...sequencias.filter(s=>s.fase==='exame').flatMap(s=>s.ids)]);
  for(const id of essenciais) {
    if(!porId.has(id)) apontar({id,nome:'Referência ausente'},'essencial','alta',
      'Técnica obrigatória ou de exame fora da base.','Conferir redirecionamentos e a ficha com o professor.');
  }
  const posPorId=new Map(posicoes.map(p=>[p.id,p]));
  const posPorNome=new Map(posicoes.map(p=>[p.nome,p]));
  const fugas=new Set(tecnicas.filter(t=>['sair','inverter'].includes(t.objetivo_tipo)).map(t=>t.posicao_partida));
  const posVistas=new Set();
  for(const t of tecnicas) {
    const tem=tipo=>t.ligacoes?.some(l=>l.tipo===tipo && l.id!==t.id && porId.has(l.id));
    if(['finalizar','derrubar','passar','inverter'].includes(t.objetivo_tipo) && !tem('defesa'))
      apontar(t,'defesa',t.objetivo_tipo==='finalizar'?'alta':'media','Sem defesa vinculada ao ataque.',
        'Localizar uma resposta e conferir a ligação nos dois sentidos.');
    const destino=posPorNome.get(t.posicao_chegada);
    const par=posPorId.get(destino?.par);
    if(t.objetivo_tipo==='controlar' && par && par!==destino && !posVistas.has(par.id) && !fugas.has(par.nome)) {
      posVistas.add(par.id);
      apontar(t,'saida','media','Sem saída ou inversão cadastrada a partir de '+par.nome+'.',
        'Verificar a posição do parceiro e propor uma saída.');
    }
    if(!tem('continuacao') && !(t.continuacao!==t.id && porId.has(t.continuacao)))
      apontar(t,'continuacao','baixa','Sem continuação válida.','Conferir a próxima ação ou o fim da sequência.');
    if(!t.videos?.length) apontar(t,'video','alta','Sem vídeo cadastrado.','Pesquisar uma demonstração autorizada.');
    if(!t.perguntas?.length) apontar(t,'quiz',essenciais.has(t.id)?'alta':'media','Sem perguntas.','Elaborar perguntas com evidências.');
    for(const [i,q] of (t.perguntas??[]).entries()) {
      const chave=normalizar(q.enunciado??'');
      if(!chave) continue;
      const id=q.id??t.id+' #'+(i+1);
      if(perguntas.has(chave)) apontar(t,'repeticao','baixa',id+' repete o enunciado de '+perguntas.get(chave)+'.',
        'Comparar os contextos e as respostas antes de editar.');
      else perguntas.set(chave,id);
    }
  }
  for(const a of alvos(lista)) {
    const t=porId.get(a.tecnica_id);
    if(t) apontar(t,a.motivo.startsWith('Qualidade')?'qualidade':'video','alta',
      a.youtube_id+' • '+a.motivo,'Consultar propostas e solicitar avaliação do professor.');
  }
  return saida.sort((a,b)=>prioridades.indexOf(a.prioridade)-prioridades.indexOf(b.prioridade) ||
    a.tecnica_id.localeCompare(b.tecnica_id) || a.tipo.localeCompare(b.tipo));
}
