# Build from the repository root: docker build -f apps/worker/Dockerfile .
FROM node:22-slim AS build
WORKDIR /repo
RUN corepack enable
COPY . .
RUN pnpm install --frozen-lockfile --filter "@nexa/worker..."
RUN pnpm --filter @nexa/worker build
# Copies the package with only the dependencies it needs to run.
RUN pnpm --filter @nexa/worker deploy --prod --legacy /out

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /out/node_modules ./node_modules
COPY --from=build /out/package.json ./
COPY --from=build /repo/apps/worker/dist ./dist
USER node
CMD ["node", "dist/index.js"]
