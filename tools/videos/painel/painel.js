const $ = id => document.getElementById(id);
const etapas = {
  candidato: 'Candidato', disponivel: 'Disponível', analisado: 'Analisado',
  revisao: 'Em revisão', aprovado: 'Aprovado', rejeitado: 'Rejeitado', indisponivel: 'Indisponível',
};
const tempo = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
const normalizar = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const nomes = v => v.tecnicas.map(t => t.id + ' · ' + t.nome).join(' / ');
const campos = () => [...$('trechos').children];
let videos = [], atual, alterado = false, timer;

function avisar(texto) {
  clearTimeout(timer);
  $('aviso').textContent = texto;
  timer = setTimeout(() => { $('aviso').textContent = ''; }, 6000);
}

function listar() {
  const filtro = $('filtro').value;
  const busca = normalizar($('busca').value.trim());
  const itens = videos.filter(v => (!filtro || filtro === v.status)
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
  $('aprovar').disabled = !$('conferi').checked || !campos().length;
  $('conferi').disabled = !campos().length;
  campos().forEach((campo, i) => { campo.querySelector('legend').textContent = 'Trecho ' + (i + 1); });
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
  $('externo').href = 'https://www.youtube.com/watch?v=' + encodeURIComponent(v.youtube_id);
  $('player').replaceChildren();
  const carregar = document.createElement('button');
  carregar.textContent = '▶ Abrir vídeo';
  carregar.onclick = () => tocar();
  $('player').append(carregar);
  const editavel = v.disponivel && v.duracao_seg > 0 && !['candidato', 'indisponivel'].includes(v.status);
  $('motivo').textContent = v.motivo || (v.status === 'revisao' && v.avisos?.join(' ')) || (editavel ? '' : 'Verifique a disponibilidade antes de revisar este vídeo.');
  $('edicao').hidden = !editavel;
  $('trechos').replaceChildren();
  $('conferi').checked = false;
  if (editavel) v.trechos?.forEach(adicionar);
  atualizar();
}

$('busca').oninput = listar;
$('filtro').onchange = listar;
$('novo').onclick = () => adicionar();
$('trechos').oninput = editar;
$('conferi').onchange = atualizar;
window.onbeforeunload = e => { if (alterado) e.preventDefault(); };

$('edicao').onsubmit = async e => {
  e.preventDefault();
  const status = e.submitter?.value;
  if (!status || (status === 'aprovado' && $('aprovar').disabled)) return;
  if (status === 'rejeitado' && !confirm('Rejeitar este vídeo e descartar as alterações sem salvar?')) return;
  const trechos = status === 'rejeitado' ? (atual.trechos ?? []) : campos().map(ler);
  const {youtube_id, versao} = atual;
  document.querySelector('main').inert = true;
  try {
    const resp = await fetch('/api/revisar', {
      method: 'POST', headers: {'Content-Type': 'application/json', 'X-Tatame': '1'},
      body: JSON.stringify({youtube_id, versao, status, trechos, confirmado: status === 'aprovado'}),
    });
    const dados = await resp.json();
    if (!resp.ok) throw new Error(dados.erro || 'Falha ao salvar. Confira os trechos.');
    Object.assign(atual, dados);
    contagens();
    abrir(atual);
    avisar('Decisão salva. ' + etapas[atual.status] + ' · ' + youtube_id);
  } catch (erro) {
    avisar(erro.message);
  } finally {
    document.querySelector('main').inert = false;
  }
};

try {
  const resp = await fetch('/api/videos');
  if (!resp.ok) throw new Error();
  videos = await resp.json();
  contagens();
  if (videos.length) abrir(videos.find(v => ['analisado', 'revisao'].includes(v.status)) || videos[0]);
  else listar();
} catch {
  $('resumo').textContent = 'Falha ao abrir o catálogo. Confira o servidor e recarregue.';
}
