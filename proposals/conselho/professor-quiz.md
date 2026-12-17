# Professor de quiz – ideias para o conselho (2026-12-16)

Ponto de vista: aprendizagem, quiz e fixação do fundamento no tatame.

### 1. Revisão que volta no que você errou
- **Problema:** o app não guarda quais perguntas o aluno errou. `registrarAnalise` (`public/js/estado.js`) salva só `acertos` e `total`, e `renderEstudo` (`public/js/telas/analise.js`) sorteia 5 de 8 perguntas ao acaso em toda tentativa. Nas revisões de 1, 3 e 7 dias, a pergunta que derrubou o aluno pode nem aparecer. Ele pode chegar a "dominada" sem nunca ter acertado o ponto que errou.
- **Ideia:** salvar na análise os ids das perguntas erradas (as perguntas aprovadas já têm `id`, ex.: `S01-Q4`). Na próxima revisão da mesma técnica, o sorteio começa pelas erradas e depois pelas que ainda não apareceram. Na última revisão (7 dias), trocar 1 das 5 perguntas por uma de técnica vizinha, usando o `tecnica_relacionada` que já existe (ex.: `S01-Q6` aponta para S02).
- **Por que ajuda:** a recuperação ativa cai sobre o ponto fraco, não sobre o que o aluno já sabe. Misturar com a técnica vizinha (interleaving) treina a escolha entre técnicas parecidas, que é o que acontece no rolê. "Dominada" passa a ter mais valor.
- **Esforço:** M.   **Risco:** as técnicas com quiz de template não têm `id` por pergunta; nelas o app teria que usar o índice da pergunta ou manter o sorteio atual. Repetir sempre a mesma pergunta errada pode fazer o aluno decorar a letra. As alternativas já são embaralhadas, o que reduz esse risco.
- **Precisa do dono:** decidir se a pergunta da técnica vizinha conta para aprovar a revisão (minha sugestão: conta, porque é 1 de 5).

### 2. Levar a âncora e o drill para o tatame
- **Problema:** a âncora de memória e o drill de 1 minuto só aparecem dentro da ficha, que começa fechada (`analise.js`, linhas 132-133). Fora dela, nenhuma tela usa esses campos (busquei em `public/js`). Quando o aluno escolhe a "técnica do dia" no fim do quiz pré-aula, ele vai para Hoje sem levar a frase nem o exercício. É bem a hora em que eles seriam úteis.
- **Ideia:** no cartão da técnica do dia, na tela Hoje, mostrar a âncora em destaque e o drill logo abaixo: "Leve para o treino". Quando o aluno registrar o treino daquele dia, perguntar uma vez: "Testou a técnica X? Saiu / Quase / Não tentei". Um "Quase" agenda a técnica para revisão no dia seguinte.
- **Por que ajuda:** liga o estudo no app ao tatame, que é a missão do quiz. A âncora curta vira a dica que o aluno repete na hora do drill. A pergunta depois do treino é uma recuperação ativa feita com o corpo, não só com a tela. Ela também traz o aluno de volta ao app depois da aula.
- **Esforço:** P só para mostrar a âncora e o drill; M com a pergunta depois do treino.   **Risco:** só 10 técnicas têm âncora e drill hoje; nas outras o cartão fica vazio e precisa de um texto alternativo. A pergunta depois do treino pode cansar se aparecer sempre (sugiro só quando houver técnica do dia).
- **Precisa do dono:** decidir se a resposta "Saiu" conta para alguma coisa: meta semanal, revisão ou só um registro.

### 3. Errou? Veja o trecho exato do vídeo
- **Problema:** nenhuma pergunta dos 10 quizzes aprovados (`data/quiz/*.json`) tem `timestamp_seg`. O tipo "momento do vídeo" do meu próprio formato não foi usado. O gerador já passa o campo adiante (`tools/gerar-dados.mjs`, linha 283), mas a tela não usa. O "Rever o vídeo" em `renderPergunta` abre o vídeo do começo.
- **Ideia:** quando o aluno errar uma pergunta que tem `timestamp_seg`, mostrar o botão "Ver o trecho (0:42)" junto da explicação. Ele abre o vídeo naquele segundo. Da minha parte, eu completo os 10 quizzes aprovados com 1 ou 2 perguntas de momento do vídeo cada, só em vídeos já conferidos. O verificador confere se o segundo cabe dentro de `inicio_seg`/`fim_seg`.
- **Por que ajuda:** a correção fica no lugar exato onde o erro aparece. Ver de novo os 10 segundos certos fixa mais que ler a explicação ou rever o vídeo inteiro. Também valoriza os vídeos que o projeto já conferiu.
- **Esforço:** M (tela + conteúdo + checagem do verificador).   **Risco:** se o vídeo for trocado, o segundo marcado fica errado. A validação precisa rodar a cada troca de vídeo. Eu também posso errar o segundo, por isso cada pergunta com timestamp precisa ser conferida pelo dono antes de entrar em `data/`.
- **Precisa do dono:** aprovar o uso do embed com parâmetro de início e conferir os timestamps na revisão humana.

---
1. Revisão que volta no que você errou – esforço M
2. Levar a âncora e o drill para o tatame – esforço P (só mostrar) / M (com pergunta pós-treino)
3. Errou? Veja o trecho exato do vídeo – esforço M
