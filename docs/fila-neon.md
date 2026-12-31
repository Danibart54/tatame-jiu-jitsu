# Curadoria no Neon · v125

O mesmo job do Actions executa os agentes e preserva o agendamento, os limites gratuitos e a publicação. O PostgreSQL passa a guardar a fila cifrada inteira, incluindo reservas de tokens, evidências e memória dos agentes. A tabela AgentQueue mantém um registro por transferência. Apenas identificador, revisão, contagens e data ficam fora do pacote cifrado. Não execute o worker independente da API para essa mesma cota.

## Ativação após publicar a API

1. Verifique a migração Prisma 006_agent_queue na branch de produção do Neon. Use uma credencial PostgreSQL dedicada com conexão TLS e acesso apenas ao esquema e à tabela. Uma chave da API administrativa do Neon não é uma URL de conexão.
2. No repositório, configure o segredo de Actions CURADORIA_DATABASE_URL com a conexão PostgreSQL do papel dedicado. Defina a variável de repositório CURADORIA_POSTGRES como sim. Mantenha CURADORIA_ATIVA e CURADORIA_CHAVE. Os valores de conexão nunca devem entrar em arquivos do Git.
3. Na próxima execução normal, o job valida o pacote e os limites, copia a versão cifrada, testa a leitura e troca o estado da branch privada por um apontador sem dados de alunos. O primeiro push precisa partir da revisão lida. Se houver conflito, a linha órfã não é usada.
4. Confira o avanço de revision e updatedAt. Para ferramentas locais de consulta, instale o cliente Prisma em apps/api e forneça a mesma variável secreta no ambiente local seguro.

Exemplo de concessão para um papel dedicado já criado pelo administrador.

```sql
GRANT USAGE ON SCHEMA public TO tatame_curadoria;
GRANT SELECT, INSERT, UPDATE ON TABLE public."AgentQueue" TO tatame_curadoria;
```

Cada gravação exige a revisão anterior, inclusive antes das chamadas ao Gemini. Em falha de conexão, autorização ou concorrência, interrompa a rodada e recarregue o último estado. Depois da transferência, desligar a variável ou remover o segredo impede o acesso. Não reverta para um snapshot antigo do Git, pois ele não inclui as reservas posteriores. Para manutenção pause CURADORIA_ATIVA, preserve o registro e restaure a conectividade antes de reativar.
