# ADR 016 – Telas do Tatame em React, Vite, TypeScript e Tailwind

- **Status:** aceita (pedido do dono, 29/12/2026: arquitetura mais robusta para o futuro, com liberdade no visual).
- Substitui o ADR 001 nas telas e atualiza o ADR 008.

## Decisão

| Parte | Onde | Tecnologia |
| --- | --- | --- |
| Telas, peças, navegação e estilo | `app/src/` | React, TypeScript estrito e Tailwind |
| Estado, sincronização, dados, regras, jogos e boneco | `public/js/nucleo`, `regras` e `jogos` | JavaScript puro, como antes |
| O que vai para o site | `public/app/` | Montado pelo Vite; ninguém edita |

**As regras não foram reescritas.** Testes, curadoria de vídeos e montagem dos bonecos usam os mesmos arquivos no Node, e o progresso do aluno passa por eles. Eles ficam fora do pacote: a tela importa `@tatame/...` e a montagem troca por `../js/...`.

## Como funciona

- `App.tsx` lê a rota e carrega a tela. A lista de rotas é uma só, `public/js/nucleo/rotas.js`, usada também pelos testes. Hoje vem no pacote inicial; cada uma das outras é um arquivo próprio.
- `useEstado()` redesenha a tela quando o progresso muda. Quem grava continua sendo `nucleo/estado.js`.
- `Ilha` hospeda o que já existia e não é React: boneco 3D, player do YouTube, gráficos e o motor dos jogos.
- Uma tela que quebra mostra o erro e um botão; as outras continuam de pé (`casca/Tela.tsx`).

## Montagem

`cd app && npm ci && npm run montar` gera `public/app/` e grava em `app/montagem.json` a impressão digital das fontes e do resultado. `node tools/interface.mjs` confere as duas sem npm e está em `testar-tudo`. No GitHub, um passo confere os tipos, monta de novo e exige o mesmo resultado. Os nomes são fixos porque o service worker lista cada arquivo.

## Custo

Cerca de 90 KB comprimidos na abertura, por causa do React. Medido com `tools/medir-uso.mjs` (celular 4 vezes mais lento e 4G fraco): primeira abertura em 4,5 s, dentro do limite, e volta em 0,4 s.

## Como reverter

A versão anterior é a v104. `tools/hosting.mjs` ainda aceita restaurar versões cuja entrada era `js/app.js`.
