# Roda: Uma entrega que junte o trabalho do time inteiro

Data: 2026-12-25 · Tamanho: completa (24 de 24 agentes) · Regras: `equipe/roda.md`

## Cartão da rodada

Quem coordena atualiza este cartão entre as fases. É só ele que passa para a fase seguinte.

- **Pergunta:** que entrega nova, com primeira versão em um dia de trabalho, junta o que os 24 agentes já produzem (fichas, bonecos 3D, ligações, quiz, lutas, vídeos, histórico do aluno) e muda o jeito de estudar? De preferência, com um motor que sirva a outro projeto.
- **Para quem:** o único aluno do app, que estuda sozinho, usa iPhone e computador e tem exame de faixa pela frente.
- **Pronto quando:** a primeira versão estiver no ar, com teste, e houver medida e data de conferir.
- **O que já sabemos (até 5 fatos com prova):**
  1. **Falta treinar a decisão.** O app mede técnica por técnica. Cadeia, dominó, árvore e mapa não usam boneco nem lutas, e nenhuma tela toca uma sequência em 3D de técnica em técnica.
  2. **Dá para emendar.** 126 continuações terminam na posição em que a próxima começa. Alinhando os corpos, 89 emendam com movimento natural (distância média 46; dentro de uma técnica o normal é 40).
  3. **O boneco conduz, o vídeo apoia.** 300 técnicas têm boneco (21 com duas fontes, o resto com aviso). Só 31 têm trecho de vídeo aprovado.
  4. **Há luta real para mostrar.** 31 momentos ligados à base e dois caminhos quase todos do exame: P17 → L18 → M01 → M03 → M05 e C01 → C11 → S08.
  5. **O que já deu errado:** esconder coisa em Hoje, pedir aprovação de conteúdo e medir quantidade em vez de entendimento.
- **Limites:** grátis, no navegador, funciona sem internet, sem mudar meta, sequências, revisão ou domínio, sem mostrar pergunta de quiz fora do quiz. Recusados: professor no ouvido, modo competição, escudo de sequência.
- **Opções na mesa:**
  - **A. Luta em cena.** O boneco para antes do desfecho, o parceiro reage, o aluno escolhe, vê a consequência da escolha (certa ou errada) e a próxima cena começa onde esta acabou. No fim, a decisão que mudou o rumo.
  - **B. Minha saída.** Parte do golpe sofrido ou do foco do dia, mostra a defesa e até três continuações em movimento contínuo, sem pergunta, e termina em uma missão para o treino.
  - **C. Luta real em 3D.** As sequências das cinco lutas aprovadas, passo a passo com o boneco.
- **Escolha até agora: A, Luta em cena, no lugar da "Cadeia do parceiro"** (mesma rota `#/cadeia`, mesmo registro e recorde; nenhum jogo a mais na tela Jogar).
  - **Cena:** o boneco faz a técnica e para quando o parceiro reage (`reacao_parceiro`). O aluno escolhe entre três nomes. A certa é a `continuacao` da ficha.
  - **Erradas:** "outra reação" (sai da mesma posição, mas responde a outra reação: meio certo) e "não encaixa" (começa em outra posição, pela regra do Dominó).
  - **Consequência:** certo emenda os corpos na técnica seguinte. Errado mostra por que não, com frase da ficha, e o aluno escolhe de novo. Só a primeira escolha vale.
  - **Emenda pronta:** `public/js/jogos/emenda.js` (`encaixe`, `assentar`). Cortando a técnica no momento da reação, 242 das 300 ligam com a continuação, 168 das 198 do exame. As correntes vão de 1 a 9 decisões.
  - **Partida:** foco do dia; sem foco, fila do plano do exame; sem histórico, uma obrigatória.
  - **Fim:** replay da luta sem parar, a decisão que mudou o rumo e uma missão para o treino.
  - **Guarda:** o mesmo `estado.cadeia.partidas` (`{ inicio, elos: [{ de, certa, escolhida, acertou }] }`).
- **Não vamos fazer:** jogo novo em Jogar, contra-ataque inventado, sincronizar vídeo com boneco, mexer em Hoje. As opções B e C viram portas do mesmo motor depois.

## Pegada

Entender o problema antes de propor.

### Analista de jogo (`analista-jogo`)

*Para quem é, o que essa pessoa já faz e o que ela precisa agora?*

- Achado: o app deixa estudar, revisar e se testar, mas mede técnica por técnica. Falta treinar a decisão no meio da luta: estou aqui, ele reagiu assim, e agora?
- Prova: `public/js/regras/exame.js:46-50`, `simulado.js:7`, `padroes.js:56`, `mapa-jogo.js:1`
- Proposta: um rola pensado de 3 a 5 minutos: o boneco mostra a posição, o parceiro reage, o aluno escolhe, vê a consequência e descobre em que decisão o rumo mudou.
- Risco: virar cópia do Efeito dominó. Só vale se mostrar a consequência da escolha errada.
- Confiança: alta no que o app registra; média na lacuna.
- Objeção de Analista de derrotas: 
- Resposta: 

### Analista de derrotas (`analista-derrotas`)

*Onde isso já deu errado, e o que veio antes do erro?*

- Achado: as três maiores refações vieram de premissa não testada: Hoje recolhida (voltou em 26 minutos), quiz que se acertava pelas palavras e aprovação humana de conteúdo.
- Prova: `decisions/2026-12-22.md:81`, `decisions/2026-12-24.md:48`, commits eab49de e b832552
- Proposta: somar uma entrada sem esconder nada de Hoje, não pedir aprovação e definir a medida antes.
- Risco: são só três casos. Entregar em um commit só, fácil de desfazer.
- Confiança: alta nos fatos, média na causa.
- Objeção de Analista biomecânico: 
- Resposta: 

### Curador de posições (`curador-posicoes`)

*O que mudou lá fora que mexe com este tema?*

- Achado: lá fora é comum fluxograma com vídeo montado pelo próprio aluno. Não achei quem encadeie cena, escolha, reação, cena seguinte e explicação. Parar antes do desfecho e prever tem efeito medido em outros esportes.
- Prova: [meta-análise de 12 estudos](https://pmc.ncbi.nlm.nih.gov/articles/PMC11467115), [simulador caseiro](https://github.com/gem0303/bjj-training-game)
- Proposta: uma luta que para e pergunta, e a próxima cena começa onde esta acabou.
- Risco: nenhum dos 12 estudos é de luta e há sinal de viés de publicação. Não prometer melhora no tatame.
- Confiança: alta para outros esportes, baixa em "ninguém faz".
- Objeção de Verificador de vídeos: 
- Resposta: 

### Analista de lutas (`analista-lutas`)

*Que caso real mostra isso dando certo ou errado?*

- Achado: as cinco lutas têm 42 momentos, 31 ligados à base. Duas sequências reais cabem quase todas no exame: P17 → L18 → M01 → M03 → M05 e C01 → C11 → S08.
- Prova: `data/lutas/`
- Proposta: usar esses caminhos como exemplo de luta real.
- Risco: só 4 dos 42 momentos têm tempo no vídeo. Não prometer o segundo exato.
- Confiança: alta nas contagens, média como aula.
- Objeção de Verificador de integridade: 
- Resposta: 

### Analista de vídeo (`analista-video`)

*O que dá para ver na gravação ou no registro, e com que certeza?*

- Achado: 43 trechos em 31 técnicas. Só oito juntam trecho e boneco de duas fontes: S01, S02, S04, S08, S09, R01, R03 e G05.
- Prova: `videos[].recortes` em `public/data/tecnicas.json` cruzado com `public/data/bonecos.json`
- Proposta: o boneco conduz os passos; o vídeo entra depois, como "veja no professor", só onde há trecho. Dizer na tela de onde vem cada boneco.
- Risco: o trecho só tem início e fim. Não sincronizar vídeo e boneco segundo a segundo.
- Confiança: alta nas contagens, média em o trecho mostrar a técnica.
- Objeção de Fiscal de qualidade: 
- Resposta: 

### Analista biomecânico (`analista-biomecanico`)

*Que número mede isso, e qual é a margem de erro?*

- Achado: 126 continuações terminam na posição em que a próxima começa. Girando e deslizando o par inteiro no tatame, a distância média das juntas é 46; dentro de uma técnica o normal é 40.
- Prova: medição com `posesMontadas()` e `esqueleto()` em 297 pares, 30 pontos por par
- Proposta: emendar com movimento até 60 de média (89 pares). Acima disso, corte com aviso.
- Risco: a média esconde uma junta longe. Falta conferir a olho.
- Confiança: alta nos números, média nos limites.
- Objeção de Analista de vídeo: 
- Resposta: 

### Explorador de lacunas (`explorador-lacunas`)

*O que está faltando, e o que só parece faltar?*

- Achado: cadeia, dominó, árvore e mapa não usam boneco nem lutas. Nenhuma tela toca a sequência em 3D de técnica em técnica.
- Prova: `public/js/telas/cadeia.js`, `domino.js`, `arvore.js`, `mapa-jogo.js`; `node tools/videos.mjs lacunas`
- Proposta: partir do golpe sofrido ou do foco, passar pela defesa e seguir até três continuações em movimento.
- Risco: 110 ataques ainda não têm ligação de defesa.
- Confiança: alta nos números, média na lacuna.
- Objeção de Organizador da base: 
- Resposta: 

### Verificador de vídeos (`verificador-videos`)

*As fontes que vamos usar existem, abrem e são de quem dizem ser?*

- Achado: 31 técnicas têm trecho aprovado, 29 delas do exame. Quase todos os vídeos são anteriores ao registro de fonte.
- Prova: contagem em `data/tecnicas/`, `data/boneco/` e `data/videos/`
- Proposta: mostrar trecho só onde há aprovado e não prometer vídeo conferido.
- Risco: depender de trecho cobre 10% da base.
- Confiança: alta nas contagens; nada sobre disponibilidade hoje.
- Objeção de Pesquisador de vídeos: 
- Resposta: 

## Desequilíbrio

Abrir opções e escolher uma.

### Estrategista (`estrategista`)

*Qual é o plano, e qual é o plano B se ele travar?*

- Achado: A soma 9; B e C somam 8. Só A treina a decisão. B e C viram a segunda e a terceira porta do mesmo motor.
- Prova: 140 técnicas do exame têm reação do parceiro e continuação saindo da mesma posição
- Proposta: motor puro, uma luta feita à mão, depois as geradas, e fechar com a decisão que mudou o rumo.
- Risco: não inventar consequência para a escolha errada. Plano B: trocar a emenda por corte com o nome da posição.
- Confiança: alta nas contagens, média na escolha.
- Objeção de Simulador: a B entrega mais para quem acabou de sofrer um golpe.
- Resposta: entra como ponto de partida: a luta começa na defesa do golpe sofrido, quando houver.

### Designer de gamificação (`designer-gamificacao`)

*O que faz a pessoa voltar amanhã e entender melhor?*

- Achado: a Cadeia do parceiro já pergunta a continuação, mas só em texto, e acaba no primeiro erro. O novo é ver a consequência, voltar e seguir a luta.
- Prova: `public/js/telas/cadeia.js:85` e `:130`
- Proposta: três opções por cena. Errou, vê por quê e escolhe de novo; só a primeira escolha vale; sem vidas. No fim, replay sem parar e a decisão errada marcada. Ela volta em outro dia.
- Risco: a opção errada pode servir na vida real. A tela diz que a ficha continua com X, nunca que só existe uma certa.
- Confiança: alta no que já existe, média no resto.
- Objeção de Personalizador: serve só para quem já tem registro de treino?
- Resposta: não. O histórico ordena a fila, mas não é condição para jogar.

### Pesquisador de vídeos (`pesquisador-videos`)

*Existe alternativa melhor do que a que temos?*

- Achado: há alternativa mais barata do que tela nova: levar a cena 3D para dentro da Cadeia do parceiro.
- Prova: `telas/cadeia.js:74`, `jogos/vista3d.js:55`, `jogos/domino.js:28`
- Proposta: reaproveitar `montarVista`, o registro de partidas da Cadeia e a regra do Dominó que diz o que não serve naquela posição.
- Risco: o alinhamento dos corpos é código novo.
- Confiança: alta nas funções, média no encaixe.
- Objeção de Verificador de vídeos: nenhuma nova.
- Resposta: o encaixe foi medido depois: 242 das 300 técnicas ligam com a continuação.

### Personalizador (`personalizador`)

*De tudo isso, o que vem primeiro para esta pessoa?*

- Achado: o app já escolhe o ponto de partida do dia. A luta não deve criar outra prioridade.
- Prova: `public/js/regras/foco.js:27`, `exame.js:116`
- Proposta: começar pelo foco do dia; sem foco, pela fila do plano do exame; sem histórico, por uma obrigatória, dizendo que é sugestão.
- Risco: repetir o mesmo começo por dias.
- Confiança: alta na ordem.
- Objeção de Estrategista: começar pelo histórico pode abrir tela vazia: 110 ataques não têm defesa ligada.
- Resposta: por isso há três degraus, e o último sempre existe.

### Preparador de competição (`preparador-competicao`)

*Quanto tempo temos e em que ordem isso cabe?*

- Achado: cabe em uma entrega se for motor com pouco conteúdo. O incerto é emendar os corpos.
- Prova: `boneco.js:115`, `vista3d.js:101`
- Proposta: motor com teste, tela mínima em Jogar, conferência a olho, testes e publicação. Jogar depois das revisões e da meta do dia.
- Risco: tomar o tempo do quiz sem contar para a meta.
- Confiança: média.
- Objeção de Otimizador de eficiência: nenhuma nova.
- Resposta: a tela diz que é treino livre.

## Entrada

Construir a opção escolhida.

### Arquiteto do projeto (`arquiteto-projeto`)

*Como isso entra no que já existe sem virar bagunça?*

- Achado: 
- Prova: 
- Proposta: 
- Risco: 
- Confiança: 
- Objeção de Otimizador de eficiência: 
- Resposta: 

### Designer visual (`designer-visual`)

*Como a pessoa entende e usa isso em dez segundos?*

- Achado: 
- Prova: 
- Proposta: 
- Risco: 
- Confiança: 
- Objeção de Analista de jogo: 
- Resposta: 

### Organizador da base (`organizador-base`)

*Que nome isso tem, onde mora e o que já existe igual?*

- Achado: 
- Prova: 
- Proposta: 
- Risco: 
- Confiança: 
- Objeção de Explorador de lacunas: 
- Resposta: 

### Professor de quiz (`professor-quiz`)

*Que pergunta prova que a pessoa entendeu?*

- Achado: 
- Prova: 
- Proposta: 
- Risco: 
- Confiança: 
- Objeção de Simulador: 
- Resposta: 

### Professor particular (`professor-particular`)

*Como explico isso em três frases para quem nunca viu?*

- Achado: 
- Prova: 
- Proposta: 
- Risco: 
- Confiança: 
- Objeção de Professor de quiz: 
- Resposta: 

## Controle

Tentar quebrar antes que quebre sozinho.

### Simulador (`simulador`)

*O que acontece quando a pessoa faz diferente do esperado?*

- Achado: 
- Prova: 
- Proposta: 
- Risco: 
- Confiança: 
- Objeção de Analista de derrotas: 
- Resposta: 

### Verificador de integridade (`verificador-integridade`)

*Está certo de verdade, e que prova temos?*

- Achado: 
- Prova: 
- Proposta: 
- Risco: 
- Confiança: 
- Objeção de Fiscal de qualidade: 
- Resposta: 

### Fiscal de qualidade (`fiscal-qualidade`)

*O que foi entregue é o que está na fonte?*

- Achado: 
- Prova: 
- Proposta: 
- Risco: 
- Confiança: 
- Objeção de Verificador de integridade: 
- Resposta: 

## Ajuste

Decidir, medir e ensinar o time.

### Otimizador de eficiência (`otimizador-eficiencia`)

*O que custou caro e trouxe pouco?*

- Achado: 
- Prova: 
- Proposta: 
- Risco: 
- Confiança: 
- Objeção de Supervisor dos agentes: 
- Resposta: 

### Supervisor dos agentes (`supervisor-agentes`)

*Quem ajudou, quem repetiu e o que mudar no time?*

- Achado: 
- Prova: 
- Proposta: 
- Risco: 
- Confiança: 
- Objeção de Diretor dos agentes: 
- Resposta: 

### Diretor dos agentes (`diretor-agentes`)

*O que fica decidido, e como saberemos se funcionou?*

- Achado: 
- Prova: 
- Proposta: 
- Risco: 
- Confiança: 
- Objeção de Supervisor dos agentes: 
- Resposta: 

## Decisão

| Decisão | Por quê | Medida | Conferir em |
| --- | --- | --- | --- |
| | | | |

## O que o time aprendeu

Até três linhas. Cada uma vai para as dúvidas respondidas do agente ou para `equipe/contexto.md`.
