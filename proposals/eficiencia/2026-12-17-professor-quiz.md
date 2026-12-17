# Proposta 1: professor-quiz (autochecagem + Bash + lote fixo)
Para: diretor-agentes. Data: 2026-12-17.

## Problema (dados de `reports/uso/execucoes.csv`)
- Criação do lote 1 (1A-1D): 467.379 tokens, 34 técnicas = 13,7 mil/técnica.
- Retrabalho do lote 1 (3 rodadas: 35 distratores, 13 trocas de ambiguidade, 10 obrigatórias): 315.729 tokens = 68% do custo de criação, 9,3 mil por técnica aprovada. Custo real por técnica aprovada: 23 mil.
- Causa: o professor entrega sem validar (sem Bash) e sem checklist de distratores/ambiguidade; quem acha o defeito é outra rodada.
- Previsão: 158 técnicas x 23 mil = 3,6 milhões de tokens; o retrabalho sozinho seria 1,5 milhão.

## Mudança exata
1. Cabeçalho: `tools: Read, Write, Edit, Glob, Grep, WebFetch, Bash` (Bash só para `node tools/checar-quiz-inbox.mjs`). Manter o modelo forte (qualidade de distrator é o ponto difícil).
2. Acrescentar ao fim de "Limites":
```
## Autochecagem antes de entregar (obrigatória)
Para cada pergunta, antes de gravar, confira:
- Distratores: cada errado é um erro real de aluno ou técnica vizinha do mesmo bloco (diga qual na explicação). Nenhum errado pode ser absurdo, nem mais curto/mais longo que todos os outros de forma que entregue a certa.
- Ambiguidade: pergunte "um faixa-preta poderia defender outra alternativa?". Se sim, reescreva o enunciado ou troque o distrator.
- Obrigatórias (S01-S09 e outras marcadas): distratores plausíveis, 4 alternativas de tamanho parecido.
- A certa varia de posição (0-3) no lote; nunca mais de 3 de 8 no mesmo índice.
Depois de gravar o lote rode `node tools/checar-quiz-inbox.mjs ID1 ID2 ...`. Corrija até sair "ok" ANTES de responder. Não diga "não consegui validar".
```
3. Lote fixo: 8 técnicas por execução (os lotes 1A-1D, de 6 a 10, tiveram 89-147 mil tokens; 8 cabe sem bater no limite de uso). Parar ao terminar o lote; não retomar sozinho.
4. Cada resposta final: no máximo 5 linhas (ids feitos, alertas, perguntas com `revisao_professor`). Não repetir o conteúdo dos JSON.

## Economia estimada
Meta: retrabalho de 9,3 mil para 3 mil por técnica (-65%). Nas 158 técnicas: ~1 milhão de tokens a menos (3,6M para ~2,6M), e menos paradas por limite de uso. Autochecagem custa ~1 mil/técnica a mais na criação, já descontado.

## Risco para a qualidade
Baixo: nada é cortado; a revisão do professor e do verificador continuam. Risco: o agente "se autoaprovar" e relaxar. Mitigação: o supervisor amostra 3 técnicas por lote.

## Como medir no próximo ciclo
No CSV, lote novo: tokens/técnica criada e tokens de retrabalho/técnica aprovada. Meta: criação <= 15 mil, retrabalho <= 3 mil, zero "sem validação própria" na observação. Se o retrabalho não cair abaixo de 6 mil, recomendar reverter o lote fixo e revisar o checklist.
