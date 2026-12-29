FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund
COPY scripts/ccn/coordinator.mjs ./scripts/ccn/coordinator.mjs
USER node
EXPOSE 8787
CMD ["node", "scripts/ccn/coordinator.mjs"]
