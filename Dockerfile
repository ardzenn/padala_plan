# PadalaPlan by ZENYX — Multi-stage Production Dockerfile
# Serves both the built PWA (dist/) and Express + SQLite API (dist-server/)

FROM node:24-slim AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build && npm run build:server

FROM node:24-slim AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=4331
ENV HOST=0.0.0.0
ENV PADALA_DB_PATH=/data/padalaplan.db

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && mkdir -p /data && chown -R node:node /data

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/dist-server ./dist-server

USER node
EXPOSE 4331

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 4331) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "dist-server/index.js"]
