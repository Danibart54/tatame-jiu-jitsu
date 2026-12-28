# Curadoria, movimento e saúde do projeto

A reconferência de perguntas mantém a prioridade da revisão b342514. A fila de novas aulas considera as técnicas do exame que dependem de um vídeo geral sem recorte. A qualidade mínima e as decisões anteriores continuam valendo. A contabilização de trechos com perguntas usa a mesma regra da tela de comparação.

A triagem dos movimentos encontrou no início de F01 um intervalo com o corpo suspenso. Inserimos a passagem sentada entre o agachamento e o rolamento nas duas sequências e um apoio intermediário no erro. Os passos da ficha permanecem iguais. A verificação geométrica avalia amostras a cada 1/12 de transição. Altura do ponto mais baixo acima de 40 unidades e saltos maiores que 130 unidades são sinais para inspeção, sem medir transferência de peso. Os limites são do desenho.

O selo dos blocos 11 a 18 avança por ficha, com a prova cega compartilhada. O número de aprovadas depende das respostas e da disponibilidade do serviço. A automação preserva as fichas com selo e não reescreve perguntas com decisões mantidas ou referências de vídeo. Ver [operação da fila](../docs/curadoria-videos.md).

## Revisão da v83 (mesmo dia)

A leitura dos três commits confirmou o que estava no ar e corrigiu seis pontos:

- **Continuação do quiz automático.** O autor não recebia a próxima técnica da ficha, mas era obrigado a perguntar sobre ela. Agora recebe nome e passos, e a pergunta de continuação só passa se citar um passo dessa técnica. Autor e prova cega usam o mesmo modelo: concordância entre os dois não é uma segunda fonte.
- **Fila do exame.** Quando a cota do minuto acabava sem vídeo religado, a fila do exame era pulada na rodada. Agora a rodada espera o minuto abrir em qualquer caso.
- **Quiz aprovado que não entra.** Se não couber na ficha, é descartado, e a rodada segue. Se em três rodadas não chegar à main, sai da vez.
- **Comparação dos bonecos.** Um trecho com resposta ilegível cede a vez e sai da fila na terceira falha. Falta de serviço não conta como falha.
- **F01.** O quadro sentado passou a mostrar o passo que ele ensina, o primeiro da ficha.
- **Teste do selo.** Dependia da F01, que está no limite do antichute. Agora usa a ficha mais longe do limite.

## Primeira rodada depois da revisão

A rodada da manhã fez a prova cega de 64 perguntas dos fundamentos e todas conferem. Parte dos pedidos falhou porque o Gemini estava fora do ar. Nenhum quiz automático entrou, e o registro não dizia por quê. Mudou:

- O registro da rodada traz uma linha "Quiz automático" com o código da técnica e o resultado: entrou, sem resposta, incompleta ou recusado, com o motivo. Os motivos são frases fixas, sem texto de pergunta.
- Os últimos três motivos de recusa vão no próximo pedido, para o autor não repetir o defeito.
- O pedido não tem mais teto de saída. O raciocínio do modelo conta nesse teto e podia cortar a resposta. É a causa mais provável, mas não confirmada: a próxima rodada mostra.

## 28/12/2026: os pedidos do dia vão para os vídeos do exame

Só 39 das 198 técnicas do exame têm trecho de vídeo. Em 26 e 27/12 os 18 pedidos de cada dia foram usados, mas só 2 ou 3 vídeos novos por dia foram analisados. O resto foi para a reconferência de vídeos que já estavam no ar (até três por rodada), quiz automático dos blocos 11 a 18, comparação de boneco e novas tentativas depois de erro do Gemini. Mudou, sem mexer em nenhum limite:

- Enquanto houver vídeo do exame na fila, a reconferência faz um vídeo por dia, e o quiz automático novo e a comparação de boneco esperam. A prova cega diária continua, porque é um pedido só e cobre o exame.
- Quiz automático que já estava em andamento termina, para não perder o pedido gasto.
- O registro da rodada conta por que cada vídeo analisado não passou: sem demonstração achada, com aviso, só trecho longo, sem confiança alta ou nota baixa.

A regra de aprovação não mudou. Hoje um aviso sobre uma técnica derruba os trechos das outras no mesmo vídeo. Só vale rever isso, com o dono, depois que o registro mostrar quantos vídeos caem por aviso.
