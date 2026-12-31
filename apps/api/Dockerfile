FROM node:24-bookworm-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /tatame/apps/api
FROM base AS build
COPY apps/api/package*.json ./
COPY apps/api/prisma ./prisma
RUN --mount=type=secret,id=ca,target=/tmp/ca.pem NODE_EXTRA_CA_CERTS=/tmp/ca.pem npm ci --no-audit --fetch-retries=1
COPY apps/api/tsconfig.json ./
COPY apps/api/src ./src
RUN --mount=type=secret,id=ca,target=/tmp/ca.pem NODE_EXTRA_CA_CERTS=/tmp/ca.pem npm run build && npm prune --omit=dev --no-audit --offline
FROM base
ENV NODE_ENV=production HOST=0.0.0.0
COPY --from=build /tatame/apps/api/node_modules ./node_modules
COPY --from=build /tatame/apps/api/dist ./dist
COPY --from=build /tatame/apps/api/prisma ./prisma
RUN test -f node_modules/prisma/build/index.js
COPY --chown=node:node public/data/tecnicas.json public/data/quiz-?.json public/data/trilhas.json public/data/posicoes.json /tatame/public/data/
# As regras do app: o resumo dos agentes usa as mesmas (ADR 020).
COPY --chown=node:node public/js /tatame/public/js
RUN node -e "import('/tatame/public/js/regras/resumo-agentes.js')"
COPY --chown=node:node tools/videos/*.mjs /tatame/tools/videos/
COPY --chown=node:node data/guias.json /tatame/data/
COPY --chown=node:node data/videos/analises.json data/videos/quiz-automatico.json data/videos/prova-cega.json /tatame/data/videos/
# Valida os pacotes uma vez por imagem, antes de iniciar no Render.
RUN node -p "require('./dist/import').source().catalog.checksum" > dist/catalog.sha256
USER node
EXPOSE 3000
CMD ["node","dist/main.js"]
