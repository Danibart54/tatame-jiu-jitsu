-- Acesso dos agentes ao resumo do aluno (ADR 020). Só a impressão da chave fica no banco.
CREATE TABLE "AgentAccess" (
  "uid" TEXT PRIMARY KEY,
  "keyHash" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastUsedAt" TIMESTAMP(3)
);
CREATE UNIQUE INDEX "AgentAccess_keyHash_key" ON "AgentAccess"("keyHash");
CREATE TABLE "AgentSuggestion" (
  "id" UUID PRIMARY KEY,
  "uid" TEXT NOT NULL,
  "agent" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "target" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "decidedAt" TIMESTAMP(3),
  CHECK ("status" IN ('pending', 'accepted', 'dismissed'))
);
CREATE INDEX "AgentSuggestion_uid_status_createdAt_idx" ON "AgentSuggestion"("uid", "status", "createdAt");
