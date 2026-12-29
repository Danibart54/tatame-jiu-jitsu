# ADR 016 – Jornada: o painel que junta Tatame e Prato

- **Status:** aceita (pedido do dono, 29/12/2026).

## Contexto

Treino e estudo ficam no Tatame; comida e medidas, no Prato. O dono quer ver e registrar os dois em um lugar só, sem anotar nada em dobro.

## Decisão

Um terceiro app, em `/jornada/`, na mesma tecnologia do Prato (ADR 015). **Ele não tem dado próprio.**

| O quê | De onde vem | Quem grava |
| --- | --- | --- |
| Treino, estudo, sequência, foco, exame, como você está | Módulos do Tatame, os mesmos do site | `nucleo/estado.js` do Tatame |
| Comida, água, medidas, plano e metas | Código do Prato, montado junto | `nucleo/estado.ts` do Prato |
| Trança do dia, semanas lado a lado, ligações | `jornada/src/regras/`, contas puras | Nada: são calculadas na hora |

- **Regra em um lugar só.** Sequência, meta e plano são sempre os do app dono. A Jornada não refaz conta.
- **O código do Tatame fica fora do pacote.** A montagem aponta para `/js/...`. Mudou lá, muda na Jornada sem montar de novo. Mudou `prato/src`, precisa montar: o teste cobra.
- **Nuvem:** cada app envia o seu documento, com o mesmo login. Nenhuma regra nova no Firestore.
- **Voltar de um app para o outro:** o navegador pode mostrar a página como ela estava antes. Se os registros mudaram nesse meio tempo, ela abre de novo, para não gravar por cima.

## Montar e testar

`cd prato && npm ci && npm run build` monta os dois. Testes: `tools/testes/jornada.test.mjs` e `node tools/testar-jornada.mjs`.

## Custo

Mudar o nome ou o retorno de uma função usada em `jornada/src/tatame.ts` quebra o painel. A conferência de tipos e o teste no navegador acusam.
