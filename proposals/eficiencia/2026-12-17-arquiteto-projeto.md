# Proposta 2: script `tools/checar-quiz-inbox.mjs` v2 (checagens de distrator e ambiguidade)
Para: diretor-agentes e arquiteto-projeto (exige código). Data: 2026-12-17.

## Problema
O script atual só valida forma (JSON, 8 perguntas, 4 alternativas únicas, ids, índice da certa). As 3 rodadas de retrabalho (315 mil tokens) acharam defeitos que uma regra mecânica detecta em boa parte; também houve ajuste PE09 aninhado e arquivo PE14 sem ligação ao exame, ambos erros de estrutura que o script não vê.

## Mudança exata (script, sem tocar nos dados)
Acrescentar ao script, como AVISO (exit 0) ou ERRO conforme indicado:
1. ERRO: ajuste de técnica existente com formato aninhado (`perguntas` fora do nível esperado / chaves desconhecidas) e `id_tecnica` ausente.
2. ERRO: técnica nova (arquivo com bloco `tecnica`) cujo id não está em `data/` ou no roteiro do exame (`exame`/blocos); aviso do tipo "PE14 não ligada ao exame".
3. AVISO: alternativa certa é a mais longa em >= 5 das 8 perguntas, ou 40% mais longa que a média dos distratores.
4. AVISO: palavras absolutas nos distratores ("sempre", "nunca", "só", "apenas", "todas") em >= 3 distratores; ou "todas as anteriores".
5. AVISO: distrator repetido em 3+ perguntas do mesmo arquivo; explicação de distrator vazia ou com < 6 palavras; enunciado > 25 palavras.
6. AVISO: dois distratores quase iguais (similaridade de palavras > 0,8).
7. Saída de 1 linha por técnica (como hoje) mais `RESUMO: N ok, M avisos, K erros`, para o agente ler pouco.
Opcional: `--lote` lê todos os `inbox/quiz/*.json` novos (comparando com `state/professor-quiz.json`), em vez de listar ids.

## Economia estimada
Pega mecanicamente cerca de 1/3 do retrabalho (distratores com padrão óbvio, estrutura errada), ~0,5 milhão nas 158 técnicas, e cada checagem custa ~0 token de modelo. Soma com a proposta 1 (a autochecagem do agente usa este script).

## Risco para a qualidade
Falsos positivos de AVISO podem induzir o agente a deformar boas perguntas. Por isso só estrutura é ERRO; o resto é aviso e o agente justifica por escrito.

## Como medir
Rodar a v2 sobre os 34 JSON do lote 1 (sem mexer neles): quantos dos 58 defeitos já corrigidos eram detectáveis (meta >= 25%). No ciclo seguinte: tokens de retrabalho por técnica e nº de erros estruturais chegando à sessão principal (meta 0).
