# Conselho 2026-12-16 – Designer de gamificação (agente 4)

Ponto de vista: gamificação que ensina. Cada ponto ganho no app deve vir de lembrar de verdade, ligar técnicas ou levar
a técnica para o tatame, e não de repetir a mesma tela. Li `PAUTA.md`, `CLAUDE.md`, `README.md`, `public/js/estado.js`,
`public/js/telas/` (analise, hoje, estudar, progresso, calendario, treino) e `reports/integridade/2026-12-16.md`.
Nada foi implementado.

---

### 1. Para subir a sequência 3→5→7, vale a primeira tentativa do dia em cada posição
- **Problema:** em `estado.js`, `registrarAnalise()` (bloco `if (aprovada) { s.progresso += 1 … }`) soma 1 grau a cada
  aprovação, inclusive no "Refazer" da mesma posição (I-3 do relatório de integridade). A tela de resultado
  (`analise.js`, `renderResultado`) mostra antes o cartão "Revise o que errou" com as respostas certas. Depois o
  "Refazer" sorteia 5 das 6 perguntas da mesma técnica, ou seja, pelo menos 4 repetidas. Isso mede se o aluno
  reconhece a resposta que acabou de ver, não se ele lembra. Dá para fechar uma sequência de 3 com uma técnica só e subir
  para 7 com 25 refações (5 sequências × 5). A meta do dia já conta só posições diferentes
  (`analisesFeitasNoDia`). Por isso as duas contagens mostradas na tela Hoje ("Meta do dia" e "Sequência de análises:
  x de y aprovadas") contam coisas diferentes.
- **Ideia:** só a **primeira análise do dia de cada posição** pode somar grau na sequência. Se ela for aprovada, soma.
  Se for reprovada, a posição já volta amanhã pela revisão, e aprovar nesse dia soma normalmente. O botão "Refazer"
  continua, mas passa a se chamar "Refazer para treinar (não soma na sequência)", e a ponta do cabeçalho não ganha
  grau. A mesma checagem entra como teste em `tools/testar-regras.mjs`: aprovar, refazer e aprovar de novo soma 1, não 2.
- **Por que ajuda:** a sequência passa a premiar **recuperação ativa** (lembrar sem ter acabado de ver a resposta) e
  **variedade de posições**. O "Refazer" continua sendo um bom **feedback imediato**, só deixa de valer ponto. Fica
  uma regra só para o aluno entender: "posições diferentes no dia" vale para a meta e para a sequência.
- **Esforço:** P (uma checagem em `registrarAnalise` olhando `estado.analises` do dia, o texto do botão e 1 teste).
  **Risco:** o aluno que reprova e acerta no "Refazer" pode achar injusto não ganhar o grau. O texto do resultado tem
  que dizer "amanhã ela volta e aí conta". Em sessões longas de uma posição só, a sequência anda mais devagar, e isso é
  o efeito que se quer.
- **Precisa do dono:** escolher entre **(A)** primeira tentativa do dia de cada posição (recomendo) e **(B)** primeira
  *aprovação* do dia de cada posição (mais branda: reprovar e acertar no Refazer ainda soma). Se o histórico de
  `sequencia` já salvo fica como está (recomendo não recalcular nada) ou é recalculado.

---

### 2. "Cadeia do parceiro": desafio de encadear técnicas pela reação do parceiro
- **Problema:** a base já tem o que o jiu-jitsu tem de mais valioso para conectar técnicas: 282 técnicas com
  `reacao_parceiro` preenchido e `continuacao` + `conexoes` simétricas (grafo conexo, conferido pelo verificador). O
  aluno só vê isso solto. Aparece numa linha da ficha (`fichaHtml`: "Se o parceiro… → continuação") e numa pergunta
  do tipo `continuacao`, que só cai quando o sorteio escolhe essa entre as 6 perguntas. As trilhas por sequência,
  que são o único treino de encadeamento, cobrem 137 das 290 técnicas (M-4: 153 ficam de fora; o bloco 2 tem 3 de 15).
  Nada no app treina pensar **duas ou três jogadas à frente**, que é o que decide o rola.
- **Ideia:** um modo novo em Estudar → "Desafio: cadeia do parceiro" (o sorteio é permitido porque é modo desafio).
  O app sorteia uma técnica de partida entre as estudadas e narra a reação do parceiro (`reacao_parceiro`). O aluno
  escolhe a continuação entre 4 opções: a certa é a `continuacao`, e duas das alternativas erradas vêm das `conexoes` da
  própria técnica, que são ligadas a ela mas não respondem àquela reação. Acertou: a cadeia anda para a técnica
  escolhida e a reação seguinte aparece. A cadeia vai até 5 elos ou até chegar a uma finalização. Errou: mostra o
  elo certo com a explicação do grafo, e a cadeia termina ali sem perder nada. O app guarda o recorde de elos e a lista de "elos fracos"
  (onde errou), que aparece como sugestão na tela Hoje.
- **Por que ajuda:** treina **conexão** (o grafo vira jogo, não diagrama), **recuperação ativa** (decidir sem a ficha
  aberta) e **feedback imediato** em cada elo. Usa só conteúdo que já foi aprovado, então não depende de quiz novo nem
  de vídeo, e funciona inclusive nas 14 técnicas que hoje estão sem vídeo que toque. Os "elos fracos" ligam o desafio de
  volta à revisão espaçada.
- **Esforço:** M (tela nova em `public/js/telas/`, gerador de alternativas a partir de `continuacao`/`conexoes`/bloco,
  recorde no estado com migração simples). Para medir: guardar no registro de cada cadeia os elos acertados e os
  errados. Métrica: o acerto nas perguntas `continuacao` do quiz comum, antes e depois. Hoje `analises` guarda só o total
  de acertos, então seria preciso registrar também o tipo das perguntas erradas.
- **Risco:** onde a `reacao_parceiro` estiver genérica ou o grafo tiver ligações fracas, o aluno vai "errar" por culpa
  do dado. Por isso, antes de abrir para a base toda, vale começar pelas 27 trilhas por sequência (0 saltos sem
  conexão) e pedir ao organizador-base (7) uma lista das reações ambíguas. As 57 finalizações sem defesa ligada fazem
  cadeias terminarem cedo; isso não é erro, só fim de linha.
- **Precisa do dono:** se a cadeia **conta para a meta do dia / dia de estudo** (recomendo que **não** conte para a
  meta de análises nem para a sequência 3→5→7, para não mudar essas regras, e que conte como **dia de estudo da meta
  semanal**). Se um elo errado **agenda a técnica de partida para revisão** ou só aparece como sugestão (recomendo só
  sugestão).

---

### 3. Conquista de bloco em três faixas: estudou, levou ao tatame, dominou
- **Problema:** em `definicoesConquistas()`, das 39 conquistas, 21 premiam **volume** (treinos, análises, mobilidade,
  dias, semanas, nível de sequência). As 18 de **aprendizado** (uma por bloco) só saem quando **todas** as técnicas do
  bloco estão dominadas. No bloco 10 (Quedas, 20 técnicas) isso pede pelo menos 80 análises aprovadas em datas espaçadas,
  ou seja, meses sem nenhum sinal intermediário. Isso contraria a ideia de **metas alcançáveis**. Além disso, a conquista
  "N análises" diz "Analisou N posições", mas conta toda análise, inclusive refeitas e reprovadas (M-7). E o app já
  pergunta no registro do treino se o aluno **tentou** a técnica planejada (`treino.js`, `plano.tentou`/`funcionou`),
  mas essa resposta não aparece em nenhum progresso nem em nenhuma conquista.
- **Ideia:** cada bloco ganha três faixas, que acendem no "Mapa de domínio por bloco" (`progresso.js`):
  **Estudou** (todas as técnicas do bloco aprovadas ao menos uma vez), **Levou ao tatame** (N técnicas do bloco
  marcadas como "Tentei" no registro do treino, valendo também a técnica planejada) e **Dominou** (a regra de hoje). A
  conquista "N análises" passa a contar **posições diferentes aprovadas**, e o texto fica igual ao que é contado.
- **Por que ajuda:** quebra uma meta de meses em degraus que o aluno vê subir (**metas alcançáveis**). Mais importante,
  a faixa do meio é a primeira recompensa do app que liga o **estudo ao rola**: o aluno ganha por *tentar* a técnica no
  treino, não por acertar a técnica nem por passar tempo na tela. Contar "Tentei", e não "Funcionou", evita premiar só
  o dia em que o parceiro facilitou, e não pune quem tentou e não conseguiu.
- **Esforço:** M (novas definições de conquista, contagem de `plano.tentou` por bloco nos treinos, faixas no mapa e
  migração para quem já tem `analises-10/50/100`). **Risco:** "Tentei" é autodeclarado e dá para marcar sem ter
  tentado. Como só existe um aluno e o ganho é pessoal, o risco é baixo, mas o N não pode ser alto demais. Blocos como
  Defesa pessoal (2) e Quedas (10) nem sempre aparecem no rola, e para eles a faixa pode ficar parada. Nenhuma faixa
  some com o tempo (lesão, viagem ou descanso não tiram nada); só "Dominou" continua dependendo da revisão, como já é hoje.
- **Precisa do dono:** o N da faixa "Levou ao tatame" (sugiro 3 técnicas do bloco, ou 1 nos blocos 2 e 10); se treino
  registrado **depois do dia** vale para essa faixa (sugiro que **sim**: aqui não é sequência, é registro do que
  aconteceu); se quem já ganhou "100 análises" pela regra antiga mantém a conquista (sugiro manter).

---

Observação para a sessão principal: o item I-4 do relatório (treino retroativo como "escudo") já está coberto no
código. `contaNaSequencia()` em `estado.js` só conta o treino registrado no próprio dia (`criadoEm`), e o
`calendario.js` avisa "Registrado depois do dia: não conta na sequência de dias". Por isso não trago ideia nova para ele;
o que falta é um teste disso em `tools/testar-regras.mjs` (o item 8 da lista de testes do verificador).

## Resumo
1. Para subir a sequência 3→5→7, vale a primeira tentativa do dia em cada posição – Esforço P
2. "Cadeia do parceiro": desafio de encadear técnicas pela reação do parceiro – Esforço M
3. Conquista de bloco em três faixas: estudou, levou ao tatame, dominou – Esforço M
