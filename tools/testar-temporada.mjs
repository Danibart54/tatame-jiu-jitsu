import assert from 'node:assert/strict';
import { abrirNavegador } from './navegador.mjs';
const n = await abrirNavegador({ largura: 320, altura: 740, cabecalhos: true }),
  { js, ate, enviar } = n;
const esperar = async (x) => assert.ok(await ate(x), x);
const navegar = async (rota, trecho) => {
  await enviar('Page.navigate', { url: n.origem + rota });
  await esperar('document.body.innerText.includes(' + JSON.stringify(trecho) + ')');
};
const abrir = async (t) =>
  js(
    '[...document.querySelectorAll("summary")].find(e=>e.textContent.includes(' +
      JSON.stringify(t) +
      ')).click()',
  );
const clicar = async (t) =>
  js(
    '[...document.querySelectorAll("button")].find(e=>e.textContent.trim()===' + JSON.stringify(t) + ').click()',
  );
const largura = async () => assert.ok(await js('document.documentElement.scrollWidth<=visualViewport.width+1'));
try {
  await navegar('/jornada/#/evolucao', 'Dados do relógio');
  await esperar('document.querySelector("[data-cruzar]") && !document.querySelector("[data-rotina]")');
  await js('document.querySelector("[data-cruzar]").click()');
  await esperar('document.querySelector("[data-rotina]")');
  await largura();
  await js('document.querySelector("[data-cruzar]").click()');
  await esperar('!document.querySelector("[data-rotina]")');
  await abrir('Minha temporada');
  await esperar('document.body.innerText.includes("Ritmo e precisão")');
  await abrir('Dados do relógio');
  const importar = async (name, content) =>
    js(
      `(()=>{const f=new DataTransfer(),el=document.querySelector('input[accept=".csv,.tcx"]');f.items.add(new File([${JSON.stringify(content)}],${JSON.stringify(name)}));el.files=f.files;el.dispatchEvent(new Event('change',{bubbles:true}))})()`,
    );
  await importar(
    'atividade.tcx',
    '<TrainingCenterDatabase><Activities><Activity><Lap StartTime="2024-01-10T12:00:00Z"><TotalTimeSeconds>3000</TotalTimeSeconds><AverageHeartRateBpm><Value>125</Value></AverageHeartRateBpm></Lap></Activity></Activities></TrainingCenterDatabase>',
  );
  await esperar('document.body.innerText.includes("125 bpm")');
  await largura();
  assert.ok(
    await js(
      'document.querySelector(".caderno input[type=checkbox]").closest("details").querySelector("button").disabled',
    ),
  );
  await js('document.querySelector(".caderno input[type=checkbox]").click()');
  await clicar('Importar medições');
  await esperar('document.body.innerText.includes("Importação concluída")');
  await importar('teste.csv', 'data,passos,sono_min,bpm_medio,atividade_min\n2024-01-10,2310,425,,');
  await esperar('document.body.innerText.includes("2310 passos")');
  await js('document.querySelector(".caderno input[type=checkbox]").click()');
  await clicar('Importar medições');
  await esperar('document.body.innerText.includes("2310 passos · sono 425 min · 125 bpm")');
  await js('window.confirm=()=>true');
  await clicar('Apagar dados do relógio');
  await esperar('document.body.innerText.includes("Medições apagadas")');
  assert.equal(await js('Object.keys(localStorage).some(k=>k.startsWith("prato.relogio."))'), false);
  console.log('Relógio · consentimento, TCX, CSV, atualização e remoção');
  await navegar('/prato/#/hoje', 'Restaurante por quilo');
  for (const t of ['Restaurante por quilo', 'Rotina de suplementos', 'Nutrientes e custo']) await abrir(t);
  await esperar('document.body.innerText.includes("Preço de 25 g")');
  const preencher = (s, v) =>
    js(
      `(()=>{const el=document.querySelector('${s}');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(el,"${v}"); el.dispatchEvent(new Event("input",{bubbles:true}))})()`,
    );
  await preencher('.caderno:has(input[type=search]) input[type=number]', '50');
  await preencher('.caderno input[type=search]', 'Arroz branco cozido');
  await esperar('document.querySelector(".caderno:has(input[type=search]) button")');
  await js('document.querySelector(".caderno:has(input[type=search]) button").click()');
  await esperar('document.body.innerText.includes("R$ 5.00")');
  await clicar('Registrar prato');
  await esperar('document.body.innerText.includes("Desfazer último prato")');
  await clicar('Desfazer último prato');
  await esperar('!document.body.innerText.includes("Desfazer último prato")');
  await largura();
  console.log('Prato · painéis abertos a 320 px');
  await navegar('/#/jogar', 'Treino de arbitragem');
  await abrir('Treino de arbitragem');
  await clicar('Montada');
  await esperar('document.body.innerText.includes("Azul · 4 pontos")');
  await clicar('Fim do tempo');
  await esperar('document.body.innerText.includes("Vitória · Azul")');
  await largura();
  console.log('Tatame · placar e resultado');
  await navegar('/#/conserta', 'Biblioteca de erros');
  await abrir('Biblioteca de erros');
  await esperar('document.querySelectorAll("figure canvas").length>=2');
  await esperar(
    '[...document.querySelectorAll("figure canvas")].every(c=>c.width>0&&c.height>0&&c.getContext("2d").getImageData(0,0,c.width,c.height).data.some(n=>n))',
  );
  assert.equal(
    await js('new Set([...document.querySelectorAll("figure canvas")].map(c=>c.toDataURL())).size'),
    2,
  );
  await largura();
  console.log('Biblioteca · erro e correção renderizados');
  await abrir('Comparar em 3D');
  await esperar('document.querySelectorAll("[data-comparacao] canvas").length===2');
  await js(
    `(()=>{const el=document.querySelector('[data-comparacao]').closest('details').querySelector('select');el.value='D01';el.dispatchEvent(new Event('change',{bubbles:true}))})()`,
  );
  await esperar('document.querySelectorAll("[data-comparacao=D01] canvas").length===2');
  await js(
    `(()=>{const el=document.querySelector('[data-comparacao]').closest('details').querySelectorAll('select')[1];el.value='3';el.dispatchEvent(new Event('change',{bubbles:true}))})()`,
  );
  await esperar('document.querySelectorAll("[data-comparacao=D01] canvas").length===2');
  await largura();
  await esperar('Array.from(document.querySelectorAll("[data-comparacao] canvas")).every(c=>c.width>0 && c.width!==300)');
  await js(`(() => {
    window.antesDoGiro = Array.from(document.querySelectorAll('[data-comparacao] canvas'), c=>c.toDataURL());
    document.querySelector('[data-comparacao] .boneco3d-palco').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));
  })()`);
  await esperar('Array.from(document.querySelectorAll("[data-comparacao] canvas")).every((c,i)=>c.toDataURL()!==window.antesDoGiro[i])');
  await js('document.querySelector("[data-vista=erro]").click()');
  await esperar('document.querySelectorAll("[data-comparacao] canvas").length===1');
  await js('window.telaUnica=document.querySelector("[data-comparacao] canvas");document.querySelector("[data-vista=certo]").click()');
  await esperar('document.querySelector("[data-comparacao] figcaption").textContent==="Correção"');
  assert.ok(await js('window.telaUnica===document.querySelector("[data-comparacao] canvas")'));
  await js('document.querySelector("[data-vista=duplo]").click()');
  await esperar('document.querySelectorAll("[data-comparacao] canvas").length===2');
  await largura();
  console.log('Exame · giro sincronizado, quadro único e comparação lado a lado');
  await navegar('/#/progresso', 'Passaporte técnico');
  await abrir('Passaporte técnico');
  await preencher('form input[name=nome]', 'Faixa azul');
  await clicar('Adicionar marco');
  await esperar('document.body.innerText.includes("Graduação · Faixa azul")');
  await js(
    'document.querySelector("form input[name=nome]").closest("details").querySelector("p button").click()',
  );
  await esperar('!document.body.innerText.includes("Graduação · Faixa azul")');
  await largura();
  console.log('Passaporte · gravação e remoção');
  await js(`localStorage.setItem("prato.nuvem.teste","1");
  localStorage.setItem("prato.conta","teste");localStorage.setItem("prato.donoLegado","teste");
  localStorage.setItem("prato.relogio.v1", JSON.stringify({"2024-05-10":{data:"2024-05-10",passos:8321}}));
  localStorage.setItem("prato.esforco.v1", JSON.stringify({treino123:6}))`);
  await navegar('/jornada/?sync126#/evolucao', 'Incluir registros locais no diário');
  await clicar('Incluir registros locais no diário');
  const remoto = 'localStorage.getItem("prato.nuvem.teste.dados")';
  await esperar(remoto + '?.includes("treino123")');
  assert.equal(await js(remoto + '.includes("8321")'), false);
  await abrir('Dados do relógio');
  await esperar('document.body.innerText.includes("Sincronizar dados do relógio")');
  await js('window.confirm=()=>true');
  await clicar('Sincronizar dados do relógio');
  await esperar(remoto + '?.includes("8321")');
  await clicar('Apagar dados do relógio');
  await esperar('!' + remoto + '.includes("8321")');
  console.log('Conta simulada · migração, permissão do relógio e exclusão sincronizada');
} finally {
  await n.fechar();
}
