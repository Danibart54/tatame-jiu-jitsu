import { base, guiasDefesa, tecnica } from '../nucleo/dados.js';
import { esc, ICONES } from '../nucleo/ui.js';
import { formatarTempo } from '../nucleo/video.js';

export function renderFilme(el) {
  el.innerHTML = `<a href="#/lutas" class="voltar">${ICONES.voltar}Lutas</a>
    <h2 class="titulo-tela">Meu rola</h2>
    <p>Marque os lances para encontrar padrões. O vídeo fica neste aparelho e as marcações somem ao sair ou trocar de vídeo.</p>
    <div class="filme">
      <section class="cartao">
        <label class="botao largo">${ICONES.camera}Escolher vídeo<input type="file" accept="video/*" class="visual-oculto"></label>
        <video controls playsinline></video>
        <div class="chips"><button class="chip" data-salto="-5" aria-label="Voltar 5 segundos">−5 s</button><button class="chip" aria-label="Avançar 5 segundos" data-salto="5">+5 s</button>
        <label>Velocidade <select data-ritmo><option value=".5">0,5×</option><option value=".75">0,75×</option><option selected value="1">1×</option></select></label></div>
        <p role="status">Escolha uma gravação para começar.</p>
      </section>
      <section class="cartao">
        <label>Técnica <select data-golpe>${[...base.tecnicas].sort((a,b)=>a.nome.localeCompare(b.nome,'pt')).map(t=>`<option value="${esc(t.id)}">${esc(t.nome)}</option>`).join('')}</select></label>
        <fieldset disabled><legend>Marcar agora</legend><div class="chips">${['Apliquei','Sofri','Tentei'].map(x=>`<button class="chip" data-acao="${x}">${x}</button>`).join('')}</div></fieldset>
        <div data-resumo aria-live="polite"></div><ol></ol>
        <button class="botao secundario" data-salvar hidden>Baixar marcações</button>
      </section>
    </div>`;
  const q=s=>el.querySelector(s), v=q('video'), lista=q('ol'), salvar=q('[data-salvar]');
  let url, lances=[];
  const limpar=()=>{ if(url) URL.revokeObjectURL(url); url=null; };
  const observador=new MutationObserver(()=>{if(!v.isConnected){limpar();observador.disconnect();}});
  observador.observe(el,{childList:true});
  const tempo=s=>{if(v.readyState) v.currentTime=Math.max(0,Math.min(s,v.duration));};
  q('input').onchange=e=>{
    const arquivo=e.target.files[0];
    if(!arquivo) return;
    limpar();
    lances=[]; atualizar();
    q('fieldset').disabled=true;
    q('[role=status]').textContent='Abrindo vídeo…';
    v.src=url=URL.createObjectURL(arquivo);
  };
  v.onerror=()=>{q('fieldset').disabled=true;q('[role=status]').textContent='Formato incompatível. Tente um MP4.';};
  v.onloadedmetadata=()=>{
    q('[role=status]').textContent='Pause no lance e marque o resultado.';
    q('fieldset').disabled=false;
    v.playbackRate=Number(q('[data-ritmo]').value);
  };
  q('[data-ritmo]').onchange=e=>v.playbackRate=Number(e.target.value);
  for(const b of el.querySelectorAll('[data-salto]')) b.onclick=()=>tempo(v.currentTime+Number(b.dataset.salto));
  for(const b of el.querySelectorAll('[data-acao]')) b.onclick=()=>{
    v.pause();
    lances.push({segundo:Math.floor(v.currentTime),id:q('[data-golpe]').value,acao:b.dataset.acao});
    lances.sort((a,b)=>a.segundo-b.segundo);
    atualizar();
  };
  function atualizar() {
    salvar.hidden=!lances.length;
    const padroes=['Sofri','Tentei','Apliquei'].map(acao=>{
      const contagem=new Map();
      for(const x of lances) if(x.acao===acao) contagem.set(x.id,(contagem.get(x.id)??0)+1);
      if(!contagem.size) return '';
      const [id,n]=[...contagem].sort((a,b)=>b[1]-a[1])[0];
      const g=acao==='Sofri' && guiasDefesa(id)[0];
      return `<p>${acao} · ${esc(tecnica(id).nome)} (${n}×) <a href="#/${g?'guia/'+g.id:'tecnica/'+id}">${g?'Estudar defesa':'Rever técnica'}</a></p>`;
    });
    q('[data-resumo]').innerHTML=lances.length?'<h3>Mais frequentes nas suas marcações</h3>'+padroes.join(''):'';
    lista.innerHTML=lances.map((x,i)=>`<li><button class="chip" data-ir="${i}">${formatarTempo(x.segundo)}</button> ${x.acao} · ${esc(tecnica(x.id).nome)} <button class="chip" data-remover="${i}">Excluir</button></li>`).join('');
  }
  lista.onclick=({target:b})=>{
    if(b.dataset.ir!=null) tempo(lances[b.dataset.ir].segundo);
    if(b.dataset.remover!=null){lances.splice(Number(b.dataset.remover),1);atualizar();}
  };
  salvar.onclick=()=>{
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify(lances,null,2)],{type:'application/json'}));
    a.download='meu-rola.json'; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  };
}
