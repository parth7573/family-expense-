FROM node:22-alpine AS build
WORKDIR /workspace

COPY package.json package-lock.json ./
COPY apps/backend/package.json apps/backend/package.json
COPY apps/mobile/package.json apps/mobile/package.json
COPY packages/shared/package.json packages/shared/package.json
RUN npm ci --workspace=@family-expense-manager/shared --workspace=@family-expense-manager/backend --include-workspace-root=false

COPY packages/shared packages/shared
COPY apps/backend apps/backend
RUN npm run build --workspace=@family-expense-manager/shared \
  && npm run build --workspace=@family-expense-manager/backend

FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /workspace
RUN addgroup -S app && adduser -S -G app app

COPY --from=build --chown=app:app /workspace/node_modules ./node_modules
COPY --from=build --chown=app:app /workspace/package.json ./package.json
COPY --from=build --chown=app:app /workspace/apps/backend/package.json ./apps/backend/package.json
COPY --from=build --chown=app:app /workspace/apps/backend/dist ./apps/backend/dist
COPY --from=build --chown=app:app /workspace/apps/backend/assets ./apps/backend/assets
COPY --from=build --chown=app:app /workspace/packages/shared/package.json ./packages/shared/package.json
COPY --from=build --chown=app:app /workspace/packages/shared/dist ./packages/shared/dist

USER app
EXPOSE 3000
CMD ["node", "apps/backend/dist/server.js"]
