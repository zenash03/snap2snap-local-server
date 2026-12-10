# Development image for the API and web app. The source is mounted from your
# machine (see docker-compose.yml), so this only provides Node and pnpm.
# Debian (glibc) rather than Alpine so sharp and Next.js use their standard builds.
FROM node:22.23.4-bookworm-slim
RUN corepack enable && corepack prepare pnpm@9.15.4 --activate
ENV PNPM_HOME=/pnpm \
  npm_config_store_dir=/pnpm-store \
  NEXT_TELEMETRY_DISABLED=1 \
  COREPACK_ENABLE_DOWNLOAD_PROMPT=0
WORKDIR /app
