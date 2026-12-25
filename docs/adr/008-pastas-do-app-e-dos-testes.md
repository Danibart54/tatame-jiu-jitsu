# ADR 008 – Pastas do app e dos testes

- **Status:** aceita (pedido do dono, 22/12/2026: compactar sem mudar o fluxo).

## Decisão

- `public/js/` tem só `app.js` na raiz. O resto se divide em:
  - `nucleo/`: dados, estado, datas, sincronização, vídeo e peças de interface usadas por todo o app;
  - `regras/`: regras de treino e estudo, sem tela;
  - `jogos/`: regras da área Jogar, simulador de decisões e motor do boneco;
  - `telas/`: uma tela por arquivo.
- Testes de unidade ficam em `tools/testes/`. `tools/videos/` guarda só a curadoria e as revisões.
- `public/data/` é gravado sem recuo. Para ler uma ficha, use `data/tecnicas/`, que é a fonte.
- Capturas de tela não entram no repositório, salvo a que sustenta uma decisão.
- Guias antigos por versão estão em `docs/versoes.md`.

## O que não muda de lugar

`public/js/app.js`, `public/sw.js`, `public/data/`, `data/`, `inbox/`, `tools/videos/*.mjs` e
`tools/fonte-congelada/` (a origem das fichas aponta para lá). A curadoria automática, a publicação e a
restauração de versões antigas dependem desses caminhos.

## Consequências

- Módulo novo entra na pasta certa. `node tools/versionar.mjs` escreve a lista `ARQUIVOS` de `public/sw.js`; os testes cobram.
- `tools/testes/sw.test.mjs` cobra que tudo o que a abertura importa seja guardado na instalação.
- Decisões, propostas e relatórios antigos citam os caminhos da época e não foram reescritos.
