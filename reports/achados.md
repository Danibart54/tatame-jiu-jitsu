# Registro único de achados

Conselho, item 28. Montado à mão em 2026-12-16 pelo supervisor a partir de:
- `reports/integridade/2026-12-16.md`;
- `inbox/organizacao/2026-12-16.md`;
- `proposals/conselho/*.md`;
- `decisions/2026-12-16.md`;
- os arquivos de `data/`, `tools/` e `public/js/` citados em cada linha.

Esta é a única versão manual. As próximas saem de `verificar.mjs --json` (seção 3).

**Regra para todos os agentes:**
1. Antes de relatar um problema, consulte este arquivo.
2. Se o problema já tem código, cite só o código e acrescente o que mudou.
3. Se é problema novo, marque como "novo". O script dá o código.

Códigos:
- `B-`, `I-` e `M-`: códigos do verificador (bloqueante, importante, melhoria).
- `N-`: provisórios, para achados de outros agentes que o verificador ainda não checa.

Status: **aberto** (ninguém começou), **em andamento** (decidido ou em parte corrigido) e **resolvido** (corrigido e conferido no arquivo citado).

> Nada aqui foi conferido rodando script: o supervisor não tem shell. A situação de cada linha vem da leitura dos arquivos. O relatório de integridade rodou com 290 técnicas, e a base agora tem 293 (N-22). Antes do próximo ciclo, rodar `node reports/integridade/verificar.mjs --videos`.

## 1. Achados

### Bloqueantes

| Código | Descrição curta | Quem achou (e onde mais foi relatado) | Status | Onde foi resolvido / o que falta |
|---|---|---|---|---|
| B-1 | `youtube_id` com "!" (4 ids, 12 técnicas, 9 sem vídeo que toque) | verificador. **Repetido 2 vezes:** organizador (§1, mesma tabela) e arquiteto (proposta C, linha 12) | **resolvido** | `tools/fonte/comum.mjs`, linhas 68-73 (o "!" sai antes ou depois do idioma); `tools/gerar-dados.mjs`, linha 152 (trava de formato `^[\w-]{11}$`); `public/data/tecnicas.json` sem nenhum "!" |
| B-2 | Vídeos com embed bloqueado (8 vídeos) | verificador | **em andamento** | 7 de 8 trocados em `data/ajustes.json` (F01, S17, G05, P03, P15, L05, C07, GM01, CA05). **Falta C10**: `fhUB9Bg0oNY` ainda é o único vídeo (`public/data/tecnicas.json`, linha 22510). Decisão em `proposals/FILA.md`, item 1 |
| B-3 | Vídeos removidos ou privados (5 vídeos) | verificador | **resolvido** (falta reconferir) | `data/ajustes.json`: S23, L01, L02, G01, RA04 e PA12. O curador conferiu os substitutos via WebFetch, não por curl (N-22) |

### Importantes

| Código | Descrição curta | Quem achou (e onde mais foi relatado) | Status | Onde foi resolvido / o que falta |
|---|---|---|---|---|
| I-1 | Trilhas por princípio e por bloco têm passos sem conexão (472/570 e 206/272) | verificador | aberto | Precisa de decisão: `proposals/FILA.md`, P-14 |
| I-2 | Fichas quase iguais (G08/M14, C07/C10, G10/M08, L09/M08, L06/C07, L06/C10) | verificador. **Repetido:** organizador §3.3 (M14) | em andamento | M14 renomeado para gola paralela (`data/ajustes.json`). Como só o nome mudou, o verificador vai continuar acusando G08/M14 até a variação ser registrada (ver seção 3, regra 5). C07/C10 e o grupo do Ezequiel seguem abertos (FILA, P-17 e item 1) |
| I-3 | A sequência 3→5→7 conta o "Refazer" da mesma posição | verificador | em andamento | Decidido no conselho, item 2 (A). Falta implementar: `public/js/estado.js`, linhas 298-300, ainda soma `s.progresso += 1` a cada aprovação |
| I-4 | Treino retroativo funciona como escudo da sequência de dias | verificador | **resolvido** | `public/js/estado.js`, linhas 414-421 (`contaNaSequencia`: só conta treino criado no próprio dia) e linha 424; `decisions/regras-do-dono.md`, linha 9 |
| I-5 | Pergunta de vídeo sem trecho (0 de 440 vídeos com `inicio_seg`) | verificador | aberto | Solução aprovada (conselho, item 11: o dono marca os trechos); não implementada |
| I-6 | Gerador não idempotente (campo `versao`) | verificador | **resolvido** | `tools/gerar-dados.mjs`, linhas 376-378 (`versao` = hash do conteúdo) |
| I-7 | Nenhum vídeo traz URL de fonte (338 ids) | verificador. **Repetido:** supervisor (conselho, ideia 2) | aberto, **piorou** | Entraram 22 vídeos novos em `data/` sem `fonte`: 15 em `data/ajustes.json` e 7 em `data/tecnicas/*.json`. As URLs existem em `inbox/posicoes/*.json` (`url_fonte`). Solução aprovada no conselho, item 27 |

### Melhorias

| Código | Descrição curta | Quem achou (e onde mais foi relatado) | Status | Onde foi resolvido / o que falta |
|---|---|---|---|---|
| M-1 | Respostas genéricas repetidas entre técnicas (29 casos) | verificador | em andamento | Os 10 quizzes aprovados (`data/quiz/`) trocaram as perguntas de template de 10 técnicas. O restante segue aberto |
| M-2 | Textos curtos em passos e pontos (10) | verificador | aberto | – |
| M-3 | Distratores fora do bloco em R01 e R25 | verificador | aberto | – |
| M-4 | Cobertura das trilhas por sequência (bloco 2: 3/15; bloco 10: 6/20) | verificador. **Repetido:** organizador §5 | aberto | As 7 trilhas novas do organizador (5.2) esperam o dono (FILA, item 10) |
| M-5 | Vídeos muito reaproveitados (`YpPFP0CI0u8` e `LiJjKHly97w` em 7 técnicas cada) | verificador. **Repetido:** organizador §3 (observação) | aberto | Depende de I-5 (trechos) |
| M-6 | Rótulo "Conectada na mesma trilha" usa `conexoes` | verificador | aberto | `public/js/telas/hoje.js`, linha 17 |
| M-7 | A conquista "N análises" conta repetidas e reprovadas | verificador | aberto | `public/js/estado.js`, linha 583 |
| M-8 | Tamanho do documento no Firestore sem aviso nem teste | verificador | aberto | Solução aprovada no conselho, item 21 (medidor) |

### Achados de outros agentes (códigos provisórios)

| Código | Descrição curta | Quem achou | Status | Onde foi resolvido / o que falta |
|---|---|---|---|---|
| N-1 | 57 de 83 finalizações sem defesa ou saída conectada | organizador §4.1 | aberto | 20 conexões ataque ↔ defesa propostas (FILA, item 10); conselho, item 10 |
| N-2 | F08 é duplicata de P01 | organizador §3.1 | **resolvido** | `data/ids_redirecionados.json` |
| N-3 | O nome de G09 diz "americana", mas os passos são da mão de vaca | organizador §3.2 | em andamento | G09 renomeado (`data/ajustes.json`); FA12 como variação segue aberto (FILA, P-8) |
| N-4 | G23 é combinação de G02, G05 e G06, não técnica | organizador §3.4 | aberto | FILA, P-10 |
| N-5 | 8 continuações fracas (salto de nível ou troca de lado) | organizador §4.2 | aberto | FILA, item 10 e P-12 |
| N-6 | Trilhas com salto de nível e C12 (ataque) numa trilha de defesa | organizador §5.1 | **resolvido** | `data/trilhas.json` (`seq-quedas-chao`, `seq-defesa-pescoco`, `seq-costas`, `evo-guarda-fechada`) |
| N-7 | 5 lacunas de técnica: defesa da gravata de frente, defesa da kimura do 100 kg, defesa do katagatame, defesa da chave de joelho/toe hold e posições sem saída | organizador §4.1 | aberto | Pedido ao curador. Fica parado pela regra 29 enquanto B-2 (C10) estiver aberto |
| N-8 | Status desatualizados no inbox (10 quizzes, F08 → P01, 4 posições) | diretor (conselho, ideia 1) | em andamento | Listados em `proposals/FILA.md`, seção 3. Falta a sessão principal trocar os status e criar `tools/fila.mjs` |
| N-9 | O prompt do designer visual mandava usar laranja `#C2410C` | supervisor (conselho, ideia 1) | **resolvido** | `decisions/2026-12-16.md`; `.claude/agents/designer-visual.md`, linha 11 |
| N-10 | Regra "técnica nova fora dos blocos 1-10" ausente nos prompts; `CLAUDE.md` com 290 técnicas e `schema/` vazio | supervisor (conselho, ideia 1) | **resolvido** | `.claude/agents/curador-posicoes.md`, linha 34; `.claude/agents/organizador-base.md`, linha 33; `CLAUDE.md` (`decisions/2026-12-16.md`) |
| N-11 | A passagem do inbox para `data/` perde origem e ressalvas: `data/tecnicas/*.json` aponta `origem` para o quiz, não para a proposta do curador; `data/ajustes.json` não leva `observacao` | supervisor (conselho, ideia 2) | aberto | Solução aprovada no conselho, item 27. Ressalvas não conferidas: FILA, P-19 |
| N-12 | 8 perguntas publicadas com `revisao_professor: true` | supervisor (esta rodada) | aberto | `data/quiz/` D05, FA13, GM13, NE12, S04, S08 (2) e S09. Contradiz a regra do item 27 (FILA, P-18) |
| N-13 | `designer-visual.md` ainda fala em "listras pretas da ponta da faixa", da v1 | diretor | aberto | `decisions/2026-12-16.md`, "Pendências" |
| N-14 | O prompt do diretor não traz as regras da sequência de dias nem da meta do dia | diretor | aberto | Precisa do dono (FILA, item 14) |
| N-15 | Falta a checagem automática de termos proibidos nos prompts (ex.: `#C2410C`) | supervisor (ideia 1) e diretor | aberto | Seção 3, regra 2 (`grep_ausente`) |
| N-16 | Propostas com 2 princípios `principal: true` (worm guard e passagem norte-sul) | supervisor (esta rodada) | aberto | FILA, itens 3 e 6 |
| N-17 | Proposta de técnica nova no bloco 6, que é do exame (passagem norte-sul) | supervisor (esta rodada) | aberto | Feita antes da regra do item 26. Se for aprovada, vai para o bloco 13 (FILA, item 3) |
| N-18 | O ajuste da chave de pé reta repete o item 9, que não foi aprovado | supervisor (esta rodada) | aberto | FILA, item 4 |
| N-19 | Contraste AA e tela de 360 px nunca verificados | verificador (relatório, linha 197) | aberto | Solução aprovada no conselho, item 24 |
| N-20 | Backup (exportar/importar) sem teste | verificador (relatório, linha 196) | aberto | Solução aprovada no conselho, item 20 |
| N-21 | Lutas sem `status`, `data` e `agente` | supervisor (esta rodada) | aberto | `inbox/lutas/*.json`. Impede calcular a idade na fila |
| N-22 | Relatório de integridade desatualizado: rodou com 290 técnicas (agora são 293) e não reconferiu por curl os 22 vídeos novos | supervisor (esta rodada) | aberto | Rodar `verificar.mjs --videos` antes do próximo ciclo |

**Totais:** 40 achados.
- **26 abertos.**
- **6 em andamento:** B-2, I-2, I-3, M-1, N-3 e N-8.
- **8 resolvidos:** B-1, B-3, I-4, I-6, N-2, N-6, N-9 e N-10.

Bloqueante aberto: 1 (B-2, só a C10). Por isso a regra 29 continua valendo.

## 2. Achados repetidos nesta rodada (conselho, ideia 3)

| Código | Relatos | Arquivos |
|---|---|---|
| B-1 | 3 | `reports/integridade/2026-12-16.md` B-1; `inbox/organizacao/2026-12-16.md` §1; `proposals/arquitetura/2026-12-16-git-ci-e-carga-por-bloco.md`, linha 12 |
| I-2 (M14) | 2 | relatório I-2; organizador §3.3 |
| M-4 | 2 | relatório M-4; organizador §5 |
| M-5 | 2 | relatório M-5; organizador §3 (observação sobre vídeos compartilhados) |

**Linha de base: 4 achados relatados mais de uma vez, com 5 relatos a mais.** Meta para o próximo ciclo: 0 relatos repetidos sem citar o código.

## 3. Especificação: `verificar.mjs --json` gera o registro

Hoje `reports/integridade/verificar.mjs` produz uma lista solta de ocorrências: `add(grav, arquivo, campo, msg, agente)`, linha 24, sem código. A mudança tem 7 partes.

1. **Código em cada checagem.** `add()` ganha o 1º parâmetro `codigo`. Um catálogo fixo no topo do script liga cada checagem a um código estável:
   - id de vídeo inválido → `B-1`;
   - oEmbed 401/403 → `B-2`;
   - oEmbed 404/400 → `B-3`;
   - saltos nas trilhas por princípio/bloco → `I-1`;
   - fichas quase iguais → `I-2`;
   - vídeo sem `fonte` → `I-7`;
   - resposta genérica repetida → `M-1`;
   - texto curto → `M-2`;
   - cobertura de sequência → `M-4`;
   - vídeo reusado → `M-5`.

   Checagem nova recebe o próximo número livre da gravidade e **nunca reaproveita código**.
2. **Achados que o script não detecta sozinho** (regras do app, organização, fluxo) ficam em `reports/achados-manuais.json`. Cada registro tem `{ codigo, titulo, gravidade, quem_achou, relatado_em[], prova }`. A `prova` é uma destas formas:
   - `{ "teste": "nome do teste em tools/testar-regras.mjs" }`: resolvido quando o teste existe e passa. Ex.: I-3 com "Refazer não sobe a sequência"; I-4 com "treino retroativo não conta".
   - `{ "arquivo": "data/ids_redirecionados.json", "contem": "\"F08\"" }`: resolvido quando o texto aparece.
   - `{ "grep_ausente": { "arquivos": ".claude/agents/*.md", "padrao": "#C2410C" } }`: resolvido quando o padrão não aparece mais. É a checagem de N-15.
   - `{ "manual": true }`: só o diretor muda o status.

   O verificador ou a sessão principal escreve neste arquivo. Os outros agentes propõem entradas novas no próprio relatório, numa seção `Achados novos`, e o script avisa quando um achado novo é parecido com um código existente (mesmo `arquivo`/`campo` ou ids em comum).
3. **Status recalculado a cada rodada, nunca declarado à mão** (o risco citado na ideia 3):
   - `aberto`: há ocorrências agora e não havia decisão ligada;
   - `em andamento`: há ocorrências agora, mas caíram desde a rodada anterior, **ou** existe uma decisão ligada em `decisions/` (campo `decisao` no catálogo, ex.: I-3 → conselho, item 2);
   - `resolvido`: 0 ocorrências, ou prova satisfeita. Grava `resolvido_em` (data) e `onde` (o arquivo da prova, ou "0 ocorrências em `public/data/tecnicas.json` versão X");
   - `reaberto`: estava resolvido e voltou a ter ocorrência. Entra no topo, porque é um erro que escapou.
4. **Comparação com a rodada anterior.** O script lê o `reports/achados.json` anterior antes de sobrescrever, para calcular a queda de ocorrências, `resolvido_em` e `reaberto`.
5. **Exceções aceitas.** Para I-2, um par cujas técnicas tenham `variacao_de` uma da outra (ou estejam em `data/variacoes_aceitas.json`) não conta como ocorrência. Assim, G08/M14 pode ser resolvido sem copiar texto.
6. **Repetição entre agentes.** O script procura nos arquivos de `inbox/organizacao/*.md`, `proposals/**/*.md` e `reports/**/*.md` da rodada menções a ids e trechos ligados a um código (lista `assinaturas` no catálogo, ex.: B-1 → `"!"` e `hop-kfA-tw4`). Cada arquivo que descreve o problema sem citar o código conta como **relato repetido**. Esse número vai para a supervisão.
7. **Saída.**
   - `--json` passa a incluir:
     ```json
     "achados_por_codigo": [{ "codigo": "B-2", "titulo": "...", "gravidade": "bloqueante", "agente": "curador-posicoes (1)", "quem_achou": "...", "status": "em andamento", "ocorrencias": 1, "ocorrencias_antes": 8, "exemplos": ["C10.videos[0]"], "relatado_em": ["..."], "relatos_repetidos": 0, "resolvido_em": null, "onde": null }]
     ```
     O campo `achados` (por ocorrência) continua igual, para não quebrar quem já lê.
   - Com `--registro`, o script também grava `reports/achados.json` e regenera este `reports/achados.md` com as mesmas colunas (código, descrição curta, quem achou, status, onde foi resolvido) e a seção 2.
   - O código de saída continua 1 se houver `bloqueante` com status diferente de `resolvido`.
   - `tools/fila.mjs` lê `reports/achados.json` para preencher "Bloqueia?" na fila.
