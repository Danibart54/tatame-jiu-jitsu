// Movimento passo a passo na ficha: o boneco em volume, que gira, com o jeito certo, o erro comum e a tira de quadros.
import { montarPegada, pegadas } from '../jogos/pegada.js';
import { pintarDetalhe } from '../jogos/detalhe.js';
import { transicao, equilibrio } from '../jogos/apoios.js';
import { maiorCaminho, miniatura, montarVista } from '../jogos/vista3d.js';
import { esc } from '../nucleo/ui.js';

const CAMERA = [-26, 22];

export function montarMovimento(el, t, banco) {
  const seq = banco.sequencias.find((s) => s.tecnica_id === t.id);
  if (!seq) throw Error('Sequência indisponível');
  const camera = seq.camera ?? CAMERA, pose = (q) => banco.poses[q.pose];
  el.innerHTML = `<div class="mov-cabeca"><h3>Movimento passo a passo</h3>
      <div class="chips-modo" role="group" aria-label="Versão do movimento"><button class="chip" type="button" data-modo="certo" aria-pressed="true">Certo</button><button class="chip" type="button" data-modo="erro" aria-pressed="false">Erro comum</button></div></div>
    ${seq.detalhes ? `<div class="mov-dupla"><div data-vista></div>
      <figure class="mov-detalhe"><canvas width="420" height="280" aria-hidden="true"></canvas>
      <figcaption><small></small><strong></strong></figcaption></figure></div>` : '<div data-vista></div>'}
    <div class="mov-extras mov-estudo">
      <button class="chip" type="button" data-espelho aria-pressed="false">Modo espelho</button>
      <button class="chip" type="button" data-base-mov aria-pressed="false">Peso e apoios</button>
    </div>
    <p class="pequeno" data-apoios hidden></p>
    <div class="mov-legenda"><span class="bola-eu">Você</span>${pose(seq.quadros[0]).sozinho ? '' : '<span class="bola-par">Parceiro</span>'}<b data-contador></b></div>
    <p class="mov-texto" id="mov-texto" role="status"></p>
    <input type="range" min="0" step="0.01" value="0" aria-label="Percorrer o movimento" aria-describedby="mov-texto">
    <div class="mov-acoes"><button type="button" class="botao secundario" data-anterior>Anterior</button>
      <button type="button" class="botao fita" data-tocar>Assistir</button>
      <button type="button" class="botao secundario" data-proximo>Próximo</button></div>
    <div class="mov-extras"><button class="chip" type="button" data-lento aria-pressed="false">Câmera lenta</button>
      ${seq.conserta ? `<a class="chip" href="#/conserta/${esc(t.id)}">Congela e conserta</a>` : ''}</div>
    ${pegadas[t.id] ? '<details class="mov-pegada"></details>' : ''}
    <ol class="mov-tira" aria-label="Todos os quadros"></ol>
    ${seq.origem === 'ficha' ? '<p class="sutil pequeno mov-origem">Esquema montado a partir dos passos desta ficha. No detalhe, vale o vídeo da aula.</p>' : ''}`;
  const q = (s) => el.querySelector(s), barra = q('input'), play = q('[data-tocar]'), lento = q('[data-lento]'), tira = q('.mov-tira');
  const reduzido = matchMedia('(prefers-reduced-motion: reduce)');
  const vista = montarVista(q('[data-vista]'), { pose: pose(seq.quadros[0]), poses: [...seq.quadros, ...seq.erro.quadros].map(pose), camera, rotulo: pose(seq.quadros[0]).sozinho ? `${t.nome}: você de azul` : `${t.nome}: você de azul e o parceiro de amarelo` });
  const detalhe = q('.mov-detalhe');
  let ultimo;
  let erro = false, lista = seq.quadros, tempo = 0, animacao = 0;

  function mostrar(v, movendo = false) {
    tempo = Math.max(0, Math.min(lista.length - 1, v));
    const i = Math.floor(tempo), j = Math.min(lista.length - 1, i + 1), k = Math.round(tempo), u = tempo - i;
    const p = reduzido.matches || !u ? pose(lista[reduzido.matches ? k : i]) : transicao(pose(lista[i]), pose(lista[j]), u * u * (3 - 2 * u));
    const apoio = q('[data-apoios]').hidden ? null : equilibrio(p);
    if (apoio) {
      const contatos = [...new Set(apoio.apoios.map(x=>x.nome))].join(', ');
      const legenda = 'Amarelo indica o centro de massa estimado do azul. Azul-escuro indica proximidade com o tatame (' + (contatos || 'sem contato direto detectado') + '). O parceiro também pode sustentar o peso.';
      if (q('[data-apoios]').textContent!==legenda) q('[data-apoios]').textContent=legenda;
    }
    vista.mostrar(p, { apoio, destaque: lista[k].destaque, seta: movendo || !k ? null : maiorCaminho(pose(lista[k - 1]), pose(lista[k]), lista[k].destaque), movendo });
    if (detalhe && ultimo !== lista[k]) {
      ultimo = lista[k];
      const foco = seq.detalhes[(erro ? seq.quadros.length : 0) + k];
      pintarDetalhe(detalhe.querySelector('canvas'), pose(ultimo), foco);
      detalhe.querySelector('small').textContent = `Detalhe do quadro ${k + 1}${foco[4] ? ' · Transparência' : ''}`;
      detalhe.querySelector('strong').textContent = foco[0];
    }
    barra.max = lista.length - 1;
    barra.value = tempo;
    const contador = `Quadro ${k + 1} de ${lista.length}`;
    const texto = erro ? (k === lista.length - 1 ? seq.erro.fim : `Erro comum: ${t.erro_comum.replace(/\.$/, '')}.`) : `${t.passos[lista[k].passo].replace(/\.$/, '')}.`;
    barra.setAttribute('aria-valuetext', `${contador} · ${texto}`);
    q('[data-contador]').textContent = contador;
    if (q('.mov-texto').textContent !== texto) q('.mov-texto').textContent = texto;
    q('[data-anterior]').disabled = tempo === 0;
    q('[data-proximo]').disabled = tempo === lista.length - 1;
    play.textContent = animacao ? 'Pausar' : tempo === lista.length - 1 ? 'Repetir' : 'Assistir';
    tira.querySelectorAll('button').forEach((b, n) => { if (n === k) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
  }
  function ir(v) { cancelAnimationFrame(animacao); animacao = 0; mostrar(v); }
  function montarTira() {
    tira.innerHTML = lista.map((x, i) => `<li><button type="button" data-quadro="${i}" aria-label="Quadro ${i + 1}: ${esc(erro ? 'erro comum' : t.passos[x.passo])}"><span></span><b aria-hidden="true">${i + 1}</b></button></li>`).join('');
    const poses = lista.map(pose);
    tira.querySelectorAll('button').forEach((b, i) => { miniatura(b.firstElementChild, poses[i], { camera, proporcao: 0.72, poses }); b.onclick = () => ir(i); });
  }
  q('[data-espelho]').onclick = e => {
    const ativo = el.classList.toggle('mov-espelho');
    e.currentTarget.setAttribute('aria-pressed', String(ativo));
  };
  q('[data-base-mov]').onclick = e => {
    const info = q('[data-apoios]');
    info.hidden = !info.hidden;
    e.currentTarget.setAttribute('aria-pressed', String(!info.hidden));
    mostrar(tempo, !!animacao);
  };
  barra.oninput = () => { cancelAnimationFrame(animacao); animacao = 0; mostrar(+barra.value, true); };
  barra.onchange = () => ir(+barra.value);
  q('[data-anterior]').onclick = () => ir(Math.ceil(tempo) - 1);
  q('[data-proximo]').onclick = () => ir(Math.floor(tempo) + 1);
  lento.onclick = () => lento.setAttribute('aria-pressed', String(lento.getAttribute('aria-pressed') !== 'true'));
  el.querySelectorAll('[data-modo]').forEach((b) => { b.onclick = () => {
    erro = b.dataset.modo === 'erro';
    lista = erro ? seq.erro.quadros : seq.quadros;
    el.querySelectorAll('[data-modo]').forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
    montarTira();
    ir(0);
  }; });
  play.onclick = () => {
    if (animacao) { ir(tempo); return; }
    if (tempo === lista.length - 1) ir(0);
    let anterior = performance.now();
    const quadro = (agora) => {
      if (!el.isConnected) return;
      const v = tempo + Math.min(80, Math.max(0, agora - anterior)) * (lento.getAttribute('aria-pressed') === 'true' ? 0.5 : 1) / (erro ? 1700 : 1300);
      if (document.hidden || v >= lista.length - 1) { ir(v); return; }
      anterior = agora;
      mostrar(v, true);
      animacao = requestAnimationFrame(quadro);
    };
    animacao = requestAnimationFrame(quadro);
  };
  if (pegadas[t.id]) {
    montarPegada(q('.mov-pegada'), t.id, pose(seq.quadros[0]), k => {
      if (erro) q('[data-modo="certo"]').click();
      ir(k);
      q('.boneco3d-palco').focus();
    });
  }
  montarTira();
  ir(0);
}
