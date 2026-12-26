FROM oven/bun:1-slim AS base
WORKDIR /app

# Chromium checks every generated interactive before learners see it.
# Noto fonts ensure Indic script metrics match real devices.
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    chromium \
    fonts-noto-core \
    fonts-noto-color-emoji \
    && rm -rf /var/lib/apt/lists/*

FROM base AS deps
# package.json swaps out "node": Sarvam's voice agents SDK lists it as a peer, and its installer needs npm, which this image lacks.
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

FROM deps AS build
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL
ENV NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=$NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
ENV NEXT_TELEMETRY_DISABLED=1
COPY . .
RUN bun --bun next build

FROM base AS runner
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV LLM_PROVIDER=sarvam
ENV CHROME_BIN=/usr/bin/chromium
ENV CHROME_NO_SANDBOX=1
ENV CACHE_DIR=/app/.cache
ENV PORT=4180

# Chromium closes at once when its user has no home folder.
RUN groupadd --system --gid 1001 nodejs && useradd --system --create-home --uid 1001 --gid nodejs appuser
COPY --from=build --chown=appuser:nodejs /app ./
RUN mkdir -p /app/.cache && chown appuser:nodejs /app/.cache
USER appuser

EXPOSE 4180
CMD ["sh", "-c", "bun --bun next start -H 0.0.0.0 -p ${PORT:-4180}"]
