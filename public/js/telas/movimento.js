// Movimento passo a passo na ficha: o boneco em volume, que gira, com o jeito certo, o erro comum e a tira de quadros.
import { lugar } from '../jogos/boneco3d.js';
import { montarPegada, pegadas } from '../jogos/pegada.js';
import { pintarDetalhe, prepararDetalhe } from '../jogos/detalhe.js';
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
  ['G02', 'S15', 1, 1, 'Una as mãos antes da extensão do braço e mantenha o peso à frente.'],
  ['G05', 'S17', 1, 1, 'Preserve a postura e feche os cotovelos antes do ajuste das pernas.'],
  ['L01', 'S23', 1, 1, 'Aproxime o cotovelo do corpo e vire para o parceiro antes da rotação.'],
  ['C01', 'S09', 1, 1, 'Observe o controle do tronco antes da entrada dos ganchos.'],
  ['C06', 'S21', 1, 1, 'Use as duas mãos para proteger o pescoço antes do fechamento.'],
  ['C08', 'S24', 1, 1, 'Compare o controle da calça com a retirada da pegada.'],
  ['Q01', 'Q15', 1, 1, 'Observe a altura do quadril e o controle da cintura durante a entrada.'],
  ['Q05', 'Q13', 1, 1, 'Observe a posição das pernas antes da projeção.'],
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
    <div data-vistas class="${seq.detalhes ? 'mov-dupla' : ''}"><div data-vista></div>
      ${seq.detalhes ? `<figure class="mov-detalhe"><canvas width="420" height="280" aria-hidden="true"></canvas>
      <figcaption><small></small><strong></strong></figcaption></figure>` : ''}
      <div data-erro-lado hidden></div>
    </div>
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
    <div class="mov-extras"><label>Velocidade <select data-velocidade>
        <option value="0.25">0,25×</option><option value="0.5">0,5×</option><option value="1" selected>1×</option><option value="1.5">1,5×</option>
      </select></label>
      <button class="chip" type="button" data-seguir aria-pressed="false">Seguir articulação</button>
      <button class="chip" type="button" data-comparar-mov aria-pressed="false">Comparar com o erro</button>
      <label>Do quadro <select data-de></select></label>
      <label>Até <select data-ate></select></label>
      <label><input type="checkbox" data-repetir> Repetir trecho</label>
      ${seq.conserta ? `<a class="chip" href="#/conserta/${esc(t.id)}">Congela e conserta</a>` : ''}</div>
    ${pegadas[t.id] ? '<details class="mov-pegada"></details>' : ''}
    <ol class="mov-tira" aria-label="Todos os quadros"></ol>
    ${seq.origem === 'ficha' ? '<p class="sutil pequeno mov-origem">Esquema montado a partir dos passos desta ficha. No detalhe, vale o vídeo da aula.</p>' : ''}`;
  const q = (s) => el.querySelector(s), barra = q('input'), play = q('[data-tocar]'), velocidade = q('[data-velocidade]'), tira = q('.mov-tira');
  const reduzido = matchMedia('(prefers-reduced-motion: reduce)');
  const vista = montarVista(q('[data-vista]'), { pose: pose(seq.quadros[0]), poses: [...seq.quadros, ...seq.erro.quadros].map(pose), camera, acelerarPausa:true, rotulo: pose(seq.quadros[0]).sozinho ? `${t.nome}: você de azul` : `${t.nome}: você de azul e o parceiro de amarelo` });
  const detalhe = q('.mov-detalhe');
  if (detalhe) {
    // Respeita o tamanho físico do detalhe, inclusive em telas de alta densidade.
    const canvas = detalhe.querySelector('canvas');
    const largura = canvas.clientWidth * (devicePixelRatio || 1);
    if (largura) {
      canvas.width = Math.max(210, Math.min(420, Math.ceil(largura/3)*3));
      canvas.height = 2*canvas.width/3;
    }
  }
  // Prepare só o próximo detalhe. Calcular todos durante a abertura disputa
  // processamento com a reprodução e pode atrasar o primeiro movimento.
  const imagens = new Map(), trajetoria = {};
  let ultimo, anterior, adiantar, indisponivel = !globalThis.Worker;
  function encerrarDetalhes() {
    clearTimeout(adiantar);
    imagens.clear();
    ultimo = null;
  }
  async function preparar(indice) {
    if (indice >= lista.length || imagens.has(indice) || indisponivel) return;
    const canvas = detalhe.querySelector('canvas'), quadro = lista[indice];
    const foco = seq.detalhes[(erro ? seq.quadros.length : 0) + indice];
    imagens.set(indice,null);
    try {
      const resultado = await prepararDetalhe(quadro.pose, pose(quadro), foco, canvas.width, canvas.height);
      if (lista[indice] !== quadro || !canvas.isConnected) return;
      imagens.set(indice,resultado);
    } catch {
      indisponivel = true;
    }
    if (ultimo === quadro && canvas.isConnected) exibirDetalhe(indice);
  }
  function exibirDetalhe(k) {
    const canvas = detalhe.querySelector('canvas');
    const foco = seq.detalhes[(erro ? seq.quadros.length : 0) + k];
    if (!imagens.get(k) && !indisponivel) {
      canvas.style.visibility = 'hidden';
      preparar(k);
      return;
    }
    pintarDetalhe(canvas, pose(lista[k]), foco, imagens.get(k));
    canvas.style.visibility = '';
  }
  let erro = false, lista = seq.quadros, tempo = 0, animacao = 0;

  const de = q('[data-de]'), ate = q('[data-ate]'), repetir = q('[data-repetir]');
  const lado = q('[data-erro-lado]'), comparar = q('[data-comparar-mov]'), seguir = q('[data-seguir]');
  velocidade.value = troca?.velocidade ?? '1';
  let paralelo;
  const caminhoErro = {};
  function alvo(quadros,n) {
    const foco = seq.detalhes?.[(quadros === seq.quadros ? 0 : seq.quadros.length) + n];
    const parte = quadros[n].destaque?.[0] ?? 'v.tronco';
    return foco?.[1] ?? parte.replace('braco','cotovelo').replace('perna','joelho').replace('tronco','peito');
  }
  function amostra(quadros,posicao,cache) {
    const i = Math.floor(posicao), j = Math.min(quadros.length-1,i+1), k = Math.round(posicao);
    const u = posicao-i, f = u*u*u*(10+u*(6*u-15));
    const p = reduzido.matches || !u ? pose(quadros[k]) : transicao(pose(quadros[i]),pose(quadros[j]),f,cache);
    if (seguir.getAttribute('aria-pressed') !== 'true') return {p,k};
    const a = lugar(p,alvo(quadros,reduzido.matches ? k : i)).em;
    if (reduzido.matches || !u) return {p,k,centro:a};
    const b = lugar(p,alvo(quadros,j)).em;
    return {p,k,centro:a.map((x,n)=>x+(b[n]-x)*f)};
  }

  function mostrar(v, movendo = false) {
    tempo = Math.max(0, Math.min(lista.length - 1, v));
    const {p,k,centro} = amostra(lista,tempo,trajetoria);
    if (!lado.hidden) {
      // Mesma fração da sequência mesmo quando o erro tem menos quadros.
      const erros = seq.erro.quadros;
      const outro = amostra(erros,tempo*(erros.length-1)/(lista.length-1),caminhoErro);
      paralelo.mostrar(outro.p,{ destaque:erros[outro.k].destaque, movendo, seguir:outro.centro });
    }
    const apoio = q('[data-apoios]').hidden ? null : equilibrio(p);
    if (apoio) {
      const contatos = [...new Set(apoio.apoios.map(x=>x.nome))].join(', ');
      const legenda = 'Amarelo indica o centro de massa estimado do azul. Azul-escuro indica proximidade com o tatame (' + (contatos || 'sem contato direto detectado') + '). O parceiro também pode sustentar o peso.';
      if (q('[data-apoios]').textContent!==legenda) q('[data-apoios]').textContent=legenda;
    }
    vista.mostrar(p, { apoio, seguir:centro, destaque: lista[k].destaque, seta: movendo || !k ? null : maiorCaminho(pose(lista[k - 1]), pose(lista[k]), lista[k].destaque), movendo });
    barra.value = tempo;
    const acao = animacao ? 'Pausar' : tempo === lista.length - 1 ? 'Repetir' : par && tempo > 0 ? 'Continuar' : 'Assistir';
    if (play.textContent !== acao) play.textContent = acao;
    const inicio = tempo === 0, fim = tempo === lista.length - 1;
    if (anterior === lista[k] && !inicio && !fim && movendo) return;
    anterior = inicio || fim ? null : lista[k];
    if (detalhe && lado.hidden && ultimo !== lista[k]) {
      ultimo = lista[k];
      const foco = seq.detalhes[(erro ? seq.quadros.length : 0) + k];
      exibirDetalhe(k);
      detalhe.querySelector('small').textContent = `Detalhe do quadro ${k + 1}${foco[4] ? ' · Transparência' : ''}`;
      detalhe.querySelector('strong').textContent = foco[0];
      clearTimeout(adiantar);
      adiantar = setTimeout(() => {
        if (detalhe.isConnected && lado.hidden) preparar(k + 1);
      }, 200);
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
    const opcao = (_,i)=>`<option value="${i}">${i+1}</option>`;
    de.innerHTML = lista.map(opcao).slice(0,-1).join('');
    ate.innerHTML = lista.map(opcao).slice(1).join('');
    ate.value = barra.max;
    repetir.checked = false;
    encerrarDetalhes();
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
  de.onchange = () => {
    if (+de.value >= +ate.value) ate.value = +de.value+1;
    ir(+de.value);
  };
  ate.onchange = () => {
    if (+ate.value <= +de.value) de.value = +ate.value-1;
    ir(+de.value);
  };
  repetir.onchange = () => ir(repetir.checked ? +de.value : tempo);
  seguir.onclick = () => {
    seguir.setAttribute('aria-pressed',String(seguir.getAttribute('aria-pressed') !== 'true'));
    mostrar(tempo,!!animacao);
  };
  comparar.onclick = () => {
    if (erro) q('[data-modo=certo]').click();
    lado.hidden = !lado.hidden;
    comparar.setAttribute('aria-pressed',String(!lado.hidden));
    if (detalhe) detalhe.hidden = !lado.hidden;
    q('[data-vistas]').classList.toggle('mov-dupla',!!detalhe || !lado.hidden);
    q('[data-vistas]').classList.toggle('mov-compara',!lado.hidden);
    if (!lado.hidden && !paralelo) {
      lado.innerHTML = `<div></div><p class="pequeno"><strong>Erro comum</strong> · ${esc(t.erro_comum)}</p>`;
      paralelo = montarVista(lado.firstElementChild,{ pose:pose(seq.erro.quadros[0]), poses:seq.erro.quadros.map(pose),camera,acelerarPausa:true,rotulo:'Erro comum · '+t.nome });
    }
    ir(tempo);
  };
  el.querySelectorAll('[data-modo]').forEach((b) => { b.onclick = () => {
    if (erro === (b.dataset.modo === 'erro')) { ir(0); return; }
    if (!lado.hidden) comparar.click();
    erro = b.dataset.modo === 'erro';
    lista = erro ? seq.erro.quadros : seq.quadros;
    el.querySelectorAll('[data-modo]').forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
    montarTira();
    ir(0);
  }; });
  play.onclick = () => {
    if (animacao) { ir(tempo); return; }
    const inicio = +de.value, fim = +ate.value;
    if (tempo < inicio || tempo >= fim) ir(inicio);
    let anterior = performance.now();
    const quadro = (agora) => {
      if (!el.isConnected) return;
      let v = tempo + Math.min(80, Math.max(0, agora - anterior)) * +velocidade.value / (erro ? 1700 : 1300);
      if (!repetir.checked && par && !erro && tempo < ponto && v >= ponto && q('[data-pausa]').getAttribute('aria-pressed') === 'true') {
        ir(ponto);
        return;
      }
      if (document.hidden) { ir(tempo); return; }
      if (v >= fim) {
        if (!repetir.checked) { ir(fim); return; }
        v = inicio + (v-fim);
      }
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
  const controles = ['[data-pausa]', '[data-espelho]', '[data-base-mov]', '[data-seguir]'];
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
      ajustes.velocidade = velocidade.value;
      montarMovimento(el, outra, dados, carregarPar, ajustes);
    } catch {
      botoes.forEach(o => o.disabled = false);
      const aviso = q('[data-reacao]');
      aviso.hidden = false;
      aviso.textContent = 'Sem acesso ao outro movimento. Tente novamente.';
    }
  };
}
