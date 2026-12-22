# Guias por versão (v40 a v55)

Histórico, da mais nova à mais antiga. O que vale hoje está em `CLAUDE.md` e `decisions/`.

<a id="v55"></a>

## v55 · Professor e prática de decisões

### Onde encontrar

- **Hoje → Professor particular** apresenta até três sugestões. Use as setas para alternar entre elas ou pergunte “O que treinar hoje?” e “Quais são minhas lacunas?”. A sugestão informa o motivo e dá acesso à ficha e às formas de prática.
- **Progresso → Meu jogo → Minhas lacunas técnicas** abre a comparação entre ataques e defesas. O painel distingue falta de estudo e ausência de uma defesa liberada na biblioteca para a modalidade selecionada.
- **Estudar → Prática → Árvore de decisões** permite buscar uma técnica, explorar as ligações e voltar uma etapa. O endereço registra o caminho, por exemplo `#/arvore/Q07~NE08`. Cada passo é validado na abertura. Trocar de papel ou ver uma variação não significa que um golpe deva seguir o outro.
- **Estudar → Prática → Laboratório de posições** permite escolher posição e técnica, responder, receber uma explicação e tentar novamente. Também é possível abrir a prática na ficha da técnica. Após responder, use “Trocar de papel” quando houver ligação verificada entre ataque e defesa.

### Critérios do professor

As recomendações são calculadas no aparelho. O recurso lê o histórico já disponível, sem enviar perguntas ou treinos a um modelo externo. A conversa desaparece ao sair da tela. A prática livre preserva notas, metas e revisões do quiz.

O motor prioriza técnicas sofridas, dificuldades registradas, resultados abaixo de 80% no último quiz recente, lacunas com defesa disponível, revisões pendentes e aplicação. Considera os últimos 30 dias de treinos e quizzes e o progresso acumulado das técnicas. Uma técnica repetida no mesmo treino conta como uma sessão para medir recorrência.

Um ataque é considerado forte para esta comparação se estiver dominado nas revisões ou se houver sucesso em pelo menos dois treinos distintos no período. Basta uma defesa compatível com domínio, aplicação bem-sucedida recente ou aprovação para indicar cobertura. Quando há quiz recente, a comparação usa o último resultado em vez do total de aprovações anteriores. Uma defesa ausente do catálogo gera uma orientação para o treino com professor. O indicador não certifica capacidade de execução.

### Cobertura e verificação

Na base da v55, as 300 fichas oferecem 1.011 questões existentes de situação, erro ou continuação elegíveis para a prática. A árvore encontra ao menos um ramo para 293 fichas no foco geral. As demais oferecem busca para escolher outro ponto de partida. O modo offline depende da instalação completa do cache. A reprodução de vídeo exige rede.

```sh
node --test tools/videos/treinador.test.mjs tools/videos/professor-particular.test.mjs tools/videos/arvore.test.mjs tools/videos/laboratorio.test.mjs
node tools/videos/desenvolvimento.mjs --ci
node tools/checar-app.mjs
```

<a id="v54"></a>

## Tatame v54

### Revisão do quiz

A comparação com a v53 (3fb4a5a) inclui 2.222 perguntas nas mesmas posições. Foram alteradas 159 perguntas em 85 técnicas, contando também explicações geradas a partir dos pontos de atenção. Os IDs, o tipo, o índice correto e os indicadores de revisão foram preservados.

| Sinal do relatório de integridade | Antes | Depois |
|---|---:|---:|
| Vocabulário compartilhado | 319 | 276 |
| Resposta repetida em técnicas diferentes | 20 | 9 |
| Total de sinais de quiz | 339 | 285 |

Os 319 contrastes foram revisados por bloco. Em 91 deles houve mudança na pergunta ou na explicação. Dos sinais originais, 44 deixaram de ocorrer. Surgiu um novo em G12, em que o sinal verbal de parada exige soltar o parceiro imediatamente. As demais coincidências incluem mudanças de direção, ordem da ação, mão que controla, posição do joelho e outras distinções que exigem vocabulário comum. O relatório continua mostrando essas coincidências.

Os nove grupos repetidos restantes tratam de segurança no treino, em especial bater cedo e soltar no primeiro sinal. Preservamos o mesmo comando de segurança onde ele se aplica a várias técnicas. Outras perguntas agora tratam de situações como desistir com o pé, pedir para parar com uma mão presa ou reconhecer falta de resposta. Na baiana, a explicação diferencia a posição lateral da cabeça da exposição do pescoço por perda de postura.

A triagem editorial não comprova a correspondência com um vídeo. A mudança do texto invalida o parecer sobre a versão antiga daquela pergunta. As comparações divergentes continuam fora dos vínculos automáticos.

### Operação

- [Fiscal de qualidade](fiscal-qualidade.md) verifica a entrega gerada antes do envio ao Firebase.
- [Guias e aulas](#guias-v54) descreve a prioridade e o limite de dois vídeos por proposta privada.
- [Vínculos](#vinculos-v54) descreve os requisitos de aprovação dos trechos.
- [Disponibilidade](#disponibilidade-v54) documenta as pausas e a avaliação de alternativas gratuitas.

Os comandos de [auditoria do quiz](auditoria-quiz.md) podem ser executados localmente sem chamadas de API.

<a id="guias-v54"></a>

## Dos guias de leitura às propostas de aula

O executor usa os guias do catálogo e a mesma fila privada do acervo. O primeiro turno de pesquisa atende um guia sem demonstração. Quando também existem substituições, os turnos se alternam a cada pesquisa concluída. Cada busca de guia inclui no máximo um vídeo novo. A segunda busca continua reservada a casos sem fonte compatível, depois da primeira passagem por todos os guias.

Na próxima vaga de ampliação, um candidato de guia tem preferência sobre ampliações antigas. A análise de um vídeo longo pode usar mais de uma janela. Com a fila principal ativa, continuam valendo até uma pesquisa e três janelas extras por dia, descontadas dos limites existentes. A renovação segue o horário do Pacífico. O executor também respeita as pausas do serviço. As aulas avançam conforme a disponibilidade das APIs.

### O que os agentes podem aproveitar

- Cada trecho precisa corresponder ao guia, ter alta confiança e durar até 30 segundos. Nota geral, compatibilidade e segurança devem atingir 85 pontos.
- Uma evidência anterior elegível pode compor o roteiro mesmo sem perguntas. A consolidação ocorre localmente e dispensa novo envio ao Gemini.
- A proposta reúne a posição inicial, o destino, os três passos, o cuidado, os recortes e as questões verificáveis de até dois vídeos. Guarda a origem de cada resposta.
- O conjunto completo exige cinco questões gerais com respostas distintas, uma de cada tipo, e pelo menos uma questão sobre o movimento demonstrado. Cada vídeo pode contribuir com uma questão específica. A conferência de correspondência textual não garante correção técnica.
- O agente descarta perguntas de versões antigas do guia, fontes rejeitadas ou com erro e perguntas específicas sem o trecho correspondente. Cada candidato continua disponível para inspeção individual.

### Consulta privada

Abra **Revisões → Ampliação do acervo** no painel local. Os roteiros aparecem antes da lista de candidatos. A opção **Baixar rascunho privado** salva uma cópia local para a equipe. Mantenha esses arquivos fora do Git. A consulta de um guia também funciona pelo terminal com `node tools/videos.mjs expansao GU01`.

Um rascunho completo ainda requer aprovação técnica, revisão do quiz e inclusão explícita na base pela sessão principal. O processo preserva os blocos de exame, mantém os guias no catálogo de leitura e não publica vídeos nem notas privadas no Firebase.

<a id="vinculos-v54"></a>

## Revisão por trecho após uma resposta

A triagem usa as comparações já salvas na curadoria e o catálogo gerado. Cada execução recalcula as propostas localmente, sem chamadas ao YouTube ou ao Gemini e sem modificar os arquivos. Na fila transferida, a CLI usa a cópia local de `videos/remoto`.

```sh
node tools/videos.mjs vinculos
node tools/videos.mjs vinculos --pendentes
node tools/videos.mjs vinculos --propostas
```

O primeiro comando mostra as contagens por pergunta. O segundo reúne os recortes candidatos e os pareceres privados. O terceiro emite JSON com as chaves prontas para inclusão em `revisoes_quiz`, agrupadas por técnica. Mantenha os resultados detalhados fora do Git e dos logs públicos.

### Critérios

- A auditoria precisa corresponder à pergunta, ao gabarito e ao trecho atuais. Pareceres parciais, contraditórios ou sem confiança alta impedem a sugestão automática.
- A triagem aceita apenas perguntas gerais ainda sem revisão vinculada. O vídeo oficial precisa estar disponível e ter nota, segurança e compatibilidade de pelo menos 85. O recorte automático deve durar menos de 30 segundos.
- Cada pergunta pode apontar para até dois vídeos. Pareceres idênticos contam uma vez. Dois momentos diferentes no mesmo vídeo impedem a seleção automática desse vídeo.
- Uma proposta só fica pronta após aprovação na curadoria e correspondência da revisão, evidência e intervalo com `data/videos/analises.json`. A validação rejeita sobreposições que poderiam abrir o trecho errado.

### Aplicação

Depois da aprovação do dono, a sessão principal incorpora somente as chaves propostas na ficha de origem do bloco, preservando as referências anteriores. O enunciado acompanha a referência inclusive quando a identificação da pergunta depende da posição no quiz. Execute `node tools/gerar-dados.mjs` e os testes. A revisão opcional mantém a pergunta geral e o histórico de estudo. A CLI deixa a publicação a cargo da sessão principal.

<a id="disponibilidade-v54"></a>

## Disponibilidade da análise de vídeo

A execução **Curadoria gratuita** exibe no resumo as reservas, a quantidade de respostas HTTP 503 e 429 nas últimas 24 horas e a próxima janela elegível em UTC. O horário indica quando a pausa termina. A execução seguinte depende da agenda, do vídeo e do orçamento disponível. Uma resposta recebida ainda passa pelas validações de qualidade.

O comando `node tools/videos/disponibilidade.mjs` reproduz o diagnóstico a partir da última cópia privada em `videos/remoto`. Ele usa o relógio local para calcular janelas e lê apenas o estado salvo. Operações posteriores à cópia podem ter alterado o consumo.

- **503** indica indisponibilidade do serviço. A [política da fila](curadoria-videos.md) preserva o trabalho parcial. Se uma rodada abrir uma pausa com três ou quatro 503 consecutivos nas últimas 24 horas, o executor remoto espera pelo menos duas horas desde a última reserva. Com cinco ou mais, espera quatro horas. Consultas repetidas não estendem essa espera.
- **429** indica um limite de uso. O controlador conserva as reservas, considera a indicação do provedor e espera a renovação diária do Pacífico se desconhecer o tipo de limite. Sempre prevalece a pausa mais longa.
- **Sem medição** indica ausência de contagem de tokens informada pelo serviço. A reserva permanece no orçamento, inclusive em erros.

### Alternativas avaliadas

A [tabela de preços padrão](https://ai.google.dev/gemini-api/docs/pricing) indica entrada e saída gratuitas no Free Tier para os três modelos abaixo. As fichas indicam vídeo e saída estruturada. O projeto confirmou o plano e as cotas somente para o primeiro.

| Modelo | Uso no Tatame |
|---|---|
| [Gemini 3.6 Flash](https://ai.google.dev/gemini-api/docs/models/gemini-3.6-flash) | Único autorizado. Teto local de 4 pedidos e 225.000 tokens de entrada por minuto, 18 pedidos por dia. |
| [Gemini 3.8 Flash](https://ai.google.dev/gemini-api/docs/models/gemini-3.8-flash) | Reserva ativada em 22/12/2026, ver `decisions/2026-12-22.md`. |
| [Gemini 3.5 Flash-Lite](https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite) | Candidato para avaliar precisão de detalhes e custo de tokens. Desativado. |

O [aviso de descontinuação](https://ai.google.dev/gemini-api/docs/deprecations) informa que o endpoint do 3.5 Flash encaminha pedidos ao próprio 3.6 Flash, portanto não oferece redundância independente. O 3.5 Flash-Lite é outro modelo.

Antes de qualquer migração, confirmar autorização e [cotas vigentes do projeto](https://aistudio.google.com/rate-limit), revalidar preços e testar a compatibilidade do conector com [URLs públicas do YouTube e recortes](https://ai.google.dev/gemini-api/docs/video-understanding), baixa resolução e o [esquema JSON](https://ai.google.dev/gemini-api/docs/structured-output). A documentação de vídeo informa oito horas diárias no plano gratuito. O Tatame reserva no máximo 25.920 segundos e mantém a janela móvel compartilhada. Nunca somar orçamentos para contornar uma pausa. A análise documental não consumiu chamadas de teste.

<a id="v53"></a>

## Tatame v53

### Estudo e revisão

Depois da resposta e no resultado do quiz, o aluno pode rever o momento da demonstração quando há evidência aprovada para aquela pergunta e técnica. A marcação pessoal e a aula inteira têm rótulos próprios. A primeira geração da v53 tem zero trechos públicos aprovados. A reprodução de vídeos depende de conexão.

Uma pergunta geral pode ter uma ou duas referências em `revisoes_quiz` na ficha de origem, indexadas pelo ID da pergunta. Cada referência contém `youtube_id` da ficha e `timestamp_seg` em segundos inteiros dentro de um trecho aprovado de até 30 segundos. Para perguntas sem ID, use a chave `ID_DA_TECNICA#indice` (começando em zero) e copie também o `enunciado` na referência. O gerador verifica a correspondência e publica só os dados necessários para abrir o recorte. O vínculo opcional preserva o uso da pergunta sem vídeo.

### Meu jogo

O plano destaca finalizações sofridas e dificuldades registradas nos últimos 30 dias. O aluno pode incluir respostas, variações e defesas ligadas às técnicas. O gerador exclui sugestões que dependem de vínculos pendentes de revisão.

### Biblioteca e agentes

Os 200 guias permanecem disponíveis como texto até a aprovação das aulas. O fluxo de [curadoria](curadoria-videos.md) prepara propostas privadas de perguntas na mesma chamada de análise do vídeo. A [auditoria de quiz](auditoria-quiz.md) roda localmente e não consome cota.

### Carregamento e uso offline

Execute `node tools/gerar-dados.mjs` após editar a fonte. O catálogo integral continua disponível para clientes antigos e ferramentas. O navegador abre `biblioteca.json` e carrega as perguntas por grupos de três blocos conforme a atividade. Se a versão do pacote divergir, recarregue o app com conexão. Os seis pacotes ficam disponíveis offline após a instalação completa do service worker.

Ao publicar mudanças nos dados, atualize também a versão do cache em `public/sw.js`. O índice e os pacotes de uma instalação são lidos juntos do cache. O teste `node --test tools/videos/pacotes.test.mjs` verifica a equivalência com o catálogo completo e a recuperação após falhas.

<a id="v43"></a>

## Tatame v43 · Do treino ao estudo

### Buscar por uma situação

Em **Estudar → Biblioteca de técnicas**, escreva “Sempre tomo americana nos 100 kg” ou “Como sair quando alguém pega minha perna?”. O primeiro exemplo abre caminho para a defesa da americana e o segundo para a defesa de single leg. A busca local usa regras de português, sinônimos e fichas do catálogo. Se uma frase não funcionar, tente o nome do golpe e a posição.

### Perguntar ao professor

Acesse **Hoje → Professor particular** ou leve a pergunta da biblioteca pelo botão **Perguntar ao professor**. Experimente “O que treinar hoje?” e depois “Passo a passo” ou “Erro comum”. As respostas usam as fichas publicadas e, quando disponíveis, os golpes sofridos e resultados de quiz dos últimos 30 dias. A conversa fica na tela até você sair ou limpá-la. O recurso funciona sem Gemini. Confira a orientação com seu professor antes de praticar.

### Estudar o vídeo

- Escolha uma velocidade oferecida pelo YouTube. Marque início e fim e ative **Repetir trecho A–B**.
- Adicione etapas e anotações para separar a entrada, o controle e a execução. Os favoritos não mudam o trecho principal. As marcações fazem parte do progresso do aluno.
- Compare duas demonstrações disponíveis na mesma ficha. Marque a mesma etapa em cada uma para comparar momentos equivalentes.
- A prática usa perguntas com tempo aprovado do mesmo vídeo nos últimos 30 segundos até a posição atual, dentro da marcação ativa. Quando faltam perguntas desse tipo, a prática geral da técnica aparece identificada e não altera a nota.

### Encaminhar lacunas

Quando a biblioteca não encontra resultados, o aluno pode guardar até 50 termos nesta aba. A lista é temporária. Registre apenas termos técnicos. Revise e remova dados pessoais antes de baixar o JSON e entregá-lo à curadoria por canal privado. O arquivo contém os termos selecionados e suas contagens, sem histórico de treinos.

Na máquina da curadoria, guarde o arquivo fora do repositório e execute

```sh
node tools/videos/pedidos-pesquisa.mjs /caminho/privado/tatame-pedidos.json
```

A ferramenta descarta termos já atendidos pela busca atual. Duas ocorrências têm prioridade média e três ou mais têm prioridade alta. Confira sinônimos antes de encaminhar a proposta ao pesquisador de vídeos.

Na central local, abra **Lacunas** e filtre por posição. O explorador mostra ataques sem defesa ou variação vinculada. Confira se a ficha já existe antes de baixar uma proposta de pesquisa. O envio é manual. A triagem não consulta APIs nem altera o catálogo.

<a id="v41"></a>

## Tatame v41

### Antes do treino

Em **Hoje**, confira as três missões sugeridas. O app considera o plano, as dificuldades, os estudos e os resultados recentes. Quando uma sequência se repete antes de uma finalização identificada, uma das missões trabalha a prevenção desde o primeiro sinal. Combine os exercícios com o professor.

Em **Hoje** ou **Estudar**, abra o **Simulador de combate**. Escolha um parceiro de pressão, guardeiro ou defensivo. Cada estilo tem três inícios e cada nível pede 3, 4 ou 5 decisões. O relógio é opcional. O tempo por decisão diminui de 40 para 25 e depois 15 segundos. O simulador usa perguntas e continuações da base aprovada. Uma decisão errada abre uma oportunidade de recuperação quando há rodadas disponíveis. O app sugere subir de nível a partir de 75% de acertos naquele estilo. Apenas combates completos entram no histórico, separado das notas do quiz.

### Ao registrar o treino

Em **Missões do treino**, marque uma meta ou selecione o número de repetições. Deixe em branco para pular. A opção **Não tentei** registra zero. A próxima meta de prática usa o último resultado informado nos últimos 30 dias, entre uma e quatro repetições.

Em **Rolas e tentativas**, adicione cada rola, com faixa e apelido opcionais. Use apelidos diferentes e evite nomes reais. O histórico faz parte do progresso pessoal, inclusive nos backups e na sincronização com sua conta quando ativada. Para corrigir um registro, abra o treino no calendário. Remova o apelido e salve para manter apenas os eventos daquele rola.

Escolha **Próximo acontecimento** na ordem em que os lances aconteceram. Indique a técnica e a posição quando souber. Toque no lance para movê-lo, corrigi-lo ou excluí-lo. Uma sequência possível começa com a perda da guarda, passa pelo controle e termina com uma americana sofrida.

O placar do dia continua separado dos eventos. Preencha o placar para as estatísticas antigas e as taxas por tentativa. O diagnóstico de defesa usa os detalhes quando o placar não identifica uma finalização sofrida. Treinos antigos sem eventos não entram nos padrões de derrota.

### Em Progresso

- **DNA do lutador** compara os acertos no histórico de quizzes com a prática dos últimos 90 dias. Selecione um dos seis eixos para conferir a amostra. O estilo estimado requer ações bem-sucedidas em pelo menos três treinos. Registrar só os acertos pode inflar a estimativa.
- **Parceiros e padrões de derrota** permite filtrar por apelido e período. O app busca trechos que se repetem antes de pelo menos duas finalizações sofridas, dentro do mesmo rola para cada ocorrência. Uma defesa ou recuperação interrompe a sequência. Confirme a interpretação com o professor.
- **Conquistas** acompanha defesas, raspagens diferentes, combates no simulador, combinações, retomada após falhas e aplicação da mesma técnica com três parceiros. Registre apenas o que aconteceu. Respeite o sinal de desistência e nunca prolongue uma finalização por causa de uma conquista.

### Equipe

Os seis novos perfis e seus papéis constam no [catálogo](../README.md). A revisão automática exercita a equipe com dados fictícios. O preparador de competição organiza etapas por data e o analista biomecânico calcula ângulos projetados a partir de pontos 2D. A v41 não adiciona captura corporal por câmera nem modo campeonato ao site. O simulador, as recomendações, o radar e as conquistas usam regras locais, sem chamadas adicionais ao Gemini.

<a id="v40"></a>

## Tatame v40

### Para o aluno

- **Hoje** sugere um foco para a semana. A porcentagem de um golpe sofrido indica a participação entre as finalizações sofridas que você registrou nessa semana. Sem registros suficientes, o professor virtual usa os estudos ou sugere começar o diário.
- **Treino do dia** permite contar os rolas e indicar a faixa de cada parceiro. Registre as posições difíceis e o total de tentativas por golpe, incluindo as bem-sucedidas. Marque cada acerto em Finalizações do dia. O placar vale para o treino inteiro.
- **Progresso** mostra raspagens, passagens e taxas por golpe. Um treino com duas finalizações em cinco tentativas rende 40%. Treinos sem o total de tentativas ficam fora dessa conta. O mapa do jogo permite partir de um golpe aplicado ou sofrido e seguir defesas e continuações já cadastradas.
- **Quiz** alterna prioridades conforme o histórico e o tipo de pergunta. Usa a base aprovada e preserva os critérios de aprovação. A dificuldade é estimada.
- **Revisão do rola** em Progresso abre o vídeo localmente após consentimento. Mudanças de câmera e luz podem aparecer como destaques. Marque momentos, relacione técnicas e exporte o relatório antes de sair. O vídeo e o relatório desta ferramenta não são sincronizados. Confira a gravação ao importar um relatório, pois vídeos diferentes podem ter a mesma duração.

### Análise opcional com Gemini

Prefira a revisão local para conteúdo privado. O comando abaixo envia até 120 imagens sem áudio ao Google. As pessoas podem ser reconhecidas e o plano gratuito pode usar os dados para melhorar produtos. Use apenas com autorização específica de todos para esse tratamento, sem crianças nem material sensível. Não coloque o vídeo no repositório.

O operador precisa de Node 24, FFmpeg e FFprobe no PATH, clone Git com permissão de escrita no estado da curadoria, GEMINI_API_KEY do mesmo projeto Free Tier e a transferência local original ou CURADORIA_CHAVE configurada privadamente. Não cole chaves no chat. Confira o plano e o uso externo no AI Studio antes de enviar. O controle local não detecta mudanças de faturamento no Google.

Execute na raiz do clone, fora de um lote ativo da curadoria. Use um vídeo local de 2 a 600 segundos, por exemplo MP4 ou WebM.

```powershell
node tools/analisar-rola.mjs "C:\Treinos\rola.mp4" --autorizado --enviar-gemini
```

O CLI reserva uma chamada e 100 mil tokens estimados de entrada na mesma fila cifrada do Gemini 3.6 Flash. Os tetos internos são 4 solicitações por minuto, 225 mil tokens de entrada por minuto e 18 solicitações por dia do Pacífico. Se a reserva falhar, o envio é bloqueado. A medição final substitui a estimativa quando disponível. Uma interrupção pode deixar a reserva sem medição. Confira o consumo antes de repetir. O relatório fica em videos/revisao-*.json, fora do Git. Importe-o em Progresso junto ao vídeo original. A amostragem pode perder movimentos rápidos. Valide interpretações e alternativas com o professor.

### Para a equipe

Na máquina que transferiu a curadoria, atualize a cópia local antes de consultar.

```sh
node tools/videos/automacao.mjs consultar
node tools/videos.mjs conselho
node tools/videos.mjs lacunas
node tools/videos.mjs painel
```

A central agrupa prioridades e responsáveis. A triagem procura vínculos ausentes, problemas de cobertura e qualidade e enunciados repetidos. Um fim de sequência legítimo pode aparecer na lista. O conselho agrega dados por semana do Pacífico. A automação grava a ata cifrada sem alterar fichas ou aprovar conteúdo.

Consulte o [guia de publicação e restauração](publicar.md) para configurar o Firebase Hosting.
