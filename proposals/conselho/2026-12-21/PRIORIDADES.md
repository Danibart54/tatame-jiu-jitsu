# Pontos de melhoria dos 24 agentes – 2026-12-21

Conferidos pela sessão principal. Aguardam a ordem de prioridade do dono. Esforço: P, M ou G.

| Nº | Ponto | Prova | Esforço | Quem trouxe |
|---|---|---|---|---|
| 1 | Professor particular entende posição e tema, e pede o golpe em vez de mostrar defesa errada | 8 de 25 perguntas sem resposta; "como defender estrangulamento" devolve saída do norte-sul | M | professor-particular, explorador-lacunas |
| 2 | Um só foco por dia na tela Hoje, com aviso de poucos dados | treinador.js, evolucao.js, missoes.js e a sugestão escolhem cada um por si | M | personalizador, designer-gamificacao |
| 3 | Plano com a data do exame, em blocos de 7 dias | nenhuma data de exame em public/js | M | preparador-competicao |
| 4 | Pausa da semana por lesão ou viagem | estado.js, sequenciaSemanas para na primeira semana não cumprida | P | designer-gamificacao |
| 5 | Padrões não se perdem com um lance no meio e valem também para o que o aluno acerta | padroes.js zera a série em qualquer lance neutro | M | analista-derrotas, analista-jogo |
| 6 | DNA: tipo de passagem e perfil preliminar abaixo de 8 treinos | dna.js: toda passagem vira "de pressão"; rótulo com 3 treinos | P | analista-jogo |
| 7 | Simulador com mais pontos de partida e erro virando estudo | 9 inícios fixos em simulador.js | M | simulador |
| 8 | "Se não entrar, vá para X" (plano B) | só o tipo defesa é usado como resposta | M | estrategista |
| 9 | Reescrever perguntas com pista de vocabulário | 312 avisos de semelhança; não são erros | M | professor-quiz, verificador-integridade |
| 10 | Perguntas sobre momentos do vídeo | 0 de 2400; depende de trechos liberados | M | professor-quiz, analista-video |
| 11 | Vídeo em português | 82 técnicas sem nenhum, 36 nos níveis 1 a 3 | M | pesquisador-videos |
| 12 | Descobrir vídeo fora do ar antes do aluno e dar saída quando falha | 142 técnicas com um só vídeo; catálogo sem data de verificação | M | verificador-videos |
| 13 | Trechos para vídeos usados em várias técnicas | 57 vídeos repetidos, 0 vínculos com trecho | M | organizador-base, pesquisador-videos |
| 14 | Segurança específica por articulação e ligação com a mobilidade | mesmo texto em 67 fichas | M | analista-biomecanico |
| 15 | Mais lutas, com kimono e do exame | 5 lutas, 26 técnicas | M | analista-lutas |
| 16 | Análise do rola em vídeo do próprio aluno | scripts prontos, nenhum rola analisado | M | analista-video |
| 17 | Definir a paleta: a do app (v50) ou a v3-A | app.css usa pêssego e laranja; CLAUDE.md pede v3-A | M | designer-visual |
| 18 | Textos pequenos e um botão de 32 px | app.css | P | designer-visual |
| 19 | Glossário de apelidos completo | proposta cobre 103 entradas | M | organizador-base |
| 20 | Testes que faltam antes de publicar | testar-gerador fora do GitHub Actions; fiscal só na publicação | P | fiscal-qualidade, arquiteto-projeto, verificador-integridade |
| 21 | Limpar regras antigas dos agentes e a FILA.md; unir agentes parecidos | 7 prompts ainda pedem "aprovação humana" | P | supervisor-agentes, diretor-agentes |
| 22 | Medir o custo real dos agentes | tokens estimados em execucoes.csv | P | otimizador-eficiencia |
| 23 | Abertura mais leve no celular | service worker guarda todo o quiz (1,6 MB sem compressão) | M | arquiteto-projeto |
| 24 | Chave de calcanhar a partir da 50/50 | sem ficha; exige vídeo e cuidado com lesão | M | curador-posicoes |
| 25 | Modo competição | não existe | G | preparador-competicao |

## Fora da lista
- Defesa de kneebar e toe hold: já tem guia e está no lote de vídeos.
- "Lutas não aparecem na técnica": 26 fichas já mostram.
- "Busca não acha d'arce, anaconda, kneebar": acha.
- "Reação do parceiro vazia em todas": vazia em 11.
- 178 fichas sem aviso de segurança: nenhuma é finalização.
- Custo dos lotes de quiz: as 300 técnicas já terminaram.
