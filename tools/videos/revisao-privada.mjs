// Relatório estático. Somente os campos editoriais necessários saem da cópia local.
const esc = valor => String(valor ?? '').replace(/[&<>"']/g, c =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
const tempo = s => Math.floor(s/60) + ':' + String(s%60).padStart(2,'0');

function trecho(id, t) {
  const {inicio_seg:a, fim_seg:b} = t;
  if (typeof id !== 'string' || !/^[\w-]{11}$/.test(id) ||
      !Number.isSafeInteger(a) || !Number.isSafeInteger(b) || a < 0 || a >= b) {
    return '<p>Confira o identificador e o intervalo na central.</p>';
  }
  return `<p><a target="_blank" rel="noopener noreferrer" href="https://www.youtube.com/watch?v=${id}&amp;t=${a}s">▶ ${tempo(a)} – ${tempo(b)}</a>
    ${b-a>30 ? '<b>Recortar para até 30 s</b> · ' : ''}${esc(t.evidencia)}</p>`;
}

const prioridade = q => q.fontes.some(f=>f.status==='contraditoria') ? 0 :
  q.fontes.some(f=>f.status==='parcial') ? 1 : 2;
const motivos = ['Possível divergência', 'Apoio parcial', 'Conferir correspondência'];

export function revisaoPrivada({quizzes,expansao,progresso},lista,agora=new Date()) {
  const questoes = quizzes.filter(q=>['parcial','contraditoria'].includes(q.status))
    .sort((a,b)=>prioridade(a)-prioridade(b));
  const oficiais = lista.filter(v=>v.oficial && ['analisado','revisao'].includes(v.status));
  const candidatos = expansao.filter(c=>['Revisão pendente','Conferir alternativa'].includes(c.status));
  const nomes = new Map(lista.flatMap(v=>v.tecnicas.map(t=>[t.id,t.nome])));
  const nome = id => esc(id)+' · '+esc(nomes.get(id));
  return `<!doctype html><html lang="pt-BR"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>Tatame · Conferência do professor</title>
<style>
*{box-sizing:border-box} body{font:16px/1.5 system-ui,sans-serif;background:#f2f5f4;color:#172c34;margin:auto;max-width:880px;padding:4%}
header,article{border-radius:12px;padding:1rem 1.3rem;margin:0 0 1rem;background:white;overflow-wrap:anywhere}
header{background:#11303b;color:white}header a{color:#adf4dc;margin-right:1em}
small{font-weight:700;letter-spacing:.06em}h1,h2,h3,p{margin:.45em 0}h2{margin-top:1.4em}
article{border-left:4px solid #23836d}article.alerta{border-color:#b74215}
a{color:#075f65;font-weight:700}p a{white-space:nowrap;margin-right:.45em}
@page{size:A4;margin:16mm}
@media print{body{font-size:10pt;padding:0;background:white}header{color:#172c34;padding:0}nav{display:none}
h2,h3{break-after:avoid}article{break-inside:avoid;border-radius:0;padding:.4rem 1rem;margin-bottom:.9rem}}
</style><header><small>TATAME · REVISÃO PRIVADA · ${esc(agora.toISOString().slice(0,16).replace('T',' '))} UTC</small>
<h1>Conferência do professor</h1>
<p>${progresso.processados} de ${progresso.videos} vídeos oficiais processados · ${progresso.pendentes} pendentes · ${progresso.falhas} falhas</p>
<nav><a href="#quiz">Perguntas</a><a href="#novos">Candidatos</a><a href="#oficiais">Vídeos oficiais</a></nav></header>
<p>Os horários abrem o YouTube no início do trecho. Confira a execução até o fim indicado. Descrições, notas e pareceres automáticos precisam de revisão humana. Este relatório não altera o acervo.</p>
<h2 id="quiz">Perguntas a conferir (${questoes.length})</h2>
${questoes.map(q=>`<article class="${prioridade(q)===0?'alerta':''}"><small>${motivos[prioridade(q)]} · ${nome(q.tecnica_id)} · Questão ${esc(q.numero)}</small>
<h3>${esc(q.enunciado)}</h3><p><strong>Resposta cadastrada</strong> · ${esc(q.resposta)}</p>
${q.fontes.map(f=>trecho(f.youtube_id,f)+'<p><strong>Parecer provisório</strong> · '+esc(f.motivo)+'</p>').join('')}</article>`).join('')}
<h2 id="novos">Candidatos a conferir (${candidatos.length})</h2>
${candidatos.map(c=>`<article><small>${nome(c.tecnica_id)} · ${esc(c.status)}</small><h3>${esc(c.titulo)}</h3>
<p>${esc(c.canal)} · ${Number.isFinite(c.nota)?'Nota estimada '+c.nota+'/100':'Sem nota'}</p>
${c.trechos.map(t=>trecho(c.candidato,t)).join('') || 'Sem trecho identificado.'}</article>`).join('')}
<h2 id="oficiais">Vídeos oficiais a conferir (${oficiais.length})</h2>
${oficiais.map(v=>`<article><h3>${esc(v.titulo || v.youtube_id)}</h3>
${v.tecnicas.map(t=>`<p><strong>${nome(t.id)}</strong></p>`+
  (v.trechos.filter(r=>r.tecnica_id===t.id).map(r=>trecho(v.youtube_id,r)).join('') || 'Sem trecho identificado.')).join('')}</article>`).join('')}
</html>`;
}
