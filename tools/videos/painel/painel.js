const $ = id => document.getElementById(id);
const etapas = {
  candidato: 'Candidato', disponivel: 'Disponível', analisado: 'Analisado',
  revisao: 'Em revisão', aprovado: 'Aprovado', rejeitado: 'Rejeitado', indisponivel: 'Indisponível',
};
const tempo = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
const normalizar = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const nomes = v => v.tecnicas.map(t => t.id + ' · ' + t.nome).join(' / ');
const campos = () => [...$('trechos').children];
let central, pagina = 0;
let videos = [], atual, alterado = false, timer;

$('medir-api').onclick = async () => {
  const botao = $('medir-api'), saida = $('resultado-api');
  botao.disabled = true;
  saida.textContent = 'Medindo a resposta do Render. A primeira consulta pode levar até dois minutos.';
  try {
    const r = await fetch('/api/saude', {headers:{'X-Tatame':'1'}});
    if(!r.ok) throw Error();
    const nomes = {health:'API',catalog:'Catálogo','me/state/version':'Bloqueio sem login'};
    saida.textContent = (await r.json()).map(x => nomes[x.rota]+' · '+(x.ok?'OK':'Falha')+
      ' ('+(x.status || 'sem resposta')+', '+(x.ms/1000).toFixed(2)+' s)').join(' | ');
  } catch { saida.textContent = 'Falha ao consultar o diagnóstico local.'; }
  finally { botao.disabled = false; }
};

function avisar(texto) {
  clearTimeout(timer);
  $('aviso').textContent = texto;
  timer = setTimeout(() => { $('aviso').textContent = ''; }, 6000);
}

function listar() {
  const filtro = $('filtro').value;
  const busca = normalizar($('busca').value.trim());
  const pendencia = $('pendencia').value;
  const itens = videos.filter(v => (!filtro || filtro === v.status)
    && (!$('classe').value || v.tecnicas.some(t=>(v.qualidade?.[t.id]?.classe ?? 'pendente') === $('classe').value))
    && (!pendencia || (['analisado','revisao','aprovado'].includes(v.status) && v.cobertura?.[pendencia]?.length))
    && normalizar([v.youtube_id, v.titulo, nomes(v)].join(' ')).includes(busca));
  $('lista').replaceChildren();
  $('quantidade').textContent = itens.length + ' de ' + videos.length + ' vídeos';
  for (const v of itens) {
    const botao = document.createElement('button');
    botao.textContent = v.titulo || nomes(v);
    const info = document.createElement('span');
    info.textContent = etapas[v.status] + ' · ' + v.youtube_id;
    botao.append(info);
    if (atual === v) botao.setAttribute('aria-current', 'true');
    botao.onclick = () => {
      if (alterado && !confirm('Descartar alterações sem salvar?')) return;
      abrir(v);
      $('titulo').focus();
    };
    $('lista').append(botao);
  }
}

function contagens() {
  const filtro = $('filtro').value;
  $('filtro').replaceChildren(new Option('Todas as etapas', ''));
  for (const [status, nome] of Object.entries(etapas)) {
    const n = videos.filter(v => v.status === status).length;
    $('filtro').add(new Option(nome + ' (' + n + ')', status));
    if (status === 'aprovado') $('resumo').textContent = n + ' de ' + videos.length + ' aprovados';
  }
  $('filtro').value = filtro;
}

function tocar(trecho) {
  const iframe = document.createElement('iframe');
  iframe.title = atual.titulo || 'Vídeo da técnica';
  iframe.allow = 'autoplay; fullscreen';
  iframe.referrerPolicy = 'strict-origin-when-cross-origin';
  const url = new URL('https://www.youtube-nocookie.com/embed/' + encodeURIComponent(atual.youtube_id));
  if (trecho) url.search = new URLSearchParams({start: trecho.inicio_seg, end: trecho.fim_seg, autoplay: 1});
  iframe.src = url.href;
  $('player').replaceChildren(iframe);
  if (trecho) $('player').scrollIntoView({block: 'center'});
}

function atualizar() {
  const presentes = new Set();
  let longo = false;
  campos().forEach((campo,i)=>{
    const t = ler(campo);
    const segundos = t.fim_seg-t.inicio_seg;
    const valido = segundos>0 && segundos<=30;
    if (valido) presentes.add(t.tecnica_id);
    if (segundos>30) longo = true;
    campo.querySelector('legend').textContent = 'Trecho '+(i+1) +
      (segundos>0 ? ' · '+segundos+' s' : '') + (segundos>30 ? ' · Recorte para até 30 s' : '');
  });
  const faltam = atual.tecnicas.filter(t=>!presentes.has(t.id)).map(t=>t.id);
  $('lacunas').textContent = faltam.length ? 'Sem recorte de até 30 s para ' + faltam.join(', ') +
    '. Aprove apenas o que aparece no vídeo.' : 'Todas as técnicas têm um recorte de até 30 s.';
  $('aprovar').disabled = !$('conferi').checked || !campos().length || longo;
  $('conferi').disabled = !campos().length;

}

function editar() {
  alterado = true;
  $('conferi').checked = false;
  atualizar();
}

function ler(campo) {
  const {tecnica_id, inicio_seg, fim_seg, evidencia, confianca} = campo.elements;
  return {tecnica_id: tecnica_id.value, inicio_seg: inicio_seg.valueAsNumber, fim_seg: fim_seg.valueAsNumber,
    evidencia: evidencia.value.trim(), confianca: confianca.value};
}

function adicionar(t) {
  const campo = $('trecho').content.firstElementChild.cloneNode(true);
  $('trechos').append(campo);
  const {tecnica_id, inicio_seg, fim_seg} = campo.elements;
  for (const item of atual.tecnicas) tecnica_id.add(new Option(item.id + ' · ' + item.nome, item.id));
  inicio_seg.max = atual.duracao_seg - 1;
  fim_seg.max = atual.duracao_seg;
  if (t) for (const input of campo.elements) if (input.name) input.value = t[input.name];
  function validar() {
    fim_seg.min = (inicio_seg.valueAsNumber || 0) + 1;
  }
  validar();
  inicio_seg.oninput = validar;
  campo.querySelector('.ver').onclick = () => {
    if (inicio_seg.reportValidity() && fim_seg.reportValidity()) tocar(ler(campo));
  };
  campo.querySelector('.remover').onclick = () => {
    campo.remove();
    editar();
  };
  if (!t) {
    editar();
    tecnica_id.focus();
  }
}

function abrir(v) {
  atual = v;
  alterado = false;
  listar();
  $('editor').hidden = false;
  $('titulo').textContent = v.titulo || v.youtube_id;
  $('etapa').textContent = etapas[v.status];
  $('dados').textContent = [v.idioma, v.duracao_seg && tempo(v.duracao_seg), v.youtube_id].filter(Boolean).join(' · ');
  $('tecnicas').textContent = nomes(v);
  qualidade(v);
  $('externo').href = 'https://www.youtube.com/watch?v=' + encodeURIComponent(v.youtube_id);
  $('player').replaceChildren();
  const carregar = document.createElement('button');
  carregar.textContent = '▶ Abrir vídeo';
  carregar.onclick = () => tocar();
  $('player').append(carregar);
  const editavel = v.disponivel && v.duracao_seg > 0 && !['candidato', 'indisponivel'].includes(v.status);
  $('motivo').textContent = v.decisoes?.at(-1)?.nota || v.motivo || (v.status === 'revisao' && v.avisos?.join(' ')) || (editavel ? '' : 'Verifique a disponibilidade antes de revisar este vídeo.');
  $('edicao').hidden = !editavel || central?.somenteLeitura !== false;
  $('evidencias').replaceChildren();
  if ($('edicao').hidden) {
    for (const t of v.trechos ?? []) {
      const item = artigo($('evidencias'), t.tecnica_id + ' · ' + tempo(t.inicio_seg) + ' – ' + tempo(t.fim_seg), t.evidencia);
      const rever = criar('button','Rever trecho');
      rever.onclick = () => tocar(t);
      item.append(rever);
    }
  }
  mostrarTrechos($('evidencias'),v.complemento?.trechos,'Recortes complementares para conferência');
  $('trechos').replaceChildren();
  $('conferi').checked = false;
  if (!$('edicao').hidden) v.trechos?.forEach(adicionar);
  atualizar();
}

function mostrarTrechos(pai, trechos, titulo) {
  if (!trechos?.length) return;
  const caixa = criar('details');
  caixa.append(criar('summary',titulo+' · '+trechos.length));
  for (const t of trechos) {
    const intervalo = tempo(t.inicio_seg)+' – '+tempo(t.fim_seg);
    caixa.append(criar('p',[t.tecnica_id,intervalo,t.evidencia].filter(Boolean).join(' · ')));
    if (t.youtube_id) {
      caixa.append(criar('p',[classificacoes[t.status],t.aprovada?'Trecho aprovado':'Aguardando revisão',t.motivo].filter(Boolean).join(' · ')));
      linkVideo(caixa,t.youtube_id,'Conferir vídeo · '+t.youtube_id);
    }
  }
  pai.append(caixa);
}

async function mostrarCota(dados) {
  try {
    const {uso,limites,pendentes,renova,ate,motivo,modelo,extra}=dados ?? await obter('/api/cota');
    const nFila=Array.isArray(pendentes) ? pendentes.length : pendentes ?? central?.progresso.pendentes;
    $('fila').textContent=(modelo || 'Gemini')+' · '+nFila+' na fila · '+uso.tokens.toLocaleString('pt-BR')+' tokens registrados hoje';
    $('medidas').replaceChildren();
    for(const [k,nome] of [['rpd','Pedidos hoje'],['rpm','Pedidos em 60 s'],['tpm','Tokens de entrada em 60 s']]) {
      const item=document.createElement('div');
      const n=uso[k].toLocaleString('pt-BR');
      item.textContent=nome+' · '+n+(limites?' / '+limites[k].toLocaleString('pt-BR'):'');
      if(limites) {
        const barra=document.createElement('progress');
        barra.max=limites[k]; barra.value=uso[k]; barra.setAttribute('aria-label',nome);
        item.append(barra);
      }
      $('medidas').append(item);
    }
    const data=new Date(ate||renova).toLocaleString('pt-BR');
    $('limite').textContent=[motivo,ate?'Pausa até '+data:'Renovação diária em '+data,
      extra ? extra+' pedidos anteriores informados pelo dono.' : '',
      uso.semMedicao ? uso.semMedicao+' tentativa(s) sem medição de tokens.' : ''].filter(Boolean).join(' ');
  } catch { $('limite').textContent='Não foi possível consultar o registro de consumo.'; }
}
setInterval(mostrarCota,30000);
$('pendencia').onchange = listar;
$('busca').oninput = listar;
$('filtro').onchange = listar;
$('novo').onclick = () => adicionar();
$('trechos').oninput = editar;
$('conferi').onchange = atualizar;
window.onbeforeunload = e => { if (alterado) e.preventDefault(); };

$('edicao').onsubmit = async e => {
  e.preventDefault();
  if ($('edicao').hidden || central?.somenteLeitura !== false) return;
  const status = e.submitter?.value;
  if (!status || (status === 'aprovado' && $('aprovar').disabled)) return;
  const nota = prompt(status === 'rejeitado' ? 'Por que rejeitar o vídeo? (até 500 caracteres)' : 'Correção ou orientação do professor (opcional, até 500 caracteres)', '');
  if (nota === null) return;
  if (status === 'rejeitado' && !nota.trim()) return avisar('Informe o motivo da rejeição.');
  const trechos = status === 'rejeitado' ? (atual.trechos ?? []) : campos().map(ler);
  const {youtube_id, versao} = atual;
  document.querySelector('main').inert = true;
  try {
    const resp = await fetch('/api/revisar', {
      method: 'POST', headers: {'Content-Type': 'application/json', 'X-Tatame': '1'},
      body: JSON.stringify({youtube_id, versao, status, trechos, nota, confirmado: status === 'aprovado'}),
    });
    const dados = await resp.json();
    if (!resp.ok) throw new Error(dados.erro || 'Falha ao salvar. Confira os trechos.');
    Object.assign(atual, dados);
    contagens();
    abrir(atual);
    await carregarCentral();
    avisar('Decisão salva. ' + etapas[atual.status] + ' · ' + youtube_id);
  } catch (erro) {
    avisar(erro.message);
  } finally {
    document.querySelector('main').inert = false;
  }
};

const classificacoes = {
  confirmada:'Confirmada', parcial:'Parcial', contraditoria:'Contraditória',
  sem_evidencia:'Sem evidência', geral:'Geral',
};
const classes = {excelente:'Excelente', revisao:'Revisar', alternativa:'Buscar alternativa'};
const criterios = {
  compatibilidade:'Compatibilidade com a técnica (30%)', clareza:'Clareza visual (20%)',
  explicacao:'Explicação (20%)', detalhes:'Demonstração dos detalhes (15%)',
  seguranca:'Segurança da execução (10%)', audio:'Áudio (5%)',
};
const numero = n => Number.isFinite(n) ? n.toLocaleString('pt-BR') : '—';
const criar = (tag, texto) => {
  const el = document.createElement(tag);
  if (texto != null) el.textContent = texto;
  return el;
};
function artigo(pai, titulo, ...linhas) {
  const el = criar('article');
  el.append(criar('h3',titulo));
  for (const texto of linhas.filter(Boolean)) el.append(criar('p',texto));
  pai.append(el);
  return el;
}
function qualidade(v) {
  $('qualidade').replaceChildren();
  for (const t of v.tecnicas) {
    const q = v.qualidade?.[t.id];
    if (!q) {
      $('qualidade').append(criar('p', t.id + ' · Sem nota de qualidade'));
      continue;
    }
    const caixa = criar('details');
    caixa.className = q.classe;
    caixa.append(criar('summary', t.id + ' · ' + numero(q.nota) + '/100 · ' + classes[q.classe]));
    caixa.append(criar('p',q.justificativa));
    const itens = criar('ul');
    for (const [k,nome] of Object.entries(criterios)) itens.append(criar('li',nome + ' · ' + numero(q.criterios[k])));
    caixa.append(itens);
    $('qualidade').append(caixa);
  }
}

const areas = document.querySelectorAll('#areas button');
function mostrar(id) {
  for (const botao of areas) {
    const alvo = botao.getAttribute('aria-controls');
    $(alvo).hidden = alvo !== id;
    if (alvo === id) botao.setAttribute('aria-current','page');
    else botao.removeAttribute('aria-current');
  }
  if (id !== 'catalogo' && $('player').querySelector('iframe')) {
    const voltar = criar('button','▶ Abrir vídeo');
    voltar.onclick = () => tocar();
    $('player').replaceChildren(voltar);
  }
}
for (const botao of areas) botao.onclick = () => mostrar(botao.getAttribute('aria-controls'));

function linkVideo(pai, id, texto='Ver vídeo') {
  if (!id || !/^[\w-]{11}$/.test(id)) return;
  const video = videos.find(v => v.youtube_id === id);
  if (!video) {
    const a = criar('a', texto + ' no YouTube ↗');
    a.href = 'https://www.youtube.com/watch?v=' + encodeURIComponent(id);
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    pai.append(a);
    return;
  }
  const abrirVideo = criar('button',texto);
  abrirVideo.onclick = () => {
    if (alterado && atual !== video && !confirm('Descartar alterações sem salvar?')) return;
    for (const filtro of ['busca','filtro','classe','pendencia']) $(filtro).value = '';
    mostrar('catalogo');
    if (atual !== video) abrir(video);
    else listar();
    $('titulo').focus();
  };
  pai.append(abrirVideo);
}

const nomesAcao={corrigir_vinculo:'Corrigir vínculo',conflito:'Investigar conflito',trocar_fonte:'Procurar alternativa',revisar_texto:'Revisar enunciado',revalidar_fonte:'Revalidar fonte',comparar:'Comparar execução',revisar_opcoes:'Revisar opções',prova_cega:'Agendar prova cega',acompanhar:'Acompanhar'};
const nomesFaixa={revisao:'Revisão',alternativa:'Procurar alternativa',sem_nota:'Sem nota',excelente:'Excelente'};
const nomesProva={nao_aplicavel:'não se aplica',confere:'confere',pendente:'pendente',desatualizada:'versão antiga',ambigua:'ambígua',diverge:'diverge'};
let exibidos=20;
function filtrarVinculos(){
  const termo=normalizar($('busca-integrada').value.trim()),faixa=$('faixa-integrada').value;
  const lista=(central.vinculosAuditados??[]).filter(v=>(!faixa||v.faixa===faixa)&&normalizar(v.tecnica_id+' '+v.youtube_id).includes(termo));
  $('total-integrado').textContent=Math.min(lista.length,exibidos)+' de '+lista.length+' vínculos';
  const el=$('lista-integrada');
  el.replaceChildren();
  for(const v of lista.slice(0,exibidos)){
    const item=artigo(el,v.tecnica_id+' · '+nomesFaixa[v.faixa]+(v.nota==null?'':' · '+v.nota+'/100'),v.estado.replaceAll('_',' '));
    linkVideo(item,v.youtube_id,v.youtube_id);
  }
  $('mais-integrada').hidden=lista.length<=exibidos;
}
$('mais-integrada').onclick=()=>{exibidos+=20;filtrarVinculos()};
$('faixa-integrada').onchange=$('busca-integrada').oninput=()=>{exibidos=20;filtrarVinculos()};
function opcoesAuditoria(id,nomes,contagens){
  const select=$(id),previa=select.value;
  select.replaceChildren(new Option('Todas',''));
  for(const [k,nome] of Object.entries(nomes))select.add(new Option(nome+' ('+(contagens[k]??0)+')',k));
  select.value=previa||'';
}

function listarQuiz(n=0) {
  const acao=$('acao-integrada').value;
  const busca = normalizar($('busca-quiz').value.trim());
  const status = $('status-quiz').value;
  const prioridade = $('prioridade-quiz').value;
  const lista = central.quizzes.filter(q => (!acao || q.triagem?.acao===acao) && (!prioridade || q.prioridade===prioridade) && (!status || status === q.status) &&
    normalizar([q.chave,q.enunciado,...(q.alternativas??[]),q.resposta,q.tecnica_id,q.youtube_id,q.motivo,...(q.fontes ?? []).map(f=>f.youtube_id)].join(' ')).includes(busca));
  const tamanho = 20;
  pagina = Math.max(0, Math.min(n, Math.ceil(lista.length/tamanho)-1));
  const inicio = pagina*tamanho;
  const parte = lista.slice(inicio,inicio+tamanho);
  $('resultado-quiz').textContent = parte.length ? (inicio+1)+' a '+(inicio+parte.length)+' de '+numero(lista.length)+' perguntas' : 'Nenhuma pergunta encontrada.';
  $('anterior').disabled = !inicio;
  $('proxima').disabled = inicio+tamanho >= lista.length;
  $('perguntas').replaceChildren();
  for (const q of parte) {
    const el = artigo($('perguntas'), [q.tecnica_id,q.numero && 'Questão '+q.numero,classificacoes[q.status]].filter(Boolean).join(' · '),
      q.enunciado, q.resposta && 'Resposta da base · '+q.resposta, q.motivo);
    el.className = q.status;
    if(q.triagem) el.append(criar('p',nomesAcao[q.triagem.acao]+' · Prova cega · '+nomesProva[q.triagem.prova]+' · '+q.triagem.vinculo.replaceAll('_',' ')));
    if (q.alertas?.length) el.append(criar('p','Revisar · '+q.alertas.join(' · ')));
    const detalhes = criar('details');
    detalhes.append(criar('summary','Conferir alternativas e explicações'));
    for (const [i,alt] of (q.alternativas??[]).entries()) {
      detalhes.append(criar('p',('ABCD'[i])+' · '+alt+(alt===q.resposta?' ✓':'')));
      if (q.explicacoes?.[i]) detalhes.append(criar('p',q.explicacoes[i]));
    }
    if (!q.explicacoes && q.explicacao) detalhes.append(criar('p',q.explicacao));
    el.append(detalhes);
    if (q.fontes?.length) mostrarTrechos(el,q.fontes,'Evidências');
    else linkVideo(el,q.youtube_id,'Ver vídeo · '+q.youtube_id);
  }
}
$('anterior').onclick = () => { listarQuiz(pagina-1); $('status-quiz').focus(); };
$('proxima').onclick = () => { listarQuiz(pagina+1); $('status-quiz').focus(); };
$('relato-aluno').onchange = async e => {
  const arquivo=e.target.files[0];
  if (!arquivo) return;
  const saida=$('motivo-relato');
  saida.replaceChildren();
  try {
    if (arquivo.size>8192) throw Error();
    const r=JSON.parse(await arquivo.text());
    if (r.app!=='tatame'||r.tipo!=='problema'||r.versao!==1||typeof r.motivo!=='string'||r.motivo.length>160) throw Error();
    const aviso=r.base===central.versaoBase?'':'Outra versão da base. Confira se o conteúdo mudou. ';
    if (r.pergunta_id && central.quizzes.some(q=>q.chave===r.pergunta_id && q.tecnica_id===r.tecnica_id)) {
      $('acao-integrada').value=$('status-quiz').value=$('prioridade-quiz').value='';
      $('busca-quiz').value=r.pergunta_id;
      listarQuiz();
    } else if (r.youtube_id && videos.some(v=>v.oficial && v.youtube_id===r.youtube_id && v.tecnicas.some(t=>t.id===r.tecnica_id))) {
      linkVideo(saida,r.youtube_id,'Conferir vídeo');
    } else throw Error();
    saida.prepend(document.createTextNode(aviso+r.tecnica_id+' · '+r.motivo+' '));
  } catch { saida.textContent='Relato inválido ou item ausente no catálogo atual.'; }
  e.target.value='';
};
$('acao-integrada').onchange = $('prioridade-quiz').onchange = $('busca-quiz').oninput = $('status-quiz').onchange = () => listarQuiz();
$('classe').onchange = listar;
$('recarregar').onclick = () => location.reload();

function historico() {
  const busca = normalizar($('busca-historico').value.trim());
  const registros = central.memoria.videos.filter(v => normalizar(JSON.stringify(v)).includes(busca));
  $('registros').replaceChildren();
  $('resultado-historico').textContent = numero(registros.length)+' vídeos encontrados.';
  for (const v of registros) {
    const el = artigo($('registros'),v.id+' · '+(etapas[v.status] || v.status),
      v.tecnicas?.map(t=>t.id+' · '+t.nome).join(' / '),
      numero(v.tokens)+' tokens registrados'+(v.semMedicao ? ' · '+v.semMedicao+' sem medição' : ''),
      v.motivo,v.falha,...(v.avisos ?? []));
    for (const d of v.decisoes ?? []) {
      const data = new Date(d.revisado).toLocaleString('pt-BR');
      el.append(criar('p',[data, etapas[d.status], d.nota].filter(Boolean).join(' · ')));
      mostrarTrechos(el,d.antes,'Antes da decisão');
      mostrarTrechos(el,d.trechos,'Após a decisão');
    }
    linkVideo(el,v.id);
  }
}
$('busca-historico').oninput = historico;

const dataTarefa = ms => Number.isFinite(ms) && Number.isFinite(new Date(ms).getTime())
  ? new Date(ms).toLocaleString('pt-BR') : '—';
const duracaoTarefa = ms => !Number.isFinite(ms) ? '—' : ms < 1000
  ? numero(ms)+' ms' : numero(ms/1000)+' s';

function irTarefas(agente) {
  $('responsavel').value=agente;
  $('buscar-tarefa').value='';
  limiteTarefas=12;
  mostrarTarefas();
  $('titulo-tarefas').focus();
  $('titulo-tarefas').scrollIntoView({block:'start'});
}

function mostrarEficiencia(e) {
  const painel=$('eficiencia');
  painel.replaceChildren();
  if (!e) return;
  const el=artigo(painel,'Eficiência da curadoria',
    numero(e.pedidos)+' pedidos · '+numero(e.tokens)+' tokens informados · '+numero(e.semMedicao)+' pedidos sem medição',
    numero(e.aprovados)+' vídeos aprovados',
    Number.isFinite(e.tokensPorAprovado) ? numero(e.tokensPorAprovado)+' tokens por vídeo aprovado' :
      'A média por aprovação requer um vídeo aprovado e a medição de todos os pedidos.',
    ...(Array.isArray(e.alertas)?e.alertas:[]));
  el.append(criar('small','Perfil responsável · otimizador-eficiencia'));
}

function mostrarIndicadores() {
  const indicadores=new Map((central.indicadores??[]).map(i=>[i.agente,i]));
  const area=$('escopo-agente').value, filtro=$('atividade-agente').value;
  const equipe=$('equipe');
  equipe.replaceChildren();
  for(const a of central.agentes??[]) {
    const m=indicadores.get(a.nome);
    if (area && m?.escopo!==area) continue;
    const atencao=m && (m.falhas>0 || m.incertas>0 || m.alertas>0);
    if (filtro==='atencao' && !atencao || filtro==='pausa' && !m?.pausadas ||
        filtro==='execucao' && !m?.total || filtro==='vazio' && m?.total!==0) continue;

    const el=artigo(equipe,a.nome,[m?.escopo,a.ativo?'Habilitado':'Sob demanda'].filter(Boolean).join(' · '));
    if (m?.escopo==='Simulação local') el.classList.add('simulado');
    if (atencao) el.classList.add('atencao');
    const detalhes=criar('details');
    detalhes.append(criar('summary','Métricas e atribuições'),criar('p',a.descricao));
    if (m?.total>0) {
      const resumo=criar('div');
      resumo.className='resumo-agente';
      resumo.append(criar('strong',numero(m.concluidas)+' / '+numero(m.total)), ' tarefas concluídas');
      const barra=criar('progress');
      barra.max=m.total;
      barra.value=m.concluidas;
      barra.setAttribute('aria-label','Tarefas concluídas de '+a.nome);
      resumo.append(barra);
      el.append(resumo);
      if(m.taxaConclusao!=null) detalhes.append(criar('p',m.taxaConclusao+'% de conclusão entre tarefas encerradas (concluídas ou com falha).'));
      for(const t of m.recentes??[]) detalhes.append(criar('p',new Date(t.em).toLocaleDateString('pt-BR')+' · '+t.etapa+' · '+t.estado));
      const avisos=[['Falhas',m.falhas],['Incertas',m.incertas],['Pausadas',m.pausadas],['Alertas',m.alertas]];
      el.append(criar('p',avisos.filter(([,n])=>n>0).map(([nome,n])=>nome+' '+numero(n)).join(' · ') ||
        (m.concluidas===m.total?'Sem pendências':'Em andamento')));
      const lista=criar('dl');
      for(const [nome,valor] of [...avisos.map(([k,n])=>[k,numero(n)]),
        ['Execuções',numero(m.execucoes)],['Repetições',numero(m.repeticoes)],
        ['Tempo acumulado',duracaoTarefa(m.duracaoMs)],['Tempo médio',duracaoTarefa(m.mediaMs)],
        ['Tokens informados',numero(m.tokens)],['Sem medição de tokens',numero(m.semMedicao)],
        ['Última atividade',dataTarefa(m.ultima)]]) {
        lista.append(criar('dt',nome),criar('dd',valor));
      }
      detalhes.append(lista);
    } else el.append(criar('p',m?.total===0?'Sem tarefas registradas.':'Indicadores indisponíveis.'));
    if(m?.agente==='analista-video' && !m.total) {
      detalhes.append(criar('p',numero(m.tokens)+' tokens informados · '+numero(m.semMedicao)+' pedidos sem medição'));
    }
    el.append(detalhes);
    if (m?.total>0) {
      const ver=criar('button','Ver tarefas');
      ver.type='button';
      ver.setAttribute('aria-label','Ver tarefas de '+a.nome);
      ver.onclick=()=>irTarefas(a.nome);
      el.append(ver);
    }
  }
  const n=equipe.childElementCount;
  $('total-perfis').textContent=n ? numero(n)+(n===1?' perfil':' perfis')+' · Acumulado do histórico disponível.' : 'Nenhum perfil encontrado.';
}
$('ir-tarefas').onclick=()=>irTarefas('');
$('escopo-agente').onchange=$('atividade-agente').onchange=mostrarIndicadores;

let limiteTarefas=12;
function mostrarTarefas() {
  const termo=normalizar($('buscar-tarefa').value.trim()), perfil=$('responsavel').value;
  const registros=(central.tarefas??[]).filter(t=>(!perfil || t.agente===perfil) &&
    normalizar(JSON.stringify(t.entrada??{})).includes(termo)).sort((a,b)=>b.inicio-a.inicio);
  $('tarefas').replaceChildren();
  $('total-tarefas').textContent=numero(registros.length)+' tarefas encontradas';
  $('mais-tarefas').hidden=registros.length<=limiteTarefas;
  for(const t of registros.slice(0,limiteTarefas)) {
    const {video,videos,tecnica,tecnicas,janela,arquivo}=t.entrada??{};
    const simulado=central.indicadores?.some(m=>m.agente===t.agente && m.escopo==='Simulação local');
    const el=artigo($('tarefas'),t.agente+' · '+t.etapa,
      [simulado && 'Simulação local · dados fictícios',arquivo,tecnica,...(Array.isArray(tecnicas)?tecnicas:[]),video,videos?.length && videos.length+' vídeos',janela && tempo(janela.inicio)+' – '+tempo(janela.fim)].filter(Boolean).join(' · '),
      [t.estado==='concluida'?'Concluída':t.estado,t.erro,dataTarefa(t.inicio)].filter(Boolean).join(' · '),
      ...(Array.isArray(t.resultado?.alertas)?t.resultado.alertas:[]),t.proxima && 'Próxima ação · '+t.proxima);
    const detalhes=criar('details');
    detalhes.append(criar('summary','Registro da tarefa'),criar('p',JSON.stringify(t)));
    el.append(detalhes);
    linkVideo(el,video);
  }
}
$('buscar-tarefa').oninput=$('responsavel').onchange=()=>{limiteTarefas=12;mostrarTarefas();};
$('mais-tarefas').onclick=()=>{limiteTarefas+=12;mostrarTarefas();};

const prioridades = {alta:'Alta',media:'Média',baixa:'Baixa'};
const tiposLacuna = {
  defesa:'Defesa', variacao:'Variação', saida:'Saída', continuacao:'Continuação', video:'Vídeo',
  qualidade:'Qualidade', repeticao:'Perguntas repetidas', essencial:'Técnica essencial', quiz:'Quiz',
};
let limiteLacunas = 12;
function listarLacunas() {
  const busca = normalizar($('busca-lacuna').value.trim());
  const posicoes = central.coberturaPosicoes ?? [];
  const p = posicoes.find(p=>p.nome===$('posicao-lacuna').value);
  $('cobertura-posicao').textContent = p ?
    p.nome+' · Técnicas com variação ou família vinculada '+p.comVariacao+'/'+p.tecnicas+
      ' · Ataques com defesa vinculada '+(p.ataques ? p.comDefesa+'/'+p.ataques : '—')+
      ' · Vídeos distintos '+p.videos :
    numero(posicoes.length)+' posições de partida. Selecione uma para conferir a cobertura. A lista começa pelas posições com mais ataques sem defesa vinculada.';
  const itens = (central.lacunas ?? []).filter(l =>
    (!p || p.nome===l.posicao) &&
    ['agente','tipo','prioridade'].every(k => !$(k+'-lacuna').value || $(k+'-lacuna').value === l[k]) &&
    normalizar([l.tecnica_id,l.nome,l.posicao,l.motivo,l.acao].join(' ')).includes(busca));
  const lista = $('lista-lacunas');
  lista.replaceChildren();
  $('mais-lacunas').hidden = limiteLacunas >= itens.length;
  $('total-lacunas').textContent = itens.length ?
    'Exibindo '+numero(Math.min(limiteLacunas,itens.length))+' de '+numero(itens.length)+' lacunas' :
    'Nenhuma lacuna encontrada com estes filtros.';
  for (const l of itens.slice(0,limiteLacunas)) {
    const el = artigo(lista,[l.tecnica_id,l.nome].filter(Boolean).join(' · ') || tiposLacuna[l.tipo],
      [tiposLacuna[l.tipo], 'Prioridade '+prioridades[l.prioridade].toLowerCase(),l.agente].join(' · '),
      l.motivo,l.acao);
    el.className = l.prioridade;
    if (l.pedido) {
      const detalhe = criar('details');
      detalhe.append(criar('summary','Pedido de pesquisa para revisão'),
        criar('p','Confira os vínculos existentes antes de repassar ao pesquisador de vídeos.'),
        criar('p',l.pedido.termo));
      const baixar = criar('button','Baixar pedido em JSON');
      baixar.onclick = () => {
        const arquivo = new Blob([JSON.stringify(l.pedido,null,2)],{type:'application/json'});
        const link = criar('a');
        link.href = URL.createObjectURL(arquivo);
        link.download = 'pedido-'+l.tecnica_id+'-'+l.tipo+'.json';
        link.click();
        setTimeout(()=>URL.revokeObjectURL(link.href),1000);
      };
      detalhe.append(baixar);
      el.append(detalhe);
    }
    if (['repeticao','quiz'].includes(l.tipo) && l.tecnica_id) {
      const botao = criar('button','Conferir perguntas');
      botao.onclick = () => {
        $('status-quiz').value = '';
        $('acao-integrada').value=$('prioridade-quiz').value = '';
        $('busca-quiz').value = l.tecnica_id;
        listarQuiz();
        mostrar('quizzes');
        $('busca-quiz').focus();
      };
      el.append(botao);
    }
    if (['qualidade','video'].includes(l.tipo)) {
      for (const v of videos.filter(v=>v.tecnicas.some(t=>t.id === l.tecnica_id))) {
        linkVideo(el,v.youtube_id,'Ver vídeo · '+v.youtube_id);
      }
    }
  }
}
function prepararLacunas() {
  const posicao = $('posicao-lacuna');
  const antes = posicao.value;
  posicao.replaceChildren(new Option('Todas as posições',''));
  for (const p of central.coberturaPosicoes ?? []) {
    posicao.add(new Option(p.nome+' · '+(p.ataques-p.comDefesa)+' sem defesa',p.nome,false,p.nome===antes));
  }
  const lista = central.lacunas ?? [];
  for (const [campo,titulo,nomes] of [
    ['prioridade','Todas as prioridades',prioridades], ['tipo','Todos os tipos',tiposLacuna],
    ['agente','Toda a equipe',Object.fromEntries(lista.map(l=>[l.agente,l.agente]).sort())],
  ]) {
    const select = $(campo+'-lacuna');
    const anterior = select.value;
    select.replaceChildren(new Option(titulo,''));
    for (const [k,nome] of Object.entries(nomes)) {
      const qtd = lista.filter(l=>l[campo]===k).length;
      if (qtd) select.add(new Option(nome+' ('+numero(qtd)+')',k));
    }
    if (lista.some(l=>l[campo]===anterior)) select.value=anterior;
  }
  listarLacunas();
}
$('pendencias-base').oninput = () => { limiteLacunas=12; listarLacunas(); };
$('mais-lacunas').onclick = () => { limiteLacunas+=12; listarLacunas(); };

function mostrarConselho() {
  const c = central.conselho;
  for (const id of ['semana','recomendacoes','base-conselho','semanas']) $(id).replaceChildren();
  if (!c) {
    $('periodo-conselho').textContent = 'Resumo semanal indisponível.';
    return;
  }
  const data = dia => dia.split('-').reverse().join('/');
  const equipe = s => numero(s.tarefas)+' tarefas concluídas · '+numero(s.agentes)+' agentes';
  const consumo = s => numero(s.pedidos)+' pedidos · '+numero(s.tokens)+' tokens informados · '+numero(s.semMedicao)+' sem medição';
  $('periodo-conselho').textContent = data(c.inicio)+' a '+data(c.fim)+' · Horário de Los Angeles';
  artigo($('semana'),'Atividade da equipe',equipe(c));
  artigo($('semana'),'Consumo do Gemini',consumo(c));
  for (const texto of c.recomendacoes) $('recomendacoes').append(criar('li',texto));
  if (!c.recomendacoes.length) $('recomendacoes').append(criar('li','Nenhuma ação indicada na semana.'));
  const base = $('base-conselho');
  artigo(base,numero(c.tecnicas)+' técnicas · '+numero(c.videos)+' vídeos',
    numero(c.processados)+' processados · '+numero(c.pendentes)+' pendentes');
  artigo(base,numero(c.perguntas)+' perguntas',Object.entries(c.quizzes)
    .map(([k,n])=>(classificacoes[k] ?? k)+' · '+numero(n)).join(' / '));
  const revisoes = artigo(base,'Aguardando aprovação',numero(c.aprovacoes.videos)+' vídeos · '+
    numero(c.aprovacoes.propostas)+' substituições · '+numero(c.aprovacoes.quizzes)+' perguntas');
  const ir = criar('button','Abrir revisões de vídeo');
  ir.onclick = () => {
    mostrar('revisoes');
    $('titulo-revisoes').focus();
  };
  revisoes.append(ir);
  const lacunas = artigo(base,'Lacunas por prioridade');
  for (const [k,nome] of Object.entries(prioridades)) {
    const botao = criar('button',nome+' · '+numero(c.lacunas[k]));
    botao.disabled = !c.lacunas[k];
    botao.onclick = () => {
      for (const campo of ['busca','tipo','agente','posicao']) $(campo+'-lacuna').value='';
      $('prioridade-lacuna').value=k;
      limiteLacunas=12;
      listarLacunas();
      mostrar('pendencias-base');
      $('titulo-lacunas').focus();
    };
    lacunas.append(botao);
  }
  for (const s of c.historico) artigo($('semanas'),'Semana de '+data(s.inicio),equipe(s),consumo(s));
  if (!c.historico.length) $('semanas').textContent='Sem histórico registrado.';
}

function preencher() {
  const {progresso:p,integridade:i,quizzes,agentes=[],memoria,historico:dias,propostas} = central;
  $('modo').textContent = central.somenteLeitura ? 'Cópia da fila remota · somente leitura' : 'Curadoria local · revisão habilitada';
  for (const id of ['numeros','equipe','dias','propostas','revisar','fontes']) $(id).replaceChildren();
  for (const [nome,n,alerta] of [
    ['Técnicas',p.tecnicas],['Avaliadas',p.avaliadas],['Vídeos',p.videos],['Processados',p.processados],
    ['Pendentes',p.pendentes],['Perguntas',quizzes.length],['Alertas importantes',i?.importante,true],['Erros bloqueantes',i?.bloqueante,true],
  ]) {
    const item = criar('div');
    item.append(criar('strong',numero(n)),nome);
    if (alerta && n) item.className='alerta';
    $('numeros').append(item);
  }
  if (!i) $('modo').append(' · Relatório de integridade indisponível');
  if (p.falhas) $('modo').append(' · Falhas na fila de vídeos: '+p.falhas);
  const s=central.saude;
  if(s) {
    $('saude').replaceChildren();
    for(const [nome,n,total] of [
      ['Técnicas com trecho',s.comTrecho,p.tecnicas],['Trechos com quiz',s.ligados,s.trechos],
      ['Selo de entendimento',s.selo,p.tecnicas],['Bonecos com duas fontes',s.fontes,p.tecnicas]
    ]) {
      if(n==null) continue;
      const cartao=criar('label'), barra=criar('progress');
      barra.max=total||1;
      barra.value=n;
      cartao.append(nome,criar('strong',n+' / '+total),barra);
      $('saude').append(cartao);
    }
    if(s.fila) {
      const f=s.fila, el=$('ritmo-fila'), c=central.cota;
      el.replaceChildren();
      const prazo=f.dias===null?'Sem previsão por falta de análises recentes.':
        f.dias===0?'Fila concluída.':'Cerca de '+f.dias+' dias se o ritmo continuar.';
      artigo(el,'Gemini · últimas 24 h',f.recebidos+' respostas em '+f.pedidos+' pedidos · '+f.temporarias+' falhas temporárias · '+f.limites+' bloqueios de cota',
        !c.limites?'Cota por configurar':c.uso.rpd+'/'+c.limites.rpd+' pedidos hoje · '+numero(c.uso.tpm)+'/'+numero(c.limites.tpm)+' tokens no último minuto'+
        (f.ate?' · Próxima tentativa elegível após '+new Date(f.ate).toLocaleString('pt-BR'):''));
      artigo(el,'Modelo reserva', c.reserva ? c.reserva+' · sujeito à cota disponível para cada pedido' : 'Nenhum modelo reserva liberado neste momento.');
      artigo(el,'Fila de vídeos',f.pendentes+' pendentes · '+f.semana+' avaliados nos últimos 7 dias',prazo);
      artigo(el,'Exame', (f.exame-f.faltam)+' de '+f.exame+' técnicas com recorte publicado',
        f.comCandidato+' sem recorte com vídeo na fila · '+(f.faltam-f.comCandidato)+' sem candidato na fila');
    }
    const r=s.rodada;
    $('andamento').textContent=(s.sincronizado?'Perfis sincronizados':'Verifique os perfis do Codex e o Python 3.11+')+
      (r?' · Última rodada registrada em '+new Date(r.em).toLocaleString('pt-BR')+
        (Date.now()-r.avanco>=86400000?' · Sem avanço há 24 h ou mais':''):' · Aguardando relatório da fila');
    if(s.geometria==='calculando') $('andamento').append(' · Análise 3D em segundo plano. Atualize o painel em um minuto.');
    if(s.geometria==='erro') $('andamento').append(' · Análise 3D indisponível.');
    if(central.somenteLeitura || s.execucoes) {
      const a=s.actions;
      const estados={queued:'na fila',in_progress:'em andamento',success:'concluída',failure:'falhou',cancelled:'cancelada',skipped:'pulada'};
      $('andamento').append(' · GitHub Actions · '+(a?(estados[a.conclusion||a.status]||'consultar execução')+' em '+new Date(a.createdAt).toLocaleString('pt-BR'):'sem consulta disponível'));
      const rodadas=s.execucoes;
      $('rodadas').hidden=!rodadas?.recentes.length;
      $('lista-rodadas').replaceChildren();
      if (rodadas?.recentes.length) {
        if(rodadas.alerta) $('andamento').append(' · '+rodadas.alerta);
        const ultima=rodadas.sucesso ? new Date(rodadas.sucesso).toLocaleString('pt-BR') : 'sem registro recente';
        $('balanco-rodadas').textContent=rodadas.recentes.length+' execuções · '+rodadas.falhas+(rodadas.falhas===1?' falha':' falhas')+' · Último sucesso agendado em '+ultima;
        for(const r of rodadas.recentes) {
          const tipo=r.event==='schedule'?'Agendada':'Disparada ou retomada';
          const linha=artigo($('lista-rodadas'),tipo+' · '+(estados[r.conclusion||r.status]||'ver execução'),
            new Date(r.createdAt).toLocaleString('pt-BR')+(r.minutos===null?'':' · '+r.minutos+' min'));
          if(Number.isSafeInteger(r.id)) {
            const link=criar('a','Ver execução no GitHub');
            link.href='https://github.com/Danibart54/tatame-jiu-jitsu/actions/runs/'+r.id;
            link.rel='noreferrer'; link.target='_blank';
            linha.append(link);
          }
        }
      }
      if(a && Date.now()-Date.parse(a.createdAt)>86400000) $('andamento').append(' · Sem nova execução há 24 horas');
    }
    const b=s.bonecos;
    $('prioridades').textContent='Sem aula específica ou trecho ('+s.semAula.length+'): '+(s.semAula.join(', ')||'nenhuma')+
      '. Comparações visuais registradas: '+s.comparacoes+'. Divergências: '+(s.divergencias.join(', ')||'nenhuma')+'. Alertas geométricos para conferir: '+(s.sinais ? s.sinais.join(', ')||'nenhum' : 'sem resultado')+'.';
    if (b) $('prioridades').append(' Bonecos com uma ficha como referência · '+b.total+' no total, '+b.exame+' do exame. '+b.compativel+' compatíveis, '+b.diverge+' divergentes, '+b.inconclusivo+' inconclusivos, '+b.fila+' na fila e '+b.semTrecho+' sem trecho elegível.');
  }
  mostrarCota(central.cota);
  prepararLacunas();
  mostrarConselho();
  const status = $('status-quiz').value;
  $('status-quiz').replaceChildren(new Option('Todas as perguntas',''));
  for (const [id,nome] of Object.entries(classificacoes)) {
    const qtd = quizzes.filter(q=>q.status===id).length;
    $('status-quiz').add(new Option(nome+' ('+numero(qtd)+')',id));
  }
  $('status-quiz').value = status;
  const auditada=central.integrada;
  if(auditada){
    opcoesAuditoria('acao-integrada',nomesAcao,auditada.acoes);
    opcoesAuditoria('faixa-integrada',nomesFaixa,auditada.qualidade);
    $('resumo-integrado').textContent=numero(auditada.videos)+' vídeos · '+numero(auditada.vinculos)+' vínculos · '+numero(auditada.recortes.recorte??0)+' perguntas com recorte · '+numero(auditada.prova.confere??0)+' gabaritos conferidos na versão atual';
    filtrarVinculos();
  }
  const contar = nivel => quizzes.filter(q=>q.prioridade===nivel).length;
  $('resumo-pedagogia').textContent = 'Triagem automática · '+contar('alta')+' de prioridade alta · '+contar('media')+' média · '+contar('baixa')+' baixa · '+contar('sem_alertas')+' sem alertas. O vínculo com o vídeo depende de evidência verificada.';
  listarQuiz(pagina);
  const op=central.operacao;
  if(op) $('operacao').textContent=[
    op.pendentes+' vídeos na fila',op.parciais+' com janelas salvas',
    op.falhas+' tarefas em falha iniciadas nas últimas 24 h',op.incertas+' reservas incertas',
    op.rpd==null?'Cota não confirmada':op.rpd+' pedidos livres hoje e '+numero(op.tpm)+' tokens livres no minuto (saldo local)',
    ...(op.ate?['Pausa até '+new Date(op.ate).toLocaleString('pt-BR')]:[])
  ].join(' · ');
  $('resumo-equipe').textContent=agentes.filter(a=>a.ativo).length+' de '+agentes.length+' perfis habilitados.';
  const area=$('escopo-agente').value, perfil=$('responsavel').value;
  $('escopo-agente').replaceChildren(new Option('Todas as áreas',''));
  const areasAtuais=new Set((central.indicadores??[]).map(m=>m.escopo).filter(Boolean));
  for(const escopo of areasAtuais) $('escopo-agente').add(new Option(escopo,escopo));
  if (areasAtuais.has(area)) $('escopo-agente').value=area;
  $('responsavel').replaceChildren(new Option('Toda a equipe',''));
  for(const a of agentes) $('responsavel').add(new Option(a.nome,a.nome));
  if (agentes.some(a=>a.nome===perfil)) $('responsavel').value=perfil;
  mostrarEficiencia(central.eficiencia);
  mostrarIndicadores();
  mostrarTarefas();
  for (const d of dias) {
    const linha = criar('tr');
    const dia = criar('th',d.dia);
    dia.scope = 'row';
    linha.append(dia,...[d.pedidos,d.tokens,d.semMedicao].map(n=>criar('td',numero(n))));
    $('dias').append(linha);
  }
  if (!dias.length) {
    const linha = $('dias').insertRow();
    const celula = linha.insertCell();
    celula.colSpan=4;
    celula.textContent='Sem solicitações registradas.';
  }
  const novos = central.expansao ?? [];
  $('expansao').replaceChildren();
  $('resumo-expansao').textContent = novos.length + ' candidatos em ' +
    new Set(novos.map(v=>v.tecnica_id)).size + ' técnicas. A inclusão exige revisão e aprovação do dono.';
  const categorias={objetivo:'objetivo',prerequisito:'pré-requisito',detalhe:'detalhe',
    erro:'erro comum',situacao:'situação de treino',momento_video:'trecho do vídeo'};
  for (const v of novos) {
    const resumo=v.aula?.consolidada;
    if (!resumo) continue;
    const {guia,demonstracoes,pendentes,quiz}=resumo;
    const el=artigo($('expansao'),'Rascunho de aula · '+guia.nome,
      guia.posicao_partida+' → '+guia.posicao_chegada,
      resumo.completo ? 'Perguntas reunidas para revisão.' : 'Ainda falta cobrir '+pendentes.map(tipo=>categorias[tipo]).join(', ')+'.',
      'A publicação depende da revisão técnica, da aprovação do quiz e da inclusão na biblioteca.');
    const passos=criar('ol');
    for (const passo of guia.passos) passos.append(criar('li',passo));
    el.append(passos,criar('p',guia.cuidado));
    for (const d of demonstracoes) {
      const link=criar('a','Ver demonstração · '+d.inicio_seg+'–'+d.fim_seg+'s ↗');
      link.href='https://www.youtube.com/watch?v='+encodeURIComponent(d.youtube_id)+'&t='+d.inicio_seg+'s';
      link.target='_blank';
      link.rel='noopener noreferrer';
      el.append(link);
      el.append(criar('p',d.evidencia+' · '+(d.trechoAprovado?'Trecho aprovado':'Trecho em análise')));
    }
    const grupo=criar('details');
    grupo.append(criar('summary',quiz.perguntas.length+' perguntas selecionadas'));
    for (const p of quiz.perguntas) {
      grupo.append(criar('p',p.enunciado+' · Gabarito sugerido · '+p.alternativas[p.correta]));
    }
    el.append(grupo);
    const baixar=criar('button','Baixar rascunho privado');
    baixar.type='button';
    baixar.onclick=()=>{
      const arquivo=new Blob([JSON.stringify(resumo,null,2)],{type:'application/json'});
      const link=criar('a');
      link.href=URL.createObjectURL(arquivo);
      link.download='rascunho-privado-'+guia.id+'.json';
      link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),1000);
    };
    el.append(baixar);
  }
  for (const v of novos) {
    const el = artigo($('expansao'),v.tecnica_id+' · '+v.nome,v.titulo,v.canal,
      v.status,Number.isFinite(v.nota) ? numero(v.nota)+'/100' : '');
    mostrarTrechos(el,v.trechos,'Trechos em avaliação');
    linkVideo(el,v.candidato,'Ver candidato');
    if (v.aula) {
      const {perguntas,completo,trechoAprovado}=v.aula;
      const grupo=criar('details');
      grupo.append(criar('summary','Proposta privada · '+perguntas.length+'/6 questões'),
        criar('p',(completo ? 'Conjunto completo.' : 'Conjunto parcial.')+
          (trechoAprovado ? ' Trecho aprovado.' : ' Trecho sem aprovação.')+' Quiz ainda sem aprovação.'));
      for (const {pergunta:p,apoio,fim_seg} of perguntas) {
        grupo.append(criar('h4',p.enunciado),criar('p',(fim_seg ? p.timestamp_seg+'–'+fim_seg+'s · ' : 'Guia · ')+apoio));
        const itens=criar('ol');
        p.alternativas.forEach((op,i)=>itens.append(criar('li',(i===p.correta?'Gabarito sugerido · ':'')+op+' — '+p.explicacoes[i])));
        grupo.append(itens);
      }
      el.append(grupo);
    }
  }
  for (const v of propostas) {
    const el = artigo($('propostas'),[v.tecnica_id,v.nome].filter(Boolean).join(' · '),v.motivo,v.titulo,v.canal,
      [v.status,Number.isFinite(v.nota) ? numero(v.nota)+'/100' : ''].filter(Boolean).join(' · '));
    mostrarTrechos(el,v.trechos,'Trechos da alternativa');
    linkVideo(el,v.youtube_id,'Ver original');
    linkVideo(el,v.candidato,'Ver alternativa');
  }
  if (!propostas.length) $('propostas').append('Nenhuma substituição registrada.');
  for (const v of videos.filter(v=>['revisao','analisado'].includes(v.status))) {
    const el = artigo($('revisar'),v.titulo || v.youtube_id,nomes(v),etapas[v.status]);
    linkVideo(el,v.youtube_id,'Conferir trechos');
  }
  if (!$('revisar').childElementCount) $('revisar').append('Nenhuma revisão pendente.');
  for (const f of memoria.fontes) artigo($('fontes'),f.titulo.replace(/^#+\s*/,''),f.fonte);
  historico();
}

async function obter(url) {
  const resp = await fetch(url);
  if (!resp.ok) throw Error();
  return resp.json();
}
async function carregarCentral() {
  try {
    central = await obter('/api/central');
    preencher();
  } catch {
    central = null;
    $('edicao').hidden = true;
    $('modo').textContent = 'Central indisponível. Atualize o painel para habilitar a revisão.';
    for (const b of areas) b.disabled = b.getAttribute('aria-controls') !== 'catalogo';
    mostrarCota();
  }
}
try {
  videos = await obter('/api/videos');
  contagens();
  await carregarCentral();
  if (videos.length) abrir(videos.find(v => ['analisado','revisao'].includes(v.status)) || videos[0]);
  else listar();
} catch {
  $('resumo').textContent = 'Falha ao abrir o catálogo. Confira o servidor e recarregue.';
}
