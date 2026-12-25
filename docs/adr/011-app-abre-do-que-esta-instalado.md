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
