# syntax=docker/dockerfile:1
FROM node:22-bookworm-slim AS base
# Prisma needs OpenSSL.
RUN apt-get update -y \
 && apt-get install -y --no-install-recommends openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app

# Install production dependencies and generate the Prisma client.
FROM base AS deps
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci --omit=dev && npx prisma generate

FROM base AS runtime
ENV NODE_ENV=production PORT=4000
COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY prisma ./prisma
COPY src ./src
# The private upload folder, owned by the unprivileged user the app runs as.
RUN mkdir -p storage/documents && chown -R node:node storage
USER node
EXPOSE 4000

HEALTHCHECK --interval=15s --timeout=5s --start-period=40s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||4000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

# Apply pending migrations, then replace the shell with node so it receives stop signals.
CMD ["sh", "-c", "npx prisma migrate deploy && exec node src/server.js"]