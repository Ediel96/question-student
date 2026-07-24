# syntax=docker/dockerfile:1

# --- Build stage -------------------------------------------------------
FROM node:24.18.0-slim AS builder
WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
    && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npx prisma generate
RUN npx nx run api:build:production

# Nx's `generatePackageJson` traces dependencies via the workspace project
# graph. It can't see through the TS path alias into database/generated/
# (outside any project), so it misses @prisma/client and mariadb — both are
# required at runtime by the generated Prisma client / adapter-mariadb.
RUN cd dist/apps/api \
    && npm install --omit=dev \
    && npm install --omit=dev --save-exact @prisma/client@7.9.0 mariadb@3.4.5

# --- Runtime stage -------------------------------------------------------
FROM node:24.18.0-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app/dist/apps/api ./

EXPOSE 3000
CMD ["node", "main.js"]
