// Movimento passo a passo na ficha: o boneco em volume, que gira, com o jeito certo, o erro comum e a tira de quadros.
import { montarPegada, pegadas } from '../jogos/pegada.js';
import { pintarDetalhe } from '../jogos/detalhe.js';
import { transicao, equilibrio } from '../jogos/apoios.js';
import { maiorCaminho, miniatura, montarVista } from '../jogos/vista3d.js';
import { esc } from '../nucleo/ui.js';

const CAMERA = [-26, 22];

// Índices independentes. A defesa pode começar antes do encaixe completo.
export const pares = [
  ['G04', 'S19', 1, 1, 'Ao sentir o controle do punho, segure a faixa e baixe o cotovelo.'],
  ['G06', 'S25', 1, 1, 'No giro, antes do controle da cintura, leve o ombro livre ao chão para rolar.'],
  ['G07', 'S20', 1, 1, 'Com o pescoço envolvido, controle o antebraço antes da extensão da guarda.'],
  ['M05', 'S22', 1, 1, 'Compare as pegadas. A defesa começa antes de a segunda mão fechar a gola oposta.'],
  ['M07', 'S16', 2, 1, 'Mantenha as mãos unidas e vire para o braço preso antes da extensão.'],
];

export function montarMovimento(el, t, banco, carregarPar, troca = null) {
  const par = carregarPar && pares.find(([a,d]) => a === t.id || d === t.id);
  const ponto = par && par[t.id === par[0] ? 2 : 3];
  const seq = banco.sequencias.find((s) => s.tecnica_id === t.id);
  if (!seq) throw Error('Sequência indisponível');
  el.classList.remove('mov-espelho');
  const camera = seq.camera ?? CAMERA, pose = (q) => banco.poses[q.pose];
  el.innerHTML = `<div class="mov-cabeca"><h3>Movimento passo a passo</h3>
      <div class="chips-modo" role="group" aria-label="Versão do movimento"><button class="chip" type="button" data-modo="certo" aria-pressed="true">Certo</button><button class="chip" type="button" data-modo="erro" aria-pressed="false">Erro comum</button></div></div>
    ${par ? `<div class="mov-par">
      <div class="chips-modo" role="group" aria-label="Papel do boneco azul">
        ${['Ataque','Defesa'].map((nome,i)=>`<button type="button" class="chip" data-papel="${par[i]}" aria-pressed="${t.id===par[i]}">${nome}</button>`).join('')}
      </div>
      <strong>${esc(t.nome)}</strong>
      <p class="pequeno" role="status" data-reacao hidden></p>
    </div>` : ''}
    ${seq.detalhes ? `<div class="mov-dupla"><div data-vista></div>
      <figure class="mov-detalhe"><canvas width="420" height="280" aria-hidden="true"></canvas>
      <figcaption><small></small><strong></strong></figcaption></figure></div>` : '<div data-vista></div>'}
    <div class="mov-extras mov-estudo">
      ${par ? '<button class="chip" type="button" data-pausa aria-pressed="true">Pausar na reação</button>' : ''}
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
  // Prepare só o próximo detalhe. Calcular todos durante a abertura disputa
  // processamento com a reprodução e pode atrasar o primeiro movimento.
  const imagens = new Map(), trajetoria = {};
  let ultimo, anterior, preparador, descanso, indisponivel = false;
  function encerrarDetalhes() {
    clearTimeout(descanso);
    preparador?.terminate();
    preparador = null;
  }
  function proximoDetalhe(indice) {
    if (indice >= lista.length) return encerrarDetalhes();
    if (imagens.has(indice) || indisponivel || !globalThis.Worker) return;
    const {width: largura, height: altura} = detalhe.querySelector('canvas');
    const offset = erro ? seq.quadros.length : 0;
    try {
      if (!preparador) {
        const worker = preparador = new Worker(new URL('../jogos/detalhe-worker.js', import.meta.url), { type: 'module' });
        worker.onerror = () => {
          if (worker !== preparador) return;
          indisponivel = true;
          encerrarDetalhes();
        };
        worker.onmessage = ({data: {indice, raio, buffer}}) => {
          if (worker !== preparador) return;
          if (!detalhe.isConnected) return encerrarDetalhes();
          imagens.set(indice, { pixels: new Uint8ClampedArray(buffer), raio });
          if (indice === lista.length - 1) encerrarDetalhes();
        };
      }
      clearTimeout(descanso);
      descanso = setTimeout(encerrarDetalhes, 15000);
      preparador.postMessage({ indice, pose: pose(lista[indice]), foco: seq.detalhes[offset + indice], largura, altura });
    } catch {
      indisponivel = true;
      encerrarDetalhes();
    }
  }
  let erro = false, lista = seq.quadros, tempo = 0, animacao = 0;

  function mostrar(v, movendo = false) {
    tempo = Math.max(0, Math.min(lista.length - 1, v));
    const i = Math.floor(tempo), j = Math.min(lista.length - 1, i + 1), k = Math.round(tempo), u = tempo - i;
    const p = reduzido.matches || !u ? pose(lista[reduzido.matches ? k : i]) : transicao(pose(lista[i]), pose(lista[j]), u * u * (3 - 2 * u), trajetoria);
    const apoio = q('[data-apoios]').hidden ? null : equilibrio(p);
    if (apoio) {
      const contatos = [...new Set(apoio.apoios.map(x=>x.nome))].join(', ');
      const legenda = 'Amarelo indica o centro de massa estimado do azul. Azul-escuro indica proximidade com o tatame (' + (contatos || 'sem contato direto detectado') + '). O parceiro também pode sustentar o peso.';
      if (q('[data-apoios]').textContent!==legenda) q('[data-apoios]').textContent=legenda;
    }
    vista.mostrar(p, { apoio, destaque: lista[k].destaque, seta: movendo || !k ? null : maiorCaminho(pose(lista[k - 1]), pose(lista[k]), lista[k].destaque), movendo });
    barra.value = tempo;
    const acao = animacao ? 'Pausar' : tempo === lista.length - 1 ? 'Repetir' : par && tempo > 0 ? 'Continuar' : 'Assistir';
    if (play.textContent !== acao) play.textContent = acao;
    const inicio = tempo === 0, fim = tempo === lista.length - 1;
    if (anterior === lista[k] && !inicio && !fim && movendo) return;
    anterior = inicio || fim ? null : lista[k];
    if (detalhe && ultimo !== lista[k]) {
      ultimo = lista[k];
      const foco = seq.detalhes[(erro ? seq.quadros.length : 0) + k];
      pintarDetalhe(detalhe.querySelector('canvas'), pose(ultimo), foco, imagens.get(k));
      detalhe.querySelector('small').textContent = `Detalhe do quadro ${k + 1}${foco[4] ? ' · Transparência' : ''}`;
      detalhe.querySelector('strong').textContent = foco[0];
      proximoDetalhe(k + 1);
    }
    if (par) {
      const aviso = q('[data-reacao]');
      aviso.hidden = erro;
      const dica = `Reação no quadro ${ponto + 1} · ${par[4]}`;
      if (aviso.textContent !== dica) aviso.textContent = dica;
      aviso.classList.toggle('mov-reagir', !erro && k === ponto);
    }

    const contador = `Quadro ${k + 1} de ${lista.length}${par && !erro && k === ponto ? " · Reação" : ""}`;
    const texto = erro ? (k === lista.length - 1 ? seq.erro.fim : `Erro comum: ${t.erro_comum.replace(/\.$/, '')}.`) : `${t.passos[lista[k].passo].replace(/\.$/, '')}.`;
    barra.setAttribute('aria-valuetext', `${contador} · ${texto}`);
    q('[data-contador]').textContent = contador;
    if (q('.mov-texto').textContent !== texto) q('.mov-texto').textContent = texto;
    q('[data-anterior]').disabled = tempo === 0;
    q('[data-proximo]').disabled = tempo === lista.length - 1;

    tira.querySelectorAll('button').forEach((b, n) => { if (n === k) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
  }
  function ir(v) { cancelAnimationFrame(animacao); animacao = 0; mostrar(v); }
  function montarTira() {
    barra.max = lista.length - 1;
    encerrarDetalhes();
    imagens.clear();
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
    if (erro === (b.dataset.modo === 'erro')) { ir(0); return; }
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
      if (par && !erro && tempo < ponto && v >= ponto && q('[data-pausa]').getAttribute('aria-pressed') === 'true') {
        ir(ponto);
        return;
      }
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
  ir(troca ? ponto : 0);
  if (!par) return;
  const pausa = q('[data-pausa]');
  pausa.onclick = () => pausa.setAttribute('aria-pressed', String(pausa.getAttribute('aria-pressed') !== 'true'));
  const botoes = [...el.querySelectorAll('[data-papel]')];
  const controles = ['[data-pausa]', '[data-espelho]', '[data-base-mov]', '[data-lento]'];
  if (troca) {
    for (const seletor of controles) {
      if (q(seletor).getAttribute('aria-pressed') !== troca[seletor]) q(seletor).click();
    }
    q('[data-papel][aria-pressed="true"]').focus({preventScroll:true});
  }
  for (const b of botoes) b.onclick = async () => {
    if (b.dataset.papel === t.id) { q('[data-modo="certo"]').click(); ir(ponto); return; }
    ir(tempo);
    botoes.forEach(o => o.disabled = true);
    try {
      const [outra, dados] = await carregarPar(b.dataset.papel);
      if (!b.isConnected) return;
      ir(tempo);
      const ajustes = Object.fromEntries(controles.map(s => [s, q(s).getAttribute('aria-pressed')]));
      encerrarDetalhes();
      montarMovimento(el, outra, dados, carregarPar, ajustes);
    } catch {
      botoes.forEach(o => o.disabled = false);
      const aviso = q('[data-reacao]');
      aviso.hidden = false;
      aviso.textContent = 'Sem acesso ao outro movimento. Tente novamente.';
    }
  };
}
