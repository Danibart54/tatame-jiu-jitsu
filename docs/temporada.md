# Tatame, Prato e Evolução · v118 a v123

## Onde testar

| Versão | Caminho | Resultado esperado |
| --- | --- | --- |
| 118 | Painel de curadoria → Agentes → Métricas e atribuições | Últimas cinco tarefas e taxa entre concluídas e falhas. Tarefas abertas ficam fora da taxa. |
| 119 | Evolução → Minha temporada | Compare duas janelas de 7, 30, 90, 180 ou 365 dias. Informe esforço de 1 a 10 nos últimos 30 treinos com duração. |
| 120 | Prato → Hoje → Nutrientes e custo das refeições | Cadastre os dados por 100 g, compare o custo de 25 g de proteína e consulte receitas pelo teto de preço. |
| 121 | Tatame → Meu jogo, Árvore, Simulador, Congela e conserta | Reproduza um caminho, escolha o rival com menor aproveitamento recente e compare as duas poses da correção. |
| 122 | Tatame → Jogar e Progresso | Simule um placar adulto simplificado e registre conquistas pessoais. |
| 122 | Prato → Hoje e Evolução → Experimentar um hábito | Monte um prato por peso, acompanhe horários e compare dias completos com período anterior de mesma duração. |
| 123 | Evolução → Dados do relógio e Seu ano | Confira a prévia, importe, escolha um mês e apague os dados de teste. |

## Interpretação

- Carga é a soma dos minutos de cada sessão multiplicados pelo esforço percebido. Confira a cobertura antes de comparar períodos. A leitura de estabilidade compara duas quinzenas. Exige 15 questões em cada uma para a precisão e três pesagens em cada uma para o peso. Os limites de 3 pontos percentuais e 0,5% são descritivos.
- O Prato usa o sódio disponível na TACO e os valores digitados dos rótulos. Nutrientes sem cobertura ficam em branco. A comparação de proteínas usa preços por kg do rótulo. As receitas usam os preços da lista de compras, incluindo ovos por dúzia. O painel de gasto usa a análise já existente do diário e preserva as proteções do plano.
- A sequência utiliza as animações disponíveis, uma por técnica. Quando não há modelo ou o aparelho reduz movimento, use os controles manuais. O rival considera até 20 partidas. O placar depende da marcação dos lances e segue o subconjunto descrito na tela.
- As novas notas de esforço, metas, experimentos, rótulos, suplementos, medições e marcos ficam no navegador. Não entram na cópia sincronizada. As refeições registradas seguem a sincronização do diário. Apagar dados locais no Prato remove também os registros locais do Prato e da Jornada. O passaporte tem remoção própria no Tatame.

## Relógio

Aceita um TCX com uma atividade ou CSV de até 3.660 dias, um registro por data. O limite de arquivo é 5 MB. A data de início do TCX usa o fuso do dispositivo. Os batimentos médios são ponderados pela duração das voltas com média disponível em todas. Um novo arquivo substitui apenas os campos preenchidos da mesma data. Para várias atividades no dia, consolide os valores no CSV antes de importar.

```csv
data,passos,sono_min,bpm_medio,atividade_min
2025-03-01,7100,450,72,35
2025-03-02,6200,,,25
```

Não há sincronização automática com fabricantes. A prévia é local e o arquivo original não é salvo. Os valores não entram na contagem calórica, nos treinos ou no texto compartilhado do ano.

## Operação

O React continua consumindo os módulos de regras e os pacotes offline. O palco desmonta observadores e cancela quadros pendentes. A captura de erros é local. A compilação do Tatame ainda avisa que a tela de simulado tem importação estática e dinâmica.

Aplicar a migração Prisma 005_audit_feed no fluxo de produção. O índice cobre a consulta de 30 tarefas atuais por etapa, atualização decrescente e ID crescente. No PostgreSQL 16 local, uma execução com 20 mil registros sintéticos passou de 12,376 ms com varredura sequencial para 0,071 ms com índice. O ensaio usou uma transação revertida e não estima a latência em produção.

A migração não ativa o worker de curadoria. A API faz SELECT 1 no endpoint de saúde. O fluxo de conferência do Neon verifica os identificadores via API de gerenciamento. Nenhum dos dois comprova que há um consumidor ativo na fila. Manter apenas um executor de curadoria por projeto e preservar os limites gratuitos.
