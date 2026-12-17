# Conselho 2026-12-16 – pauta para o dono avaliar

33 ideias dos 11 agentes, com as repetidas unidas: **30 itens**. Esforço: P (pequeno), M (médio), G (grande).
Detalhes completos (problema, evidência, risco) no arquivo de cada agente nesta pasta.

## A. Aprender melhor
| # | Ideia | Quem | Esforço | Decisão do dono |
|---|---|---|---|---|
| 1 | **Revisão volta no que você errou**: guarda as perguntas erradas e começa a próxima revisão por elas; na de 7 dias, 1 pergunta de técnica vizinha | professor-quiz | M | a pergunta vizinha conta para aprovar? |
| 2 | **"Refazer" não sobe a sequência 3→5→7**: só a 1ª tentativa do dia em cada posição conta | gamificação | P | (A) 1ª tentativa ou (B) 1ª aprovação do dia |
| 3 | **Desafio "Cadeia do parceiro"**: o app narra a reação dele e você escolhe a continuação, até 5 elos | gamificação | M | conta para a meta do dia? |
| 4 | **Âncora e drill na tela Hoje** + depois do treino "Testou? Saiu / Quase / Não tentei" | professor-quiz | P / M | "Saiu" vale para alguma meta? |
| 5 | **Modo tatame**: botão "Na aula", um passo por vez em letra grande, tela acesa | designer visual | M | quer e de onde abre |
| 6 | **Conquista de bloco em 3 etapas**: estudou → levou ao tatame → dominou | gamificação | M | quantas técnicas por etapa |

## B. O seu jogo
| # | Ideia | Quem | Esforço | Decisão do dono |
|---|---|---|---|---|
| 7 | **Placar do rola em toques**: onde começou, o que você conseguiu, o que fizeram com você | analista de jogo | M | lista dos resultados |
| 8 | **Perfil + cartão "Meu jogo"**: faixa, estilo e guardas; o app mostra o que encaixa e o que complica | analista de jogo | M | aprovar os campos de perfil |
| 9 | **Regra por faixa na técnica** (IBJJF 2027): selo "não vale em campeonato na sua faixa" (depende do 8) | curador | M | G11 fica no exame com selo? |
| 10 | **Revisão pela defesa**: finalizado de triângulo → estuda a defesa do triângulo; defesas que faltam viram pedido ao curador (depende do 7) | analista de jogo | P | — |

## C. Vídeos e lutas
| # | Ideia | Quem | Esforço | Decisão do dono |
|---|---|---|---|---|
| 11 | **Trechos marcados por você**: no player, "começa aqui / termina aqui"; ao errar no quiz, botão "ver o trecho" (une 3 ideias) | lutas + quiz + curador | M | aceita ser quem marca os trechos? |
| 12 | **Vídeo que não toca pula para o próximo** e registra a falha para o verificador | verificador + curador | P | — |
| 13 | **"Na luta de verdade" na ficha**: trecho de luta real onde a técnica aparece | analista de lutas | M | aprovar as 2 lutas já analisadas |
| 14 | **Lutas escolhidas pelo que você estuda** (começando pelas obrigatórias) | analista de lutas | P | só kimono ou também sem kimono |
| 15 | **"Mudou no tatame"**: aviso semanal quando uma técnica que você estuda mudou (regra, ajuste) | curador | P / M | técnica dominada volta para revisão? |

## D. Base de técnicas e mapa
| # | Ideia | Quem | Esforço | Decisão do dono |
|---|---|---|---|---|
| 16 | **Conexões com tipo**: continuação, defesa, variação (base para 8, 10 e 17) | organizador | M | — |
| 17 | **Posições como base + tela "Estou em…" / Mapa**: para cada posição, o que atacar, como sair, como defender (une 2 ideias) | organizador + designer | M / G | onde entram posições ambíguas |
| 18 | **Desenho de cada posição** (duas figuras, você em vermelho); piloto com 3 | designer visual | M | aprovar o piloto |
| 19 | **Mais checagens na base** (id reaproveitado já feito hoje; faltam duplicatas, saltos de nível, textos repetidos) | organizador | P | — |

## E. Saúde do app
| # | Ideia | Quem | Esforço | Decisão do dono |
|---|---|---|---|---|
| 20 | **Backup que restaura de verdade**: teste de ida e volta + "Desfazer importação" | verificador | P / M | importar = juntar ou voltar àquele ponto? |
| 21 | **Progresso que não estoura**: medidor de tamanho já; arquivo anual das análises depois | arquiteto | P + M | aprovar a mudança de formato (2ª parte) |
| 22 | **Uma só fonte para as técnicas**: tudo em `data/tecnicas/`, congelar `tools/fonte` | arquiteto | M | aprovar o congelamento |
| 23 | **Registro de erros no celular + versão visível** em Ajustes | arquiteto | P | — |
| 24 | **Checagens automáticas sem navegador**: contraste, tema escuro duplicado, lista do service worker | verificador | P | — |

## F. Time de agentes
| # | Ideia | Quem | Esforço | Decisão do dono |
|---|---|---|---|---|
| 25 | **Fila única de decisões do dono**, gerada por script, com a idade de cada item | diretor | P | — |
| 26 | **Suas regras escritas nos prompts** (ex.: o prompt do designer ainda manda usar laranja) | supervisor | P | "sem laranja" e "técnica nova fora dos blocos 1-10" são permanentes? |
| 27 | **Fonte e ressalvas vão junto para `data/`**; vídeo novo sem fonte é recusado | supervisor | P / M | aprovar item com "conferir" em aberto? |
| 28 | **Registro único de achados**, para os agentes não analisarem o mesmo problema 3 vezes | supervisor | P | — |
| 29 | **Qualidade antes de crescer**: com erro grave aberto, curador e analista de lutas só corrigem | diretor | P | aprovar a regra |
| 30 | **Primeira medição do time** (linha de base por agente) e ciclo mensal supervisor → diretor | diretor | P / M | — |

Já feito durante o conselho: trava no gerador contra id reaproveitado (parte do 19).
