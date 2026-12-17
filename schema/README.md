# schema/ (RASCUNHO)

JSON Schema (draft 2020-12) dos formatos do projeto. **Rascunho do arquiteto-projeto (11) de 2026-12-16**:
ainda não é o formato oficial nem está ligado ao gerador ou aos testes. Ver
`proposals/arquitetura/2026-12-16-schemas-e-migracao-do-estado.md`.

| Arquivo | Formato |
| --- | --- |
| `comum.schema.json` | definições compartilhadas (id de técnica, princípios, datas, URL, id do YouTube) |
| `tecnica.schema.json` | técnica publicada / aprovada |
| `pergunta.schema.json` | pergunta publicada (aceita `id` e `explicacoes[4]` opcionais) |
| `video.schema.json` | vídeo de técnica |
| `trilhas.schema.json` | `public/data/trilhas.json` |
| `quiz.schema.json` | quiz do professor (3): `inbox/quiz/`, campo `quiz` de `data/tecnicas/bloco-NN.json` |
| `proposta-posicao.schema.json` | proposta do curador (1): `inbox/posicoes/` |
| `luta.schema.json` | luta do analista (2): `inbox/lutas/`, `data/lutas/` |
| `treino.schema.json` | treino do diário do aluno |
| `estado.schema.json` | estado salvo / backup do aluno (versão 1) |

Regras entre registros (ids existentes, conexões simétricas, `inicio_seg < fim_seg`, resposta certa conferida
com a ficha, `explicacao === explicacoes[correta]`) ficam em código: `tools/gerar-dados.mjs` e
`reports/integridade/verificar.mjs`.
