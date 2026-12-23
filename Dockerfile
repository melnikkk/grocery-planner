FROM node:26.14.0-alpine3.23@sha256:b8c56f4bf34a261b6f580d6b0bc56cee3bd0271208a8457935d47d5778b411cc AS base

FROM base AS build
RUN npm install --global pnpm@11.29.1
WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
COPY e2e/package.json e2e/
RUN pnpm install --frozen-lockfile --ignore-scripts \
    --filter @grocery-planner/api... --filter @grocery-planner/web...
COPY . .
RUN pnpm --filter @grocery-planner/api build && pnpm --filter @grocery-planner/web build

FROM base
RUN rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx \
    /usr/local/bin/corepack /opt/yarn-* /usr/local/bin/yarn /usr/local/bin/yarnpkg
ENV NODE_ENV=production PORT=3001
WORKDIR /app
COPY --from=build /repo/apps/api/dist apps/api/dist
COPY --from=build /repo/apps/api/drizzle apps/api/drizzle
COPY --from=build /repo/apps/web/dist apps/web/dist
USER node
EXPOSE 3001
HEALTHCHECK --interval=10s --timeout=4s --start-period=15s --retries=3 \
    CMD ["node", "-e", "fetch(`http://127.0.0.1:${process.env.PORT}/api/health`, { signal: AbortSignal.timeout(3000) }).then((response) => process.exit(response.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "apps/api/dist/index.js"]
