# Agentes do projeto de jiu-jitsu

[Guia da v43](docs/v43.md) · [Guia da v41](docs/v41.md) · [Guia da v40 para alunos e equipe](docs/v40.md) · [Publicação e restauração](docs/publicar.md)

O Tatame reúne 24 perfis para curadoria, revisão de projeto, eficiência e orientação técnica.
Os arquivos em `.claude/agents/` seguem o formato de subagente do Claude Code; o texto abaixo do cabeçalho também funciona como prompt em qualquer outra ferramenta.

| Nº | Agente | Arquivo | Papel |
| --- | --- | --- | --- |
| 1 | Curador de posições | `curador-posicoes.md` | Técnicas em alta e ajustes que mudam uma posição |
| 2 | Analista de lutas | `analista-lutas.md` | Lutas históricas de alto nível, analisadas momento a momento |
| 3 | Professor de quiz | `professor-quiz.md` | Fichas de entendimento e perguntas que fixam o fundamento |
| 4 | Designer de gamificação | `designer-gamificacao.md` | Propõe mecânicas novas (só implementa com aprovação) |
| 5 | Verificador de integridade | `verificador-integridade.md` | Valida dados, vídeos, grafo, perguntas e regras do app; bloqueia erros |
| 6 | Supervisor dos agentes | `supervisor-agentes.md` | Avalia os agentes e propõe ajustes nos prompts |
| 7 | Organizador da base | `organizador-base.md` | Nomes padronizados, duplicatas, grafo e trilhas coerentes |
| 8 | Diretor dos agentes | `diretor-agentes.md` | Aprova ou rejeita as propostas do supervisor, aplica as aprovadas e avalia o supervisor |
| 9 | Analista de jogo | `analista-jogo.md` | Perfil do jogo do aluno (guardeiro, passador, quedista, misto), o que encaixa e o que complica; faz pedidos aos agentes 1, 2 e 7 |
| 10 | Designer visual | `designer-visual.md` | Identidade visual e interface com cara de tatame, sem cara de IA; propõe e implementa depois de aprovado |
| 11 | Arquiteto do projeto | `arquiteto-projeto.md` | Estrutura do código, schemas, testes, CI e fluxo de desenvolvimento; ADRs e refatorações aprovadas |
| 12 | Analista de vídeo | `analista-video.md` | Propõe trechos com o Gemini para URLs públicas compatíveis ou analisa gravações próprias e autorizadas localmente |
| 13 | Otimizador de eficiência | `otimizador-eficiencia.md` | Mede custo x resultado de cada agente e propõe cortes de desperdício ao diretor |
| 14 | Verificador de vídeos | `verificador-videos.md` | Confere os candidatos com a YouTube Data API antes da coleta e separa falhas de consulta de vídeos indisponíveis |
| 15 | Pesquisador de vídeos | `pesquisador-videos.md` | Procura aulas substitutas no YouTube, prioriza canais de referência e encaminha alternativas para a análise e a regra automática de trechos |
| 16 | Estrategista | `estrategista.md` | Constrói um plano de combate com opções de defesa sustentadas pela base aprovada. |
| 17 | Analista de derrotas | `analista-derrotas.md` | Identifica sequências recorrentes antes de uma finalização sofrida e aponta oportunidades de prevenção. |
| 18 | Simulador | `simulador.md` | Constrói cenários de decisão com reações do parceiro, feedback e dificuldade progressiva. |
| 19 | Preparador de competição | `preparador-competicao.md` | Organiza uma preparação técnica por etapas de acordo com o tempo até o evento e o plano de combate. |
| 20 | Analista biomecânico | `analista-biomecanico.md` | Estima ângulos em coordenadas bidimensionais confiáveis e aponta limitações para revisão com o professor. |
| 21 | Personalizador | `personalizador.md` | Prioriza missões de estudo e prática conforme histórico, resultados recentes e oportunidades de revisão. |
| 22 | Explorador de lacunas | `explorador-lacunas.md` | Identifica buscas sem resultado e lacunas de defesa ou variação para orientar a pesquisa de vídeos. |
| 23 | Professor particular | `professor-particular.md` | Orienta o estudo com base nas fichas publicadas e no histórico recente disponível no aparelho. |
| 24 | Fiscal de qualidade | `fiscal-qualidade.md` | Audita a geração, duplicidades e vínculos de vídeo antes da publicação. |

## Fluxo entre os agentes

### Antes de usar um vídeo em uma pergunta

[Guia da curadoria, configuração das APIs e piloto no Windows](docs/curadoria-videos.md)

1. A sessão principal gera o catálogo com `node tools/videos.mjs catalogar`. Os agentes 1 e 2 encaminham links e IDs ao 14. Para uma nova associação, o 14 executa `node tools/videos.mjs candidato ID_YOUTUBE ID_TECNICA` e `node tools/videos.mjs verificar ID_YOUTUBE`.
2. No piloto, o 14 executa `node tools/videos.mjs verificar --piloto` com `YOUTUBE_API_KEY`. O 12 confere `node tools/videos.mjs cota` e usa `node tools/videos.mjs analisar --piloto --aguardar` com `GEMINI_API_KEY` para propor trechos dos vídeos disponíveis. Mantenha as chaves no ambiente local e os rascunhos em `videos/curadoria.json`, fora do Git e do site.
3. O Actions verifica as fontes, cruza evidências e gera os trechos, vínculos de quiz, aulas de defesa e substituições elegíveis. A integração na main é automática após os testes. O painel continua opcional e decisões anteriores são preservadas. O deploy do Firebase é separado.
4. Os agentes 7, 3 e 5 conferem técnica, vídeo e segundo da pergunta contra o trecho aprovado. Sem evidência aprovada, use perguntas gerais. Cada técnica mantém pelo menos cinco perguntas independentes do vídeo.

### Revisão e publicação

```
 [1 Curador de posições]   [2 Analista de lutas]
            \                    /
             v                  v
          inbox/ (propostas, nunca direto na base)
                     |
                     v
          [7 Organizador da base] ── une duplicatas, padroniza nomes, liga ao grafo
                     |
                     v
          [3 Professor de quiz] ── cria fichas + perguntas
                     |
                     v
          [5 Verificador de integridade] ── valida schema, vídeos, grafo, perguntas
                     |
                     v
          Sessão principal ── confere com fontes e move para data/
                     |
                     v
                  App publicado

 [9 Analista de jogo] ── lê os dados do aluno + base aprovada ──> reports/perfil/
          |  falta técnica, luta ou conexão?
          v
     inbox/pedidos/ ──> [1 Curador] [2 Analista de lutas] [7 Organizador] (atendem primeiro os pedidos)

 [4 Designer de gamificação] ── propõe mecânicas em proposals/gamificacao/
 [10 Designer visual] ── design system em design/, propostas em proposals/design/
 [11 Arquiteto] ── ADRs em docs/adr/, refatorações em proposals/arquitetura/, schemas em schema/

 [6 Supervisor] ── avalia todos ──> proposals/supervisao/
                                          |
                                          v
                 [8 Diretor] ── aprova/rejeita, aplica nos prompts, avalia o supervisor
                                          |
                                          v
                 decisions/ (e escala para uma pessoa quando a mudança é estrutural)
```

## Estrutura de pastas esperada

```
data/
  tecnicas/<bloco>.json      # base aprovada (fonte da verdade do app)
  lutas/<id>.json            # lutas analisadas aprovadas
  quiz/<id_tecnica>.json     # perguntas aprovadas
  glossario.json             # nomes oficiais + sinônimos (agente 7)
  ids_redirecionados.json    # ids unidos/removidos -> id atual (agente 7)
inbox/
  posicoes/                  # propostas do agente 1
  lutas/                     # propostas do agente 2
  organizacao/               # propostas do agente 7
  quiz/                      # rascunhos do agente 3
  pedidos/                   # pedidos do agente 9 para os agentes 1, 2 e 7
proposals/
  gamificacao/               # propostas do agente 4
  supervisao/                # propostas do agente 6 para o diretor
  design/                    # propostas do agente 10
  arquitetura/               # propostas do agente 11
  eficiencia/                # propostas do agente 13 para o diretor
reports/
  integridade/               # relatórios do agente 5
  supervisao/                # relatórios do agente 6
  perfil/                    # perfis de jogo do agente 9
  uso/                       # execucoes.csv: uma linha por execução de agente (regra 11)
  eficiencia/                # relatórios do agente 13
decisions/                   # decisões do agente 8
design/                      # design system (tokens, componentes) do agente 10
docs/adr/                    # decisões de arquitetura do agente 11
schema/                      # JSON Schema de técnica, luta e pergunta (agente 11)
state/                       # ponto onde cada agente parou (regra 12)
```

## Regras comuns a todos os agentes

1. **Nunca escrever direto em `data/`.** Tudo entra por `inbox/` ou `proposals/` e só vai para a base depois da validação (agente 5) e da conferência da sessão principal, com fontes nas dúvidas. Não há aprovação humana de conteúdo (regra do dono, 21/12/2026). As perguntas de quiz não são mostradas ao dono, que é o aluno.
2. **Nunca inventar links, IDs de vídeo, datas, resultados ou nomes de atletas.** Só usar o que foi encontrado em fonte aberta e citar a fonte (URL) em cada item. Sem fonte, o item não entra.
3. **Vídeos:** no app, apenas incorporar (embed) do YouTube; nunca re-hospedar. Usar `inicio_seg`/`fim_seg` para apontar o trecho. A única exceção é o analista de vídeo (12), que baixa temporariamente (e apaga) **só vídeos do próprio dono do app ou com autorização/licença do autor**, para tirar fotos e legenda; os Termos do YouTube não permitem baixar sem autorização. Para vídeos públicos compatíveis, use a URL nas APIs oficiais quando permitido. Se o processamento não for permitido, limite-se à página e à descrição, sem alegar que assistiu. Fotos e legendas ficam em `videos/` e `reports/videos/`, fora do repositório público.
4. **Português do Brasil**, com os nomes do `data/glossario.json` (nome em inglês/japonês entre parênteses quando ajudar).
5. Seguir o modelo de dados do prompt do app (campos da técnica, princípios fundamentais, conexões do grafo).
6. Usar a skill `jiu-jitsu-tecnicas` (ficha da técnica, princípios, tipos de pergunta) quando ela estiver disponível.
7. **Mudanças nos prompts dos agentes** passam pelo supervisor (propõe) e pelo diretor (decide e aplica). O diretor escala para uma pessoa quando a mudança afeta regras do produto, as regras comuns, a conferência do conteúdo, o próprio prompt do diretor, ou cria/desliga um agente.
8. Cada execução termina com um resumo curto: o que foi feito, quantos itens, o que ficou pendente e dúvidas técnicas com as fontes procuradas.
9. **Correção antes de crescer.** Enquanto o último relatório em `reports/integridade/` tiver erro bloqueante aberto, o curador (1) e o analista de lutas (2) só atendem pedidos de correção (ex.: vídeo substituto, ficha errada) e não propõem técnica nem luta nova. A regra deixa de valer quando o verificador passar um ciclo sem bloqueante.
10. **Código:** todo agente que altera código trabalha em branch própria e abre PR no GitHub (https://github.com/Danibart54/tatame-jiu-jitsu), segue a estrutura do arquiteto (11) e os tokens do design system (10), e só é publicado depois de passar pelo verificador (5).
11. **Registro de uso:** ao terminar, a sessão principal registra a execução com `node tools/uso.mjs registrar` (tokens reais informados pela ferramenta; sem eles, `--estimado`), e com `avaliar` anota quantos itens foram aprovados e rejeitados. O script recusa execução repetida; ninguém edita `reports/uso/execucoes.csv` à mão. O otimizador de eficiência (13) usa esse registro.
12. **Economia:** buscar antes de abrir arquivos, não reler o mesmo arquivo, processar só o que é novo desde a última execução (`state/<agente>.json`) e deixar trabalho mecânico para scripts (ex.: `tools/checar-quiz-inbox.mjs`, `tools/gerar-dados.mjs --verificar`).

## Ordem de criação

1. **Fase 1 – melhorar o que já existe (200 técnicas):** agente 3 (professor de quiz), agente 5 (verificador) e agente 7 (organizador).
2. **Fase 2 – crescer a base:** agente 1 (curador) e agente 2 (analista de lutas).
3. **Fase 3 – otimizar com dados de uso:** agente 4 (gamificação), agente 6 (supervisor), agente 8 (diretor) e agente 9 (analista de jogo, precisa de pelo menos 8 treinos registrados para um perfil confiável).
4. **Em paralelo, quando houver mudança de código ou de visual:** agente 11 (arquiteto) antes, agente 10 (designer visual) depois.

## Ritmo sugerido

| Agente | Frequência | Volume por execução |
| --- | --- | --- |
| 1 Curador | semanal | até 10 propostas; com bloqueante aberto, só pedidos de correção |
| 2 Analista de lutas | semanal | até 3 lutas; com bloqueante aberto, só pedidos de correção |
| 7 Organizador | semanal, depois do 1 e do 2 | toda a fila nova |
| 3 Professor de quiz | sob demanda (cada técnica nova ou reprovada) | — |
| 5 Verificador | antes de cada publicação + semanal | toda a base |
| 4 Gamificação | mensal | até 5 propostas |
| 6 Supervisor | quinzenal ou mensal | amostra de 5 itens por agente |
| 8 Diretor | logo depois de cada relatório do supervisor | todas as propostas do ciclo |
| 9 Analista de jogo | mensal ou a pedido do aluno | 1 perfil por aluno |
| 10 Designer visual | sob demanda | até 3 propostas |
| 11 Arquiteto | antes de mudança estrutural + mensal | até 3 ADRs/propostas |
| 12 Analista de vídeo | sob demanda, após verificação ou para gravação autorizada | até ~10 min de vídeo por vez |
| 13 Otimizador de eficiência | mensal, antes do supervisor | até 3 propostas |
| 14 Verificador de vídeos | antes da coleta e quando um vídeo falhar | piloto de 10 vídeos distintos |
| 15 Pesquisador de vídeos | após falha de disponibilidade, nota baixa ou ausência de demonstração | propostas privadas por técnica, sem publicação automática |
| 16 a 23 Equipe de treino | a cada revisão de projeto e execução da curadoria | cenário fictício local, sem dados de alunos |
| 24 Fiscal de qualidade | a cada revisão e publicação | [confere a entrega](docs/fiscal-qualidade.md) sem consumir a cota do Gemini |

Ajuste o ritmo à fila: se a conferência da sessão principal passar de um lote pendente, diminua a frequência dos agentes 1 e 2.

## Scripts de vídeo (usados pelo analista de vídeo)

| Script | O que faz |
| --- | --- |
| `scripts/transcrever.py <link>` | Gera `videos/<id>/legenda.srt` e `.json`: usa a legenda do YouTube em português; se não houver, baixa só o áudio e transcreve com o Whisper |
| `scripts/extrair_fotos.py <link> --legenda videos/<id>/legenda.srt` | Gera `videos/<id>/fotos/` (1-2 fotos por segundo, nomeadas pelo tempo) e `index.json` com a fala de cada momento |

Instalação: `ffmpeg` + `pip install yt-dlp faster-whisper`. Opções úteis: `--inicio 1:20 --fim 3:05`, `--fps 2`, `--modelo medium`. O vídeo e o áudio baixados são apagados no fim. Só use com vídeos seus ou autorizados.

## Memória compartilhada dos agentes

Antes de repetir uma análise, consulte `node tools/videos.mjs memoria G03`. A pesquisa aceita uma técnica, um vídeo ou texto. Sem filtro, mostra as fontes e o histórico do acervo. Leia a decisão original para conferir vigência e aprovação. O painel local conserva os motivos de rejeição e as versões dos trechos revisados. Notas do professor só têm o status da revisão em que foram registradas. Não publique a saída privada.

Consulte o [guia da fila gratuita](docs/curadoria-videos.md#automacao) para transferir o processamento. Os registros do aluno ficam separados dessa fila. Em Registrar treino, com Rola marcado, use Finalizações do dia para registrar cada ocorrência. Em Progresso, consulte a frequência de golpes e posições e abra as defesas disponíveis. O calendário permite corrigir treinos anteriores.


## Central da curadoria

Na instalação que transferiu a fila, atualize a cópia com `node tools/videos/automacao.mjs consultar` e execute `node tools/videos.mjs painel`. Abra http://127.0.0.1:8787/ na mesma máquina. Veja os critérios, a auditoria dos quizzes e as regras de pesquisa no [guia de curadoria](docs/curadoria-videos.md#qualidade). A central é administrativa e fica fora do Firebase Hosting.

No app, abra Progresso → Mapa de conhecimento → Explorar por posição. A estimativa usa acertos, revisões, tempo desde o último estudo e treino. Os pesos estão na tela. A estimativa não muda o critério oficial de domínio ou de exame.

A [coordenação dos 24 perfis](docs/curadoria-videos.md#coordenador) reúne oito funções de curadoria, quatro de projeto, onze de simulação local e uma de eficiência. Em Agentes, consulte indicadores, filtros por área e histórico. Também é possível executar `node tools/videos.mjs indicadores` na instalação de origem.

O workflow Revisão do Tatame verifica alterações da main e pull requests. Para reproduzir a revisão estática e a simulação de treino, execute `node tools/videos/desenvolvimento.mjs --ci`.

Na tela Hoje, a Missão de defesa usa as finalizações sofridas nos últimos 30 dias. Marque o golpe no treino para receber orientação. A análise usa o histórico disponível no aparelho e a base publicada. O app mantém a sincronização normal dos treinos. A central usa apenas um treino fictício para testar a orientação.
