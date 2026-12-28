# Curadoria de vídeos no Tatame

Use o Node.js 22 ou 24 na pasta do repositório. O painel é uma ferramenta para o dono no computador local. Não há cadastro de administrador nem servidor de produção novo. Nunca hospede a raiz do projeto. Só a pasta `public/` vai para o Firebase Hosting.

## Primeira execução no Windows

Abra o PowerShell na pasta que contém `firebase.json`. Os comandos abaixo não precisam de chave.

```powershell
node --version
node tools/videos.mjs resumo
node tools/videos.mjs painel
```

Abra http://127.0.0.1:8787/ no mesmo computador. Use Ctrl+C para fechar. A lista começa em Candidato. O botão de reprodução permite conferir o link. A edição é liberada após a verificação dos metadados. Atualize a página após executar comandos em outro terminal.

## Configurar os dois serviços

1. Ative a [YouTube Data API v3](https://console.cloud.google.com/apis/library/youtube.googleapis.com) e crie uma chave restrita a essa API em [Credenciais](https://console.cloud.google.com/apis/credentials). Confira a cota do projeto.
2. Crie uma chave para a [Gemini API no AI Studio](https://aistudio.google.com/apikey). Confira a [disponibilidade de entrada por URL do YouTube](https://ai.google.dev/gemini-api/docs/video-understanding), os termos aplicáveis e o [preço](https://ai.google.dev/gemini-api/docs/pricing) antes de analisar. Só envie conteúdo que possa processar nesse serviço. O modelo padrão é gemini-2.5-flash. É possível escolher outro modelo compatível com vídeo do YouTube e JSON estruturado pela variável GEMINI_MODEL.
3. Para definir as chaves somente na sessão do PowerShell, use as caixas de entrada abaixo. A entrada fica oculta. As chaves ficam disponíveis para processos filhos até fechar a sessão. Não cole chaves na conversa, no site, em perfis de agentes ou no GitHub. Uma conta de serviço do Firebase não é necessária.

```powershell
$env:YOUTUBE_API_KEY = [System.Net.NetworkCredential]::new("", (Read-Host "Chave YouTube" -AsSecureString)).Password
$env:GEMINI_API_KEY = [System.Net.NetworkCredential]::new("", (Read-Host "Chave Gemini" -AsSecureString)).Password
node tools/videos.mjs verificar --piloto
node tools/videos.mjs resumo
```

A consulta de metadados verifica privacidade, processamento, incorporação, restrição de idade e região BR. Registra idioma quando informado, duração e título. A ausência de um item em uma resposta válida impede seu uso. Erros de rede, cota e autenticação interrompem a operação sem classificar o lote inteiro como indisponível. Em caso de HTTP 403 confira a API habilitada, restrições da chave, cota e acesso à rede. Não tente contornar restrições de reprodução.

## Controle de consumo do Gemini

A análise começa bloqueada. Confirme o **Free Tier** do projeto em [Projetos](https://aistudio.google.com/projects) e selecione o mesmo modelo em [Limites](https://aistudio.google.com/rate-limit). O limite de tokens de entrada por minuto mede velocidade de consumo. O preço depende do plano. Confira [preços](https://ai.google.dev/gemini-api/docs/pricing) e [regras de cota](https://ai.google.dev/gemini-api/docs/rate-limits).

Exemplo exclusivo para um projeto gratuito **com os três limites abaixo** no Gemini 3.6 Flash. Troque os valores pelos do seu painel. Use a ordem pedidos por minuto, tokens de entrada por minuto e pedidos por dia. Informe em sincronizar apenas a quantidade de pedidos já usada hoje no projeto.

```powershell
$env:GEMINI_MODEL = "gemini-3.6-flash"
node tools/videos.mjs limites 5 250000 20 --gratuito
node tools/videos.mjs sincronizar 17
node tools/videos.mjs cota
```

- O teto local é 90% de cada limite, arredondado para baixo com mínimo de um. No exemplo são 4 pedidos por minuto, 225 mil tokens de entrada por minuto e 18 pedidos diários. O comando limites salva o modelo selecionado na instalação. A CLI reutiliza esse modelo mesmo em sessões com outra variável de ambiente. Para trocar, selecione o modelo com GEMINI_MODEL e execute limites novamente com as cotas confirmadas. O primeiro ciclo aguarda a meia-noite do Pacífico para evitar gastar uma cota parcialmente usada.
- O registro privado em `videos/cota.json` reserva o pedido antes do envio e conta falhas, inclusive erros 429. A janela móvel usa 60 segundos. Para baixa resolução a previsão reserva 150 tokens por segundo mais o tamanho do pedido em bytes e 4.096 de margem. É uma estimativa. Quando disponível, a medição de entrada da resposta substitui a reserva. O total de tokens exibido usa apenas medições recebidas desde a ativação.
- A cota pertence ao projeto inteiro. A ferramenta não consegue verificar faturamento nem consultar o saldo global automaticamente. Use um projeto dedicado no plano gratuito e um único executor. Se houver outras aplicações, sincronize a contagem diária antes dos lotes. A sincronização só aumenta o total utilizado. Não alterne chaves ou modelos para superar limites. Não apague a pasta privada ao atualizar.
- `analisar` grava o lote em `videos/fila.json`. Sem `--aguardar`, o processo termina ao encontrar um limite. `node tools/videos.mjs retomar --aguardar` reabre a fila e aguarda automaticamente novas janelas enquanto o processo estiver ativo. HTTP 429 respeita o maior prazo entre a janela e a espera solicitada pelo Google. Um segundo 429 consecutivo interrompe o processo. Outros erros preservam o trabalho para retomada manual. Não há serviço permanente depois de desligar o computador. Para cancelar use Ctrl+C e `node tools/videos.mjs cancelar-fila`. O histórico de consumo permanece.
- Confira o consumo pelo painel local ou com `node tools/videos.mjs cota`. Se o processo for encerrado à força, antes de remover qualquer diretório de trava `*.lock` em `videos/`, confira se não há nenhum executor ativo. Uma tentativa interrompida continuará contabilizada.

## Piloto de dez vídeos

O piloto usa um exemplo de cada bloco de exame, incluindo dois vídeos com sete vínculos cada. Confira as durações e o custo. Para testar apenas um, substitua `--piloto` pelo ID em ambos os comandos. A análise envia a URL pública, a duração e os códigos e nomes das técnicas ao Gemini. Vídeos do aluno, diários e dados de acesso ficam de fora.

```powershell
node tools/videos.mjs analisar --piloto --aguardar
node tools/videos.mjs cobertura
node tools/videos.mjs resumo
Remove-Item Env:GEMINI_API_KEY, Env:YOUTUBE_API_KEY
node tools/videos.mjs painel
```

A análise é sequencial, salva cada sucesso e para no primeiro erro do serviço. Cada execução aceita no máximo dez IDs distintos. Rodar de novo pula os vídeos já analisados, em revisão, aprovados, rejeitados ou indisponíveis. O resumo mostra os tokens informados na última análise, sem prometer uma estimativa de fatura. Verificar --todos consulta metadados em lotes de até 50. Não há análise paga automática para todo o acervo.

Se o Gemini devolver um trecho inválido, o sistema informa o número e os campos com problema no terminal e no painel. Os demais trechos são preservados e o vídeo segue para revisão, mesmo quando nenhum trecho é válido. Corrija manualmente no painel. Falhas de conexão, cota ou resposta ilegível ainda interrompem o lote para evitar cobranças repetidas.

Use os filtros de pendências ou o comando cobertura para localizar vínculos sem evidência e recortes longos. Cada trecho deve durar até 30 segundos para aprovação. Localize o movimento e ajuste os limites reais ou adicione trechos separados. Não divida o vídeo mecanicamente para preencher lacunas. Técnicas ausentes continuam sem pergunta específica.

Compare os tempos sugeridos com a reprodução. Confira a variação da técnica, a posição inicial, as pegadas e o resultado. Use o botão de rever para cada intervalo. Corrija ou remova o que estiver errado. Uma fala ou o título sozinho não comprova o movimento. Em caso de dúvida, salve para revisão. Confirme a reprodução e aprove apenas os trechos assistidos. Um vídeo sem trechos ou com baixa confiança exige revisão. Rejeitar descarta os trechos da fila local. Para avaliar o piloto, registre quantos vídeos tocaram, quantos trechos precisaram de correção, quantas técnicas foram demonstradas e o consumo observado.

## Propor um vídeo antes de alterar uma ficha

```powershell
node tools/videos.mjs candidato ID_YOUTUBE Q01
node tools/videos.mjs verificar ID_YOUTUBE
node tools/videos.mjs analisar ID_YOUTUBE
node tools/videos.mjs painel
```

Substitua ID_YOUTUBE pelo código de 11 caracteres. Para técnica inédita informe também o nome entre aspas depois do código da técnica. Cadastre todas as associações antes da consulta. Para marcar à mão, pule o comando analisar e use o painel após verificar. Para mídia local autorizada veja [análise local](../scripts/LOCAL.md). Importe um rascunho correspondente ao mesmo vídeo e à mesma edição com `node tools/videos.mjs importar caminho.json` após verificar. O rascunho passa pela mesma revisão humana.

## Ordem da fila

Vídeo com análise já começada termina primeiro. Depois vêm as obrigatórias do exame, o restante dos blocos 1 a 10 e as outras técnicas. Dentro de cada grupo, técnica ainda sem trecho tem preferência. As que faltam seguem o plano de estudo do app, do bloco 1 ao 10; no mesmo bloco, vai primeiro o vídeo que cobre mais técnicas por pedido. A ordem é refeita a cada rodada e não muda a cota. O registro da rodada mostra só contagens, entre elas quantas técnicas do exame ainda estão sem trecho.

## Liberação automática de trechos

O workflow Curadoria gratuita integra os resultados à main sem aprovação humana. O monitor do YouTube consulta fontes novas ou com pelo menos 24 horas desde a verificação, até 500 por rodada. Uma falha da API não equivale a vídeo removido. A pausa do Gemini não impede o monitoramento.

A geração usa apenas quatro arquivos em data/videos, quando aplicáveis. São analises.json, quiz-automatico.json, aulas.json e alternativas.json. O segundo passo roda sem as chaves das APIs, regenera os dados públicos, atualiza a versão do cache e roda a suíte completa antes do push. Se a main avançar, o push falha sem sobrescrever a outra versão. O próximo ciclo reprocessa os resultados preservados no cofre. A revisão do commit automático é disparada pelo bot para o mesmo workflow de testes. O Firebase continua com o fluxo separado do proprietário.

O modelo padrão continua sendo Gemini 3.6 Flash. O teto interno é de 18 pedidos diários. A variável GEMINI_ALTERNATIVA_GRATUITA ativa o Gemini 3.8 Flash como reserva desde 22/12/2026. Para desligar, apague a variável no GitHub. A configuração JSON requer modelo, gratuito e videoConfirmado verdadeiros, rpm, tpm e rpd. O teto diário compartilhado permanece. Se o modelo escolhido cair (HTTP 5xx ou sem resposta no prazo), o outro é tentado uma vez na mesma rodada, com nova reserva de cota. O reserva tem 290 segundos para responder, e o principal, 180. Após uma queda, o reserva descansa uma hora. Se recusar o pedido, fica fora por 24 horas. O relatório da rodada mostra cada modelo em separado.

O executor também recebe os lotes `inbox/pedidos/AAAA-MM-DD-lote-<nome>.json` (mesmo formato do comando `ampliar`). Vídeo já conhecido é ignorado, e um lote inválido é recusado sem parar a fila. O relatório mostra o nome do lote e o motivo.

Para fazer o mesmo à mão, na máquina de origem da fila:

```powershell
node tools/videos/automacao.mjs trechos
```

A execução local atualiza a cópia de leitura e os arquivos de conteúdo elegível. Não envia commits nem consome cota do Gemini.

- vídeo oficial (ou de uma defesa inédita do lote de ampliação), disponível, com análise e consulta de até sete dias;
- nenhum aviso na análise;
- trecho de até 30 segundos com confiança alta;
- nota geral, compatibilidade e segurança de pelo menos 85 para aquela técnica.

A decisão humana no painel continua possível e sempre vence. Uma rejeição retira o trecho na execução seguinte. As entradas automáticas levam `origem: "automatica"`. A vinculação exige auditoria compatível com o trecho e a versão da pergunta. As variantes preservam alternativas e gabarito e não aparecem junto com a original. Onde este documento fala em trecho aprovado, valem as duas origens.

## Entregar aos agentes e publicar

1. Após as decisões do dono, execute `node tools/videos.mjs exportar`. Confira o diff de `data/videos/analises.json`. O arquivo contém apenas as evidências aprovadas, com segundos absolutos, e não deve conter informações pessoais. Revisão, rejeição e indisponibilidade retiram a autorização na próxima exportação. Resolva eventuais perguntas dependentes antes de publicar.
2. O curador propõe a ficha com fonte e o professor de quiz prepara o rascunho. Cada pergunta específica exige youtube_id e timestamp_seg dentro de um trecho aprovado daquela técnica, incluindo o início e excluindo o fim. Preserve cinco perguntas gerais. Execute `node tools/checar-quiz-inbox.mjs Q01` para o rascunho correspondente. Uma aprovação não importa perguntas automaticamente.
3. Após revisão do conteúdo, aplique as alterações nos blocos. O gerador compara os vínculos com o catálogo anterior. Não edite o catálogo manualmente. Gere a base e só depois atualize o índice.

```powershell
node tools/gerar-dados.mjs --verificar
node tools/gerar-dados.mjs
node tools/videos.mjs catalogar
node reports/integridade/verificar.mjs
node tools/testar-regras.mjs
node tools/testar-gerador.mjs
node --test tools/testes/*.test.mjs
```

Os comandos de curadoria não publicam no Firebase. O catálogo é derivado das fichas públicas já geradas, com uma entrada por ID. Os vínculos históricos permanecem legíveis sem alegar validação visual. Os metadados de trabalho e rascunhos ficam em `videos/curadoria.json`, ignorado pelo Git. A verificação expira após sete dias ou mudança de vínculos. Repita verificar antes de novas decisões. A reconsulta preserva revisões quando título, duração e vínculos são iguais. Esses campos não detectam toda edição do vídeo. Confira novamente se suspeitar de mudança. Use uma cópia local por operador e não rode duas escritas em paralelo.

## Processar o acervo inteiro com a cota gratuita

Com o projeto do Gemini 3.6 Flash confirmado no plano gratuito e as cotas configuradas, execute em um único computador. Para iniciar de uma cópia nova, verifique os vídeos primeiro. Se a fila já existir, use retomar.

```powershell
node tools/videos.mjs verificar --todos
node tools/videos.mjs acervo --aguardar
```

O comando acervo usa os IDs oficiais e mantém os IDs pendentes do piloto no começo. Depois prioriza vídeos que cobrem mais técnicas ainda sem sugestão. Ele ignora candidatos privados e vídeos já analisados, com revisão humana ou rejeitados. Quando os metadados expiram, a consulta do YouTube é refeita em lotes de até 50. A fila salva em `videos/fila.json` pertence a esta instalação. O log, os rascunhos, o consumo e a fila ficam fora do Git e do Firebase.

Os pedidos acima do orçamento de tokens são divididos em janelas com 15 segundos de sobreposição, com tempos do vídeo original. A fila registra cada parte recebida antes de avançar. Para o [limite de mídia do plano gratuito](https://ai.google.dev/gemini-api/docs/video-understanding) são reservados até 25.920 segundos (7h12 de 8h) nas últimas 24 horas e no dia do Pacífico, contando a duração do vídeo inteiro por chamada mesmo em recortes ou falhas. Essa proteção abrange o tráfego desta instalação. Outros clientes podem usar a mesma cota. Se o projeto passar a ter cobrança, interrompa o executor e cancele a fila.

Em outro terminal, use:

```powershell
node tools/videos.mjs andamento
node tools/videos.mjs cota
node tools/videos.mjs cobertura
```

“Avaliadas” conta as técnicas associadas a vídeos processados, mesmo sem sugestão. “Com recorte” significa que existe ao menos um trecho de até 30 segundos, ainda sujeito à conferência humana. A duração estimada é um mínimo de dias de cota completos com os metadados conhecidos, sem falhas ou suspensões.

O executor espera por janelas de consumo e respeita 429. Falhas 5xx têm até duas novas tentativas com espera. Após a terceira, o vídeo fica na lista de falhas e o executor descansa até a próxima cota diária. Respostas sem formato válido também ficam para revisão. Erros de configuração ou autenticação param a fila para correção. Confira falhas e cobertura antes de declarar o acervo completo.

Em caso de suspensão do computador, a fila não trabalha enquanto ele estiver desligado. Na mesma pasta com o histórico original, use `node tools/videos.mjs retomar --aguardar`. No Linux do ambiente de nuvem com Node 24 e proxy, use `node --use-env-proxy --use-system-ca tools/videos.mjs retomar --aguardar`. Uma trava com PID encerrado é recuperada automaticamente. Nunca copie o controle de cota para habilitar um segundo executor.

<a id="automacao"></a>
## Automação com GitHub Actions

A fila tem um único executor. Não rode a mesma chave em outra instalação. O workflow usa runner Linux padrão no repositório público. Não habilite cobrança nas APIs. A ferramenta não detecta mudança de plano nem mede outros clientes. Use o mesmo projeto Free Tier e mantenha o faturamento desativado. Os limites confirmados de 5 RPM, 250 mil TPM e 20 RPD dão tetos locais de 4 RPM, 225 mil TPM e 18 RPD. A contagem de tokens por minuto usa estimativas conservadoras de entrada. Falhas também consomem reservas. A renovação diária segue Los Angeles e o orçamento de vídeo também respeita 24 horas móveis.

1. Em Settings → Secrets and variables → Actions, registre os segredos GEMINI_API_KEY, YOUTUBE_API_KEY e CURADORIA_CHAVE. Para o último, use um gerenciador de senhas para gerar e guardar 48 caracteres aleatórios exclusivos. Não envie segredos ao chat, ao Git ou ao formulário de execução.
2. Em Actions → Curadoria gratuita → Run workflow, selecione main e mantenha a opção de preparação marcada. Copie somente a chave **pública** de transferência do log dessa execução. Confirme que veio da sua execução e do código revisado na main.
3. Na origem da fila, com o painel fechado e o executor parado entre requisições, execute `node tools/videos/automacao.mjs transferir CHAVE_PUBLICA`. A trava bloqueia o executor local antes do envio. Se o envio falhar, confira a existência da branch estado-curadoria antes de repetir com a mesma chave. Nunca apague a trava para forçar uma nova fila.
4. Em Variables, defina CURADORIA_ATIVA como `sim`. Para rodar imediatamente, desmarque a preparação em Run workflow. A agenda tenta às 02h23, 08h23, 14h23 e 20h23 UTC. O GitHub pode atrasar ou suspender agendamentos. Cada execução consulta a cota, espera intervalos curtos e devolve esperas longas para a agenda. O resumo público contém somente totais. Um encerramento durante uma chamada pode exigir repetir a janela, com a reserva anterior mantida.
5. Na origem, rode `node tools/videos/automacao.mjs consultar` e depois `node tools/videos.mjs memoria G03` ou `node tools/videos.mjs andamento`. A cópia é somente leitura. Ao zerar os pendentes, desligue CURADORIA_ATIVA, espere terminar a última execução e rode `node tools/videos/automacao.mjs concluir`. Use o painel para revisar falhas e aprovar trechos. Não há publicação automática.

A branch estado-curadoria contém apenas estado cifrado com AES-256-GCM e a chave pública de origem. O histórico cifrado, tamanhos e horários ficam visíveis. O segredo do Actions e o arquivo privado videos/transferencia.json permitem recuperar o estado de cada lado por acordo ECDH. Proteja ambos, não altere o segredo durante o lote e restrinja a escrita nas branches. Não há dados de treino na transferência. A automação não cria uma fila nova se o estado sumir ou falhar na autenticação.

<a id="qualidade"></a>
## Qualidade, substituições e auditoria

A partir desta versão, o Gemini recebe na mesma janela de vídeo os critérios de qualidade e as perguntas de execução das técnicas vinculadas. Cada nota corresponde a um par vídeo e técnica. A compatibilidade vale 30%, a clareza visual e a explicação valem 20% cada, os detalhes valem 15%, a segurança vale 10% e o áudio vale 5%. O código calcula a média de cada critério observado entre janelas e arredonda a soma ponderada. De 85 a 100 o candidato é excelente, de 70 a 84 requer revisão e abaixo de 70 entra na pesquisa. Dados incompletos ficam sem nota. Nenhuma pontuação certifica segurança ou aprova a fonte.

O executor do Actions dá até três das 18 solicitações por dia a análises complementares e alternativas enquanto há vídeos originais na fila. O limite é compartilhado com repetições e falhas. A análise complementar mantém os recortes originais. Uma pesquisa por dia, por ordem de pendência, atende os vínculos da mesma técnica. Quando a fila original esvazia, o teto de pesquisas passa a quatro por dia e a cota restante pode atender os complementos. A estimativa de dias do acervo cobre apenas o processamento original. Falhas e substituições podem alongar o prazo.

O pesquisador considera indisponibilidade, rejeição humana, nota baixa e falta de demonstração. A variável opcional YOUTUBE_CANAIS_CONFIAVEIS aceita IDs de canais separados por vírgulas. Também contam os canais identificados em vídeos aprovados. O pesquisador confere incorporação e disponibilidade no Brasil, exclui vídeos já conhecidos e envia até dois candidatos por busca ao Gemini. Consulte `node tools/videos.mjs propostas` ou Revisões na central. Se não houver fonte elegível, a pendência permanece visível para decisão humana. Aprovar um trecho não substitui o vídeo no cadastro.

A auditoria separa perguntas conceituais gerais das que dependem de execução. Compara o enunciado e a alternativa correta com o trecho da mesma técnica e respeita vínculos de vídeo e tempo. Mudanças na pergunta ou na evidência invalidam o parecer anterior. Sem comparação válida, a pergunta fica sem evidência. Pareceres divergentes, confiança limitada e rascunhos ficam parciais para revisão. Só uma fonte aprovada com confiança alta pode sustentar confirmação ou contradição definitiva. Use `node tools/videos.mjs auditoria` ou filtre por `confirmada`, `parcial`, `contraditoria`, `sem_evidencia` ou `geral`.

O painel local apresenta a cópia consultada por último. Para atualizar, execute a consulta da automação e recarregue a página. O relatório de integridade é calculado ao abrir o servidor. A memória reúne referências, decisões, motivos de rejeição, pesquisas, notas e medição de tokens. A central bloqueia edições durante a transferência e a execução remota. Para concluir, aguarde também o término das buscas e análises complementares. Não compartilhe exportações privadas.

<a id="coordenador"></a>
## Coordenação de vídeo e quiz

O piloto roda no mesmo workflow e mantém a fila, a cota, a trava de execução e os dados anteriores. O diretório de perfis fornece os 24 nomes e descrições. Oito perfis tratam a curadoria. Os demais cobrem projeto, orientação do aluno e eficiência. O coordenador passa resultados estruturados entre módulos JavaScript. As instruções dos perfis servem de referência para a equipe. O único modelo remoto de análise continua sendo o Gemini.

| Responsável | Trabalho executado |
|---|---|
| Supervisor | Escolhe as etapas aplicáveis ao vídeo, incluindo a elegibilidade para auditoria |
| Pesquisador | Recebe as técnicas com pendências e busca candidatos |
| Verificador de vídeos | Consulta disponibilidade, incorporação e restrições no YouTube |
| Analista de vídeo | Envia a janela ao Gemini após a reserva de cota, incluindo critérios de qualidade e perguntas |
| Curador | Localiza demonstrações ausentes e notas baixas por técnica |
| Professor de quiz | Compara a ficha e os recortes vinculados e separa divergências por vídeo |
| Verificador de integridade | Cruza intervalos, cobertura, notas e evidências do quiz |
| Diretor | Encaminha pendências para pesquisa ou revisão humana e preserva decisões existentes |

A conferência humana é opcional. O coordenador não altera a autoria nem publica conteúdo. A classificação na aba Quizzes considera todas as fontes, enquanto cada tarefa do professor avalia um vídeo. Por isso, um parecer isolado pode divergir do consolidado.

Na instalação de origem, execute `node tools/videos/automacao.mjs consultar` para atualizar a cópia privada. Use `node tools/videos.mjs agentes` com um ID de técnica, vídeo ou nome de perfil opcional. No painel, a aba Agentes mostra tarefas, responsáveis, tentativas, entradas, resultados e próximos passos. A memória detalhada por vídeo também inclui as tarefas.

O histórico é salvo em `videos/agentes.json` na execução e dentro do mesmo pacote cifrado na transferência. O coordenador reaproveita resultados locais por etapa, versão e conteúdo. Ao alterar as regras de um especialista, atualize a versão no coordenador. Uma reserva interrompida sem resultado recuperável exige revisão manual. Não apague a reserva nem reinicie a cota. Erros de serviço com resposta e pausas de cota continuam sob a política de espera da fila.

`node tools/videos.mjs piloto-agentes` compara as duas formas de triagem local sobre a mesma amostra disponível, sem gravar decisões nem fazer chamadas externas. A duração cobre somente processamento local. Ausência de decisões humanas aparece como valor nulo. Para decidir sobre a expansão, acompanhe também tokens e tentativas nas tarefas reais, aprovação e correções do professor.

<a id="projeto-e-aluno"></a>
## Projeto, orientação e eficiência

### Revisão de mudanças

O workflow Revisão do Tatame roda na main, em pull requests para a main e sob demanda, com leitura do repositório e sem chaves do Gemini ou do YouTube. Ele executa a revisão do projeto, a simulação de treino, os testes de coordenação e de regras, a conferência do cache e a validação da base. Um erro bloqueante encerra a verificação com falha. O workflow não publica no Firebase nem aprova conteúdo.

| Perfil | O que verifica |
|---|---|
| Arquiteto do projeto | Pasta pública do Hosting, recursos offline, imports e dependências entre camadas |
| Designer visual | Idioma, ampliação, foco visível, movimento reduzido e descrições de mídia no código |
| Organizador da base | Identificadores, técnicas repetidas, vínculos e trilhas |

A inspeção de interface é estática. Teste as principais telas em um navegador após mudanças visuais. Rode `node tools/videos/desenvolvimento.mjs --ci` para obter as verificações no terminal. O workflow Curadoria gratuita repete a inspeção e o cenário sintético em uma etapa sem chaves de API. O coordenador incorpora os resultados à memória cifrada quando a assinatura muda. O tempo de execução não altera a assinatura.

### Missão de defesa

O analista de jogo seleciona a finalização identificada mais sofrida nos últimos 30 dias, com desempate pela ocorrência mais recente. O app dá preferência a defesas já iniciadas pelo aluno e considera revisões pendentes e aproveitamento. O analista de lutas exige um lance publicado ligado à mesma técnica. O designer de gamificação propõe duas ações após a última ocorrência do golpe.

1. Passar no quiz da defesa. Uma nova revisão vencida reabre essa etapa.
2. Testar a defesa com orientação e registrar Saiu ou Quase com a técnica no plano do treino.

A recomendação não altera o plano por conta própria nem concede pontos adicionais. Sem golpe identificado, a missão fica oculta. Sem defesa cadastrada, o aluno recebe orientação para consultar o professor. A análise roda no aparelho e não envia treinos ao GitHub ou ao Gemini. A sincronização normal do app continua independente.

### Equipe de treino

Os perfis 16 a 23 rodam na etapa de simulação da revisão. O analista de derrotas testa dois rolas fictícios com eventos ordenados. O estrategista cruza o padrão com defesas publicadas. O simulador testa um erro e a recuperação na sequência de decisões. O personalizador confere a defesa nas metas propostas pelo app.

O preparador de competição organiza um calendário de 28 dias no ensaio. O analista biomecânico mede o ângulo de três pontos sintéticos e verifica o descarte de uma leitura com baixa visibilidade. São funções locais de apoio. Não há rastreamento corporal por câmera, avaliação clínica ou calendário de competição no app. Esses dois perfis também podem ser consultados por nome na sessão de desenvolvimento. A central não aceita vídeos ou backups pessoais como entrada desses ensaios.

O explorador de lacunas testa se uma busca fictícia sem resultado gera uma sugestão para o pesquisador de vídeos. O professor particular indica uma defesa para a finalização do treino fictício e responde a uma segunda pergunta sobre os passos da ficha. A central recebe apenas contagens e identificadores de fichas públicas desses dois ensaios. Eles não acionam a fila de pesquisa nem o Gemini.

### Indicadores dos 24 perfis

O [fiscal de qualidade](fiscal-qualidade.md) registra o resultado da revisão dos arquivos públicos no grupo Projeto.

Abra Agentes na central privada ou use `node tools/videos.mjs indicadores` após atualizar a cópia. Uma tarefa tem uma chave por entrada e versão. O painel separa tentativas, repetições, estados atuais, alertas, tempo por tarefa e última execução. Os tempos das tarefas antigas usam os horários disponíveis. Tarefas encadeadas podem incluir o tempo da etapa seguinte. Os totais por perfil não representam a duração do workflow.

O otimizador de eficiência atribui o histórico do Gemini apenas ao analista de vídeo, inclusive pedidos anteriores à coordenação. A média de tokens por vídeo aprovado divide os tokens de todos os pedidos por vídeos distintos aprovados com pedido registrado. Ela fica indisponível se faltar medição ou aprovação. Perfis sem tarefa têm contagem zero. Os onze perfis de treino aparecem na área Simulação local, que mede somente uma execução com treino fictício. Os dados pessoais não alimentam esses indicadores.

## Ampliação privada do acervo

Na máquina de origem da transferência, consulte a memória de cada técnica antes de pesquisar. Monte um único lote privado dentro de `videos/` com uma lista JSON de objetos com os campos `id` (técnica existente) e `youtube_id`. Ordene os candidatos por prioridade. Para uma defesa inédita, informe também `nova: true`, `nome` e `ataque_id` de uma técnica publicada. Reserve um código novo para a defesa. A admissão considera até duas fontes por técnica, contando vídeos oficiais e candidatos ativos. Candidatos anteriores permanecem para triagem. O cadastro privado não cria uma ficha pública. Não inclua credenciais, dados pessoais ou textos de terceiros.

```sh
node tools/videos/automacao.mjs ampliar videos/lote.json
node tools/videos/automacao.mjs consultar
node tools/videos.mjs expansao
node tools/videos.mjs painel
```

O comando exige acesso ao estado cifrado, permissão de escrita na branch de curadoria e YOUTUBE_API_KEY. Confere até 150 itens por lote. Ignora IDs já conhecidos, inclusive os rejeitados. Se a gravação remota falhar, atualize a cópia e confira a lista antes de repetir. A lista de ampliação e as propostas de substituição ficam separadas em Revisões.

O executor do Actions intercala ampliação, complementos e substituições no orçamento existente de até três janelas extras por dia enquanto a fila oficial estiver ativa. Todos os pedidos usam a mesma reserva do Gemini. O cadastro de um candidato não valida o conteúdo, não altera o quiz e não o publica. Depois da revisão técnica e da aprovação do dono, confira a fonte e o limite de dois vídeos oficiais por técnica antes de editar o bloco.

## Relatório privado para o professor

Na máquina de origem, atualize a cópia de leitura com `node tools/videos/automacao.mjs consultar` se a fila estiver no Actions. Depois execute `node tools/videos.mjs revisao-privada`. O comando imprime o caminho de um HTML local em `videos/`. Abra o arquivo ou imprima como PDF. Mantenha o relatório fora do Git e do Hosting.

O relatório traz primeiro as perguntas com possível divergência, depois os candidatos triados e os vídeos oficiais em revisão. Os links abrem o YouTube no segundo inicial. Confira também o fim indicado e a etapa descrita no enunciado. A data no cabeçalho é a geração do relatório em UTC. O conteúdo reflete a última cópia consultada. Gerar o relatório não consome cota, registra decisões nem libera conteúdo para publicação.

## Revisão pedagógica e relatos de alunos

Em **Quizzes** na central local, filtre por prioridade pedagógica e abra **Conferir alternativas e explicações**. Essa triagem é independente da conferência do vídeo. Um alerta pede leitura humana. A ausência de alertas não comprova a validade técnica. Rode `node tools/videos/pedagogia.mjs` para o resumo ou acrescente `--json` para obter as linhas completas, sem consultar APIs.

Em **Reportar problema**, o aluno escolhe um motivo e pode copiar, compartilhar ou baixar o JSON. O envio ao responsável é manual. Na aba **Quizzes**, carregue o arquivo em **Localizar relato de aluno**. A central localiza a pergunta ou mostra o botão para conferir o vídeo. Se houver diferença de versão, compare a ficha antes de decidir. Não publique relatos no Git.

A tela de ampliação permite inspecionar as evidências. O objetivo é cobrir novas técnicas com uma ou duas demonstrações por ficha. A automação prioriza fontes em português e substitui fontes indisponíveis, sem demonstração ou de baixa qualidade quando há uma alternativa elegível.

### Guias de estudo da v52

Os guias de leitura em `data/guias.json` têm IDs próprios. Eles entram na busca e no plano de jogo, permanecendo fora do exame, dos quizzes e das metas de domínio. A biblioteca os distingue das aulas com fontes validadas.

O executor agendado alterna pesquisas de substituição e guias sem demonstração. Seleciona até um candidato inédito e disponível por busca. As pesquisas e janelas de análise usam os mesmos limites diários do acervo. Candidatos permanecem no cofre. Guias de defesa com evidência validada, cinco questões gerais e uma questão por vídeo recebem prática livre sem nota. Depois de passar por todos os guias, pode pesquisar uma segunda vez com outros termos se a primeira busca não encontrou candidato, o vídeo ficou indisponível, recebeu nota abaixo de 70 ou não apresentou trecho curto com alta confiança. Uma decisão humana impede essa repetição.

### Propostas privadas de aula

Nas próximas análises de candidatos de guia, o Gemini recebe também a ficha de leitura na mesma chamada. O orçamento inclui o texto adicional. Vídeos já analisados não consomem nova chamada para gerar perguntas. A proposta pode conter cinco questões gerais e uma específica do vídeo. Para aparecer em **Revisões → Ampliação do acervo**, precisa ter nota geral, compatibilidade e segurança de pelo menos 85, com trecho de alta confiança de até 30 segundos.

O painel mostra o gabarito sugerido, a fonte e as explicações. A resposta correta precisa aparecer no guia ou, na questão de vídeo, na evidência do trecho indicado. Questões com alternativas ambíguas por coincidência literal, explicações repetidas ou alertas pedagógicos ficam de fora. Uma mudança no guia invalida as propostas antigas. Alterar o trecho invalida a questão específica que dependia dele.

Essa verificação textual não garante a correção técnica das alternativas ou explicações. As propostas ficam no cofre. Aprovar o trecho não aprova o quiz e o comando `exportar` ignora candidatos privados. A passagem de guia para aula exige revisão técnica e inclusão explícita no catálogo oficial.

### Indisponibilidade temporária

Na fila principal, erros HTTP 500, 502, 503 e 504 permitem uma nova tentativa após um minuto. Se o erro persistir, o vídeo volta ao fim da fila e a rodada termina. Nos complementos, a primeira falha temporária já interrompe a rodada. A automação espera pelo menos uma hora e respeita as pausas de cota antes de retomar na próxima execução. As janelas concluídas ficam salvas. As reservas das chamadas com erro continuam contabilizadas.

A automação recupera falhas antigas marcadas como serviço indisponível após três tentativas somente para vídeos oficiais ainda elegíveis, sem análise nem revisão.

## Pergunta que mudou

Cada ligação entre pergunta e trecho é assinada pelo texto da pergunta. Se ela muda, a ligação cai e o app abre a aula da técnica. No começo de cada rodada, antes da fila do exame, `reconferir.mjs` volta aos vídeos que já estão no ar, até três por vez (um por dia enquanto houver vídeo do exame na fila), e confere só as perguntas de hoje contra os trechos aprovados. Não cria nem muda trecho. O registro da rodada diz quantos vídeos esperam.

## Saúde do acervo e prioridades

Para consultar a fila transferida, rode `node tools/videos/automacao.mjs consultar` e depois `node tools/videos.mjs painel`. Abra http://127.0.0.1:8787/ no mesmo computador. O painel lê o retrato baixado. Para atualizar a cópia, repita a consulta. O estado do último workflow depende de `gh` autenticado. Os dados privados ficam fora do Hosting. O resumo do Actions traz contagens, consumo e horário de renovação.

- **Cobertura.** O painel mede trechos com pergunta usando o seletor real do app. Revisões gerais sem trecho e sem aula complementar entram na busca de uma demonstração específica. O pesquisador alterna com as substituições, respeita o teto de pesquisas e não promove o resultado de uma busca por título. Continuam valendo disponibilidade, incorporação, qualidade, evidência e até dois vídeos ativos por ficha.
- **Cota.** A curadoria confere plano e limites antes de iniciar. As atividades novas compartilham as mesmas reservas, sem uma segunda cota. Há uma oportunidade diária de autoria de quiz e uma de comparação de boneco. As duas esperam enquanto houver vídeo do exame na fila (`vagasDoDia` em `acervo.mjs`): em 26 e 27/12/2026 os 18 pedidos foram usados e só 2 ou 3 vídeos novos andaram por dia. A prova cega usa até oito das 64 vagas para o candidato novo. A reserva de vídeo continua contabilizando a duração do original e toda tentativa de modelo alternativo também consome cota. O dia vira à meia-noite do Pacífico.
- **Quiz.** O autor recebe apenas campos técnicos da ficha. O programa descarta campos extras, verifica raciocínio, pertinência, explicações, estrutura e pistas nas alternativas. A segunda chamada recebe as questões embaralhadas, sem gabarito. A ficha só muda quando os oito pareceres da versão atual conferem. Uma divergência bloqueia o lote. O rascunho não entra no Git. Se faltar resposta, a fila cifrada permite retomar. A prova e a autoria podem usar o mesmo modelo em chamadas separadas, o que mantém o risco de erro em comum.
- **Bonecos.** Rode `node tools/boneco/biomecanica.mjs` para medir piso, apoios aparentes e deslocamentos nas duas sequências. O agente compara os quadros renderizados com uma janela de até 30 segundos já aprovada. Só guarda identificador, assinatura e classificação por critério no estado privado. Mudanças na fonte, nos passos ou nos quadros invalidam a comparação. O parecer visual não promove o boneco a uma demonstração documentada por duas fontes.
- **Retomada.** Uma falha do trabalho principal permite uma única nova execução após um minuto, na main atual, com reservas persistidas. Se a main avançar durante os testes, o envio é recusado. O aviso de 24 horas sem progresso sai no Actions durante uma rodada com fila pendente. Se o agendamento parar por completo, consulte a idade da última execução no painel.
- **Agentes.** Depois de mudar um perfil, rode `python3 tools/importar-agentes.py`. A opção `--verificar` compara sem sobrescrever e faz parte dos testes.
