# Menduch: one image with the API/MCP server and the built web app (single origin).
#   docker build -t menduch .
FROM node:26-alpine AS base
RUN npm install -g pnpm@12.23.0
WORKDIR /repo

FROM base AS build
COPY . .
RUN pnpm install --frozen-lockfile
RUN pnpm turbo run build --filter=@menduch/server... --filter=@menduch/web...
RUN pnpm --filter=@menduch/server deploy --prod --legacy /out \
  && cp -r apps/web/dist /out/web

FROM node:26-alpine AS runtime
ENV NODE_ENV=production \
    PORT=3000 \
    WEB_DIST=/app/web
WORKDIR /app
COPY --from=build --chown=node:node /out ./
# Last, so that a new commit with the same files reuses everything above.
ARG VERSION=
ENV MENDUCH_VERSION=$VERSION
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=3s --start-period=20s --retries=5 \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1
CMD ["node", "dist/index.js"]
