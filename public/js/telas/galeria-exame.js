import { lotes } from '../jogos/capas-exame.js';
import { carregarBonecos } from '../jogos/acervo.js';
import { tecnica } from '../nucleo/dados.js';
import { abrirFolha, fecharFolha, esc } from '../nucleo/ui.js';

const capas = Object.assign({}, ...lotes.map(([,itens])=>itens));
export const botaoCapa = id => Object.hasOwn(capas,id) ?
  `<button class="capa-exame" type="button" data-ampliar="${id}" aria-label="Ampliar ${esc(tecnica(id).nome)} em 3D"><span>3D</span></button>` : '';

async function obter(id) {
  const t = tecnica(id), [n,giro,altura] = capas[id];
  const [banco, vista] = await Promise.all([carregarBonecos(t.bloco), import('../jogos/vista3d.js')]);
  const seq = banco.sequencias.find(s=>s.tecnica_id===id);
  const pose = banco.poses[seq.quadros[n].pose];
  return {vista, pose, camera:[giro,altura], legenda:seq.detalhes[n][0]};
}

async function ampliar(id) {
  const t = tecnica(id);
  const tipos = { continuacao:'Continuar', defesa:'Defesa', ataque:'Ataque', variacao:'Variação', vizinho:'Comparar' };
  const ligacoes = t.ligacoes.filter(l=>tipos[l.tipo] && Object.hasOwn(capas,l.id));
  const corpo = abrirFolha(t.nome, `<div data-ampliada>Carregando posição…</div>
    <p class="apoio" data-legenda></p>
    <a class="botao fita largo" href="#/tecnica/${id}#movimento">Ver movimento completo</a>
    ${ligacoes.length ? `<div class="mov-extras">${ligacoes.map(l=>
      `<button type="button" class="chip" data-relacionada="${l.id}">${tipos[l.tipo]} · ${esc(tecnica(l.id).nome)}</button>`).join('')}</div>` : ''}`);
  for (const b of corpo.querySelectorAll('[data-relacionada]')) b.onclick = () => ampliar(b.dataset.relacionada);
  corpo.querySelector('a').onclick = fecharFolha;
  const alvo = corpo.querySelector('[data-ampliada]');
  try {
    const {vista,pose,camera,legenda} = await obter(id);
    if (!alvo.isConnected) return;
    vista.montarVista(alvo,{pose,camera,rotulo:t.nome,acelerarPausa:true});
    corpo.querySelector('[data-legenda]').textContent = legenda+' · Você de azul. Arraste para girar.';
  } catch {
    alvo.textContent = 'Prévia indisponível. Abra a ficha para tentar novamente.';
  }
}

// A busca é refeita a cada tecla. Desconecta a lista anterior antes da nova.
export function ligarCapas(el) {
  let observador;
  async function desenhar(botao) {
    observador?.unobserve(botao);
    if (!botao.isConnected) return;
    try {
      const {vista,pose,camera} = await obter(botao.dataset.ampliar);
      if (botao.isConnected) vista.miniatura(botao.firstElementChild,pose,{camera,proporcao:2/3,nitidez:2});
    } catch { /* O botão 3D ainda permite tentar abrir a ficha. */ }
  }
  if (globalThis.IntersectionObserver) observador = new IntersectionObserver(entradas=>{
    for (const e of entradas) if (e.isIntersecting) desenhar(e.target);
  });
  for (const b of el.querySelectorAll('[data-ampliar]')) {
    b.onclick = () => ampliar(b.dataset.ampliar);
    if (observador) observador.observe(b);
    else desenhar(b);
  }
  return () => observador?.disconnect();
}

export function montarGaleria(el) {
  let limpar;
  el.innerHTML = `<summary>Posições do exame em 3D</summary>
    <label>Grupo <select>${lotes.map(([nome],i)=>`<option value="${i}">${esc(nome)}</option>`).join('')}</select></label>
    <p class="apoio">Toque na miniatura para ampliar e girar.</p><div class="grade-exame"></div>`;
  const grade = el.querySelector('.grade-exame'), seletor = el.querySelector('select');
  function atualizar() {
    limpar?.();
    grade.replaceChildren();
    if (!el.open) return;
    grade.innerHTML = Object.keys(lotes[+seletor.value][1]).map(id=>
      `<div>${botaoCapa(id)}<a href="#/tecnica/${id}">${esc(tecnica(id).nome)}</a></div>`).join('');
    limpar = ligarCapas(grade);
  }
  el.ontoggle = seletor.onchange = atualizar;
}
