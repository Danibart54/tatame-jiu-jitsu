CREATE TABLE "AgentQueue" (
  "id" UUID PRIMARY KEY,
  "revision" INTEGER NOT NULL DEFAULT 1,
  "envelope" TEXT NOT NULL,
  "pending" INTEGER NOT NULL,
  "tasks" INTEGER NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CHECK ("revision" > 0 AND "pending" >= 0 AND "tasks" >= 0)
);
REVOKE ALL ON TABLE "AgentQueue" FROM PUBLIC;
