# Tatame, Prato e Evolução · v118 a v126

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
| 124 | Ficha de exame ou Congela e conserta → Comparar em 3D | Escolha o ângulo comum, gire cada pose e percorra os pares disponíveis por passo. As sequências da ficha são estudo livre. |
| 125 | GitHub Actions → Curadoria gratuita | O [procedimento do Neon](fila-neon.md) mantém um único executor, com transferência opcional para PostgreSQL. |
| 126 | Progresso, Prato e Evolução | Entre na mesma conta e confira a sincronização. Registros anteriores são incorporados pelo botão de inclusão. |

## Interpretação

- Carga é a soma dos minutos de cada sessão multiplicados pelo esforço percebido. Confira a cobertura antes de comparar períodos. A leitura de estabilidade compara duas quinzenas. Exige 15 questões em cada uma para a precisão e três pesagens em cada uma para o peso. Os limites de 3 pontos percentuais e 0,5% são descritivos.
- O Prato usa o sódio disponível na TACO e os valores digitados dos rótulos. Nutrientes sem cobertura ficam em branco. A comparação de proteínas usa preços por kg do rótulo. As receitas usam os preços da lista de compras, incluindo ovos por dúzia. O painel de gasto usa a análise já existente do diário e preserva as proteções do plano.
- A sequência utiliza as animações disponíveis, uma por técnica. Quando não há modelo ou o aparelho reduz movimento, use os controles manuais. O rival considera até 20 partidas. O placar depende da marcação dos lances e segue o subconjunto descrito na tela.
- O passaporte acompanha o progresso do Tatame. As notas de esforço, metas, experimentos, preços, rótulos e suplementos acompanham o diário do Prato. Sem login, os registros continuam no navegador. O botão de inclusão permite trazer registros antigos e preserva os itens já existentes ou excluídos na conta. Os itens do passaporte anterior têm botão próprio em Progresso.
- Edições de itens diferentes se combinam. Para o mesmo item do diário vence a última edição segundo o relógio dos aparelhos. Uma rotina de suplemento conta como um item, inclusive seu histórico. Para conferir a sincronização, veja a situação da conta no aplicativo antes de apagar os dados locais.

## Relógio

Aceita um TCX com uma atividade ou CSV de até 3.660 dias, um registro por data. O limite de arquivo é 5 MB. A data de início do TCX usa o fuso do dispositivo. Os batimentos médios são ponderados pela duração das voltas com média disponível em todas. Um novo arquivo substitui apenas os campos preenchidos da mesma data. Para várias atividades no dia, consolide os valores no CSV antes de importar.

```csv
data,passos,sono_min,bpm_medio,atividade_min
2025-03-01,7100,450,72,35
2025-03-02,6200,,,25
```

Não há sincronização automática com fabricantes. A prévia é local e o arquivo original não é salvo. O modo inicial é local. Em Dados do relógio, entre na conta e autorize a sincronização neste aparelho para incluir as medições no diário e nas cópias de segurança. Se a mesma data já existir no diário ao ativar, ela tem prioridade. Voltar ao modo local mantém os dados já enviados. Para excluí-los use Apagar dados do relógio em modo sincronizado. Os valores não entram na contagem calórica, nos treinos ou no texto compartilhado do ano.

## Operação

O React continua consumindo os módulos de regras e os pacotes offline. O palco desmonta observadores e cancela quadros pendentes. A captura de erros é local. A compilação do Tatame ainda avisa que a tela de simulado tem importação estática e dinâmica.

Aplicar a migração Prisma 005_audit_feed no fluxo de produção. O índice cobre a consulta de 30 tarefas atuais por etapa, atualização decrescente e ID crescente. No PostgreSQL 16 local, uma execução com 20 mil registros sintéticos passou de 12,376 ms com varredura sequencial para 0,071 ms com índice. O ensaio usou uma transação revertida e não estima a latência em produção.

A migração não ativa o worker de curadoria. A API faz SELECT 1 no endpoint de saúde. O fluxo de conferência do Neon verifica os identificadores via API de gerenciamento. Nenhum dos dois comprova que há um consumidor ativo na fila. Manter apenas um executor de curadoria por projeto e preservar os limites gratuitos.
