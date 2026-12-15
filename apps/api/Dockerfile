FROM node:22-alpine

WORKDIR /app

COPY . .
RUN npm ci --include=dev
RUN npm run build --workspace=@loyalty/shared && npm run build --workspace=@loyalty/api

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

# Railway inicia una sola r\u00e9plica de la API. Aplicar las migraciones aqu\u00ed evita
# publicar una versi\u00f3n que dependa de tablas todav\u00eda inexistentes en Supabase.
CMD ["sh", "-c", "npm run db:migrate --workspace=@loyalty/api && node apps/api/dist/index.js"]
