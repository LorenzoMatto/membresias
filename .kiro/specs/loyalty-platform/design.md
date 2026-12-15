# Design Document — Loyalty Platform

## Overview

La plataforma es un SaaS multiempresa (multitenant) de fidelización digital. Se despliega como una aplicación web con tres superficies diferenciadas:

- **Portal del Cliente** (PWA) — acceso sin registro, mediante QR o enlace personal.
- **Panel del Comercio** — SPA para empleados y administradores del comercio.
- **Panel del Superadmin** — SPA para el propietario de la plataforma.

La persistencia se gestiona con una única base de datos relacional. No existe pasarela de pagos automática; los cobros son registrados manualmente.

---

## Decisiones clave de arquitectura

| Decisión | Elección | Justificación |
|---|---|---|
| Stack backend | Node.js + TypeScript (Fastify) | Alto rendimiento de I/O, tipado estático, ecosistema maduro |
| Base de datos | PostgreSQL | Soporte nativo de UUID, transacciones ACID, JSONB, row-level security |
| ORM | Drizzle ORM | Tipado en tiempo de compilación, migraciones SQL explícitas |
| Frontend | React + TypeScript + Vite | SPA liviana, PWA soportada nativamente |
| Autenticación | JWT (access token 15 min + refresh token 7 días, httpOnly cookie) | Sin estado en servidor, revocación mediante blacklist Redis |
| Cache / blacklist JWT | Redis | Bloqueo de cuentas, blacklist de tokens, caché de métricas del dashboard |
| QR | `qrcode` (Node) + `jsQR` (browser) | Generación server-side, lectura en browser sin dependencias nativas |
| PDF imprimible | `pdfkit` | Ligero, sin dependencias de browser |
| Tareas programadas | `node-cron` | Vencimiento automático de pruebas y suscripciones a 00:00 UTC |
| Almacenamiento de imágenes | Almacenamiento local de archivos (ruta configurable) o S3-compatible | Logotipos de comercios; configurado por variable de entorno |

---

## Architecture

```mermaid
graph TD
  subgraph Clientes
    PWA[Portal del Cliente - PWA]
    SPA_C[Panel del Comercio - SPA]
    SPA_S[Panel del Superadmin - SPA]
  end

  subgraph API
    GW[Fastify API Server]
    AUTH[Módulo Autenticador]
    QR_MOD[Módulo Generador_QR]
    STAMP[Módulo Motor_de_Sellos]
    SUB[Módulo Gestor_de_Suscripciones]
    CRON[Tareas Programadas - node-cron]
  end

  subgraph Persistencia
    PG[(PostgreSQL)]
    RD[(Redis)]
    FS[Almacenamiento de archivos]
  end

  PWA --> GW
  SPA_C --> GW
  SPA_S --> GW
  GW --> AUTH
  GW --> QR_MOD
  GW --> STAMP
  GW --> SUB
  AUTH --> RD
  STAMP --> PG
  QR_MOD --> PG
  SUB --> PG
  CRON --> PG
  GW --> FS
```

### Regla de multitenancy

Cada tabla que contiene datos de Comercio incluye la columna `comercio_id UUID NOT NULL`. Todos los endpoints del Panel del Comercio aplican un filtro `WHERE comercio_id = $comercio_id_del_token` en el servidor. Las violaciones devuelven HTTP 403 y se registran en la tabla de auditoría.

---

## Components and Interfaces

### Módulo Autenticador

- Emite y valida JWT (access + refresh).
- Gestiona el contador de intentos fallidos en Redis (`login:fails:{username}`, TTL 5 min).
- Gestiona el bloqueo de cuenta en Redis (`login:blocked:{username}`, TTL exacto 300 s).
- Cierra sesión por inactividad: el access token dura 15 min; el cliente renueva con el refresh token. Si el refresh lleva más de 60 min sin usarse, expira.
- Almacena contraseñas con bcrypt (cost ≥ 12).

### Módulo Generador_QR

- Genera `QR_Publico` al crear un Comercio: URL canónica `https://{dominio}/c/{comercio_slug}`.
- Genera `QR_Personal` al crear el par Cliente-Comercio: URL firmada con JWT de corta duración (`exp: 300 s`) que encoda `{cliente_id, comercio_id, nonce}`.
- El token del QR_Personal se verifica en el Motor_de_Sellos; si `exp` ha pasado, se rechaza.
- Exportación PNG: renderiza con `qrcode` en Node y devuelve buffer.
- PDF: usa `pdfkit` para generar documento con QR + nombre del Comercio.

### Módulo Motor_de_Sellos

- Valida el estado del Comercio antes de cualquier operación (debe ser `CLIENTE_ACTIVO` o `PRUEBA_ACTIVA`).
- Valida el QR_Personal: decodifica JWT, comprueba `exp`, `comercio_id`.
- Acreditación de Sello: usa `INSERT ... ON CONFLICT DO NOTHING` con `transaction_id` como clave única; devuelve HTTP 409 si ya existía.
- Canje: ejecuta en una transacción PostgreSQL: UPDATE tarjeta SET estado='canjeada' + INSERT tarjeta nueva. Rollback automático ante fallo.
- Registra cada operación en `audit_log`.

### Módulo Gestor_de_Suscripciones

- CRUD de Planes con validación de unicidad de nombre.
- Gestión del ciclo de vida de Comercios: transiciones de estado según la máquina de estados definida en Requisito 8.6.
- Registro manual de Pruebas Gratuitas, Suscripciones y Pagos.
- Expone endpoints para el dashboard del Superadmin.

### Tareas Programadas (`node-cron`)

- Diariamente a las 00:00 UTC: busca Pruebas con `fecha_vencimiento = hoy` y las pasa a `PRUEBA_VENCIDA`; busca Suscripciones con `fecha_vencimiento = hoy` sin pago y las pasa a `SUSCRIPCION_VENCIDA`.
- El resultado se escribe directamente en PostgreSQL; Redis de dashboard se invalida.

---

## Data Models

```mermaid
erDiagram
  comercios {
    uuid id PK
    string nombre
    string nombre_responsable
    string telefono
    string email
    string username
    string password_hash
    string estado
    uuid plan_id FK
    timestamp created_at
    timestamp updated_at
  }

  planes {
    uuid id PK
    string nombre
    decimal precio_mensual
    decimal precio_anual
    string descripcion
    int limite_transacciones
    int limite_usuarios
    string estado
    timestamp created_at
  }

  programas_fidelizacion {
    uuid id PK
    uuid comercio_id FK
    string nombre
    int sellos_necesarios
    string descripcion_recompensa
    string logo_url
    string color_primario
    string color_secundario
    string estado
    timestamp created_at
    timestamp updated_at
  }

  clientes {
    uuid id PK
    uuid comercio_id FK
    string telefono
    string nombre
    string token_enlace
    timestamp created_at
  }

  tarjetas {
    uuid id PK
    uuid cliente_id FK
    uuid comercio_id FK
    uuid programa_id FK
    int sellos_necesarios_snapshot
    int sellos_acumulados
    string estado
    timestamp created_at
    timestamp updated_at
  }

  sellos {
    uuid id PK
    uuid transaction_id UK
    uuid tarjeta_id FK
    uuid cliente_id FK
    uuid comercio_id FK
    uuid empleado_id FK
    timestamp acreditado_en
  }

  canjes {
    uuid id PK
    uuid tarjeta_id FK
    uuid cliente_id FK
    uuid comercio_id FK
    uuid empleado_id FK
    timestamp canjeado_en
  }

  suscripciones {
    uuid id PK
    uuid comercio_id FK
    uuid plan_id FK
    decimal importe
    string metodo_pago
    date fecha_inicio
    date fecha_vencimiento
    string estado
    timestamp created_at
  }

  pagos {
    uuid id PK
    uuid comercio_id FK
    uuid plan_id FK
    uuid suscripcion_id FK
    decimal importe
    date fecha_pago
    date fecha_vencimiento_resultante
    string metodo_pago
    string observaciones
    string estado
    timestamp created_at
  }

  usuarios_comercio {
    uuid id PK
    uuid comercio_id FK
    string username
    string password_hash
    string rol
    string estado
    timestamp created_at
  }

  audit_log {
    uuid id PK
    uuid usuario_id
    uuid comercio_id
    string operacion
    string entidad
    uuid registro_id
    jsonb datos_anteriores
    timestamp ocurrido_en
  }

  estado_historial {
    uuid id PK
    uuid comercio_id FK
    string estado_anterior
    string estado_nuevo
    uuid usuario_id FK
    timestamp cambiado_en
  }

  comercios ||--o{ programas_fidelizacion : tiene
  comercios ||--o{ clientes : tiene
  comercios ||--o{ tarjetas : tiene
  comercios ||--o{ suscripciones : tiene
  comercios ||--o{ pagos : tiene
  comercios ||--o{ usuarios_comercio : tiene
  clientes ||--o{ tarjetas : tiene
  tarjetas ||--o{ sellos : tiene
  tarjetas ||--o{ canjes : tiene
  planes ||--o{ suscripciones : tiene
  planes ||--o{ pagos : tiene
```

---

## Interfaces de API (resumen)

### Autenticación
- `POST /auth/login` — devuelve access token + refresh token (cookie httpOnly).
- `POST /auth/refresh` — renueva el access token usando el refresh token.
- `POST /auth/logout` — invalida el refresh token.

### Portal del Cliente (sin autenticación de usuario)
- `GET /public/comercio/:slug` — datos del comercio y estado del programa.
- `POST /public/cliente/identificar` — identifica o crea cliente por teléfono.
- `GET /public/tarjeta/:token` — devuelve Tarjeta por token de enlace personal.
- `GET /public/qr-personal/:cliente_id/:comercio_id` — genera QR_Personal (JWT 5 min).

### Panel del Comercio (requiere JWT de Empleado)
- `GET /comercio/dashboard` — métricas del comercio autenticado.
- `GET /comercio/clientes` — listado de clientes.
- `POST /comercio/clientes` — crear cliente nuevo.
- `GET /comercio/clientes/:id/tarjeta` — tarjeta activa del cliente.
- `POST /comercio/sellos` — acreditar sello (body: `{qr_token, transaction_id}`).
- `POST /comercio/canjes` — registrar canje.
- `GET /comercio/canjes` — historial de canjes.
- `GET /comercio/programa` — obtener configuración del programa.
- `PUT /comercio/programa` — actualizar configuración del programa.
- `GET /comercio/qr-publico` — obtener QR público (PNG/PDF).

### Panel del Superadmin (requiere JWT de Superadmin)
- `GET /admin/dashboard` — métricas globales (caché Redis 5 min).
- `GET/POST/PUT /admin/comercios` — CRUD de comercios.
- `PUT /admin/comercios/:id/estado` — cambiar estado.
- `GET/POST/PUT /admin/planes` — CRUD de planes.
- `DELETE /admin/planes/:id` — eliminar plan (bloquea si tiene comercios activos).
- `GET/POST /admin/suscripciones` — gestionar suscripciones.
- `GET/POST /admin/pagos` — registrar y listar pagos.
- `GET /admin/comercios/:id/historial` — historial de estado + pagos.

---

## Error Handling

| Código HTTP | Situación |
|---|---|
| 400 Bad Request | Parámetros de ruta o query inválidos |
| 401 Unauthorized | Token ausente o expirado |
| 403 Forbidden | Acceso a datos de otro comercio, rol insuficiente |
| 404 Not Found | Recurso no encontrado |
| 409 Conflict | Sello duplicado (mismo `transaction_id`), email de comercio duplicado |
| 422 Unprocessable Entity | Error de validación de esquema (body), con lista de campos inválidos |
| 500 Internal Server Error | Error inesperado del servidor |

Todos los errores devuelven JSON con estructura `{ error: string, fields?: Record<string, string> }`.

---

## Testing Strategy

| Capa | Herramienta | Cobertura objetivo |
|---|---|---|
| Unidad (módulos de dominio) | Vitest | Motor_de_Sellos, Autenticador, Gestor_de_Suscripciones, validaciones |
| Integración (API) | Vitest + Supertest + PostgreSQL de test | Todos los endpoints críticos con base de datos real |
| E2E (flujos de usuario) | Playwright | Flujo cliente QR→tarjeta, flujo empleado QR→sello→canje, login/bloqueo |
| Multitenancy | Vitest integración | Verificar aislamiento de datos entre dos comercios ficticios |
| PWA | Lighthouse CI | Puntuación PWA ≥ 90, responsive 320–1440 px |

No aplica property-based testing para esta plataforma dado que el comportamiento dominante es CRUD transaccional con reglas de negocio discretas, transiciones de estado finitas y validaciones de formulario. Las estrategias de ejemplo y casos límite cubren adecuadamente estos requisitos.

---

## Máquina de estados del Comercio

```mermaid
stateDiagram-v2
  [*] --> PRUEBA_ACTIVA : registro inicial
  PRUEBA_ACTIVA --> PRUEBA_VENCIDA : vencimiento automático 00:00 UTC
  PRUEBA_ACTIVA --> SUSPENDIDO : acción Superadmin
  PRUEBA_VENCIDA --> PRUEBA_ACTIVA : extensión o nueva prueba
  PRUEBA_VENCIDA --> CLIENTE_ACTIVO : conversión a suscripción
  PRUEBA_VENCIDA --> SUSPENDIDO : acción Superadmin
  CLIENTE_ACTIVO --> PAGO_PENDIENTE : acción Superadmin
  CLIENTE_ACTIVO --> SUSCRIPCION_VENCIDA : vencimiento automático 00:00 UTC
  CLIENTE_ACTIVO --> SUSPENDIDO : acción Superadmin
  PAGO_PENDIENTE --> CLIENTE_ACTIVO : pago registrado
  PAGO_PENDIENTE --> SUSPENDIDO : acción Superadmin
  SUSCRIPCION_VENCIDA --> CLIENTE_ACTIVO : pago registrado
  SUSCRIPCION_VENCIDA --> SUSPENDIDO : acción Superadmin
  SUSPENDIDO --> PRUEBA_ACTIVA : acción Superadmin
  SUSPENDIDO --> CLIENTE_ACTIVO : acción Superadmin
```

---

## Seguridad

- Contraseñas: bcrypt cost 12; nunca almacenadas en texto plano. **Valida: Requisito 14.3**
- Bloqueo de cuenta: Redis TTL 300 s exactos tras 3 intentos fallidos. **Valida: Requisito 14.4, 14.7**
- Separación multitenant: filtro `comercio_id` en cada query del Panel del Comercio + middleware de guardia que valida el `comercio_id` del JWT contra el recurso solicitado. **Valida: Requisito 15.1, 15.2**
- Auditoría: cada mutación escribe en `audit_log` con usuario, comercio, entidad, ID, timestamp UTC. **Valida: Requisito 15.3**
- QR_Personal: JWT firmado con clave simétrica del servidor, `exp: 300 s`, `nonce` para prevenir replay. **Valida: Requisito 1.7, 3.2**
- Validación backend en todos los endpoints: esquema Zod en capa de controlador. **Valida: Requisito 17.1, 17.4**
- HTTPS obligatorio en producción (configurado a nivel de infraestructura).

---

## Comportamiento offline (PWA)

El service worker usa una estrategia **Cache-First** para assets estáticos (HTML, CSS, JS) y **Network-First con fallback a caché** para los datos de la Tarjeta del cliente. Si la red no está disponible, sirve la versión cacheada más reciente con un banner de advertencia de datos posiblemente desactualizados. **Valida: Requisito 16.2, 16.3**
