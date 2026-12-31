# Auditoria local das perguntas

Execute na raiz do projeto. A triagem lê as fichas locais, preserva o conteúdo publicado e dispensa chaves e chamadas ao Gemini.

```sh
node tools/videos/pedagogia.mjs
node tools/videos/pedagogia.mjs --json
node reports/integridade/verificar.mjs --json
node tools/videos/desenvolvimento.mjs --ci
```

O segundo comando identifica cada pergunta por técnica e ID. Em `contexto`, os índices de `semelhantes` começam em zero, como o gabarito. O relatório de integridade também mostra sugestões de vocabulário e numera as opções a partir de 1.

## Como interpretar

- **Erros** bloqueiam a integração. Os modelos de ficha têm resposta de referência. Nas perguntas de ordem, a resposta deve seguir os três primeiros passos e todas as opções devem usar os mesmos movimentos. Quando há explicação geral e explicações individuais, a geral deve coincidir com a da resposta marcada.
- **Sinais** indicam possíveis ambiguidades. A análise compara termos equivalentes como pulso e punho, mantém negações e confronta as opções com instruções, erros comuns, conexões e explicações. Uma continuação válida pode depender da reação do parceiro.
- **Vocabulário semelhante** indica que pelo menos metade das palavras distintas da opção mais curta em vocabulário aparece na outra. A comparação considera termos de três ou mais caracteres. As permutações verificadas entram na contagem bruta e ficam fora das sugestões de vocabulário.
- **Origem distante** requer correspondência textual das três respostas incorretas em outras fichas, todas fora do bloco e das conexões. Se uma das fontes possíveis é vizinha, a origem é próxima. Sem vizinhas e com alguma fonte desconhecida, a origem é inconclusiva. Isso evita penalizar textos autorais por falta de correspondência literal.

## Resultado da primeira execução

Das 2.222 perguntas, 406 compartilharam vocabulário entre opções. Dessas, 87 eram permutações verificadas, restando 319 sugestões de contraste. A origem foi inconclusiva em 1.004 perguntas. O relatório de integridade manteve outras 20 sugestões de quiz e 10 do restante do acervo. Nenhum erro bloqueante foi identificado.

As regras têm vocabulário limitado. Podem deixar passar paráfrases e alternativas plausíveis em situações diferentes. A triagem não certifica a execução técnica nem comprova o que foi mostrado em vídeo.

## Triagem integrada da v127

Use `node tools/videos.mjs integrada` para ver os totais ou acrescente `--json` para consultar os registros individuais localmente. O comando lê a cópia de curadoria selecionada, sem atualizar o YouTube nem chamar o Gemini. Preserve os resultados detalhados no ambiente privado. A aba Quizzes de `node tools/videos.mjs painel` permite filtrar por ação, faixa de qualidade, técnica e vídeo.

- A disponibilidade conta cada vídeo uma vez. Consultas com mais de sete dias precisam de revalidação. Cada combinação de vídeo e técnica recebe sua própria avaliação. Sem demonstração ou com critérios incompletos, o vínculo fica sem nota.
- A nota usa compatibilidade (30%), clareza (20%), explicação (20%), detalhes (15%), segurança (10%) e áudio (5%). A faixa acompanha o menor valor entre a média arredondada, a compatibilidade e a segurança. A partir de 85 é excelente, de 70 a 84 pede revisão e abaixo de 70 pede alternativa.
- A prova cega verifica o gabarito da versão atual de uma questão geral. O parecer compara a resposta com uma execução demonstrada. O recorte indica uma referência aprovada da mesma técnica, incluindo o segundo inicial e excluindo o final. São contagens independentes. Uma questão pode passar na prova e ter um parecer divergente.
- Antes de cada rodada, a automação registra totais e ordena as perguntas elegíveis dentro dos grupos existentes de prioridade. A fila preserva a preferência por selos e exame. Uma versão já respondida não é enviada novamente por causa de um conflito. Edições voltam à fila. O limite continua em uma prova por dia, com até 96 itens, incluindo propostas e respeitando a cota compartilhada. A triagem por si só não altera gabaritos nem publica recortes.

## Reparo automático da v128

No escopo de escrita da curadoria (blocos 11 a 18), a autoria diária também atende questões ambíguas de quizzes com selo e oito perguntas. A versão é reconstruída a partir da ficha porque a pergunta pode estar suspensa no app. Questões mantidas ou vinculadas a vídeo ficam protegidas.

O autor recebe os dados técnicos e o tipo de raciocínio. A proposta precisa de cenário novo, passa pela triagem do conjunto e ocupa uma vaga na prova cega. Só a questão corrigida é trocada, com o mesmo ID, se o parecer da nova versão conferir e a ficha original permanecer intacta. Uma divergência com vídeo isolada não dispara reescrita.

## Operação da fila gratuita

Na automação com um único modelo, duas falhas consecutivas de serviço (500, 502, 503 ou 504) no histórico de 24 horas pausam as reservas por uma hora. A partir da terceira, a espera é de duas horas e a partir da quinta, quatro. A próxima execução agendada elegível tenta trabalho real. Uma resposta recebida zera a sequência. O limite de uma prova cega por dia, as reservas feitas, eventuais pausas mais longas e o tratamento de 429 continuam valendo. A configuração opcional de modelo reserva tem sua própria política de tentativa.

O painel privado estima os dias para concluir a fila principal dividindo o número de pendentes pela média diária de vídeos oficiais avaliados nos sete dias anteriores. Sem avaliações não há estimativa. Um vídeo avaliado pode não render trecho. O total de técnicas cobertas considera os recortes visíveis no app. Em empate entre vídeos do exame, a fila prefere fontes sem falha temporária recente e depois vídeos mais curtos. A pesquisa de aulas específicas prioriza, entre técnicas de mesma obrigatoriedade elegíveis, as que estão sem candidato na fila.

## Contingência e lotes adaptativos

A prova começa com 64 itens. Após uma resposta integral, tenta acrescentar 16 até o máximo de 96. Respostas incompletas reduzem o lote pela metade até 16. O saldo do minuto pode reduzir ainda mais o lote. O cálculo considera o JSON completo em bytes e a margem de 4.096 tokens. As propostas de autoria entram inteiras. Quedas de serviço não contam como sinal de que a prova ficou grande demais.

Com a configuração gratuita confirmada em `GEMINI_ALTERNATIVA_GRATUITA`, a prova também pode começar pelo reserva depois de duas falhas do principal. Continua limitada a uma tentativa por dia do Pacífico. A checagem do modelo de reserva usa o mesmo orçamento compartilhado e os tetos mais restritivos. O painel indica a disponibilidade para novas reservas, sem fazer uma chamada de teste.
