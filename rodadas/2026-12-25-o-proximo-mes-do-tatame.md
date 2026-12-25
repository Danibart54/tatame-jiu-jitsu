# Roda: O próximo mês do Tatame

Data: 2026-12-25 · Tamanho: rapida (7 de 24 agentes) · Regras: `equipe/roda.md`

Feita em modo solo: uma sessão respondeu pelos sete papéis, com números tirados dos arquivos no dia. As objeções são dela mesma, não de agentes independentes.

## Cartão da rodada

- **Pergunta:** depois dos 300 bonecos, o que rende mais para quem vai fazer o exame?
- **Para quem:** o único aluno do app, que estuda sozinho.
- **Pronto quando:** houver uma ordem de trabalho com medida e data de conferir.
- **O que já sabemos (até 5 fatos com prova):**
  1. 6 das 198 técnicas do exame têm perguntas com selo de entendimento (`node tools/quiz-qualidade.mjs`).
  2. Nas perguntas sem selo, um programa que só olha as palavras acerta 64%. Com selo, 29%. O acaso é 25%.
  3. 21 das 198 técnicas do exame têm boneco com duas fontes. As outras seguem a ficha (`data/boneco/`).
  4. Desenhar os bonecos revelou lado ou direção sem apoio nas fontes em cinco fichas (`decisions/2026-12-25.md`).
  5. Todas as 300 têm vídeo, boneco e quiz. Não falta tela para estudar o exame.
- **Escolha até agora:** melhorar as perguntas do exame antes de criar tela nova.
- **Não vamos fazer:** jogo novo neste mês.

## Pegada

### Analista de jogo (`analista-jogo`)

*Para quem é, o que essa pessoa já faz e o que ela precisa agora?*

- Achado: a técnica pode aparecer como dominada sem estar.
- Prova: fatos 1 e 2.
- Proposta: tratar "dominada" sem selo como estudo a confirmar.
- Risco: o aluno sentir que perdeu progresso.
- Confiança: alta para o problema, média para a solução.
- Objeção de Analista de derrotas: quem treina de verdade não está chutando pelas palavras.
- Resposta: certo, e por isso o progresso não muda. Só as perguntas melhoram.

## Desequilíbrio

### Estrategista (`estrategista`)

*Qual é o plano, e qual é o plano B se ele travar?*

| Opção | Impacto | Prova | Facilidade | Desfazer | Soma |
| --- | --- | --- | --- | --- | --- |
| A. Selo nas técnicas do exame | 3 | 3 | 1 | 3 | **10** |
| B. Duas fontes nos bonecos do exame | 2 | 3 | 1 | 3 | 9 |
| C. Mais conteúdo fora do jiu-jitsu | 1 | 1 | 3 | 3 | 8 |

- Proposta: fazer A e, na mesma leitura da ficha, B. Plano B: se um lote passar de um dia, só A.
- Risco: volume. São 192 fichas.
- Confiança: alta.
- Objeção de Simulador: 192 fichas em um mês não cabem, e o aluno vai notar perguntas velhas até o fim.
- Resposta: por isso a ordem importa. Primeiro as fichas em que ele errou ou travou no simulado, depois a fila do programa.

## Entrada

### Arquiteto do projeto (`arquiteto-projeto`)

*Como isso entra no que já existe sem virar bagunça?*

- Achado: não precisa de código novo. O caminho já existe: `inbox/quiz/` e `node tools/aplicar-quiz.mjs`.
- Proposta: lotes de até 16 técnicas do mesmo bloco, com a fonte do boneco anotada no mesmo lote.
- Risco: lote grande esconde erro.
- Confiança: alta.
- Objeção de Otimizador de eficiência: ler a ficha duas vezes, para o quiz e para o boneco, dobra o custo.
- Resposta: lê uma vez só, com `node tools/buscar.mjs --ficha`.

### Designer visual (`designer-visual`)

*Como a pessoa entende e usa isso em dez segundos?*

- Achado: pergunta melhor não precisa de tela nova.
- Proposta: usar o aviso de novidades que já existe, uma linha por lote, sem citar pergunta.
- Risco: encher Hoje de avisos.
- Confiança: alta.
- Objeção de Analista de jogo: o aluno nem abre novidades.
- Resposta: tudo bem. Ele vai sentir na hora do quiz.

## Controle

### Simulador (`simulador`)

*O que acontece quando a pessoa faz diferente do esperado?*

- Achado: ele pode copiar um ângulo do boneco que ainda é só esquema.
- Proposta: manter o aviso na ficha e deixar esses bonecos fora dos jogos. Já está feito, com teste.
- Risco: aviso repetido deixa de ser lido.
- Confiança: média.
- Objeção de Analista de derrotas: o erro que machuca está em chave de perna e de coluna.
- Resposta: aceita. Nessas, a segunda fonte vem antes das outras.

### Verificador de integridade (`verificador-integridade`)

*Está certo de verdade, e que prova temos?*

- Achado: o selo mede chute, não mede se a técnica está certa.
- Prova: PA05 passava em todos os testes com o joelho girando para o lado errado.
- Proposta: em todo lote, conferir lado e direção com duas fontes antes de escrever pergunta.
- Risco: fontes divergem por academia.
- Confiança: alta.
- Objeção de Fiscal de qualidade: conferir tudo não cabe.
- Resposta: basta conferir o que fala em dentro, fora, direita, esquerda, mesmo lado ou lado oposto.

## Ajuste

### Diretor dos agentes (`diretor-agentes`)

*O que fica decidido, e como saberemos se funcionou?*

- Achado: a rodada mudou uma decisão. O plano começava pelo quiz; agora começa pela conferência de lado e direção.
- Risco: a ordem ser esquecida no primeiro lote.
- Confiança: alta.
- Objeção de Supervisor dos agentes: uma sessão só contestando a si mesma pega menos erro do que sete.
- Resposta: verdade. A próxima decisão grande deve usar agentes separados.

## Decisão

| Decisão | Por quê | Medida | Conferir em |
| --- | --- | --- | --- |
| Perguntas do exame com selo, em lotes de até 16 | O quiz é a prova de que ele sabe | De 6 para pelo menos 70 técnicas com selo | 25/01/2027 |
| Conferir lado e direção com duas fontes antes de cada lote | Os testes não pegam técnica errada | Nenhuma ficha corrigida depois de publicada | 25/01/2027 |
| Anotar a fonte do boneco no mesmo lote, chave de perna primeiro | Uma leitura só | De 21 para pelo menos 60 com fontes | 25/01/2027 |

## O que o time aprendeu

- Teste verde não prova técnica certa. Lado e direção pedem fonte.
- Se a ficha não diz o lado, não invente: escreva sem citar o lado.
- Rodada solo serve para ordenar trabalho. Decisão grande pede agentes separados.
