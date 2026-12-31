# API do Tatame

NestJS com Fastify e PostgreSQL. Este pacote usa um lockfile próprio e pode ser integrado ao React em etapas. A API e o worker rodam em processos separados. O Hosting continua servindo os pacotes offline e os modelos 3D existentes.

## Ambiente local

Use Node 24, npm e PostgreSQL 16. Execute na pasta `apps/api` de uma cópia do repositório. Para preparar um banco local novo, execute em Bash uma vez, se ainda não existir um arquivo `.env` nesta pasta.

```bash
(
  set -eu
  test ! -e .env
  umask 077
  export POSTGRES_PASSWORD="$(openssl rand -hex 24)"
  docker run -d --name tatame-local -p 127.0.0.1:55432:5432 \
    -v tatame-pg:/var/lib/postgresql/data -e POSTGRES_DB=tatame \
    -e POSTGRES_PASSWORD postgres:16-alpine
  sed "s/CHANGE_ME/$POSTGRES_PASSWORD/" config.example > .env
  until docker exec tatame-local pg_isready -U postgres -d tatame; do sleep 1; done
)
```

Para um banco existente, configure DATABASE_URL em .env e confira o destino. Use um banco dedicado e uma conta com privilégios restritos fora do desenvolvimento. Faça backup antes de atualizar um catálogo existente.

```bash
npm ci
npm run build
npm run migrate
ALLOW_CATALOG_IMPORT=yes npm run import
npm test
npm run openapi
npm start
```

### Conferência do catálogo e testes locais

Use um PostgreSQL descartável em localhost para `npm test`. Cada arquivo cria seu próprio esquema, mas os bloqueios consultivos do catálogo são compartilhados pelo banco inteiro. Por isso, o comando executa os arquivos em sequência. Os testes de requisições concorrentes continuam enviando as chamadas em paralelo.

O teste da API compara os totais retornados com os dados que foram importados. Após o build, rode também `node ops/catalog-guard.cjs` para conferir as identidades de técnicas, perguntas, vídeos e relações contra o manifesto versionado. Se a curadoria alterar o conjunto de perguntas, confira os IDs adicionados e removidos e os motivos da mudança. Depois de confirmar a alteração, execute `node ops/catalog-guard.cjs --record`, revise o diff de `ops/catalog.json` e rode a conferência novamente.

### Importação

Em PowerShell, use `$env:ALLOW_CATALOG_IMPORT="yes"` na sessão antes de `npm.cmd run import`. O importador compara as perguntas dos nove pacotes aos dados publicados. Ele substitui o catálogo em uma transação, preservando treinos, tentativas, fila e decisões. O mesmo checksum evita o reprocessamento. As perguntas mantêm os IDs originais e as alternativas mantêm a ordem. Os testes criam e removem um esquema aleatório em PostgreSQL local. As chamadas aos provedores externos são simuladas.

A documentação interativa fica em http://127.0.0.1:3000/docs no desenvolvimento. O contrato para o React é [openapi.json](openapi.json). Gere novamente depois de alterar os DTOs. O modo de produção desativa a interface Swagger. O limite local é de 120 requisições por minuto por IP e rota. O corpo aceita até 64 KiB. Configure as origens exatas em CORS_ORIGINS, separadas por vírgula. Em múltiplas réplicas, centralize a limitação de acesso no gateway.

## Integração do cliente

Use o prefixo `/api/v1`. Paginação por `limit` de 1 a 100 e `offset` a partir de zero. Confira o catálogo com `GET /catalog` e busque por exemplo em `GET /techniques?q=triangulo&limit=10`. Use `GET /techniques/G02` para obter os passos, vídeos, detalhes e perguntas sem gabarito. Há rotas para `/quiz`, `/videos`, `/related` e `/defenses` sob o mesmo código. Posições e trilhas estão em `/positions` e `/trails`.

Para dados do aluno, envie `Authorization: Bearer <ID token do Firebase>`. Use o token de `auth.currentUser.getIdToken()`. O servidor confere assinatura, projeto e validade e usa exclusivamente o UID do token. Configure FIREBASE_PROJECT_ID. Não é preciso credencial do Google; se GOOGLE_APPLICATION_CREDENTIALS existir, a revogação também é conferida. O servidor recusa o emulador e não possui login de teste. Guarde credenciais fora do repositório e do cliente.

| Fluxo | Contrato |
| --- | --- |
| Identidade | GET /me |
| Progresso inteiro | GET e PUT /me/state, GET /me/state/version, GET e PUT /me/state/archive/{ano} ([ADR 018](../../docs/adr/018-servidor-do-tatame-como-segunda-nuvem.md)) |
| Quiz do dia | GET /quizzes/daily usa UID e data de São Paulo, com troca à meia-noite |
| Correção | POST /quizzes/{id da técnica}/attempts recebe attemptId UUID, revision do quiz e answers com questionId e option de 0 a 3 na ordem original |
| Histórico | GET /quizzes/attempts |
| Treino | GET e POST /training, GET, PATCH e DELETE /training/{id} |
| Evolução | GET /progress, /knowledge-map, /recommendations, /graduation |
| Agentes, com a chave do aluno | GET /agents/brief, GET e POST /agents/suggestions ([ADR 020](../../docs/adr/020-agentes-leem-um-resumo.md)) |
| Agentes, com o login do aluno | GET e DELETE /me/agents, POST /me/agents/key, GET /me/agents/suggestions, POST /me/agents/suggestions/{id} |
| Administração | GET /admin/agents, /admin/jobs, /admin/jobs/{id}, /admin/quality, /admin/history e /admin/usage |
| Enfileirar | POST /admin/videos/{ID do YouTube}/jobs aceita apenas vídeos cadastrados |

Exemplo de corpo para criar um treino.

```json
{
  "id": "8bc3b688-7da2-4dc6-89e7-e705d8392794",
  "operationId": "f6e4f633-ac92-4167-8703-a57ff9c866bb",
  "date": "2026-01-10",
  "durationMinutes": 60,
  "notes": "Rever defesa do braço",
  "submissions": [
    {"techniqueId": "G02", "side": "received", "position": "Guarda fechada"},
    {"techniqueId": "G05", "side": "applied"}
  ]
}
```

Gere os UUIDs no cliente. Para repetir um envio offline, reutilize o mesmo corpo, inclusive operationId ou attemptId. PATCH recebe uma nova operationId, a version retornada pelo servidor e somente os campos alterados. Enviar submissions substitui a lista inteira. DELETE recebe operationId e version no JSON e apaga notas, data, duração e finalizações, preservando o identificador e a versão para sincronização. Em caso de 409, obtenha o recurso ou quiz atualizado antes de decidir como reaplicar a alteração. Use 401 para renovar a sessão e 403 para negar acesso.

O mapa separa acertos acumulados das finalizações dos últimos 30 dias. A revisão vence após um dia com menos de 80% de acertos ou sete dias nos demais casos. A recomendação usa os vínculos de defesa cadastrados e prioriza as posições mais sofridas. A graduação mostra cobertura de estudo da fase de exame, sem conceder faixa. O app grava no Firestore e manda ao PostgreSQL o progresso inteiro, com reconciliação por versão. Treinos e tentativas com origin app são um extrato desse progresso e só mudam pelo app.

## Curadoria e custos

As rotas de administração exigem a custom claim booleana admin no Firebase. A API só registra o pedido. A fila elimina duplicatas por vídeo e assinatura individual. Os agentes verificam disponibilidade e incorporação no Brasil, analisam o vídeo e auditam a evidência. Nota abaixo de 85, falta de evidência de alta confiança ou divergência de quiz levam à quarentena. Uma análise concluída não certifica perguntas sem evidência. O worker não altera o conteúdo publicado. O histórico anterior de curadoria privada não é importado. Confira a memória existente antes de enfileirar uma nova análise.

Mantenha WORKER_ENABLED desativado durante a transição. Antes de usar `npm run worker`, interrompa o agendamento antigo para o mesmo projeto, confira o plano gratuito e as cotas no AI Studio e confirme uso exclusivo. Não habilite faturamento. Configure exclusivamente nesse processo as duas chaves e as opções de config.example. Use WORKER_ENABLED, FREE_TIER_CONFIRMED e EXCLUSIVE_QUOTA iguais a true, GEMINI_MODEL igual a gemini-3.6-flash e QUOTA_DIR absoluto, persistente e gravável. Não configure um modelo alternativo. Execute um worker com a mesma revisão dos arquivos importados. Não remova travas de transferência da curadoria antiga.

O primeiro uso aguarda uma renovação diária do provedor. O banco limita a uma reserva Gemini por minuto, 18 por janela móvel de 24 horas e 100 consultas YouTube por 24 horas. O controlador local limita a estimativa de entrada a 198 mil tokens por minuto e mantém o orçamento de vídeo. A soma de reserved representa um teto preventivo. actual é o total informado pelo Gemini quando disponível. Falhas também podem consumir reserva. Trabalhos interrompidos voltam após 10 minutos e respostas atrasadas perdem validade. Esses limites locais não verificam a situação de cobrança do projeto no Google nem contabilizam consumidores externos.

## Imagem de execução

Na raiz do repositório, com Docker BuildKit, execute `docker build -f apps/api/Dockerfile -t tatame-api .`. A imagem usa um usuário sem privilégios e escuta na porta 3000. Faça migrações separadamente com o pacote de desenvolvimento. Injete somente as variáveis necessárias a cada processo. O banco precisa estar acessível a partir da rede do contêiner. Use `node dist/worker.js` como comando separado se a curadoria estiver habilitada. A imagem não contém credenciais. No serviço tatame-jiu-jitsu.onrender.com com RENDER=true, conexão direta TLS para Neon e esquema public, a inicialização aplica as migrations pendentes, faz a primeira carga e atualiza o catálogo quando a entrega traz um novo, com histórico. Uma base alheia interrompe a preparação. Um catálogo restaurado à mão é preservado. Outros destinos continuam com migração e importação manuais. Use uma base exclusiva do Tatame e confira a branch no Neon antes de configurar DATABASE_URL. A publicação do frontend e a migração do Firestore são independentes.

## Fases 1 a 5

A API agora reúne quatro módulos de domínio no NestJS. O serviço de conhecimento concentra as regras de estudo, a curadoria mantém seu processo separado e o [SDK React](../../packages/sdk/README.md) é gerado pelo Orval a partir do contrato. O React existente não precisa mudar para executar o backend.

### Eventos e cache

Cada gravação de treino ou tentativa cria eventos na mesma transação. As transições terminais do worker e a importação do catálogo também produzem eventos. No Render o processamento é disparado ao iniciar e após gravações, sem manter consultas periódicas no banco ocioso. Nos demais ambientes a API consome até 100 por lote a cada dois segundos com bloqueio de linhas e soma contadores na mesma transação da confirmação. Os contadores refletem ocorrências históricas. O progresso individual continua sendo calculado pelos registros atuais, sem esperar pelo consumidor.

O cache em memória é limitado a 128 respostas por processo. A chave pública inclui a última versão do catálogo e a URL, com validade máxima de 24 horas ou seis horas para a lista de vídeos. O cache privado usa também UID, evento mais recente e dia de São Paulo, com validade de 60 segundos. O navegador recebe no-store em rotas privadas. A leitura dos identificadores no PostgreSQL é intencional para garantir atualização entre instâncias.

### Histórico e operação

Após a migração 003, rode a importação mesmo com o mesmo catálogo para preencher as assinaturas individuais. A deduplicação passa a usar o vídeo, suas associações, metadados, nome e fase da técnica e perguntas. O histórico do catálogo usa um manifesto com registros imutáveis reaproveitados entre edições. Consulte GET /admin/releases e GET /admin/versions/techniques/G02. Outros tipos incluem questions, videos, refs, links e analyses. A execução de `ALLOW_CATALOG_IMPORT=yes npm run import -- 3` restaura a versão de ID 3 como nova versão, se existir. Faça backup antes. Os arquivos publicados e os dados originais do repositório permanecem intactos. O worker exige arquivos locais correspondentes à versão restaurada.

O parâmetro reason em POST /admin/videos/{id}/jobs aceita unavailable, unsafe, contradiction, weak, new e preventive. Um alerta de indisponibilidade no exame tem prioridade P0 e um de segurança ou contradição P1. Para P2 usei como indicador de demanda 20 tentativas de quiz em 30 dias nas técnicas associadas. P3 cobre qualidade baixa ou indisponibilidade, P4 expansão e P5 prevenção. A prioridade só aumenta em trabalhos pendentes. POST /admin/jobs/{id}/retry reinicia uma quarentena da versão atual e preserva decisões, análises e reservas anteriores. Chamadas repetidas não reiniciam trabalhos em curso.

### Segurança e monitoramento

- Os papéis são custom claims booleanas verificadas no Firebase. Um aluno acessa os próprios dados. O auditor lê status, histórico administrativo, métricas e versões. Somente admin opera a fila.
- GET /me/export inclui os dados individuais do PostgreSQL. DELETE /me exige o cabeçalho X-Confirm-Erasure com DELETE-TATAME e autenticação nos últimos cinco minutos. Remove os registros pessoais do backend e bloqueia novo uso do mesmo UID por meio de um identificador derivado. Não remove o login compartilhado do Firebase, o banco legado ou cópias de segurança. Antes de liberar esse fluxo aos alunos, defina retenção, reconciliação de exclusões após restauração e tratamento do legado.
- GET /admin/status reúne eventos, atraso da fila, versão, conexões e consultas ativas com mais de um segundo. GET /admin/log mostra ações administrativas. GET /admin/metrics aceita um ID token com acesso de auditor e expõe métricas Prometheus. Para coleta contínua, o coletor deve renovar o token. Não exponha a rota anonimamente.
- Logs Pino registram método, padrão da rota, tempo e status. Para habilitar spans do servidor, configure OTEL_EXPORTER_OTLP_TRACES_ENDPOINT com a URL confiável do coletor OTLP/HTTP. Não são enviados corpos nem tokens. O Grafana pode usar um Prometheus configurado pelo operador.

### Backup e entrega

Em um host Linux com PostgreSQL 16 em Docker, execute `PG_CONTAINER=tatame-local BACKUP_DIR=/var/backups/tatame bash ops/backup.sh`. O script exige o banco tatame e permissão de criar uma base temporária. Faz dump do esquema public, restaura em banco novo e remove apenas o banco temporário. O arquivo só é aceito após validação. Guarde o diretório em armazenamento criptografado com acesso restrito, retenção definida e réplica externa. Não use o repositório.

Para agendar, instale ops/backup.sh como /usr/local/sbin/tatame-backup, ajuste o nome do contêiner em ops/tatame-backup.service e instale o serviço e o timer em /etc/systemd/system. Após conferir o destino, use `systemctl daemon-reload` e `systemctl enable --now tatame-backup.timer`. A execução diária é às 03h15 UTC. A instalação não ocorre ao iniciar a API.

O [workflow de backend](../../.github/workflows/backend.yml) executa testes, conferência do contrato, auditoria, validação da restauração e homologação da imagem em banco descartável. Para uma mudança intencional na composição da biblioteca, confira as diferenças de IDs e só então execute `node ops/catalog-guard.cjs --record` após compilar. Atualize os testes de contagem quando necessário. A assinatura detecta trocas mesmo com contagem igual.

A entrega de imagem no GHCR é opcional e desativada por padrão. Restrinja o ambiente backend-release à main. Somente o proprietário pode disparar manualmente com publish_image. A tag é o SHA completo e a própria imagem de entrega passa pelo smoke test. Implantar no servidor ainda exige definir o host, o banco e os segredos. O fluxo atual de Firebase Hosting continua independente.
