FROM node:22-alpine

WORKDIR /app

COPY . .
RUN npm ci --include=dev
RUN npm run build --workspace=@loyalty/shared && npm run build --workspace=@loyalty/api

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

CMD ["node", "apps/api/dist/index.js"]
