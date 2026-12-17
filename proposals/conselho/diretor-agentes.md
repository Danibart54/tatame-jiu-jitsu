# Conselho 2026-12-16 – Diretor dos agentes

Ponto de vista: direção, prioridades e governança. As três ideias tratam de como as decisões do dono andam, não de conteúdo.

### 1. Fila única de decisões do dono, com status que reflete a realidade
- **Problema:** o que espera o dono está espalhado em 6 pastas e os status estão errados. Os 10 quizzes em `inbox/quiz/*.json` continuam com `"status": "rascunho"`, mas já estão aprovados em `data/quiz/` (D05, S01, S02, S04, S08, S09, NE11, NE12, FA13, GM13). Em `inbox/organizacao/2026-12-16.md` (linha 147), F08→P01 aparece como `pendente_professor`, mas a união já foi aplicada. O que está pendente de verdade fica misturado com isso: 9 propostas em `inbox/posicoes/`, 2 lutas em `inbox/lutas/`, o glossário, 3 propostas em `proposals/design/`, 3 em `proposals/arquitetura/` e as decisões de regra I-3 e I-4 do relatório de integridade. Não dá para saber, sem abrir arquivo por arquivo, o que falta o dono decidir.
- **Ideia:** manter um índice `proposals/FILA.md`, gerado por script a partir dos campos `status` e da presença em `data/`. Cada linha teria item, agente, tipo (conteúdo, regra, código, visual), idade em dias, se o verificador bloqueia, e a decisão que se espera do dono (sim/não/escolher A-B-C). Quando um item vai para `data/`, a sessão principal muda o status para `aprovado` no inbox, e o script acusa qualquer item que esteja em `data/` com status diferente.
- **Por que ajuda:** o dono decide mais rápido e em lote, e os agentes param de retrabalhar o que já foi aprovado (o professor de quiz, por exemplo, poderia reabrir os 10 "rascunhos"). Também passa a existir o número que o README já pede e ninguém mede: "fila de aprovação passou de uma semana?".
- **Esforço:** P.   **Risco:** o índice ficar desatualizado se não for gerado. Por isso tem de sair de um script (pode entrar no `verificar.mjs`) e não ser escrito à mão.
- **Precisa do dono:** aprovar o fluxo "aprovado = status atualizado no inbox" e dizer de quanto em quanto tempo quer olhar a fila.

### 2. Prioridade por qualidade antes de crescer: congelar a entrada de conteúdo novo enquanto houver bloqueante
- **Problema:** o último relatório de integridade (`reports/integridade/2026-12-16.md`) termina em **BLOQUEADO**: 14 técnicas sem nenhum vídeo que toque (B-1 a B-3), 440 vídeos sem `inicio_seg`/`fim_seg`, o que deixa as 290 perguntas de vídeo fracas (I-5), e fichas quase iguais (I-2). Mesmo assim, o curador já gerou 9 propostas novas e o analista de lutas 2 lutas, que somam fila para o dono revisar. Para quem estuda, um vídeo que não toca ou uma pergunta que o vídeo não responde atrapalha mais do que faltar uma técnica nova.
- **Ideia:** criar uma regra de prioridade: enquanto o verificador tiver bloqueante aberto, os agentes 1 e 2 só atendem pedidos de correção (como `inbox/pedidos/2026-12-16-videos-substitutos.json`) e não mandam técnica ou luta nova. A ordem de trabalho fica: bloqueantes → importantes que afetam o aluno (I-5, I-2, defesas das 57 finalizações) → crescimento. A regra sai quando o verificador passar sem bloqueante por um ciclo.
- **Por que ajuda:** a energia dos agentes vai para o que o aluno toca todo dia (vídeo e quiz) e a fila do dono não cresce enquanto a base tem erro. Há uma métrica direta: bloqueantes por relatório e itens novos aguardando na fila.
- **Esforço:** P (texto de prioridade no README e nos prompts 1 e 2).   **Risco:** a base para de crescer por algumas semanas. O efeito fica limitado porque a regra sai sozinha quando o verificador passa.
- **Precisa do dono:** é mudança de regra comum e de ritmo do README, então só o dono pode aprovar. Pela minha regra, eu escalaria isso de qualquer jeito.

### 3. Rodar o primeiro ciclo supervisor → diretor com uma linha de base de métricas
- **Problema:** a governança dos prompts nunca rodou. `reports/supervisao/`, `proposals/supervisao/` e `decisions/` só têm `.gitkeep`. Sem linha de base, nenhuma mudança futura de prompt pode ser medida, e a regra "se piorou, reverta" não tem com o que comparar. Enquanto isso, os problemas de comportamento dos agentes já aparecem em outros arquivos sem dono: status desatualizados (ideia 1) e fichas quase iguais entre técnicas (I-2).
- **Ideia:** antes de qualquer proposta de prompt, o supervisor publica um relatório zero só com números, tirados de arquivos que já existem. Por agente: taxa de aprovação pelo dono, bloqueantes e importantes atribuídos no relatório de integridade, itens sem fonte (URL) e dias na fila. Eu registro esse retrato em `decisions/` como linha de base, e cada mudança aprovada depois aponta qual desses números deve melhorar. Ciclo mensal, até o volume justificar quinzenal.
- **Por que ajuda:** mantém os agentes honestos e melhorando com evidência, não por impressão. Também dá ao dono um placar simples de quais agentes trazem valor, útil para decidir se algum dos 11 deve ser pausado.
- **Esforço:** P/M.   **Risco:** métricas fáceis de manipular, como aprovar mais itens pequenos. Por isso a taxa de aprovação fica sempre ao lado de bloqueantes e retrabalho.
- **Precisa do dono:** confirmar o ciclo mensal e se quer receber o placar por agente.

---
1. Fila única de decisões do dono, com status que reflete a realidade – Esforço P
2. Prioridade por qualidade antes de crescer (congelar a entrada de conteúdo novo enquanto houver bloqueante) – Esforço P
3. Primeiro ciclo supervisor → diretor com linha de base de métricas – Esforço P/M
