// Usa dados em memória, em perfil descartável e sem serviços externos.
import assert from 'node:assert/strict';
import { abrirNavegador } from './navegador.mjs';
for (const largura of [360,1280]) {
  const {origem,enviar,js,ate,fechar} = await abrirNavegador({largura});
  const conferir = async cond => assert.ok(await ate(cond),cond);
  const clicar = async sel => {
    const alvo = 'document.querySelector('+JSON.stringify(sel)+')';
    await conferir(alvo);
    await js(alvo+'.click()');
  };
  try {
    await enviar('Page.navigate',{url:origem+'/#/estudar'});
    await clicar('.galeria-exame summary');
    for (const i of [0,1,2,4,3]) {
      await js(`{const s=document.querySelector('.galeria-exame select');s.value='${i}';s.dispatchEvent(new Event('change',{bubbles:true}))}`);
      await conferir('document.querySelectorAll(".grade-exame button").length===10');
      await js('document.querySelector(".grade-exame button").scrollIntoView({block:"center"})');
      await conferir('document.querySelector(".grade-exame canvas")');
      assert.ok(await js('document.documentElement.scrollWidth<=innerWidth+1'));
    }
    await clicar('.grade-exame [data-ampliar=Q05]');
    await clicar('#folha [data-angulo=frente]');
    await clicar('#folha [data-relacionada=Q13]');
    await conferir('document.querySelector("#folha a")?.hash==="#/tecnica/Q13#movimento"');
    await clicar('#folha [data-fechar]');
    await js(`{const b=document.querySelector('#busca-bib');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(b,'C06');b.dispatchEvent(new Event('input',{bubbles:true}))}`);
    await clicar('[data-bib] [data-ampliar=C06]');
    await clicar('#folha [data-relacionada=S21]');
    await clicar('#folha a');
    await conferir('document.querySelector("#movimento [data-papel=S21]")');
    await js("location.hash='#/jogar'");
    await clicar('[data-exame3d] button');
    for (let i=0;i<5;i++){
      await conferir('document.querySelector("[data-cena] canvas")');
      await clicar('[data-exame3d] .largo');
      await clicar('[data-resposta] button');
    }
    await conferir('document.querySelector("[data-exame3d] h3").textContent.includes("de 5")');
    await js(`(async()=>{
      const E=await import('./js/nucleo/estado.js'), {hoje}=await import('./js/nucleo/datas.js');
      E.obter().treinos.push({ data:hoje(), placar:{sofri:[{resultado:'finalizacao',tecnicaId:'G05'}]} });
      location.hash='#/estudar#defesas';
    })()`);
    await clicar('#defesas a[href$="S17#movimento"]');
    const detalheVisivel = `(() => {
      const c=document.querySelector('.mov-detalhe canvas');
      return c && c.style.visibility!=='hidden' &&
        c.getContext('2d').getImageData(c.width/2,c.height/2,1,1).data[3]>0;
    })()`;
    await conferir(detalheVisivel);
    await clicar('[data-seguir]');
    await clicar('[data-comparar-mov]');
    await conferir('document.querySelector("[data-erro-lado] canvas")');
    await js(`document.querySelector('[data-velocidade]').value='1.5';
      const fim=document.querySelector('[data-ate]');fim.value='1';fim.onchange()`);
    await clicar('[data-repetir]');
    await clicar('[data-tocar]');
    await conferir('Number(document.querySelector("#movimento input").value)>.5');
    await conferir('Number(document.querySelector("#movimento input").value)<.3');
    assert.ok(await js('document.documentElement.scrollWidth<=innerWidth+1'));
    await clicar('[data-modo=erro]');
    assert.ok(await js('document.querySelector("[data-erro-lado]").hidden'));
    await conferir(detalheVisivel);
    await js("location.hash='#/estudar#defesas'");
    await clicar('[data-defesa=S17]');
    await conferir("location.hash==='#/analise' && document.querySelector('#conteudo').innerText.includes('triângulo')");
    console.log(largura+' px · simulado, defesa, replay e quiz OK');
  } finally { await fechar(); }
}
