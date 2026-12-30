-- O progresso inteiro do app, como ele é. Treinos e tentativas abaixo são um extrato para consulta.
CREATE TABLE "StudentState" (
    "uid" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "body" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudentState_pkey" PRIMARY KEY ("uid")
);

-- Detalhe das análises de anos encerrados (ADR 006).
CREATE TABLE "StudentArchive" (
    "uid" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "body" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudentArchive_pkey" PRIMARY KEY ("uid", "year")
);

ALTER TABLE "Training" ADD COLUMN "origin" TEXT NOT NULL DEFAULT 'api', ADD COLUMN "digest" TEXT;
ALTER TABLE "Attempt" ADD COLUMN "origin" TEXT NOT NULL DEFAULT 'api';

-- No app, a duração do treino é opcional. A regra continua valendo para o que nasce na API.
ALTER TABLE "Training" DROP CONSTRAINT "valid_session",
ADD CONSTRAINT "valid_session" CHECK ("version" > 0 AND (
  (NOT deleted AND "durationMinutes" BETWEEN 1 AND 1440) OR
  (NOT deleted AND "origin" = 'app' AND "durationMinutes" = 0) OR
  (deleted AND "durationMinutes" = 0 AND "date" = '' AND notes = '')
));
