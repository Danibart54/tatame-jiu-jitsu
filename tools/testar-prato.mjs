// Abre o Prato no navegador e usa como uma pessoa: perfil, conversa, plano, medida, ataque por texto, dois aparelhos e sem internet.
// Uso: node tools/testar-prato.mjs
import assert from 'node:assert/strict';
import { abrirNavegador } from './navegador.mjs';

const n = await abrirNavegador({ cabecalhos: true }), { js, ate, enviar } = n, URL0 = `${n.origem}/prato/`;
const ir = async (h, espera) => { await js(`location.hash='${h}'`); assert.ok(await ate(espera), `${h} não abriu`); };
const passo = (t) => console.log(`  ✓ ${t}`);
// O React guarda o valor do campo: escrever por ele exige o mesmo caminho que o teclado usa.
const escrever = (sel, v) => js(`(()=>{const e=document.querySelector('${sel}');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(v)});e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
/** Mexe no que está guardado e abre de novo, como faria outro aparelho ou um backup. `f` recebe (estado, hoje, extra). */
const mexer = async (f, extra, destino) => { await js(`(()=>{const d=new Date(),h=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-'),e=JSON.parse(localStorage.getItem('prato.dados.v1'));(${f})(e,h,${JSON.stringify(extra ?? null)});localStorage.setItem('prato.dados.v1',JSON.stringify(e));})()`); await enviar('Page.navigate', { url: `${URL0}?${Math.random()}#/${destino}` }); assert.ok(await ate('document.querySelector(".titulo-tela")'), 'não reabriu'); };
const falar = async (t) => { await escrever('#falar', t); await js('document.querySelector(".chat-pe form").requestSubmit()'); await new Promise((r) => { setTimeout(r, 60); }); };
try {
  await enviar('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__erros=[];addEventListener("error",e=>__erros.push(e.message));addEventListener("unhandledrejection",e=>__erros.push(String(e.reason?.message??e.reason)));addEventListener("securitypolicyviolation",e=>__erros.push("política: "+e.violatedDirective+" "+e.blockedURI));' });
  await enviar('Page.navigate', { url: URL0 });
  assert.ok(await ate('document.querySelector(".titulo-tela")'), 'não abriu');
  await ir('#/plano', 'document.body.innerText.includes("Falta o seu perfil")');
  passo('usuário novo vê o que falta');

  await ir('#/perfil', 'document.querySelector("[data-perfil]")');
  await js('document.querySelector("[name=sexo][value=h]").checked=true;document.querySelector("[name=objetivo][value=perder]").checked=true');
  for (const [k, v] of [['nascimento', '1995-05-10'], ['altura', '1,78'], ['peso', '85'], ['metaPeso', '78'], ['cintura', '92'], ['pescoco', '39']]) await escrever(`#${k}`, v);
  await js('document.querySelector("[data-perfil]").requestSubmit()');
  assert.ok(await ate('location.hash==="#/plano" && document.querySelector(".tabela-metas")'), 'o plano não apareceu');
  assert.ok(await js('document.querySelectorAll(".refeicao").length===4'));
  assert.ok(await js('document.body.textContent.includes("massa magra de") && document.querySelector(".rotulo").textContent==="Perder gordura"'), 'a conta não usou a massa magra');
  await js('document.querySelector(".conta-aberta summary").click()');
  assert.ok(await js('/Treino: \\d+ por semana/.test(document.querySelector(".soma").innerText) && !/treinos? .*por dia/.test(document.querySelector(".soma").innerText)'), 'treino da semana não pode parecer treino por dia');
  await js('document.querySelector("[data-previsao] summary").click(); document.querySelector("[data-previsao] button").click()');
  assert.ok(await ate('document.querySelector("[data-previsao]").innerText.includes("Simulação com as metas padrão")'));
  await js('document.querySelector("[data-previsao] button").click()');
  assert.ok(await js('document.querySelector(".auditoria-tabela summary").textContent.includes("alimentos")'));
  passo('perfil vira plano com quatro refeições');
  await ir('#/hoje','document.querySelector("[data-mais=cafe]")');
  const clicarTexto = async (sel,t) => {
    const el = `[...document.querySelectorAll('${sel}')].find(b=>b.textContent.includes(${JSON.stringify(t)}))`;
    assert.ok(await ate(el), t);
    await js(el+'.click()');
  };
  await js('document.querySelector("[data-mais=cafe]").click()');
  await clicarTexto('button','Nova receita');
  assert.ok(await ate('document.querySelector("#receita-nome")'));
  await escrever('#receita-nome','Arroz da casa');
  await escrever('#ingrediente','Arroz branco cozido');
  await clicarTexto('.item','Arroz branco cozido');
  await escrever('#rendimento','100');
  await escrever('#porcoes','2');
  await clicarTexto('button','Salvar receita');
  assert.ok(await ate('document.querySelector("#qt") && document.body.innerText.includes("64 kcal")'));
  await js('document.querySelector("#qt").form.requestSubmit()');
  assert.ok(await ate('document.querySelector("[data-resto]")?.innerText.includes("Seguindo o que falta") && document.querySelector("[data-prevista=almoco]") && !document.querySelector("[data-prevista=cafe]") && document.body.innerText.includes("Arroz da casa")'));
  await js('document.querySelector("[data-mais=almoco]").click()');
  assert.ok(await ate('document.querySelector("#bq")'));
  await escrever('#bq','Arroz branco cozido');
  await clicarTexto('.item','Arroz branco cozido');
  assert.ok(await ate('document.querySelector("#qt")'));
  await js('document.querySelector("#qt").form.requestSubmit()');
  await clicarTexto('[data-editar]','Arroz branco cozido');
  await clicarTexto('summary','Trocar por calorias equivalentes');
  await clicarTexto('form .item','Batata cozida');
  assert.ok(await ate('document.body.innerText.includes("Batata cozida") && !document.querySelector("#qt")'));
  passo('receita por rendimento, saldo das próximas refeições e troca no diário');
  await ir('#/perfil','document.querySelector("[data-perfil]")');
  await clicarTexto('summary','Seus alimentos');
  await clicarTexto('.item','Arroz da casa');
  assert.ok(await ate('document.querySelector("#rendimento")?.value==="100"'));
  await escrever('#rendimento','200');
  await clicarTexto('button','Salvar receita');
  assert.ok(await ate('!document.querySelector("#rendimento")'));
  await ir('#/hoje','document.querySelector("[data-mais=cafe]")');
  assert.ok(await ate('document.body.innerText.includes("Conferir registros")'));
  assert.ok(await js(`(()=>{const e=JSON.parse(localStorage.getItem('prato.dados.v1'));return Object.values(e.comidas).some(i=>i.nome==='Arroz da casa'&&i.kcal===64&&i.gramas===50)&&Object.values(e.alimentos).some(i=>i.nome==='Arroz da casa'&&i.preparo.rendimento===200)})()`));
  passo('editar o rendimento preserva a porção já registrada');
  await ir('#/plano','document.querySelector("[data-comi=almoco]")');

  await js('document.querySelector("[data-comi=almoco]").click()');
  await ir('#/conversa', 'document.querySelector("#falar")');
  await falar('jantei 150g de arroz e 1 filé de frango');
  assert.ok(await ate('document.querySelector(".nao-achei .chip") && document.querySelectorAll(".fala [data-editar]").length===1'));
  await js('[...document.querySelectorAll(".nao-achei .chip")].find(b=>b.textContent==="Peito de frango grelhado").click()');
  assert.ok(await ate('document.querySelectorAll(".fala [data-editar]").length===2'));
  await falar('<img src=x onerror=window.__furou=1> com arroz');
  await falar('peso 84,5');
  await falar('bebi 500ml de água');
  assert.ok(await ate('document.body.innerText.includes("Peso de 84,5 kg guardado")'));
  await ir('#/hoje', 'document.querySelector(".resumo-dia")');
  assert.ok(await js('document.querySelector(".agua").innerText.includes("0,5")'));
  passo('conversa anota comida, peso e água, e o diário mostra');

  // Cardio: pela conversa, com meta, e a comida do dia acompanha sem furar o corte.
  const meta = () => js('+document.querySelector(".tipo-dia .apoio").innerText.match(/de ([\\d.]+) kcal/)[1].replace(".","")'), antes = await meta();
  await js('document.querySelector("[data-meta-cardio=\\"90\\"]").click()');
  assert.ok(await ate('JSON.parse(localStorage.getItem("prato.dados.v1")).perfil.metaCardio===90'), 'a meta não foi guardada');
  await ir('#/conversa', 'document.querySelector("#falar")');
  await falar('corri 30 min');
  assert.ok(await ate('document.querySelector("[data-mudar-cardio]") && document.body.innerText.includes("Corrida, 30 min")'), 'a corrida não entrou');
  await ir('#/hoje', 'document.querySelector("[data-cardio]")');
  assert.ok(await js('document.querySelector(".cardio").innerText.includes("60 de 90 min")'), 'minuto forte deveria valer dois');
  assert.ok(await meta() >= antes, 'cardio nunca diminui a comida');
  await js('document.querySelector("[data-cardio]").click()');
  assert.ok(await ate('document.querySelector("[data-apagar-cardio]")'));
  await js('document.querySelector("[data-apagar-cardio]").click()');
  assert.ok(await ate('!document.querySelector("[data-cardio]")'), 'o cardio não foi apagado');
  assert.equal(await meta(), antes, 'apagar o cardio devolve a meta de antes');
  passo('cardio com meta: entra pela conversa, vale em dobro e muda a comida só naquele dia');

  // A semana de treino: marcar dias e horário em Hoje, e o plano, o cardápio e as refeições em volta da aula acompanharem.
  await ir('#/hoje', 'document.querySelector("[data-agenda-abrir]")');
  await js('document.querySelector("[data-agenda-abrir]").click()');
  assert.ok(await ate('document.querySelector("[data-agenda]")'), 'a folha da semana não abriu');
  await js('document.querySelectorAll("[data-agenda] [name=diasTreino]").forEach((c)=>c.click())');
  assert.equal(await js('document.querySelector("[data-agenda] [name=treinosSemana]").value'), '7', 'o número acompanha os dias');
  await js('document.querySelector("#horaTreino").value="19:00";document.querySelector("[data-agenda]").requestSubmit()');
  assert.ok(await ate('document.querySelector("[data-treino-hora]")?.innerText.includes("Treino às 19h, com lanche da tarde antes e jantar depois")'), 'Hoje não mostrou o treino');
  await ir('#/plano', 'document.querySelector(".semana-treino")');
  assert.ok(await js('document.querySelector(".semana-treino").innerText.includes("às 19h") && document.querySelectorAll(".em-volta").length===2'));
  // A lista de compras lembra o que já foi para o carrinho, mesmo fechando.
  await js('document.querySelector("[data-compras]").click()');
  assert.ok(await ate('document.querySelector(".compras input")'));
  await js('document.querySelector(".orcamento summary").click()');
  await escrever('.orcamento input','12,50');
  assert.ok(await ate('document.querySelector(".orcamento [role=status]").innerText.includes("30 dias")'));
  await js('document.querySelectorAll(".compras input")[0].click()');
  assert.ok(await ate('/^1 de/.test(document.querySelector("[data-carrinho]").innerText)'), 'não marcou');
  await enviar('Page.reload');
  assert.ok(await ate('document.querySelector("[data-compras]")'));
  await js('document.querySelector("[data-compras]").click()');
  assert.ok(await ate('document.querySelector(".compras input")?.checked && /^1 de/.test(document.querySelector("[data-carrinho]").innerText)'), 'a lista esqueceu o que estava marcado');
  await js('document.querySelector("[data-limpar-lista]").click()');
  assert.ok(await ate('!document.querySelector(".compras input:checked")'));
  passo('dias e horário de treino valem em Hoje e no Plano, e a lista de compras não esquece');

  // Refeição inteira: trocar o café por outra ideia e ver o nome e o preparo mudarem.
  await ir('#/plano/seg', 'document.querySelector("[data-trocar-refeicao=cafe]")');
  await js('document.querySelector("[data-trocar-refeicao=cafe]").click()');
  assert.ok(await ate('document.querySelector("[data-modelo=tapioca]")'), 'a lista de refeições não abriu');
  await js('document.querySelector("[data-modelo=tapioca]").click()');
  assert.ok(await ate('/Tapioca com/.test(document.querySelector("details.refeicao summary").innerText)'), 'a refeição não trocou');
  await js('[...document.querySelectorAll("button")].find((b) => /Desfazer todas/.test(b.innerText)).click()');
  assert.ok(await ate('!/Tapioca com/.test(document.querySelector("details.refeicao summary").innerText)'));
  passo('o cardápio é de refeições inteiras e dá para trocar a refeição toda');

  // A receita que a pessoa criou lá em cima vira uma refeição do cardápio.
  await js('document.querySelector("[data-trocar-refeicao=cafe]").click()');
  assert.ok(await ate('document.querySelector("[data-modelo^=\\"m:\\"]")'), 'a receita da pessoa não apareceu na troca');
  await js('document.querySelector("[data-modelo^=\\"m:\\"]").click()');
  assert.ok(await ate('/Arroz da casa/.test(document.querySelector("details.refeicao summary").innerText)'), 'a receita não entrou no cardápio');
  await js('document.querySelector("[data-compras]").click()');
  assert.ok(await ate('document.querySelector(".compras") && !document.querySelector(".compras").closest(".folha, dialog, #folha").innerText.includes("Arroz da casa")'), 'a lista deveria abrir a receita em ingredientes');
  await ir('#/plano/seg', 'document.querySelector("[data-trocar-refeicao=cafe]")');
  await js('[...document.querySelectorAll("button")].find((b) => /Desfazer todas/.test(b.innerText)).click()');
  passo('a receita da pessoa entra no cardápio e vira ingrediente na lista de compras');

  // Cozinha: panelas da semana, ideia com o que tem em casa, pedido em restaurante e repetir a refeição de antes.
  const fecharFolha = async () => { await js('document.querySelector("dialog[open] .folha-topo button")?.click()'); assert.ok(await ate('!document.querySelector("dialog[open]")')); };
  await js('document.querySelector("[data-preparo]").click()');
  assert.ok(await ate('document.querySelectorAll("[data-panelas] li").length>3'), 'o dia de cozinhar não abriu');
  const passos = () => js('document.querySelectorAll("[data-passo]").length'), eram = await passos();
  if (await js('!!document.querySelector("[data-juntar] button")')) {
    await js('document.querySelector("[data-juntar] button").click()');
    assert.ok(await ate(`document.querySelectorAll("[data-passo]").length<${eram} && !document.querySelector("[data-juntar]")`), 'juntar deveria poupar panelas');
  }
  await js('document.querySelector("[data-comecar]").click()');
  assert.ok(await ate('/perto das/.test(document.querySelector("[data-fogao]").innerText)'));
  await js('document.querySelector("[data-passo] input").click()');
  assert.ok(await ate('document.querySelectorAll("[data-feito]").length===1'));
  await fecharFolha();
  await js('document.querySelector("[data-preparo]").click()');
  assert.ok(await ate('document.querySelectorAll("[data-feito]").length===1'), 'o que foi marcado no fogão deveria continuar');
  await js('document.querySelector("[data-recomecar]").click()');
  assert.ok(await ate('!document.querySelector("[data-feito]") && !!document.querySelector("[data-comecar]")'));
  await fecharFolha();
  await js('document.querySelector("[data-em-casa]").click()');
  assert.ok(await ate('document.querySelector("[data-tenho=t53]")'));
  await js('[...document.querySelectorAll("dialog[open] .segmento button")].find((b)=>b.textContent==="Café").click()');
  for (const id of ['t53', 'u41', 't461']) { await js(`document.querySelector("[data-tenho=${id}]").click()`); assert.ok(await ate(`document.querySelector("[data-tenho=${id}]").getAttribute("aria-pressed")==="true"`)); }
  assert.ok(await ate('document.querySelector("[data-ideia=pao-ovo]")'), 'pão com ovo deveria aparecer');
  const quantas = () => js('Object.values(JSON.parse(localStorage.getItem("prato.dados.v1")).comidas).filter((c)=>!c.excluido).length'), tinha = await quantas();
  await js('document.querySelector("[data-ideia=pao-ovo]").click()');
  assert.ok(await ate('document.querySelector("[data-comi-ideia]")'));
  await js('document.querySelector("[data-comi-ideia]").click()');
  assert.ok(await ate('!document.querySelector("dialog[open]")') && await quantas() > tinha, 'a ideia não entrou no diário');
  await js('document.querySelector("[data-fora]").click()');
  assert.ok(await ate('document.querySelector("[data-lugar=pizza]")'));
  await js('document.querySelector("[data-lugar=pizza]").click()');
  assert.ok(await ate('document.querySelectorAll("[data-pedido]").length>=3'));
  await js('document.querySelector("[data-pedido] button").click()');
  assert.ok(await ate('Object.values(JSON.parse(localStorage.getItem("prato.dados.v1")).comidas).some((c)=>c.origem==="fora"&&c.estimada)'), 'o pedido não entrou como estimado');
  await mexer((e, h) => { const d = new Date(h + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - 1); e.comidas.ontem = { data: d.toISOString().slice(0, 10), refeicao: 'jantar', nome: 'Sopa de ontem', gramas: 200, kcal: 177, p: 9, c: 20, g: 5, fibra: 2, alimentoId: '', origem: 'busca', editadoEm: '2020-01-01T00:00:00Z' }; }, null, 'hoje');
  assert.ok(await ate('document.querySelector("[data-mais=jantar]")'));
  await js('document.querySelector("[data-mais=jantar]").click()');
  assert.ok(await ate('/Igual a ontem/.test(document.querySelector("[data-igual]")?.innerText)'), 'não ofereceu repetir a refeição de ontem');
  await js('document.querySelector("[data-igual]").click()');
  assert.ok(await ate('Object.values(JSON.parse(localStorage.getItem("prato.dados.v1")).comidas).filter((c)=>c.nome==="Sopa de ontem").length===2'), 'não repetiu');
  await ir('#/plano/seg', 'document.querySelector("[data-rever]")');
  passo('cozinha: dia de cozinhar, o que tem em casa e comer fora');

  // Check-in: medir, pular as fotos e ver o resultado comparado com quinze dias antes.
  await mexer((e, h) => { const d = new Date(h + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - 15); const data = d.toISOString().slice(0, 10); e.medidas.antiga = { data, peso: 85.6, cintura: 94, pescoco: 39, editadoEm: '2020-01-01T00:00:00Z' }; }, null, 'checkin');
  assert.ok(await ate('document.querySelector("[data-checkin]")'), 'o check-in não abriu');
  for (const [k, v] of [['peso', '84,5'], ['cintura', '92'], ['pescoco', '39']]) await escrever(`#${k}`, v);
  await js('document.querySelector("[data-checkin]").requestSubmit()');
  assert.ok(await ate('document.querySelectorAll("[data-pose]").length===3'));
  await js('document.querySelector("[data-resultado]").click()');
  assert.ok(await ate('/Cintura/.test(document.querySelector("[data-resultado-final]")?.innerText) && !/NaN|undefined/.test(document.querySelector("[data-resultado-final]").innerText)'), 'o resultado não apareceu');
  passo('check-in: mede, pula as fotos e compara com a vez anterior');
  await ir('#/plano/seg', 'document.querySelector("[data-rever]")');

  // Rever o plano: marcar, aceitar uma mudança, desfazer e tirar uma comida.
  const pf = (k) => js(`JSON.parse(localStorage.getItem("prato.dados.v1")).perfil.${k}`);
  await ir('#/plano', 'document.querySelector("[data-rever]")');
  await js('document.querySelector("[data-rever]").click()');
  assert.ok(await ate('document.querySelector("[data-ponto=fome]")'));
  await js('document.querySelector("[data-ponto=fome]").click()');
  assert.ok(await ate('document.querySelector("[data-proposta=volume] button")'), 'a proposta não apareceu');
  await js('document.querySelector("[data-proposta=volume] button").click()');
  assert.ok(await ate('JSON.parse(localStorage.getItem("prato.dados.v1")).perfil.jeito.includes("volume")'));
  await js('[...document.querySelectorAll(".toast-acao")].at(-1).click()');
  assert.ok(await ate('!JSON.parse(localStorage.getItem("prato.dados.v1")).perfil.jeito.length'), 'desfazer não voltou');
  await js('document.querySelector("[data-tirar]").click()');
  assert.ok(await ate('document.querySelector("[data-devolver]")'), 'a comida não saiu do cardápio');
  await js('document.querySelector("[data-devolver]").click()');
  assert.ok(await ate('!document.querySelector("[data-devolver]")'));
  assert.equal(await pf('evitar.length'), 0);
  await js('document.querySelector("[data-guardar-revisao]").click()');
  assert.ok(await ate('document.body.innerText.includes("você marcou: fico com fome")'), 'a revisão não ficou guardada');
  passo('rever o plano: propõe, muda, desfaz, tira comida e guarda');

  // Texto malicioso em tudo que aceita texto.
  const mau = '"><img src=x onerror=window.__furou=1>';
  await mexer((e, h, m) => {
    const n = { kcal: 10, p: 1, c: 1, g: 1, fibra: 0, editadoEm: '2030' };
    e.alimentos.x1 = { ...n, nome: m, porcao: 30, codigo: m, fonte: m }; e.prontas.x2 = { nome: m, editadoEm: '2030', itens: [{ ...n, nome: m, gramas: 10, alimentoId: m }] };
    e.comidas.x3 = { ...n, nome: m, data: h, refeicao: 'ceia', gramas: 10, alimentoId: m, origem: m }; e.medidas.x4 = { data: h, peso: 84, gordura: 20, metodo: m, editadoEm: '2030' }; e.perfil.objetivo = 'perder'; e.comidas[m] = e.comidas.x3;
  }, mau, 'hoje');
  for (const h of ['hoje', 'conversa', 'plano', 'corpo', 'evolucao', 'perfil', 'fontes']) {
    await ir(`#/${h}`, `document.querySelector('.titulo-tela') && document.title.startsWith(${JSON.stringify({ hoje: 'Hoje', conversa: 'Conversa', plano: 'Plano', corpo: 'Corpo', evolucao: 'Evolução', perfil: 'Perfil', fontes: 'Fontes' }[h])})`);
    await new Promise((r) => { setTimeout(r, 120); });
    const r = await js(`({largo:document.documentElement.scrollWidth>visualViewport.width+1,sem:[...document.querySelectorAll('button,a,input,select')].filter(e=>e.offsetParent&&!(e.textContent.trim()||e.getAttribute('aria-label')||e.labels?.length)).map(e=>e.outerHTML.slice(0,90)),pequenos:[...document.querySelectorAll('main button,main .botao,nav a')].filter(e=>e.offsetParent&&!e.matches('.ligacao')&&e.getBoundingClientRect().height<40).map(e=>e.outerHTML.slice(0,90)),lixo:/undefined|NaN|\\[object/.test(document.body.innerText)})`);
    assert.deepEqual(r, { largo: false, sem: [], pequenos: [], lixo: false }, h);
  }
  assert.equal(await js('window.__furou'), undefined, 'texto virou código');
  passo('sete telas: sem código injetado, sem estouro, tudo com nome e tamanho de dedo');

  // Tela estreita com a semana cheia de treinos: foi onde a página alargou sem ninguém ver.
  await mexer((e) => { e.perfil.treinosSemana = 6; }, null, 'plano');
  for (const largura of [320, 360, 390]) {
    await enviar('Emulation.setDeviceMetricsOverride', { width: largura, height: 700, deviceScaleFactor: 1, mobile: true });
    for (const h of ['hoje', 'plano', 'corpo', 'evolucao', 'perfil']) { await js(`location.hash='#/${h}'`); await new Promise((r) => { setTimeout(r, 120); }); assert.ok(await js(`document.documentElement.scrollWidth<=${largura}`), `${h} passa de ${largura} px: ${await js('document.documentElement.scrollWidth')}`); }
  }
  passo('nenhuma tela passa da largura em 320, 360 e 390 px');

  // Dois aparelhos: o que o outro gravou chega, e o apagado daqui não volta.
  await mexer((e, h) => {
    const n = { data: h, refeicao: 'ceia', gramas: 1, kcal: 1, p: 0, c: 0, g: 0, fibra: 0, alimentoId: '', origem: '' }, la = JSON.parse(JSON.stringify(e));
    la.comidas.some = { ...n, nome: 'Some', editadoEm: '2026-01-01' }; la.comidas.outro = { ...n, nome: 'Do outro aparelho', kcal: 77, editadoEm: '2026-01-02' };
    e.comidas.some = { excluido: true, editadoEm: '2026-01-03' };
    localStorage.setItem('prato.nuvem.teste.dados', JSON.stringify(la)); localStorage.setItem('prato.nuvem.teste', '1');
  }, null, 'hoje');
  assert.ok(await ate('document.body.innerText.includes("Do outro aparelho")'), 'o registro do outro aparelho não chegou');
  assert.ok(await js('!document.querySelector("main").innerText.includes("Some")'), 'o apagado voltou');
  assert.ok(await ate('Object.values(JSON.parse(localStorage.getItem("prato.nuvem.teste.dados")).comidas).some(x=>x.excluido)'), 'a exclusão não subiu');
  passo('dois aparelhos se juntam sem ressuscitar o apagado');

  assert.ok(await ate('navigator.serviceWorker.controller'), 'service worker não assumiu');
  const erros = (await js('window.__erros')).filter((e) => !/dynamically imported|gstatic|Failed to fetch/.test(e));
  assert.deepEqual(erros, []);
  await n.derrubar();
  await enviar('Page.reload');
  assert.ok(await ate('document.querySelector(".resumo-dia")'), 'não abriu sem internet');
  passo('abre com os dados sem internet e sem erro no console');
  console.log('\nPrato: tudo certo.');
} finally { await n.fechar(); }
