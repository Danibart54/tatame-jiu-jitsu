# Linha de base dos agentes – 2026-12-16

Conselho, item 30 (`proposals/conselho/diretor-agentes.md`, ideia 3). **Este relatório só traz números, sem nota e sem proposta de prompt.** É o retrato contra o qual cada mudança futura vai ser medida. O diretor registra esta linha de base em `decisions/`.

Período: tudo o que existe no projeto até 2026-12-16. É a primeira rodada de todos os agentes.
Fontes: `inbox/`, `proposals/`, `data/`, `decisions/`, `reports/integridade/2026-12-16.md`, `proposals/FILA.md` e `reports/achados.md`.
Contagem feita à mão, lendo os arquivos e sem rodar script. Na próxima rodada, os números saem de `proposals/fila.json` e `reports/achados.json` (seção 4, passo 1).

## 1. Números por agente

| Agente | Itens entregues | Aprovados pelo dono | Bloqueantes atribuídos | Itens sem fonte | Dias na fila (máx.) |
|---|---|---|---|---|---|
| curador-posicoes | 25 (9 propostas + 16 trocas de vídeo) | **19 / 25 (76%)**: 4 técnicas e 15 vídeos. 0 recusados, 6 pendentes | 2 no relatório (B-2, B-3); **1 aberto hoje** (B-2, C10) | 0 / 25 na proposta. **22 vídeos chegaram a `data/` sem `fonte`** (I-7, N-11) | 0 |
| analista-lutas | 2 lutas (14 momentos) | 2 / 2 aprovadas no conselho (item 13); **0 aplicadas** | 0 | 0 / 14 momentos | ? (sem `data`; arquivo de 16/12) |
| professor-quiz | 10 quizzes (80 perguntas) | **10 / 10 (100%)**, todos em `data/quiz/` | 0 | 0 (*) | 0 (aplicado no mesmo dia) |
| designer-gamificacao | 0 fora do conselho (`proposals/gamificacao/` vazio) | – | 0 | – | – |
| verificador-integridade | 1 relatório com 18 achados (3 B, 7 I, 8 M) + `verificar.mjs` | 8 / 18 viraram correção ou decisão: 4 resolvidos, 4 em andamento | 0 | – (cada achado traz o comando para repetir) | 0 |
| organizador-base | 1 relatório (74 unidades de decisão) + glossário (103 entradas) | **10 / 74 (14%)** aplicados; 64 pendentes | 0 | – (0 ids inexistentes entre os 73 citados) | 0 |
| arquiteto-projeto | 3 propostas + 10 schemas (rascunho) | 1 / 3 (proposta A em uso); B e C pendentes | 0 | – | 0 |
| designer-visual | 5 propostas (v1 ×3, v2, v3 com 3 opções) | **2 / 5 (40%)**: estrutura da v2 e v3-A. 3 recusadas (v1) e a cor da v2 recusada | 0 | – | 0 |
| analista-jogo | 0 (`reports/perfil/` vazio; precisa de 8 treinos registrados) | – | 0 | – | – |
| diretor-agentes (só registro) | 2 itens aplicados (26 e 29) + `decisions/regras-do-dono.md` (7 linhas) | – | 0 | – | – |
| supervisor-agentes | não se avalia: quem preenche é o diretor (nota 4/5 em `decisions/2026-12-16.md`) | | | | |

(*) As 6 perguntas de técnicas que já existiam partem da ficha, e o prompt do professor não pede URL. As 4 técnicas novas trazem `fontes`.

### Como cada número foi contado
- **Itens entregues:** cada proposta, troca de vídeo, luta, quiz, achado ou unidade de decisão que o agente entregou. As ideias do conselho ficam de fora (estão na seção 2).
- **Aprovados pelo dono:**
  - o item está em `data/` com `aprovado_em`, ou existe decisão em `decisions/`;
  - no organizador, contam como aplicados: as uniões 2.1, 2.6, 2.7 e 2.9 (viraram GM13, NE11, FA13 e NE12), 3.1, 3.2 (em parte), 3.3 e as 3 trilhas da 5.1;
  - no verificador, conta o achado que virou correção ou decisão.
- **Bloqueantes atribuídos:** campo "Responsável" dos bloqueantes em `reports/integridade/2026-12-16.md`. O B-1 foi atribuído à sessão principal.
- **Itens sem fonte:** itens sem URL de evidência no arquivo do agente (README, regra comum 2). Na linha do curador, à parte, o que perdeu a fonte na passagem para `data/`.
- **Dias na fila:** a maior idade entre os itens pendentes do agente em `proposals/FILA.md`.

### Indicadores de qualidade do mesmo período (para cruzar com a taxa de aprovação)

| Agente | Indicador | Valor de base | Arquivo |
|---|---|---|---|
| curador-posicoes | Propostas fora do formato (2 princípios `principal`) | 2 / 9 | worm guard, norte-sul |
| curador-posicoes | Proposta que repete item recusado (item 9) | 1 / 9 | ajuste da chave de pé reta |
| curador-posicoes | Técnica nova proposta nos blocos 1-10 | 4 / 6 propostas novas, todas anteriores à regra do item 26 | puxar guarda (10), knee tap (10), mir lock (5), norte-sul (6) |
| curador-posicoes | Trocas de vídeo publicadas com ressalva não conferida | 7 / 15 | `videos-substitutos.json` (`observacao`) |
| analista-lutas | Momentos ligados a técnica da base | 12 / 14 | `tecnica_id` diferente de `null` |
| analista-lutas | Momentos com tempo exato / com janela de capítulo | 0 / 14 e 4 / 14 | `tempo_a_confirmar`, `tempo_tipo` |
| professor-quiz | Perguntas publicadas com `revisao_professor: true` | 8 / 80 (10%) | `data/quiz/` |
| professor-quiz | Taxa de acerto dos alunos por pergunta | sem dado (ainda não há estatística por `id` de pergunta) | – |
| verificador-integridade | Falsos alarmes conhecidos | 0 / 18 | – |
| verificador-integridade | Relatório desatualizado em relação à base | 290 técnicas no relatório x 293 na base | N-22 |
| organizador-base | Achados que repetem o verificador sem citar o código | 4 relatos (B-1, M14, M-4, M-5) | `reports/achados.md`, seção 2 |
| arquiteto-projeto | Testes passando / ADRs | 28 / 28 (relatório de 16/12); 4 ADRs | `tools/testar-regras.mjs`, `docs/adr/` |
| designer-visual | Rodadas até a cor ser aprovada | 3 (v1, v2, v3) | `design/tokens.md`, linhas 5-8 |
| designer-visual | Contraste AA conferido automaticamente | não (N-19) | – |
| todos | Achados relatados mais de uma vez | 4 achados, 5 relatos a mais | `reports/achados.md`, seção 2 |
| todos | Arquivos do inbox com status desatualizado | 17: 10 quizzes, 4 posições, 2 de vídeo e o relatório do organizador (F08 → P01, 3.2, 3.3, 5.1). As propostas de design e arquitetura ficam fora da conta | `proposals/FILA.md`, seção 3 |

## 2. Ideias do conselho (registro, fora da taxa de aprovação)

| Agente | Ideias | Aprovadas |
|---|---|---|
| curador-posicoes | 3 | 2 (a ideia 1, item 9, não foi aprovada) |
| demais 10 agentes | 3 cada | 3 cada |
| **Total** | 33 | 32 |

## 3. Estado geral na linha de base

- Bloqueantes abertos: **1** (B-2, C10), pela leitura dos arquivos. Confirmar com `verificar.mjs --videos`.
- Achados no registro: 40, sendo 26 abertos, 6 em andamento e 8 resolvidos (`reports/achados.md`).
- Fila do dono: **14 decisões** e **11 dúvidas abertas** (mais 2 parciais). Item mais velho: 0 dias (`proposals/FILA.md`).

## 4. Ciclo mensal supervisor → diretor

| Passo | Quem | Quando | Entrada | Saída |
|---|---|---|---|---|
| 1 | sessão principal | dia 16 de cada mês, antes do supervisor | – | roda `node reports/integridade/verificar.mjs --videos --json --registro` e `node tools/fila.mjs`. Saem `reports/achados.json`, `reports/achados.md`, `proposals/FILA.md` e `proposals/fila.json` |
| 2 | supervisor-agentes | dia 16 | os dois JSON, `decisions/` e uma amostra cega de 5 itens por agente | `reports/supervisao/<data>.md` com a mesma tabela da seção 1 (colunas iguais, para comparar), mais a nota de 1 a 5 com exemplos citados. Até 3 propostas por agente em `proposals/supervisao/<data>-<agente>-<n>.md`, cada uma dizendo **qual número desta linha de base deve melhorar** |
| 3 | diretor-agentes | até 3 dias depois (README, linha 121: "logo depois de cada relatório") | relatório e propostas do supervisor | `decisions/<data>.md`: aprova ou rejeita, aplica o texto e registra a métrica a conferir |
| 4 | supervisor-agentes | no ciclo seguinte | métrica registrada pelo diretor | compara com o ciclo anterior. **Se o número piorou, propõe reverter** (regra do diretor). Sem git, a reversão usa o texto "antes" gravado em `decisions/` |

- **Próximo ciclo:** supervisor em **2027-01-16**; diretor até **2027-01-19**.
- **Passar para quinzenal** (o diretor decide) quando acontecer qualquer um destes:
  - mais de 30 itens entregues no mês, somando todos os agentes;
  - algum item da fila com mais de 7 dias;
  - algum bloqueante reaberto.
- **Placar para o dono:** a tabela da seção 1, comparada com esta linha de base, vai junto com o relatório mensal. A taxa de aprovação aparece sempre ao lado dos bloqueantes, dos itens sem fonte e dos indicadores de qualidade, para não premiar volume de itens pequenos (risco citado na ideia 3 do diretor).
