# Loyalty Platform

Plataforma SaaS multiempresa de fidelización digital para comercios.

## Estructura del monorepo

```
membresias/
├── apps/
│   ├── api/              # Backend Fastify + TypeScript (puerto 3000)
│   ├── pwa/              # Portal del Cliente — PWA React + Vite (puerto 5173)
│   ├── panel-comercio/   # Panel del Comercio — SPA React + Vite (puerto 5174)
│   └── panel-admin/      # Panel del Superadmin — SPA React + Vite (puerto 5175)
└── packages/
    └── shared/           # Tipos y constantes compartidas
```

## Requisitos previos

- Node.js ≥ 20
- npm ≥ 10
- Docker y Docker Compose (para PostgreSQL y Redis en desarrollo)

## Configuración inicial

```bash
# 1. Copiar y configurar variables de entorno
cp .env.example .env

# 2. Levantar servicios de base de datos
docker-compose up -d

# 3. Instalar dependencias
npm install

# 4. Ejecutar migraciones
npm run db:migrate --workspace=apps/api
```

## Desarrollo

```bash
# Iniciar todos los servicios
npm run dev

# O iniciarlos individualmente
npm run dev:api            # API en http://localhost:3000
npm run dev:pwa            # Portal del Cliente en http://localhost:5173
npm run dev:panel-comercio # Panel del Comercio en http://localhost:5174
npm run dev:panel-admin    # Panel del Superadmin en http://localhost:5175
```

## Tests

```bash
# Todos los workspaces
npm test

# Workspace específico
npm test --workspace=apps/api
```
