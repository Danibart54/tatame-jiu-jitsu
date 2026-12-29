// Revisão estática. Não importa nem executa arquivos do projeto inspecionado.
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
import {join,posix} from 'node:path';

function inventario(raiz,pasta='public') {
  let itens;
  try { itens=readdirSync(join(raiz,pasta),{withFileTypes:true}); }
  catch(e) { if(e.code==='ENOENT') return []; throw e; }
  return itens.flatMap(item=>{
    const caminho=posix.join(pasta,item.name);
    if(item.isDirectory()) return inventario(raiz,caminho);
    return item.isFile()?[caminho]:[];
  }).sort();
}

function executar(raiz,agente,etapa,revisar) {
  const inicio=performance.now();
  const digest=createHash('sha256').update(etapa+'-1');
  const alertas=[];
  let bloqueantes=0,arquivos=0;
  function indicar(caminho,texto,bloquear=false) {
    alertas.push(caminho+' · '+texto);
    if(bloquear) bloqueantes++;
  }
  function ler(caminho,json=false) {
    arquivos++;
    digest.update(JSON.stringify(caminho));
    let texto;
    try { texto=readFileSync(join(raiz,caminho),'utf8').replace(/^\uFEFF/,'').replaceAll('\r\n','\n'); }
    catch(e) {
      digest.update('ausente');
      indicar(caminho,'Confira a existência e a leitura do arquivo.',true);
      return json?null:'';
    }
    digest.update(JSON.stringify(texto));
    if(!json) return texto;
    try { return JSON.parse(texto); }
    catch { indicar(caminho,'Corrija o JSON inválido.',true); return null; }
  }
  const dados=revisar({ler,indicar,registrar:v=>digest.update(JSON.stringify(v))});
  const resultado={...dados,alertas:alertas.slice(0,25),total:alertas.length,bloqueantes};
  return {agente,etapa,assinatura:digest.digest('hex'),entrada:{escopo:'projeto',arquivos},resultado,
    proxima:bloqueantes?'Corrigir bloqueios e repetir a revisão':alertas.length?'Revisar alertas com o responsável':'Encaminhar para validação humana',
    duracaoMs:performance.now()-inicio};
}

function arquitetura(arquivos,{ler,indicar,registrar}) {
  // A lista de caminhos é relevante para o cache. Alterar o conteúdo do CSS ou
  // do catálogo sem adicionar arquivos não invalida esta análise.
  registrar(arquivos);
  const presentes=new Set(arquivos);
  const hosting=ler('firebase.json',true)?.hosting;
  if(hosting?.public!=='public') indicar('firebase.json','Restrinja o Hosting à pasta public.',true);
  // Cada app tem o service worker dele: o do Prato responde por public/prato/, o do Tatame pelo resto.
  const listaDe=(sw)=>new Set([...((presentes.has(sw)?ler(sw):'').match(/\bARQUIVOS\s*=\s*\[([\s\S]*?)\]/)?.[1]??'').matchAll(/['"]([^'"]+)['"]/g)].map(m=>posix.join(posix.dirname(sw),m[1])));
  const SWS=['public/sw.js','public/prato/sw.js'], caches=new Map(SWS.map(sw=>[sw,listaDe(sw)]));
  // public/css/ e as letras antigas só servem ao Prato; a interface do Tatame traz o estilo dela em public/app/.
  const donoDe=arq=>arq.startsWith('public/prato/')||caches.get(SWS[1]).has(arq)&&arq.startsWith('public/css/')?SWS[1]:SWS[0];
  for(const [sw,cache] of caches) for(const arq of cache) {
    if(!arq.endsWith('/') && !presentes.has(arq)) indicar(sw,'Remova do cache ou restaure '+arq+'.',true);
  }
  let modulos=0;
  for(const arq of arquivos) {
    if(SWS.includes(arq)) continue;
    if(/\.(?:m?js|css|json|html)$/.test(arq) && !caches.get(donoDe(arq)).has(arq))
      indicar(donoDe(arq),'Inclua '+arq+' no cache offline.',true);
    if(!/\.m?js$/.test(arq)) continue;
    modulos++;
    const codigo=ler(arq);
    for(const m of codigo.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)['"](\.{1,2}\/[^'"]+)['"]/g)) {
      const destino=posix.join(posix.dirname(arq),m[1].split(/[?#]/)[0]);
      if(!presentes.has(destino)) indicar(arq,'Corrija a referência a '+destino+'.',true);
      else if(/^public\/js\/(?:(?:nucleo|regras)\/)?(estado|dados|evolucao|datas)\.js$/.test(arq) && /^public\/(app\/|js\/(telas\/|(?:nucleo\/)?ui\.js))/.test(destino))
        indicar(arq,'Remova a dependência da interface em '+destino+'.');
    }
  }
  return {modulos,itensCache:[...caches.values()].reduce((n,c)=>n+c.size,0)};
}

function interfaceVisual(arquivos,{ler,indicar}) {
  const pagina='public/index.html',estilo=arquivos.includes('public/css/app.css')?'public/css/app.css':'public/app/app.css';
  const html=ler(pagina).replace(/<!--[\s\S]*?-->/g,'');
  const css=ler(estilo).replace(/\/\*[\s\S]*?\*\//g,'');
  if(!/<html\b[^>]*\slang=['"]pt-BR['"]/i.test(html)) indicar(pagina,'Informe lang="pt-BR" para os leitores de tela.');
  if(!/<main\b/i.test(html)) indicar(pagina,'Defina a região principal com main.');
  if(!/width=device-width/i.test(html) || /user-scalable\s*=\s*(no|0)\b/i.test(html)) indicar(pagina,'Adapte a largura ao dispositivo e permita ampliar a página.');
  const corpo=css.match(/\bbody\s*\{([^}]*)\}/i)?.[1]??'';
  const tamanho=corpo.match(/\bfont(?:-size)?\s*:\s*([\d.]+)px/i)?.[1];
  if(Number(tamanho)<16) indicar(estilo,'Aumente a fonte do corpo para pelo menos 16 px.');
  const paleta={fita:'#CC1A26',sol:'#FFC72E'};
  for(const [,nome,cor] of css.matchAll(/--(fita|sol)\s*:\s*(#[\da-fA-F]+)\b/g))
    if(cor.toUpperCase()!==paleta[nome]) indicar(estilo,'Revise --'+nome+' com o valor aprovado '+paleta[nome]+'.');
  if(!/:focus-visible\b/.test(css)) indicar(estilo,'Defina um indicador de foco visível para navegação por teclado.');
  if(/\b(?:animation|transition)\s*:/.test(css) && !/prefers-reduced-motion/.test(css))
    indicar(estilo,'Respeite a preferência por movimento reduzido.');
  let midias=0;
  for(const arq of [pagina,...arquivos.filter(a=>/^public\/js\/(telas\/.+|ui|video|app)\.js$/.test(a))]) {
    const conteudo=arq===pagina?html:ler(arq);
    for(const [tag,tipo] of conteudo.matchAll(/<(img|iframe)\b[^>]*>/gi)) {
      midias++;
      const img=tipo.toLowerCase()==='img';
      if(!(img?/\salt\s*=/i:/\stitle\s*=\s*["'][^"']+["']/i).test(tag))
        indicar(arq,img?'Inclua alt na imagem ou alt vazio se decorativa.':'Dê ao iframe um título descritivo.');
    }
  }
  return {midias};
}

function organizar({ler,indicar}) {
  const base='public/data/tecnicas.json',caminhoTrilhas='public/data/trilhas.json';
  const dados=ler(base,true),trilhas=ler(caminhoTrilhas,true);
  const tecnicas=Array.isArray(dados?.tecnicas)?dados.tecnicas:[];
  if(!tecnicas.length) indicar(base,'Regenere a base de técnicas a partir dos blocos.',true);
  const ids=new Set(),nomes=new Map();
  for(const t of tecnicas) {
    if(!t?.id || ids.has(t.id)) indicar(base,'Corrija o ID ausente ou repetido '+(t?.id??'')+' na autoria.',true);
    else ids.add(t.id);
    if(!t?.nome) { indicar(base,'Defina o nome da técnica '+t?.id+'.',true); continue; }
    const chave=[t.nome,t.posicao_partida,t.modalidade].join('|').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/\s+/g,' ');
    if(nomes.has(chave)) indicar(base,'Compare '+nomes.get(chave)+' e '+t.id+' antes de unir variações.');
    nomes.set(chave,t.id);
  }
  for(const t of tecnicas) {
    if(!Array.isArray(t?.ligacoes) || !t.ligacoes.length) { indicar(base,'Revise a técnica isolada '+t?.id+'.'); continue; }
    for(const l of t.ligacoes) if(!ids.has(l?.id) || l.id===t.id)
      indicar(base,'Corrija a ligação '+t.id+' → '+l?.id+' na autoria.',true);
  }
  for(const [antigo,atual] of Object.entries(dados?.redirecionados??{})) {
    if(ids.has(antigo) || !ids.has(atual)) indicar(base,'Revise o redirecionamento '+antigo+' → '+atual+' para preservar o progresso.',true);
  }
  let total=0;
  for(const tipo of ['sequencia','principio','bloco']) {
    if(!Array.isArray(trilhas?.[tipo])) { indicar(caminhoTrilhas,'Regenere as trilhas de '+tipo+'.',true); continue; }
    for(const trilha of trilhas[tipo]) {
      total++;
      if(!Array.isArray(trilha?.ids)) { indicar(caminhoTrilhas,'Regenere os IDs da trilha '+trilha?.id+'.',true); continue; }
      for(const id of trilha.ids) if(!ids.has(id)) indicar(caminhoTrilhas,'Corrija '+id+' na trilha '+trilha.id+'.',true);
    }
  }
  return {tecnicas:tecnicas.length,trilhas:total};
}

export function inspecionar(raiz) {
  const arquivos=inventario(raiz);
  return [
    executar(raiz,'arquiteto-projeto','arquitetura',ctx=>arquitetura(arquivos,ctx)),
    executar(raiz,'designer-visual','interface',ctx=>interfaceVisual(arquivos,ctx)),
    executar(raiz,'organizador-base','organizar',organizar)
  ];
}
