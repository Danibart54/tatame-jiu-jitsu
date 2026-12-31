# ADR 011 – O app abre do que está instalado

Data: 25/12/2026 · Estado: em uso · Troca parte do ADR 004

## Problema

O service worker buscava tudo na rede e só usava a cópia guardada quando a rede **falhava**. Rede cortada funcionava. Rede **presa** (elevador, vestiário, Wi-Fi sem internet) não falha: ela não responde, e o app ficava esperando. O verificador reproduziu isso no Cena a cena: com os 18 blocos de bonecos guardados, a tela virava texto depois de 6 segundos.

Havia outro risco: com a rede lenta logo depois de uma publicação, parte dos arquivos podia vir da versão nova e parte da antiga.

## Decisão

1. **Cópia instalada primeiro.** Arquivo que está no cache da versão é entregue na hora. O que falta vem da rede e fica guardado.
2. **Versão inteira ou nada.** A nova se instala por trás, com todos os arquivos, e só então assume. Se um arquivo falhar, a antiga continua valendo.
3. **Entrar sem atrapalhar.** Quando a nova assume, a página recarrega na hora se o aluno ainda não tocou em nada; se já tocou, recarrega na próxima troca de tela.
4. **App aberto por dias.** Ao voltar para o app, ele pergunta se há versão nova.
5. **Dado que falta dá erro de dado.** Só página cai no `index.html`; antes, um JSON que faltava recebia HTML.
6. **Quem mexe no código vê na hora.** `tools/servidor.mjs` liga `DIRETO` no service worker e desliga a cópia.

## O que muda para quem usa

A mudança publicada aparece alguns segundos depois de abrir, e não mais no primeiro instante. Em troca, o app abre igual com ou sem internet.

## Como conferir

`node --test tools/testes/sw.test.mjs` (rede presa, rede cortada, versão herdada) e `node tools/medir-uso.mjs`, que derruba o servidor e abre o app do zero.

## Se der errado

Trocar `DIRETO` para `true` em `public/sw.js` e publicar: tudo volta a vir da rede, sem apagar dado de ninguém.

## Complemento de 28/12/2026: quem escuta a troca abre antes do app

O app só passava a escutar o `controllerchange` depois de montar a tela. Em celular lento, a versão nova podia terminar de se instalar antes disso: o aviso se perdia e a tela antiga seguia aberta, lendo arquivos da versão nova, até a próxima abertura. Isso apareceu em 2 de 11 rodadas do `medir-uso.mjs` e foi reproduzido com o processador oito vezes mais lento (troca aos 2254 ms, escuta aos 2374 ms).

- `public/js/nucleo/versao.js` cuida só disso, e o `index.html` o chama logo antes do `app.js`. As regras são as mesmas: recarrega já se ninguém tocou em nada; senão, na próxima troca de tela.
- O lugar foi escolhido por medida, com o processador quatro vezes mais lento. No topo da página, com `async`, reabrir ficou cerca de 0,2 s mais lento. No fim, com 32 aberturas de cada, não houve custo: média de 921 ms com o arquivo e 963 ms sem. A escuta começou até 327 ms; antes, até 1261 ms.
- Testes: `tools/testes/versao.test.mjs` e a ordem dos scripts em `sw.test.mjs`.

## Complemento de 31/12/2026: o Prato e a Jornada também

Os dois ainda buscavam tudo na rede e esperavam até 3 s por arquivo. Com a rede presa, abriam em 6 s; agora abrem do que está instalado, em 0,1 s (0,4 s no celular lento).

- A versão é o resumo do conteúdo dos arquivos, escrito por `tools/versionar.mjs`: qualquer mudança, inclusive nos módulos do Tatame que a Jornada usa, instala um pacote novo inteiro.
- `versao.js` é chamado antes do app nas duas páginas, com as mesmas regras de troca. Ao voltar para o app, ele pergunta se há versão nova.
- Conferência: `node tools/medir-uso.mjs --apps` (rede presa, versão nova e sem internet).

## Complemento de 31/12/2026 (2): aviso para quem não troca de tela

As partes de Progresso não trocam o endereço, então a versão nova ficava pronta e não entrava para quem ia direto a Ajustes. O dono passou por isso com a v128. Agora aparece “Versão nova pronta” acima das abas, com o botão “Atualizar agora”. Quem ainda não tocou em nada continua recebendo a versão sozinho.
