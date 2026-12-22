import { base } from '../nucleo/dados.js';
import { esc } from '../nucleo/ui.js';
import { tipos, lerMomentos, marcar, diferenca, destaques } from '../regras/revisar-rola.js';

function tempo(s) {
  return Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
}

function sugestao(m) {
  const t = base.porId.get(m.tecnica_id);
  const relacao = { perda: 'defesa', oportunidade: 'continuacao' }[m.tipo];
  const dicas = {
    perda: 'Em que momento você perdeu o controle? Que defesa cabia antes disso?',
    oportunidade: 'Qual continuação estava disponível antes da reação?',
    postura: 'Como estavam sua base e seus apoios?',
    revisao: 'Leve este trecho ao professor.',
  };
  const links = (t?.ligacoes || []).filter((l) => l.tipo === relacao)
    .map((l) => base.porId.get(l.id)).filter(Boolean).slice(0, 2);
  return `<p>${esc(m.observacao)}</p>
    <p class="apoio">${esc(dicas[m.tipo])} ${esc(m.alternativa)}</p>
    ${t ? `<strong>${esc(t.nome)}</strong>` : ''}
    ${links.map((l) => `<a href="#/tecnica/${esc(l.id)}" target="_blank" rel="noopener">${esc(l.nome)} ↗</a>`).join(' · ')}`;
}

function buscarQuadro(video, segundo, signal) {
  return new Promise((resolve, reject) => {
    const concluir = () => finalizar(resolve);
    const parar = () => finalizar(reject);
    const timer = setTimeout(parar, 5000);
    function finalizar(fn) {
      clearTimeout(timer);
      video.removeEventListener('seeked', concluir);
      signal.removeEventListener('abort', parar);
      fn();
    }
    video.addEventListener('seeked', concluir);
    signal.addEventListener('abort', parar);
    video.currentTime = segundo;
  });
}

async function examinar(video, signal, progresso) {
  const tela = document.createElement('canvas');
  tela.width = 32;
  tela.height = 18;
  const ctx = tela.getContext('2d', { willReadFrequently: true });
  const n = Math.min(120, Math.ceil(video.duration));
  const amostras = [];
  let anterior;
  for (let i = 0; i <= n; i++) {
    const segundo = Math.min(video.duration * i / n, video.duration * 0.999);
    await buscarQuadro(video, segundo, signal);
    signal.throwIfAborted();
    ctx.drawImage(video, 0, 0, 32, 18);
    const dados = ctx.getImageData(0, 0, 32, 18).data;
    if (anterior) amostras.push({ segundo, valor: diferenca(anterior, dados) });
    anterior = dados;
    progresso(Math.round(i * 100 / n));
  }
  return destaques(amostras, video.duration);
}

export function montarRevisaoRola(el) {
  el.classList.add('rola-local');
  el.innerHTML = `<h3 id="t-revisar-rola">Revisar meu rola</h3>
    <p class="apoio">Só neste aparelho. Ao sair da tela, as marcações são apagadas. Baixe o relatório para guardar.</p>
    <details><summary>Abrir vídeo de treino</summary>
      <label><input type="checkbox" data-consentimento autocomplete="off"> Tenho autorização de todos que aparecem na gravação para revisar este vídeo.</label>
      <label>Vídeo local<input type="file" data-video accept="video/mp4,video/webm,video/quicktime" disabled></label>
      <p role="status" class="apoio"></p>
      <div data-sessao hidden>
        <video playsinline controls preload="metadata" disablepictureinpicture disableremoteplayback aria-label="Vídeo do meu rola"></video>
        <button type="button" class="botao secundario" data-examinar>Detectar mudanças visuais</button>
        <p class="apoio">A comparação de quadros sugere até cinco trechos. A câmera e a iluminação também podem gerar mudanças.</p>
        <fieldset>
          <legend>Marcar os 3 segundos antes e depois do ponto atual</legend>
          <label>O que aconteceu?<select data-tipo>${Object.entries(tipos).map(([id, nome]) => `<option value="${id}">${nome}</option>`).join('')}</select></label>
          <label>Técnica envolvida<select data-tecnica><option value="">Opcional</option></select></label>
          <label>Observação (opcional)<input type="text" data-nota maxlength="500" autocomplete="off"></label>
          <button type="button" class="botao" data-marcar>Marcar momento</button>
          <label>Adicionar relatório JSON deste rola<input type="file" data-json accept=".json"></label>
          <p class="apoio">Confira se o arquivo corresponde ao vídeo. Valide sugestões do Gemini com o professor.</p>
          <ol></ol>
          <button type="button" class="botao secundario" data-baixar disabled>Baixar relatório</button>
        </fieldset>
        <button type="button" class="botao discreto" data-fechar>Encerrar e limpar</button>
      </div>
    </details>`;
  const $ = (s) => el.querySelector(s);
  const consentimento = $('[data-consentimento]');
  const entrada = $('[data-video]');
  const video = $('video');
  const status = $('[role=status]');
  const lista = $('ol');
  const json = $('[data-json]');
  const examinarBtn = $('[data-examinar]');
  let url, busca, momentos = [], fim;

  function mostrar() {
    momentos.sort((a, b) => a.inicio_seg - b.inicio_seg);
    lista.innerHTML = momentos.map((m, i) => `<li>
      <button type="button" class="botao discreto" data-ir="${i}">▶ ${tempo(m.inicio_seg)} – ${tempo(m.fim_seg)}</button>
      <strong>${esc(tipos[m.tipo])}</strong>${sugestao(m)}
      <button type="button" class="botao texto" data-apagar="${i}">Remover trecho</button></li>`).join('');
    $('[data-baixar]').disabled = !momentos.length;
    status.textContent = `${momentos.length} de 100 momentos marcados.`;
  }

  function adicionar(novos) {
    if (!novos.length) {
      status.textContent = 'Nenhum momento encontrado.';
      return;
    }
    const unicos = new Map([...momentos, ...novos].map((m) => [JSON.stringify(m), m]));
    if (unicos.size > 100) {
      status.textContent = 'Limite de 100 momentos. Remova alguns e tente novamente.';
      return;
    }
    momentos = [...unicos.values()];
    mostrar();
  }

  function limpar() {
    busca?.abort();
    busca = fim = undefined;
    video.pause();
    video.removeAttribute('src');
    video.load();
    if (url) URL.revokeObjectURL(url);
    url = null;
    entrada.value = json.value = $('[data-nota]').value = '';
    $('[data-tecnica]').length = 1;
    $('[data-tipo]').selectedIndex = 0;
    momentos = [];
    mostrar();
    status.textContent = '';
    $('[data-sessao]').hidden = true;
    $('fieldset').disabled = false;
    video.controls = true;
    examinarBtn.textContent = 'Detectar mudanças visuais';
    entrada.disabled = !consentimento.checked;
  }
  const observador = new MutationObserver(() => {
    if (el.isConnected && el.contains(video)) return;
    observador.disconnect();
    window.removeEventListener('pagehide', encerrar);
    encerrar();
  });
  observador.observe(document.body, { childList: true, subtree: true });
  function encerrar() {
    consentimento.checked = false;
    limpar();
  }
  window.addEventListener('pagehide', encerrar);
  $('[data-fechar]').onclick = encerrar;
  consentimento.onchange = limpar;
  $('details').ontoggle = () => {
    if (!$('details').open) {
      video.pause();
      busca?.abort();
    }
  };
  entrada.onchange = () => {
    const arquivo = entrada.files[0];
    if (!arquivo || !consentimento.checked || url) return;
    if (!['video/mp4', 'video/webm', 'video/quicktime'].includes(arquivo.type)) {
      status.textContent = 'Escolha um vídeo MP4, WebM ou MOV.';
      return;
    }
    entrada.disabled = true;
    url = URL.createObjectURL(arquivo);
    video.src = url;
  };
  video.onerror = () => {
    if (!url) return;
    limpar();
    status.textContent = 'O navegador não conseguiu abrir o vídeo.';
  };
  video.onloadedmetadata = () => {
    if (!url) return;
    if (!Number.isFinite(video.duration) || video.duration <= 0 || !video.videoWidth) return video.onerror();
    $('[data-sessao]').hidden = false;
    status.textContent = 'Vídeo aberto. Nenhum envio pela internet.';
    for (const t of [...base.tecnicas].sort((a,b) => a.nome.localeCompare(b.nome, 'pt-BR'))) {
      $('[data-tecnica]').add(new Option(t.nome, t.id));
    }
  };
  $('[data-marcar]').onclick = () => {
    video.pause();
    adicionar([marcar(video.currentTime, video.duration, $('[data-tipo]').value, $('[data-nota]').value, $('[data-tecnica]').value)]);
    $('[data-nota]').value = '';
  };
  lista.onclick = (e) => {
    const { ir, apagar } = e.target.dataset;
    if (apagar !== undefined) {
      momentos.splice(Number(apagar), 1);
      mostrar();
    } else if (ir !== undefined) {
      const m = momentos[ir];
      fim = m.fim_seg;
      video.currentTime = m.inicio_seg;
      video.play().catch(() => {});
      video.scrollIntoView({ block: 'center' });
    }
  };
  video.ontimeupdate = () => {
    if (video.currentTime >= fim) {
      video.pause();
      fim = undefined;
    }
  };
  examinarBtn.onclick = async () => {
    if (busca) return busca.abort();
    const origem = url;
    const ponto = video.currentTime;
    busca = new AbortController();
    video.pause();
    fim = undefined;
    video.controls = false;
    $('fieldset').disabled = true;
    examinarBtn.textContent = 'Cancelar análise';
    try {
      adicionar(await examinar(video, busca.signal, (p) => { status.textContent = `Comparando quadros · ${p}%`; }));
    } catch {
      if (url === origem) status.textContent = busca.signal.aborted ? 'Análise cancelada.' : 'Falha ao comparar quadros. Marque os trechos manualmente.';
    } finally {
      if (url === origem) {
        video.currentTime = ponto;
        video.controls = true;
        $('fieldset').disabled = false;
        examinarBtn.textContent = 'Detectar mudanças visuais';
        busca = undefined;
      }
    }
  };
  json.onchange = async () => {
    const arquivo = json.files[0];
    const origem = url;
    json.value = '';
    if (!arquivo || !origem) return;
    try {
      if (arquivo.size > 1024 * 1024) throw Error();
      const dados = JSON.parse(await arquivo.text());
      if (url === origem) adicionar(lerMomentos(dados, video.duration, base.porId));
    } catch {
      if (url === origem) status.textContent = 'Relatório inválido. Confira o vídeo, a duração e o limite de 1 MB.';
    }
  };
  $('[data-baixar]').onclick = () => {
    const dados = JSON.stringify({ versao: 1, duracao_seg: video.duration, momentos }, null, 2);
    const a = document.createElement('a');
    a.download = 'revisao-rola.json';
    a.href = URL.createObjectURL(new Blob([dados], { type: 'application/json' }));
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
}
