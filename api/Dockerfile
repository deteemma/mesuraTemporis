# Image unique de l'application : l'API NestJS sert aussi le web compilé.
# Utilisée par les services « api » et « migrations ». Contexte : racine du dépôt.

FROM node:24.24.0-alpine AS build
# Numéro de version affiché dans l'application (ADR-0030) ; « local » hors publication.
ARG APP_VERSION=local
RUN corepack enable
WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc tsconfig.base.json ./
COPY shared/package.json shared/
COPY api/package.json api/
COPY web/package.json web/
# Réseau lent ou instable : 3 s par tentative de connexion (0,25 s par défaut dans
# Node), 6 téléchargements à la fois, et jusqu'à 5 essais qui gardent les paquets déjà reçus.
ENV NODE_OPTIONS=--network-family-autoselection-attempt-timeout=3000
RUN for attempt in 1 2 3 4 5; do \
      pnpm install --frozen-lockfile --network-concurrency=6 --filter api... --filter web... && exit 0; \
      echo "Installation interrompue (essai $attempt sur 5)"; sleep 5; \
    done; exit 1
COPY shared shared
COPY api api
COPY web web
RUN pnpm --filter @app/shared build \
 && pnpm --filter api build \
 && APP_VERSION="$APP_VERSION" pnpm --filter web build \
 && pnpm --filter api deploy --prod --legacy /out \
 && cp -r api/dist api/migrations /out/ \
 && cp -r web/dist /out/web

FROM node:24.24.0-alpine
# APK_DIR : dossier du Dernier APK publié, monté par compose.yaml (ADR-0031).
ENV NODE_ENV=production \
    WEB_DIST_DIR=/app/web \
    APK_DIR=/app/apk
WORKDIR /app
COPY --from=build /out /app/api-pkg
RUN mv /app/api-pkg/web /app/web \
 && mkdir -p /app/api \
 && mv /app/api-pkg/dist /app/api-pkg/migrations /app/api-pkg/node_modules /app/api-pkg/package.json /app/api/ \
 && rm -rf /app/api-pkg
USER node
EXPOSE 3000
CMD ["node", "api/dist/main.js"]
