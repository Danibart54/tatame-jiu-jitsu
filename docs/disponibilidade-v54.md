# Disponibilidade da análise de vídeo

A execução **Curadoria gratuita** exibe no resumo as reservas, a quantidade de respostas HTTP 503 e 429 nas últimas 24 horas e a próxima janela elegível em UTC. O horário indica quando a pausa termina. A execução seguinte depende da agenda, do vídeo e do orçamento disponível. Uma resposta recebida ainda passa pelas validações de qualidade.

O comando `node tools/videos/disponibilidade.mjs` reproduz o diagnóstico a partir da última cópia privada em `videos/remoto`. Ele usa o relógio local para calcular janelas e lê apenas o estado salvo. Operações posteriores à cópia podem ter alterado o consumo.

- **503** indica indisponibilidade do serviço. A [política da fila](curadoria-videos.md) preserva o trabalho parcial. Se uma rodada abrir uma pausa com três ou quatro 503 consecutivos nas últimas 24 horas, o executor remoto espera pelo menos duas horas desde a última reserva. Com cinco ou mais, espera quatro horas. Consultas repetidas não estendem essa espera.
- **429** indica um limite de uso. O controlador conserva as reservas, considera a indicação do provedor e espera a renovação diária do Pacífico se desconhecer o tipo de limite. Sempre prevalece a pausa mais longa.
- **Sem medição** indica ausência de contagem de tokens informada pelo serviço. A reserva permanece no orçamento, inclusive em erros.

## Alternativas avaliadas

A [tabela de preços padrão](https://ai.google.dev/gemini-api/docs/pricing) indica entrada e saída gratuitas no Free Tier para os três modelos abaixo. As fichas indicam vídeo e saída estruturada. O projeto confirmou o plano e as cotas somente para o primeiro.

| Modelo | Uso no Tatame |
|---|---|
| [Gemini 3.6 Flash](https://ai.google.dev/gemini-api/docs/models/gemini-3.6-flash) | Único autorizado. Teto local de 4 pedidos e 225.000 tokens de entrada por minuto, 18 pedidos por dia. |
| [Gemini 3.8 Flash](https://ai.google.dev/gemini-api/docs/models/gemini-3.8-flash) | Reserva ativada em 22/12/2026, ver `decisions/2026-12-22.md`. |
| [Gemini 3.5 Flash-Lite](https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite) | Candidato para avaliar precisão de detalhes e custo de tokens. Desativado. |

O [aviso de descontinuação](https://ai.google.dev/gemini-api/docs/deprecations) informa que o endpoint do 3.5 Flash encaminha pedidos ao próprio 3.6 Flash, portanto não oferece redundância independente. O 3.5 Flash-Lite é outro modelo.

Antes de qualquer migração, confirmar autorização e [cotas vigentes do projeto](https://aistudio.google.com/rate-limit), revalidar preços e testar a compatibilidade do conector com [URLs públicas do YouTube e recortes](https://ai.google.dev/gemini-api/docs/video-understanding), baixa resolução e o [esquema JSON](https://ai.google.dev/gemini-api/docs/structured-output). A documentação de vídeo informa oito horas diárias no plano gratuito. O Tatame reserva no máximo 25.920 segundos e mantém a janela móvel compartilhada. Nunca somar orçamentos para contornar uma pausa. A análise documental não consumiu chamadas de teste.
