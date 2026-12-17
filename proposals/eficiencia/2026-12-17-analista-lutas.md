# Proposta 3: modelo por tarefa e limites (analista-lutas, organizador-base, curador)
Para: diretor-agentes. Data: 2026-12-17.

## Problema
- analista-lutas: 149.658 tokens e 76 ações para 3 lutas aprovadas = 49,9 mil/item (o pior); 2 técnicas (D05, S01) sem luta depois de busca. Curador: 22,7 mil/item (9 aprovadas; 106 ações).
- organizador-base: 40 mil tokens, 10 ações, 1 item, sem retrabalho; tarefa mecânica no modelo forte.
- Todos rodam no mesmo modelo forte. Uso de limite: 4 a 5 paradas no meio, perda de trabalho parcial.

## Mudança exata
1. `organizador-base.md`: cabeçalho `model: haiku` (aplicar continuações/ajustes a partir de dados prontos e rodar script). Manter `tools` (Bash é usado para validar).
2. `analista-lutas.md`: manter modelo forte, mas acrescentar em Limites:
```
- Máximo 6 buscas por técnica; se não achar luta com minuto confirmado, registre "sem luta" em state/analista-lutas.json (id, data, termos buscados) e não busque de novo sem fato novo.
- Antes de buscar, leia state/analista-lutas.json e o inbox/pedidos/ para não repetir técnica já tentada ou já coberta pelo curador.
- Máximo 6 técnicas por execução; grave cada luta no inbox assim que confirmada (não ao final), para o limite de uso não perder trabalho.
```
3. `curador-posicoes.md`: mesmos dois últimos limites (gravar a cada item; máximo 10 por execução), mais "antes de pesquisar, consulte `data/indice.json` / `state/curador-posicoes.json`". Manter modelo forte (julgamento de fonte).
4. Não mudar o modelo do professor-quiz, verificador ou supervisor.

## Economia estimada
- Haiku no organizador: cerca de 70-80% menos custo por execução desse agente (~30 mil tokens equivalentes por rodada; pequeno em valor absoluto, mas sem risco).
- Limite de buscas e estado: evita ~20-30% do gasto do analista (buscas repetidas de D05/S01), ~40 mil por execução.
- Gravação incremental: elimina perda por paradas de limite (cada parada descartou trabalho parcial; sem medição exata).

## Risco para a qualidade
Haiku pode errar o formato das continuações: mitigado pela validação com `tools/gerar-dados.mjs --verificar` e pelo verificador. Limite de buscas pode deixar luta real sem achar: registrado como "sem luta" e reabrível com fato novo; fontes e citação continuam obrigatórias.

## Como medir
Próximo CSV: tokens/item do analista (meta <= 35 mil), buscas por técnica, nº de paradas por limite (meta <= 1); organizador: retrabalho continua 0. Se o organizador com haiku tiver 1 item reprovado, reverter.
