# ADR 015 – Prato em React, Vite e TypeScript

- **Status:** aceita (pedido do dono, 29/12/2026: experimentar outra tecnologia).

## Decisão

As telas do Prato são em React, montadas pelo Vite, com TypeScript estrito. O Tatame continua em JavaScript puro (ADR 001): são quase 50 telas e os bonecos em 3D, e trocar não daria nada a quem usa.

| Parte | Onde | Tecnologia |
| --- | --- | --- |
| Contas, chat, cardápio, estado e nuvem | `prato/src/regras/` e `prato/src/nucleo/` | TypeScript, sem React |
| Telas e peças | `prato/src/telas/` e `prato/src/pecas/` | React |
| Estilo | `prato/src/estilo.css` | CSS comum |
| O que vai para o site | `public/prato/` | Montado; ninguém edita |

As contas não conhecem o React: dá para testar sem navegador e, um dia, levar para outro app.

## Como a montagem não fica velha

A publicação envia o que está no Git, então `public/prato/` é versionado. `npm run build` confere os tipos, monta e grava em `prato/montagem.json` (e `jornada/montagem.json`, ADR 016) a impressão digital do código. O teste refaz a conta e reprova se alguém mudou o código sem montar. Assim o GitHub não precisa instalar o React.

Os arquivos montados têm nome fixo, porque o service worker lista cada um.

## Custo

O código do app passou de cerca de 72 KB para 123 KB comprimidos, por causa do React. Fica guardado no aparelho depois da primeira visita.
