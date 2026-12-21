// Junta as perguntas e os guias com revisao_professor em uma página só, para o professor conferir.
// Uso: node tools/lista-professor.mjs  -> escreve reports/professor/perguntas-para-revisar.html
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const BLOCOS = Object.fromEntries(JSON.parse(readFileSync(join(raiz, 'public/data/tecnicas.json'), 'utf8')).blocos.map((b) => [b.id, b.nome]));
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Dúvidas já conhecidas, com o motivo. Some da página quando a pergunta perder a marca de revisão.
const PRIMEIRO = {
  'D08-Q2': 'A ficha aceita variações. O quiz cobra prender as mãos dele no peito e girar. É assim na academia?',
  'D08-Q6': 'Mesma dúvida da D08-Q2, agora com ele empurrando contra a parede.',
  'D13-Q7': 'A resposta certa não está na ficha. Veio de conhecimento geral.',
  'Q12-Q5': 'A ligação da guilhotina em pé com a guilhotina da guarda ainda espera confirmação.',
};

// Dúvidas sobre a ficha, não sobre uma pergunta: [código, motivo, âncora]. Tire da lista quando o professor responder.
const FICHAS = [
  ['S20', 'Guilhotina no chão: a ficha manda passar para o lado do braço que aperta. A NC08 (Von Flue) manda passar para o lado oposto. Qual é o certo?', 'bloco-3'],
];

const blocos = [];
for (const arquivo of readdirSync(join(raiz, 'data/tecnicas')).sort()) {
  const numero = Number(arquivo.match(/\d+/)[0]);
  const fichas = JSON.parse(readFileSync(join(raiz, 'data/tecnicas', arquivo), 'utf8'))
    .map((t) => ({ id: t.id, nome: t.nome, perguntas: (t.quiz?.perguntas ?? []).filter((p) => p.revisao_professor) }))
    .filter((t) => t.perguntas.length);
  if (fichas.length) blocos.push({ numero, nome: BLOCOS[numero], fichas, total: fichas.reduce((n, t) => n + t.perguntas.length, 0) });
}
const total = blocos.reduce((n, b) => n + b.total, 0);
const todas = new Set(blocos.flatMap((b) => b.fichas.flatMap((t) => t.perguntas.map((p) => p.id))));
const primeiro = [...FICHAS, ...Object.entries(PRIMEIRO).filter(([id]) => todas.has(id)).map(([id, m]) => [id, m, id])];

// Impressão do texto: se a pergunta mudar depois de conferida, a marca antiga não vale mais.
const marca = (x) => createHash('sha1').update(JSON.stringify(x)).digest('hex').slice(0, 8);
const acoes = (id) => `<div class="acoes"><button type="button" data-v="ok" aria-pressed="false">Está certa</button><button type="button" data-v="mudar" aria-pressed="false">Precisa mudar</button></div>
<label class="nota" hidden>O que mudar?<textarea id="n-${esc(id)}" rows="2"></textarea></label>`;
const guias = JSON.parse(readFileSync(join(raiz, 'data/guias.json'), 'utf8')).filter((g) => g.revisao_professor);
const grupos = [...new Set(guias.map((g) => g.grupo))].map((nome, i) => ({ nome, i: i + 1, guias: guias.filter((g) => g.grupo === nome) }));
const guia = (g) => `<article class="q" id="${esc(g.id)}" data-id="${esc(g.id)}" data-h="${marca([g.nome, g.passos, g.cuidado])}">
<p class="cod">${esc(g.id)} · ${esc(g.posicao_partida)} → ${esc(g.posicao_chegada)}</p>
<h4>${esc(g.nome)}</h4>
<ol>${g.passos.map((p) => `<li>${esc(p)}</li>`).join('')}</ol>
<p class="exp"><b>Cuidado:</b> ${esc(g.cuidado)}</p>
${acoes(g.id)}
</article>`;

const pergunta = (p) => `<article class="q" id="${esc(p.id)}" data-id="${esc(p.id)}" data-h="${marca([p.enunciado, p.alternativas, p.correta, p.explicacoes])}">
<p class="cod">${esc(p.id)}</p>
<h4>${esc(p.enunciado)}</h4>
<ul>${p.alternativas.map((a, i) => (i === p.correta ? `<li class="certa"><b>Resposta:</b> ${esc(a)}</li>` : `<li>${esc(a)}</li>`)).join('')}</ul>
<p class="exp">${esc(p.explicacoes[p.correta])}</p>
${acoes(p.id)}
</article>`;

const html = `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Perguntas para o professor</title>
<meta name="claude:search" content="Lista das perguntas do quiz de jiu-jitsu do Tatame que esperam a revisão do professor, separadas por bloco. Cada uma mostra as alternativas, a resposta e a explicação, com botões para marcar como certa ou pedir mudança. Um botão copia o resultado. Checklist de revisão em vermelho e amarelo.">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700&display=swap">
<style>
:root{color-scheme:light dark;--bg:light-dark(#fff,#1c0c0e);--ink:light-dark(#24130f,#fff3ec);--ink2:light-dark(#5f4640,#dcbdb5);--linha:light-dark(#e6cfca,#55282c);--campo:light-dark(#8f6e66,#a67c76);--fita:light-dark(#cc1a26,#a8121d);--sol:#ffc72e;--sol2:light-dark(#fff3c4,#43290d);--certo:light-dark(#1e7b34,#8fdc9f)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
html{scroll-padding-top:84px}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 system-ui,"Segoe UI",Roboto,Arial,sans-serif;overflow-x:clip}
h1,h2,h3{font-family:"Barlow Condensed","Arial Narrow",sans-serif;line-height:1.08;margin:0}
.w{max-width:1120px;margin:auto;padding-inline:20px}
header{background:var(--fita);color:#fff;padding-block:40px 32px}
h1{font-size:clamp(34px,6vw,52px);font-weight:700;text-wrap:balance}
header p{max-width:62ch;margin:12px 0 0}
nav{display:flex;flex-wrap:wrap;gap:8px;margin-top:22px}
nav a{display:flex;gap:8px;align-items:center;min-height:44px;padding:6px 12px;background:#fff;color:#24130f;text-decoration:none;border-radius:3px}
nav a b{font-variant-numeric:tabular-nums;color:#b3131f}
#barra{position:sticky;top:0;z-index:2;background:var(--sol);color:#24130f}
#barra .w{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;padding-block:10px}
#conta{flex:1 1 180px;margin:0;font-weight:600;font-variant-numeric:tabular-nums}
button{font:inherit;min-height:44px;padding:6px 16px;border-radius:8px;border:1.5px solid var(--campo);background:transparent;color:inherit;cursor:pointer}
#barra button{border-color:#24130f}#copiar{background:#24130f;color:#fff}
:focus-visible{outline:3px solid currentColor;outline-offset:2px}
#antes{background:var(--sol2);padding-block:28px}
#antes h2,.bloco h2{font-size:30px}
#antes ul{margin:12px 0 0;padding:0;list-style:none;display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))}
#antes a{color:inherit;font-weight:700}
.bloco{padding-block:36px 8px}
.bloco h2 span{font:400 16px system-ui,sans-serif;color:var(--ink2)}
h3{font-size:22px;margin-top:26px;padding-bottom:6px;border-bottom:3px solid var(--fita)}
.q{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 24px;padding-block:18px;border-bottom:1px solid var(--linha)}
.q>*{grid-column:1;margin:0}
.cod{font-size:14px;color:var(--ink2)}h4{margin:0;font-size:17px;line-height:1.35}
.q ul,.q ol{padding-left:22px;max-width:70ch;margin-top:4px}.certa{color:var(--certo);font-weight:600}
.exp{color:var(--ink2);max-width:70ch}
.acoes{grid-column:2;grid-row:1/6;display:grid;gap:8px;align-content:start;width:160px}
[data-v=ok][aria-pressed=true]{background:#1e7b34;border-color:#1e7b34;color:#fff}
[data-v=mudar][aria-pressed=true]{background:var(--fita);border-color:var(--fita);color:#fff}
.nota{font-weight:600;margin-top:8px}textarea{display:block;width:100%;font:inherit;font-weight:400;padding:8px;border:1.5px solid var(--campo);border-radius:8px;background:var(--bg);color:var(--ink)}
[hidden]{display:none!important}
#saida{margin-block:20px}
body.faltam .q.feita{display:none}
footer{padding-block:32px;color:var(--ink2)}
@media(max-width:640px){html{scroll-padding-top:116px}#conta{flex-basis:100%}#barra button{flex:1 1 0;white-space:nowrap}.q{grid-template-columns:minmax(0,1fr)}.acoes{grid-column:1;grid-row:auto;grid-template-columns:1fr 1fr;width:auto;margin-top:8px}button{padding-inline:10px}}
@media print{:root{color-scheme:light}body{font-size:11pt}header{background:none;color:#000;padding:0}nav,#barra,#saida{display:none}#antes{background:none}.q{break-inside:avoid}h2,h3{break-after:avoid}.acoes button{background:none!important;color:#000!important;border:0;text-align:left;min-height:0;padding:0}.acoes button::before{content:"☐ "}.acoes button[aria-pressed=true]::before{content:"☑ "}}
</style></head><body>
<header><div class="w"><h1>${total} perguntas do quiz e ${guias.length} guias esperam a sua revisão, professor</h1>
<p>Tudo já está no aplicativo e boa parte trata de segurança. Confira se as respostas e os passos estão certos e se combinam com o que você ensina na academia. Comece pelas perguntas; os guias vêm depois.</p>
<nav aria-label="Blocos">${blocos.map((b) => `<a href="#bloco-${b.numero}">${esc(b.nome)} <b>${b.total}</b></a>`).join('')}${grupos.map((g) => `<a href="#guias-${g.i}">Guias: ${esc(g.nome)} <b>${g.guias.length}</b></a>`).join('')}</nav></div></header>
<div id="barra"><div class="w"><p id="conta" role="status">0 de ${total + guias.length} conferidas</p><button type="button" id="so" aria-pressed="false">Só as que faltam</button><button type="button" id="copiar">Copiar resultado</button></div></div>
<main><div class="w" id="saida" hidden><label>Copie o texto abaixo<textarea id="texto" rows="8" readonly></textarea></label></div>
${primeiro.length ? `<section id="antes"><div class="w"><h2>Comece por estas ${primeiro.length}</h2><ul>${primeiro.map(([id, m, ancora]) => `<li><a href="#${ancora}">${id}</a> ${esc(m)}</li>`).join('')}</ul></div></section>` : ''}
${blocos.map((b) => `<section class="bloco w" id="bloco-${b.numero}"><h2>${esc(b.nome)} <span>${b.total} ${b.total === 1 ? 'pergunta' : 'perguntas'}</span></h2>${b.fichas.map((t) => `<h3>${esc(t.id)} · ${esc(t.nome)}</h3>${t.perguntas.map(pergunta).join('')}`).join('')}</section>`).join('\n')}
${grupos.map((g) => `<section class="bloco w" id="guias-${g.i}"><h2>Guias: ${esc(g.nome)} <span>${g.guias.length} guias em texto</span></h2>${g.guias.map(guia).join('')}</section>`).join('\n')}
</main><footer class="w">As marcações ficam guardadas só neste aparelho e navegador. Use “Copiar resultado” para enviá-las.</footer>
<script>{
const CHAVE='tatame-revisao-professor',$=i=>document.getElementById(i),qs=[...document.querySelectorAll('.q')];
let d={};try{d=JSON.parse(localStorage.getItem(CHAVE))||{}}catch{}
// Marca de um texto que mudou volta a ficar pendente (o comentário fica). Marcas de antes de 21/12/2026 não têm impressão.
const REESCRITAS=["S06-Q8","S09-Q8","S13-Q8","S15-Q7","S16-Q8","S18-Q8","G07-Q7","G10-Q6","G11-Q6","G12-Q6","P05-Q7","P14-Q7","L04-Q7","L09-Q8","L11-Q8","L12-Q8","M09-Q7","M13-Q7","GM13-Q8","PE09-Q4"];
for(const q of qs){const x=d[q.dataset.id];if(x?.v&&(x.h?x.h!==q.dataset.h:REESCRITAS.includes(q.dataset.id)))x.v=''}
const salvar=()=>{try{localStorage.setItem(CHAVE,JSON.stringify(d))}catch{}};
const pintar=q=>{const x=d[q.dataset.id]||{};q.querySelectorAll('[data-v]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===x.v));q.querySelector('.nota').hidden=x.v!=='mudar';q.classList.toggle('feita',!!x.v)};
const contar=()=>{const n=qs.filter(q=>d[q.dataset.id]?.v).length,m=qs.filter(q=>d[q.dataset.id]?.v==='mudar').length;$('conta').textContent=n+' de '+qs.length+' conferidas'+(m?', '+m+' para mudar':'')};
for(const q of qs){const id=q.dataset.id,t=q.querySelector('textarea');t.value=d[id]?.n||'';pintar(q);
q.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{const x=d[id]??={};x.v=x.v===b.dataset.v?'':b.dataset.v;x.h=q.dataset.h;salvar();pintar(q);contar();if(x.v==='mudar')t.focus()});
t.oninput=()=>{(d[id]??={}).n=t.value;salvar()}}
contar();
$('so').onclick=()=>{const on=document.body.classList.toggle('faltam');$('so').setAttribute('aria-pressed',on);$('so').textContent=on?'Mostrar todas':'Só as que faltam'};
// Um link para pergunta já conferida volta a mostrar todas.
addEventListener('hashchange',()=>{const q=$(location.hash.slice(1));if(q?.classList.contains('feita')&&document.body.classList.contains('faltam')){$('so').click();q.scrollIntoView()}});
$('copiar').onclick=async()=>{const por=v=>qs.map(q=>q.dataset.id).filter(i=>d[i]?.v===v),ok=por('ok'),mu=por('mudar');
const s='Revisão do professor: '+(ok.length+mu.length)+' de '+qs.length+' conferidas\\n\\nPara mudar ('+mu.length+'):\\n'+(mu.map(i=>'- '+i+': '+(d[i].n?.trim()||'sem comentário')).join('\\n')||'nenhuma')+'\\n\\nCertas ('+ok.length+'): '+(ok.join(', ')||'nenhuma');
try{await navigator.clipboard.writeText(s);$('copiar').textContent='Copiado';setTimeout(()=>$('copiar').textContent='Copiar resultado',2000)}catch{$('saida').hidden=false;$('texto').value=s;$('texto').focus();$('texto').select()}};
}</script></body></html>
`;

const pasta = join(raiz, 'reports/professor');
mkdirSync(pasta, { recursive: true });
writeFileSync(join(pasta, 'perguntas-para-revisar.html'), html);
console.log(`${total} perguntas e ${guias.length} guias em ${blocos.length} blocos → reports/professor/perguntas-para-revisar.html`);
