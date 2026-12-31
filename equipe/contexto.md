# O projeto em uma página

O `CLAUDE.md` tem as regras do produto. Aqui fica o que os agentes mais erravam por falta de contexto.

## Números de hoje

<!-- numeros:inicio -->
- **500 técnicas** em 26 blocos: exame (1 a 10), evolução (11 a 16) e sem kimono (17 e 18).
- Obrigatórias do exame: D05, S01, S02, S04, S08, S09.
- 4000 perguntas nas fichas · 500 técnicas com boneco · 65 posições · 1424 ligações.
- Lutas aprovadas em `data/lutas/`: 5. Em análise, em `inbox/lutas/`: 5.
- Telas: cinco abas (Hoje, Estudar, Jogar, Calendário, Progresso). Tema claro branco quente, tema escuro marinho.
<!-- numeros:fim -->

Esses números são escritos por `node tools/equipe.mjs conferir --arrumar`. Perfil de agente não leva número que muda: aponta para cá.

## Quem usa

Uma pessoa só: o dono, que é aluno, estuda sozinho e tem exame de faixa pela frente. Usa iPhone e computador. Quer clareza e rapidez, não gosta de tela enxuta demais nem cheia demais, e **não pode ver perguntas, alternativas ou respostas do quiz e dos jogos**.

## Onde achar, do mais barato ao mais caro

| Preciso de | Use |
| --- | --- |
| Uma ficha, sem as perguntas | `node tools/buscar.mjs --ficha S01 G03` |
| Técnica por nome, posição ou apelido | `node tools/buscar.mjs <texto>` |
| Fonte da ficha | `data/tecnicas/bloco-NN.json` (nunca edite `public/data/`) |
| Ligações, posições, guias e apelidos | `data/ligacoes.json`, `data/posicoes.json`, `data/guias.json`, `data/glossario.json` |
| Situação da base | `node reports/integridade/verificar.mjs --json` |
| Fila de quiz e selo | `node tools/quiz-qualidade.mjs` |
| O que já se decidiu | `decisions/regras-do-dono.md`, depois `decisions/<data>.md` |
| Memória dos vídeos | `node tools/videos.mjs memoria ID` |
| O que o aluno fez, em números | `node tools/aluno.mjs resumo` (ADR 020). Sem caderno, dor, nomes nem datas. Nunca copie para o Git |
| Deixar uma sugestão para o aluno | `node tools/aluno.mjs sugerir '{…}'`, depois de `sugestoes`. Só ele aceita |
| Regras do app em código | `public/js/regras/` (funções puras, com teste em `tools/testes/`) |
| O app em celular lento e sem internet | `node tools/medir-uso.mjs` |
| Leitor de tela, teclado e contraste | `node tools/medir-acesso.mjs` |
| Segredo ou dado pessoal escapando | `node tools/vigiar.mjs` |
| Tudo testado de uma vez | `node tools/testar-tudo.mjs` |

Sem Bash no seu perfil? Use Grep com o id em `data/tecnicas/` e leia só o trecho.

## Quem decide o quê

| Assunto | Quem decide |
| --- | --- |
| Técnica, quiz, guia, ligação, trecho de vídeo | Sessão principal, com duas fontes nas dúvidas. Ninguém humano aprova |
| Publicar, visual, regra do produto, roteiro do exame | O dono |
| Texto dos perfis | Diretor, a partir do supervisor ou de um pedido do dono |
| Código e testes | Arquiteto propõe, sessão principal aplica |

## Dúvidas que já têm resposta

- **Preciso de aprovação de professor?** Não. O app sugere que o aluno leve dúvidas ao treino, mas conteúdo não espera ninguém.
- **Posso escrever em `data/` ou `public/`?** Não. Saída vai para `inbox/`, `proposals/` ou `reports/`.
- **Duas fontes discordam. E agora?** Publica-se só o ponto comum. O resto vira `observacoes` na ficha e uma linha em `decisions/`.
- **A ficha não diz o lado, ou parece trocado?** Confira dentro, fora, mesmo lado e lado oposto com duas fontes. Teste verde não prova técnica certa. Sem fonte, escreva sem citar o lado.
- **Técnica nova pode ir para os blocos 1 a 10?** Não. É o roteiro fechado do exame. Use o bloco 11 em diante.
- **Regra de competição por faixa?** Já foi recusada como selo na ficha. Só volte ao assunto com fato novo.
- **Modo competição, escudo de sequência e professor no ouvido?** Recusados. Não proponha de novo.
- **Laranja ou pêssego?** Nunca, em lugar nenhum. A única exceção é `--faixa-marrom`, no nível da técnica.
- **O que é treino livre?** Jogar, simulado, caderno, pré-treino, dominó, roleta, filmar, sinta e Além do tatame. Nada disso conta para meta, sequências ou domínio.
- **Posso baixar vídeo do YouTube?** Só do próprio dono ou com autorização escrita do autor. Fora isso, só incorporar.
- **Quantas chamadas ao Gemini?** O teto diário é um só para todos. Consulte `node tools/videos.mjs cota` e nunca rode um segundo executor.
