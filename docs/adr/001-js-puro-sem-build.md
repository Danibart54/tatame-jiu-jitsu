# ADR 001 – JavaScript puro em módulos ES, sem build

- **Status:** substituída pelo ADR 016 nas telas; continua valendo para `public/js/nucleo`, `regras` e `jogos`
- **Data do registro:** 2026-12-16
- **Autor do registro:** arquiteto-projeto (11)

## Contexto

O Tatame é um PWA de um aluno só (o dono do app), mantido em sua maior parte por agentes e por uma sessão
principal que aplica as mudanças aprovadas. O código precisa ser lido e alterado com segurança por quem não
tem um ambiente de build montado, e o deploy precisa ser "copiar a pasta `public/`".

Hoje são cerca de 2.500 linhas em `public/js/` (19 módulos), sem `package.json`, sem `node_modules` e sem
bundler. O Firebase (login e Firestore) é importado sob demanda de `https://www.gstatic.com/firebasejs/<versão>/`
em `sincronizacao.js`. Os testes (`tools/testar-regras.mjs`) importam os mesmos módulos de `public/js/` direto
no Node, com relógio e armazenamento simulados.

## Opções consideradas

1. **Módulos ES nativos, sem build (escolhida).** O navegador carrega `js/app.js` com `type="module"`.
2. **Bundler (Vite/esbuild) + TypeScript.** Tipagem e minificação, mas exige `npm`, build no deploy e
   source maps para depurar; os agentes passariam a mexer em dois artefatos (fonte e saída).
3. **Framework de UI (React/Preact/Svelte).** Componentização melhor, mas mais dependências e build
   obrigatório para uma interface que hoje é de templates em string com `esc()`.

## Decisão

Manter JavaScript puro em módulos ES, sem etapa de build e sem dependências de execução no app.
Regras de negócio ficam em módulos sem DOM (`estado.js`, `datas.js`, `dados.js`) para poderem ser
importadas pelo Node nos testes. Telas ficam em `public/js/telas/`.

## Consequências

- (+) Deploy é publicar `public/` como está; o que está no disco é o que roda.
- (+) Os testes rodam com `node` puro, sem framework de teste.
- (+) Qualquer agente lê e edita o código sem ferramenta extra.
- (−) Sem tipagem estática: erros de forma de dado (ex.: o `!` dentro de `youtube_id`, relatório de
  integridade B-1) só aparecem em execução. Mitigação proposta: JSON Schema na base e, se for preciso,
  `// @ts-check` + JSDoc (verificável com `tsc --noEmit` só na CI, sem mudar o app).
- (−) Sem minificação nem empacotamento: cada módulo é uma requisição. Aceitável com HTTP/2 do Firebase
  Hosting e o cache do service worker; reavaliar se o primeiro carregamento no celular passar de ~2 s em 4G.
- (−) A lista de arquivos pré-carregados em `public/sw.js` (`ARQUIVOS`) é mantida à mão: módulo novo
  esquecido nela não funciona offline. Mitigação proposta: checagem na CI que compara `ARQUIVOS` com os
  arquivos de `public/js/`.
- Ferramentas de desenvolvimento (lint, validador de schema, testes de acessibilidade) podem entrar como
  dependências **só de desenvolvimento**, desde que nada delas vá para `public/` e cada uma tenha ADR.

## Como reverter

Introduzir um bundler é aditivo: `public/js/` vira a pasta de fonte e a saída vai para outra pasta publicada.
Exigiria novo ADR e mudar `firebase.json` (`hosting.public`).
