# tools/fonte-congelada/ – só histórico (não editar)

Até 2026-12-16 as técnicas e as trilhas eram escritas aqui, em `.mjs` (função `T(...)` de `comum.mjs`
e as revisões em `revisoes-*.mjs`). Nessa data tudo foi convertido para JSON em `data/` (ADR 005,
`docs/adr/005-uma-so-fonte-em-data.md`):

- cada técnica virou `data/tecnicas/<id>.json` (com as revisões já aplicadas e o bloco no campo `bloco`);
- as trilhas por sequência viraram `data/trilhas-sequencia.json`.

A conversão foi feita por `converter-para-data.mjs` e deu diferença zero (byte a byte) em
`public/data/tecnicas.json` e `public/data/trilhas.json`.

**Nada aqui é lido pelo gerador** (`tools/gerar-dados.mjs`) e editar estes arquivos não muda o app.
Para corrigir ou acrescentar uma técnica, edite `data/` (ver `data/README.md`). O campo `origem` dos
arquivos convertidos aponta para o arquivo daqui de onde cada técnica veio, e os vídeos que vieram
daqui estão marcados com `"legado": true` (não exigem `fonte`).
