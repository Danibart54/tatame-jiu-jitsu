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

Em PowerShell, use `$env:ALLOW_CATALOG_IMPORT="yes"` na sessão antes de `npm.cmd run import`. O importador compara as perguntas dos nove pacotes aos dados publicados. Ele substitui o catálogo em uma transação, preservando treinos, tentativas, fila e decisões. O mesmo checksum evita o reprocessamento. As perguntas mantêm os IDs originais e as alternativas mantêm a ordem. Os testes criam e removem um esquema aleatório em PostgreSQL local. As chamadas aos provedores externos são simuladas.

A documentação interativa fica em http://127.0.0.1:3000/docs no desenvolvimento. O contrato para o React é [openapi.json](openapi.json). Gere novamente depois de alterar os DTOs. O modo de produção desativa a interface Swagger. O limite local é de 120 requisições por minuto por IP e rota. O corpo aceita até 64 KiB. Configure as origens exatas em CORS_ORIGINS, separadas por vírgula. Em múltiplas réplicas, centralize a limitação de acesso no gateway.

## Integração do cliente

Use o prefixo `/api/v1`. Paginação por `limit` de 1 a 100 e `offset` a partir de zero. Confira o catálogo com `GET /catalog` e busque por exemplo em `GET /techniques?q=triangulo&limit=10`. Use `GET /techniques/G02` para obter os passos, vídeos, detalhes e perguntas sem gabarito. Há rotas para `/quiz`, `/videos`, `/related` e `/defenses` sob o mesmo código. Posições e trilhas estão em `/positions` e `/trails`.

Para dados do aluno, envie `Authorization: Bearer <ID token do Firebase>`. Use o token de `auth.currentUser.getIdToken()`. O servidor verifica revogação e usa exclusivamente o UID do token. Configure FIREBASE_PROJECT_ID e credenciais padrão do Google com acesso de leitura do usuário no Firebase Auth. O servidor recusa o emulador e não possui login de teste. Guarde credenciais fora do repositório e do cliente.

| Fluxo | Contrato |
| --- | --- |
| Identidade | GET /me |
| Quiz do dia | GET /quizzes/daily usa UID e data de São Paulo, com troca à meia-noite |
| Correção | POST /quizzes/{id da técnica}/attempts recebe attemptId UUID, revision do quiz e answers com questionId e option de 0 a 3 na ordem original |
| Histórico | GET /quizzes/attempts |
| Treino | GET e POST /training, GET, PATCH e DELETE /training/{id} |
| Evolução | GET /progress, /knowledge-map, /recommendations, /graduation |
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

O mapa separa acertos acumulados das finalizações dos últimos 30 dias. A revisão vence após um dia com menos de 80% de acertos ou sete dias nos demais casos. A recomendação usa os vínculos de defesa cadastrados e prioriza as posições mais sofridas. A graduação mostra cobertura de estudo da fase de exame, sem conceder faixa. O histórico anterior no Firestore permanece separado. Antes da troca definitiva, valide a migração com dados anonimizados, compare as contagens por UID e teste a reversão. Evite gravar nos dois bancos sem reconciliação.

## Curadoria e custos

As rotas de administração exigem a custom claim booleana admin no Firebase. A API só registra o pedido. A fila elimina duplicatas por vídeo e revisão do catálogo. Os agentes verificam disponibilidade e incorporação no Brasil, analisam o vídeo e auditam a evidência. Nota abaixo de 85, falta de evidência de alta confiança ou divergência de quiz levam à quarentena. Uma análise concluída não certifica perguntas sem evidência. O worker não altera o conteúdo publicado. O histórico anterior de curadoria privada não é importado. Confira a memória existente antes de enfileirar uma nova análise.

Mantenha WORKER_ENABLED desativado durante a transição. Antes de usar `npm run worker`, interrompa o agendamento antigo para o mesmo projeto, confira o plano gratuito e as cotas no AI Studio e confirme uso exclusivo. Não habilite faturamento. Configure exclusivamente nesse processo as duas chaves e as opções de config.example. Use WORKER_ENABLED, FREE_TIER_CONFIRMED e EXCLUSIVE_QUOTA iguais a true, GEMINI_MODEL igual a gemini-3.6-flash e QUOTA_DIR absoluto, persistente e gravável. Não configure um modelo alternativo. Execute um worker com a mesma revisão dos arquivos importados. Não remova travas de transferência da curadoria antiga.

O primeiro uso aguarda uma renovação diária do provedor. O banco limita a uma reserva Gemini por minuto, 18 por janela móvel de 24 horas e 100 consultas YouTube por 24 horas. O controlador local limita a estimativa de entrada a 198 mil tokens por minuto e mantém o orçamento de vídeo. A soma de reserved representa um teto preventivo. actual é o total informado pelo Gemini quando disponível. Falhas também podem consumir reserva. Trabalhos interrompidos voltam após 10 minutos e respostas atrasadas perdem validade. Esses limites locais não verificam a situação de cobrança do projeto no Google nem contabilizam consumidores externos.

## Imagem de execução

Na raiz do repositório, com Docker BuildKit, execute `docker build -f apps/api/Dockerfile -t tatame-api .`. A imagem usa um usuário sem privilégios e escuta na porta 3000. Faça migrações separadamente com o pacote de desenvolvimento. Injete somente as variáveis necessárias a cada processo. O banco precisa estar acessível a partir da rede do contêiner. Use `node dist/worker.js` como comando separado se a curadoria estiver habilitada. A imagem não contém credenciais e não executa migração, importação nem publicação ao iniciar.
