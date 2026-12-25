import { desenhar, desenharCima, esqueleto, interpolar, projetar, projetarCima } from '../jogos/boneco.js';

// caminho: a junta que a seta segue em cada quadro, do quadro anterior até ele.
const dicas={
  S02:{fim:'O peso dele dobra seus braços e a montada continua.',cima:true,
    caminho:[null,null,'quadril','perna_e',null],erro:[null,null,'parceiro.ombro']},
  S04:{fim:'Sem a proteção dos braços, o parceiro alcança as costas.',cima:true,
    caminho:[null,'quadril','quadril','quadril',null,null]},
  S09:{fim:'O cotovelo afastado abre espaço para o gancho.',cima:true,
    caminho:[null,null,null,'quadril',null]},
  S08:{fim:'Ao buscar os ganchos primeiro, você deixa o pescoço exposto.',cima:true,
    caminho:[null,'quadril','ombro','ombro',null,null,null]},
  D05:{fim:'Com as costas no chão, o quadril continua preso.',cima:true,
    caminho:[null,null,'quadril',null,null]}
};
const marcador=id=>`<defs><marker id="${id}" orient="auto" markerWidth="5" markerHeight="5" refX="3" refY="2.5"><path fill="var(--primaria)" d="M0 0L4 2.5L0 5 1 2.5Z"/></marker></defs>`;
const seta=(d,id='seta-upa')=>`<path d="${d}" fill="none" stroke="var(--superficie)" stroke-width="12"/>
    <path d="${d}" fill="none" stroke="var(--primaria)" stroke-width="6" marker-end="url(#${id})"/>`;
function junta(pose,nome){
  const [p,m]=nome.includes('.')?nome.split('.'):['voce',nome];
  const e=esqueleto(pose);
  return m==='quadril'||m==='ombro'?e[p==='voce'?'azul':'laranja'][m]:e.membros.find(x=>x.id===p+'.'+m).pontos[1];
}
// Deslocamento curto demais nessa vista não vira seta: apareceria como um borrão.
function trajeto(nome,antes,depois,projecao,id){
  if(!nome||!antes)return '';
  const a=projecao(junta(antes,nome)),b=projecao(junta(depois,nome));
  return Math.hypot(b[0]-a[0],b[1]-a[1])<30?'':seta('M'+a+'L'+b,id);
}
function indicacoes(pose,erro,i,id,quadro,nome,antes,depois) {
  const {azul,laranja,membros}=esqueleto(pose);
  const ponta=id=>membros.find(m=>m.id==='parceiro.'+id).pontos[2];
  const mao=ponta('braco_e');
  const quatro=azul.ombro[1]>70&&(id==='S04'||id==='S09');
  const apoio=id!=='S01' ? (quatro ? membros.find(m=>m.id==='voce.perna_e').pontos[1] : azul.quadril) : erro && i>=2 ? mao : i<2 ? azul.quadril : i<5 ? azul.ombro : laranja.ombro;
  const [x,y]=projetar([apoio[0],0,apoio[2]]);
  const guia=id!=='S01'?trajeto(nome,antes,depois,projetar,'seta-upa'):erro?(i<2?seta('M60 246 Q35 312 64 351'):''):
    i===0?'':
    i===1?seta('M553 368 Q507 385 440 373'):
    i<4?seta('M456 233 Q461 42 260 31 Q133 18 75 65'):
    i<6?seta('M430 97 Q295 9 178 161'):seta('M501 181 Q495 120 459 66');
  return `${marcador('seta-upa')}
    <path fill="var(--superficie-2)" d="M0 286H640V404H0Z"/>
    <ellipse cx="318" cy="344" rx="227" ry="33" fill="var(--texto)" opacity=".08"/>
    <ellipse cx="${x}" cy="${y}" rx="65" ry="16" fill="var(--primaria)" opacity=".32"/>
    ${desenhar(pose,quadro.destaque)}${guia}`;
}
const vistaCima=(pose,quadro,nome,antes,depois)=>`${marcador('seta-cima')}
    <path fill="var(--superficie-2)" d="M0 0H640V390H0Z"/>${desenharCima(pose,quadro.destaque)}${trajeto(nome,antes,depois,projetarCima,'seta-cima')}`;

export function montarMovimento(el,t,banco){
  const seq=banco.sequencias.find(s=>s.tecnica_id===t.id);
  if(!seq)throw Error('Sequência indisponível');
  el.innerHTML=`<div class="upa-cabeca"><h3>Movimento passo a passo</h3>
    <button class="chip" type="button" data-lento aria-pressed="false">Câmera lenta</button>
    <button class="chip" type="button" data-erro aria-pressed="false">Ver o erro</button></div>
    <svg viewBox="0 0 640 404" role="img" aria-describedby="upa-texto" aria-label="Você de azul e o parceiro de amarelo, em movimento"></svg>
    ${dicas[t.id]?.cima?'<div class="upa-cima"><span>Vista de cima</span><svg viewBox="0 0 640 390" role="img" aria-describedby="upa-texto" aria-label="Os mesmos bonecos vistos de cima"></svg></div>':''}
    <div class="upa-cabeca"><span class="upa-eu">Você</span><span class="upa-par">Parceiro</span><b data-contador></b></div>
    <input type="range" min="0" step="0.01" value="0" aria-label="Percorrer movimento">
    <div class="upa-acoes"><button type="button" class="botao secundario" data-anterior>Anterior</button>
    <button type="button" class="botao fita" data-tocar>Assistir</button>
    <button type="button" class="botao secundario" data-proximo>Próximo</button></div>
    <p id="upa-texto" role="status"></p>
    ${banco.consertos?.some(x=>x.tecnica_id===t.id)?`<a class="botao discreto largo" href="#/conserta/${t.id}">Congela e conserta</a>`:''}`;
  const q=s=>el.querySelector(s),barra=q('input'),play=q('[data-tocar]'),alternar=q('[data-erro]');
  const reduzido=matchMedia('(prefers-reduced-motion: reduce)');
  const lento=q('[data-lento]'),cima=q('.upa-cima svg');
  lento.onclick=()=>lento.setAttribute('aria-pressed',String(lento.getAttribute('aria-pressed')!=='true'));
  let erro=false,lista=seq.quadros,tempo=0,animacao=0;
  function mostrar(v){
    tempo=Math.max(0,Math.min(lista.length-1,v));
    const i=Math.floor(tempo),j=Math.min(lista.length-1,i+1),k=Math.round(tempo);
    const pose=n=>banco.poses[lista[n].pose];
    const u=tempo-i;
    const p=reduzido.matches?pose(k):interpolar(pose(i),pose(j),u*u*(3-2*u));
    const nome=dicas[t.id]?.[erro?'erro':'caminho']?.[k],antes=k?pose(k-1):null;
    q('svg').innerHTML=indicacoes(p,erro,k,t.id,lista[k],nome,antes,pose(k));
    if(cima)cima.innerHTML=vistaCima(p,lista[k],nome,antes,pose(k));
    barra.max=lista.length-1;
    barra.value=tempo;
    const contador='Quadro '+(k+1)+' de '+lista.length;
    const texto=erro?(k===lista.length-1?(dicas[t.id]?.fim??'O parceiro mantém a montada com a mão apoiada.'):t.erro_comum):t.passos[lista[k].passo];
    barra.setAttribute('aria-valuetext',contador+' · '+texto);
    q('[data-contador]').textContent=contador;
    if(q('p').textContent!==texto)q('p').textContent=texto;
    q('[data-anterior]').disabled=tempo===0;
    q('[data-proximo]').disabled=tempo===lista.length-1;
    play.textContent=animacao?'Pausar':tempo===lista.length-1?'Repetir':'Assistir';
  }
  function ir(v){cancelAnimationFrame(animacao);animacao=0;mostrar(v)}
  barra.oninput=()=>ir(+barra.value);
  q('[data-anterior]').onclick=()=>ir(Math.ceil(tempo)-1);
  q('[data-proximo]').onclick=()=>ir(Math.floor(tempo)+1);
  alternar.onclick=()=>{
    erro=!erro;lista=erro?seq.erro.quadros:seq.quadros;
    alternar.setAttribute('aria-pressed',String(erro));
    alternar.textContent=erro?'Ver o certo':'Ver o erro';
    ir(0);
  };
  play.onclick=()=>{
    if(animacao)return ir(tempo);
    if(tempo===lista.length-1)ir(0);
    let anterior=performance.now();
    function quadro(agora){
      if(!el.isConnected)return;
      const v=tempo+Math.min(80,agora-anterior)*(lento.getAttribute('aria-pressed')==='true'?0.5:1)/(erro?1700:1300);
      if(document.hidden||v>=lista.length-1)return ir(v);
      anterior=agora;
      mostrar(v);
      animacao=requestAnimationFrame(quadro);
    }
    animacao=requestAnimationFrame(quadro);
  };
  ir(0);
}
