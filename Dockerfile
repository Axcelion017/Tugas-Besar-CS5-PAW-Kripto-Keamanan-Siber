# Dockerfile Hardening Produksi JagaMedis (v1.0 — Node 24 Alpine, Multi-Stage, Non-Root, npm ci)
# Memenuhi CIS Docker Benchmark & Sub-CPMK 3 KKS (RSK-04):
# - Base image minimalis node:24-alpine dengan patch OS terbaru (apk upgrade)
# - Multi-stage build + prune devDependencies + penghapusan CLI npm/yarn di runner
# - Eksekusi pengguna non-root 'node' (UID 1000) & HEALTHCHECK aktif

# ==========================================
# TAHAP 1: Pembangun Dependensi & Kompilasi (Builder)
# ==========================================
FROM node:24-alpine AS builder

WORKDIR /app

RUN apk upgrade --no-cache

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY prisma ./prisma
COPY prisma.config.ts postcss.config.mjs tsconfig.json next.config.ts proxy.ts ./
RUN npx prisma generate

COPY app ./app
COPY components ./components
COPY features ./features
COPY lib ./lib
COPY public ./public

ENV NODE_ENV=production
RUN npm run build

# Hapus devDependencies agar citra runner hanya memuat paket runtime produksi
RUN npm prune --omit=dev

# ==========================================
# TAHAP 2: Citra Produksi yang Diperkeras (Hardened Runner)
# ==========================================
FROM node:24-alpine AS runner

WORKDIR /app

# Patch paket OS Alpine terbaru dan hapus manajer paket npm/yarn global yang tidak dibutuhkan saat runtime
RUN apk upgrade --no-cache \
  && rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx /opt/yarn*

ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

COPY --chown=node:node --from=builder /app/package.json ./package.json
COPY --chown=node:node --from=builder /app/next.config.ts ./next.config.ts
COPY --chown=node:node --from=builder /app/prisma.config.ts ./prisma.config.ts
COPY --chown=node:node --from=builder /app/node_modules ./node_modules
COPY --chown=node:node --from=builder /app/.next ./.next
COPY --chown=node:node --from=builder /app/public ./public
COPY --chown=node:node --from=builder /app/prisma ./prisma
COPY --chown=node:node docker/ensure-migrations.mjs ./docker/ensure-migrations.mjs

# Pengerasan Container: Jalankan proses aplikasi sebagai pengguna non-root 'node' (UID 1000)
USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1

CMD ["sh", "-c", "node docker/ensure-migrations.mjs && exec node node_modules/next/dist/bin/next start -p 3000"]
