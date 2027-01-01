// Abre a Jornada no navegador com registros dos dois apps e usa como uma pessoa: treino, comida, corpo, ajuste do plano, texto malicioso e sem internet.
// Uso: node tools/testar-jornada.mjs
import assert from 'node:assert/strict';
import { abrirNavegador } from './navegador.mjs';

const n = await abrirNavegador({ cabecalhos: true }), { js, ate, enviar } = n, URL0 = `${n.origem}/jornada/`;
const passo = (t) => console.log(`  ✓ ${t}`), clicar = (s) => js(`document.querySelector(${JSON.stringify(s)}).click()`);
const escrever = (sel, v) => js(`(()=>{const e=document.querySelector('${sel}');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(v)});e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
const ver = (t) => ate(`document.body.innerText.includes(${JSON.stringify(t)})`), tatame = (c) => js(`(()=>{const e=JSON.parse(localStorage.getItem('tatame.progresso.v1'));return ${c}})()`), prato = (c) => js(`(()=>{const e=JSON.parse(localStorage.getItem('prato.dados.v1'));return ${c}})()`);
const DIA = "const D=(n)=>{const d=new Date();d.setDate(d.getDate()-n);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};";
try {
  await enviar('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__erros=[];addEventListener("error",e=>__erros.push(e.message));addEventListener("unhandledrejection",e=>__erros.push(String(e.reason?.message??e.reason)));addEventListener("securitypolicyviolation",e=>__erros.push("politica: "+e.blockedURI));' });
  await enviar('Page.navigate', { url: URL0 });
  assert.ok(await ate('document.querySelectorAll(".tranca button").length===7'), 'não abriu');
  assert.ok(await ver('Falta o seu perfil no Prato'));
  passo('sem registro nenhum, abre e diz o que falta');

  await clicar('[data-treino]');
  assert.ok(await ate('document.querySelector("[data-form-treino]")'));
  await js('document.querySelector("[data-form-treino]").requestSubmit()');
  assert.ok(await ver('Treino registrado.'));
  assert.deepEqual(await tatame('[e.treinos.length,e.treinos[0].duracaoMin,e.treinos[0].tipos.join(),e.treinos[0].dor]'), [1, 60, 'aula,rola', 'nao']);
  assert.ok(await ver('1h de treino'));
  await clicar('.toast-acao');
  assert.ok(await ver('Sem treino'));
  assert.equal(await tatame('e.treinos.length'), 0);
  passo('treino vai para o Tatame, e dá para desfazer');

  await escrever('#comi', 'almocei 2 ovos e 1 banana');
  await js('document.querySelector(".barra-anotar").requestSubmit()');
  assert.ok(await ver('Almoço:'));
  assert.equal(await prato('Object.values(e.comidas).filter(x=>!x.excluido).length'), 2);
  await clicar('[data-agua]');
  assert.ok(await ate('Object.values(JSON.parse(localStorage.getItem("prato.dados.v1")).agua)[0]?.ml===250'));
  await js('document.querySelectorAll(".perguntas fieldset").forEach(f=>f.querySelector("button:last-child").click())');
  assert.ok(await ver('Hoje é dia de cuidar'), 'a dor não mandou no conselho');
  assert.deepEqual(await tatame('Object.values(e.alem.dias).map(x=>[x.sono,x.energia,x.dor])'), [[2, 2, 2]]);
  assert.ok(await js('!document.querySelector("[data-nota]") && !!document.querySelector("[data-prontidao=dor]")'));
  await clicar('[data-prontidao] .cartao-cabeca button');
  await clicar('.perguntas fieldset:last-child button:first-child');
  assert.ok(await ate('document.querySelector("[data-nota]")?.textContent.includes("100")'));
  assert.ok(await js('!!document.querySelector("#t-metas") && !!document.querySelector("[data-descobertas]")'));
  await clicar('[data-descobertas] summary');
  assert.ok(await ver('Amostra insuficiente'));
  await clicar('[data-descobertas] summary');
  await clicar('.perguntas fieldset:last-child button:last-child');
  passo('comida e água vão para o Prato, e o corpo vai para o Tatame');

  await clicar('[data-novo-cardio]');
  assert.ok(await ate('document.querySelector("[data-form-cardio]")'));
  await escrever('#minutos', '40');
  await js('document.querySelector("[data-form-cardio]").requestSubmit()');
  assert.ok(await ver('Cardio registrado.'));
  assert.deepEqual(await prato('Object.values(e.cardios).map(x=>[x.atividade,x.minutos])'), [['caminhada', 40]]);
  passo('cardio registrado na Jornada vai para o Prato');

  const comidas = () => prato('Object.values(e.comidas).filter(x=>!x.excluido).length'), tinha = await comidas();
  await clicar('[data-busca]');
  assert.ok(await ate('document.activeElement?.type==="search" && document.querySelectorAll("[data-grupo=atalhos] li").length===6'));
  await escrever('.campo-busca input', 'guilhotina');
  assert.ok(await ate('document.querySelector("[data-grupo=tecnicas] a")?.getAttribute("href").startsWith("/#/tecnica/")'));
  await escrever('.campo-busca input', 'arroz branco');
  assert.ok(await ate('document.querySelector("[data-comida=t3]")'));
  await clicar('[data-comida=t3]');
  assert.ok(await ate('document.querySelector("[data-registrar-comida]")'));
  await js('document.querySelector("[data-registrar-comida]").requestSubmit()');
  assert.ok(await ver('Arroz branco cozido:'));
  assert.equal(await comidas(), tinha + 1);
  // O aviso do cardio ainda pode estar na tela: desfaz o da comida.
  await js('[...document.querySelectorAll(".toast")].find(x=>x.textContent.includes("Arroz branco")).querySelector("button").click()');
  assert.ok(await ate(`Object.values(JSON.parse(localStorage.getItem("prato.dados.v1")).comidas).filter(x=>!x.excluido).length===${tinha}`));
  await js('location.hash="#/hoje"');
  assert.ok(await ate('!document.querySelector(".campo-busca") && !!document.querySelector("[data-agua]")'));
  passo('a busca acha técnica, comida e tela, e registra a comida no Prato');

  // Dois meses de registros, com texto malicioso no que é escrito à mão e plano que não bate com a vida real.
  await js(`(()=>{${DIA}const mau='"><img src=x onerror=window.__furou=1>',p=JSON.parse(localStorage.getItem('prato.dados.v1')),t=JSON.parse(localStorage.getItem('tatame.progresso.v1')),q='2020-01-01T00:00:00Z';
    Object.assign(p.perfil,{sexo:'h',nascimento:'1995-05-10',altura:178,objetivo:'perder',treinosSemana:5,editadoEm:'2030-01-01'});
    for(let i=0;i<60;i++){p.comidas['c'+i]={data:D(i),refeicao:'almoco',kcal:1000,p:70,c:60,g:30,fibra:10,gramas:100,nome:mau,alimentoId:'',origem:'',editadoEm:q};p.comidas['j'+i]={...p.comidas['c'+i],refeicao:'jantar'};p.metas[D(i)]={kcal:2300,p:125,c:260,g:70,agua:2500,objetivo:"manter",tipo:"treino",gasto:2450,editadoEm:q};if(i%4===0)p.medidas['m'+i]={data:D(i),peso:85+i*0.02,editadoEm:q};if(i%20===1)p.medidas['f'+i]={data:D(i),cintura:92+i*0.05,pescoco:39,editadoEm:q};
      if(i&&i%4===0)t.treinos.push({id:'t'+i,data:D(i),criadoEm:D(i)+'T12:00:00Z',editadoEm:q,tecnicaIds:[],tipos:['aula'],kimono:'gi',intensidade:mau,duracaoMin:60,dor:'nao',caderno:mau});}
    t.planos[D(0)]={tecnicaId:'S04'};t.alem.dias={};localStorage.setItem('prato.dados.v1',JSON.stringify(p));localStorage.setItem('tatame.progresso.v1',JSON.stringify(t));})()`);
  await enviar('Page.navigate', { url: `${URL0}?${Math.random()}#/hoje` });
  assert.ok(await ate('document.querySelector("[data-ligacao=treinos] button")'), 'a ligação dos treinos não apareceu');
  await clicar('[data-ligacao=treinos] button');
  assert.ok(await ver('Plano do Prato atualizado.'));
  assert.equal(await prato('e.perfil.treinosSemana'), 2);
  await js('[...document.querySelectorAll(".toast-acao")].at(-1).click()');
  assert.ok(await ate('JSON.parse(localStorage.getItem("prato.dados.v1")).perfil.treinosSemana===5'), 'desfazer não voltou o plano');
  passo('a ligação acerta o plano do Prato, e dá para desfazer');

  // A linha do dia registra com um toque, e a caixa única separa treino, corpo e comida.
  await js(`(()=>{const p=JSON.parse(localStorage.getItem('prato.dados.v1'));for(const k of ['c0','j0'])p.comidas[k]={excluido:true,editadoEm:'2030-01-01'};localStorage.setItem('prato.dados.v1',JSON.stringify(p))})()`);
  await enviar('Page.navigate', { url: `${URL0}?${Math.random()}#/hoje` });
  assert.ok(await ate('document.querySelectorAll(".linha-dia li").length>=5 && document.querySelector(".linha-dia [data-fio=prato] [data-fazer]")'), 'a linha do dia não apareceu');
  const n1 = await prato('Object.values(e.comidas).filter(x=>!x.excluido).length');
  await clicar('.linha-dia [data-fio=prato] [data-fazer]');
  assert.ok(await ver('registrado.'));
  assert.ok(await prato('Object.values(e.comidas).filter(x=>!x.excluido).length') > n1 && await js('!!document.querySelector(".linha-dia [data-feito]")'), 'o passo não ficou feito');
  await escrever('#comi', 'treinei 75 min forte, dormi bem e bebi 300 ml de água');
  await js('document.querySelector(".barra-anotar").requestSubmit()');
  assert.ok(await ver('Treino de 75 min, forte.'), 'a caixa única não leu o treino');
  assert.deepEqual(await tatame('e.treinos.filter(t=>t.duracaoMin==75).map(t=>t.intensidade)'), ['forte']);
  const treinos = await tatame('e.treinos.length');
  await escrever('#comi', 'não treinei hoje');
  await js('document.querySelector(".barra-anotar").requestSubmit()');
  assert.ok(await ver('Não registrei nada.'));
  assert.equal(await tatame('e.treinos.length'), treinos, 'negação virou treino');
  passo('linha do dia e caixa única: registram o que aconteceu, e só isso');

  // E se?: simular não grava; aceitar grava e desfaz.
  await js("location.hash='#/ese'");
  assert.ok(await ate('document.querySelector("[data-ese]")'), 'o E se? não abriu');
  assert.equal(await js('document.querySelectorAll("[data-horizontes] tbody tr").length'),3);
  await clicar('[data-passo-ese=cardio] button:last-of-type');
  assert.ok(await ate('!document.querySelector("[data-usar-ese]").disabled'));
  const cardioAntes = await prato('e.perfil.metaCardio');
  await clicar('[data-usar-ese]');
  assert.ok(await ver('Plano do Prato atualizado.'));
  assert.equal(await prato('e.perfil.metaCardio'), cardioAntes + 30);
  await js('[...document.querySelectorAll(".toast-acao")].at(-1).click()');
  assert.ok(await ate(`JSON.parse(localStorage.getItem("prato.dados.v1")).perfil.metaCardio===${cardioAntes}`), 'desfazer não voltou');
  await js("location.hash='#/hoje'");
  assert.ok(await ate('document.querySelector("[data-agenda-abrir]")'));
  passo('E se?: simula sem gravar, aplica e desfaz');

  // A semana de treino: marcar aqui vale no Prato, e a comida em volta da aula aparece.
  await clicar('[data-agenda-abrir]');
  assert.ok(await ate('document.querySelector("[data-agenda]")'), 'a folha da semana não abriu');
  await js('document.querySelectorAll("[data-agenda] [name=diasTreino]").forEach((c)=>{if(!c.checked)c.click()});document.querySelector("#horaTreino").value="19:30";document.querySelector("[data-agenda]").requestSubmit()');
  assert.ok(await ver('Semana guardada.'));
  assert.deepEqual(await prato('[e.perfil.diasTreino.length,e.perfil.horaTreino,e.perfil.treinosSemana]'), [7, '19:30', 7]);
  assert.ok(await ate('document.querySelectorAll(".agenda li").length===7 && document.querySelector("#t-semana").closest("section").innerText.includes("às 19h30")'), 'a semana não mostrou o treino');
  assert.equal(await js('document.querySelectorAll(".agenda [data-situacao=livre]").length'), 0);
  await js('[...document.querySelectorAll(".toast-acao")].at(-1).click()');
  assert.ok(await ate('!JSON.parse(localStorage.getItem("prato.dados.v1")).perfil.diasTreino.length'), 'desfazer não devolveu a semana');
  passo('sua semana: dias e horário valem no Prato, com desfazer');

  await clicar('.lado-tatame .atalho');
  assert.ok(await ate('location.hash==="#/tecnica/S04" && location.pathname==="/" && document.querySelector("#conteudo h2")'), 'o foco não abriu a ficha no Tatame');
  await js('history.back()');
  assert.ok(await ate('location.pathname==="/jornada/" && document.querySelector(".tranca")'), 'voltar do Tatame não trouxe a Jornada');
  await clicar('.abas a[href="/#/hoje"]');
  assert.ok(await ate('location.pathname==="/" && document.querySelector("#conteudo h2")'));
  await js(`(async()=>{const E=await import('/js/nucleo/estado.js'),D=await import('/js/nucleo/datas.js');E.salvarTreino({data:D.hoje(),tipos:['aula'],duracaoMin:'90',intensidade:'media',dor:'nao',tecnicaIds:[]});})()`);
  await js('history.back()');
  assert.ok(await ate('location.pathname==="/jornada/" && document.querySelector(".lado-tatame")?.innerText.includes("2h45 de treino")'), 'o treino feito no Tatame não apareceu ao voltar');
  passo('o foco abre a ficha no Tatame, e o que muda lá aparece ao voltar');

  await js('document.querySelectorAll(".tranca button")[2].click()');
  assert.ok(await ate('!document.querySelector("#comi") && document.querySelector(".palco-topo button")'), 'dia passado não abriu');
  await clicar('.palco-topo button');
  assert.ok(await ate('document.querySelector("#comi")'));
  for (const [largura, h] of [[390, 'hoje'], [320, 'hoje'], [320, 'evolucao'], [820, 'hoje'], [320, 'semana'], [390, 'semana'], [320, 'relatorio'], [390, 'relatorio'], [320, 'ese'], [390, 'ano'], [320, 'exame'], [320, 'copia'], [820, 'evolucao'], [390, 'evolucao']]) {
    await enviar('Emulation.setDeviceMetricsOverride', { width: largura, height: 700, deviceScaleFactor: 1, mobile: true });
    await js(`location.hash='#/${h}'`);
    assert.ok(await ate(`document.title.startsWith('${{ hoje: 'Hoje', evolucao: 'Evolução', semana: 'Semana fechada', relatorio: 'Relatório do mês', ese: 'E se?', ano: 'Seu ano', exame: 'Semana do exame', copia: 'Cópia de segurança' }[h]}')`));
    await new Promise((r) => { setTimeout(r, 150); });
    if(h==='evolucao' && largura===320) {
      await js('document.querySelector(".mes-civil").closest("details").open=true');
      await clicar('.mes-civil input');
      assert.ok(await ate('document.querySelector(".mes-civil input").checked && !document.body.innerText.includes("São os últimos 28 dias")'));
    }
    const r = await js(`({largo:document.documentElement.scrollWidth>visualViewport.width+1,sem:[...document.querySelectorAll('button,a,input')].filter(e=>e.offsetParent&&!(e.textContent.trim()||e.getAttribute('aria-label')||e.labels?.[0]?.textContent.trim())).length,pequenos:[...document.querySelectorAll('button,nav a,.botao,input')].filter(e=>e.offsetParent&&(e.labels?.[0]??e).getBoundingClientRect().height<43).map(e=>e.className),lixo:/undefined|NaN|\\[object/.test(document.body.innerText)})`);
    assert.deepEqual(r, { largo: false, sem: 0, pequenos: [], lixo: false }, `${h} em ${largura}`);
  }
  await clicar('.historico summary');
  assert.ok(await ate('document.querySelector(".historico li")'));
  await clicar('.historico summary');
  assert.equal(await js('document.querySelectorAll(".faixa svg").length'), 5 - await js('document.querySelectorAll(".faixa > .apoio").length'));
  for(const [i,quantidade] of [[2,8],[3,7],[1,5]]){
    await clicar('[aria-label="Gráficos"] button:nth-child('+i+')');
    assert.ok(await ate('document.querySelectorAll(".faixa").length==='+quantidade));
    if(i===2) assert.ok(await js('["kcal","alvo","gasto"].every(k=>document.querySelector("[data-faixa="+k+"] svg"))'));
    if(i===3) assert.ok(await js('!!document.querySelector("[data-faixa=tendencia] svg")'));
  }
  await js(`(async()=>{
    const blob=await new Promise(ok=>document.createElement('canvas').toBlob(ok));
    await new Promise((ok,erro)=>{
      const p=indexedDB.open('prato-fotos',1);
      p.onupgradeneeded=()=>p.result.createObjectStore('fotos',{keyPath:'id'}).createIndex('data','data');
      p.onerror=erro;
      p.onsuccess=()=>{
        const t=p.result.transaction('fotos','readwrite');
        for(const data of ['2026-01-01','2026-02-01']) t.objectStore('fotos').put({data,id:data+'.frente',pose:'frente',blob});
        t.oncomplete=()=>{p.result.close();ok()};t.onerror=erro;
      };
    });
  })()`);
  await clicar('[data-album] summary');
  assert.ok(await ate('document.querySelectorAll(".par img").length===2 && [...document.querySelectorAll(".par img")].every(i=>i.naturalWidth>0)'));
  await clicar('[data-album] summary');
  assert.ok(await ate('!document.querySelector(".par img")'));
  await clicar('.passo-semana button');
  assert.ok(await ver('Semana de '));
  assert.equal(await js('window.__furou'), undefined, 'texto virou código');
  passo('telas: sem código injetado, sem estouro, tudo com nome e tamanho de dedo');

  // Os dois apps na nuvem ao mesmo tempo: cada um envia o seu documento, e o treino daqui chega ao do Tatame.
  await js(`localStorage.setItem('tatame.nuvem.teste','1');localStorage.setItem('tatame.nuvem.teste.logado','1');localStorage.setItem('prato.nuvem.teste','1');localStorage.removeItem('tatame.nuvem.teste.dados');localStorage.removeItem('prato.nuvem.teste.dados')`);
  await js("location.hash='#/hoje'"); await enviar('Page.reload');
  assert.ok(await ate('document.querySelector("[data-treino]")') && await ate('localStorage.getItem("tatame.nuvem.teste.dados") && localStorage.getItem("prato.nuvem.teste.dados")'), 'um dos dois não subiu');
  const antes = await tatame('e.treinos.length');
  await clicar("[data-treino]"); await ate('document.querySelector("[data-form-treino]")');
  await js('document.querySelector("[data-form-treino]").requestSubmit()');
  assert.ok(await ate(`JSON.parse(localStorage.getItem("tatame.nuvem.teste.dados")).treinos.length===${antes + 1}`), 'o treino não chegou à nuvem do Tatame');
  assert.ok(await js('!("treinos" in JSON.parse(localStorage.getItem("prato.nuvem.teste.dados")))'));
  await clicar('[data-conta]'); assert.ok(await ver('Aluno de teste')); await clicar('[data-fechar]');
  await js("location.hash='#/evolucao'");
  passo('nuvem: cada app envia o seu documento, com uma conta só');

  assert.ok(await ate('navigator.serviceWorker.controller'), 'service worker não assumiu');
  const erros = (await js('window.__erros')).filter((e) => !/dynamically imported|gstatic|Failed to fetch/.test(e));
  assert.deepEqual(erros, []);
  await n.derrubar();
  await enviar('Page.reload');
  assert.ok(await ate('document.querySelectorAll(".faixa").length===5'), 'não abriu sem internet');
  passo('abre com os dados sem internet e sem erro no console');
  console.log('\nJornada: tudo certo.');
} finally { await n.fechar(); }
