var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// apps/api/src/app.ts
import fs3 from "node:fs/promises";
import Fastify from "fastify";
import cors from "@fastify/cors";
import cookie from "@fastify/cookie";
import jwt from "@fastify/jwt";
import multipart from "@fastify/multipart";
import fastifyStatic from "@fastify/static";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import { ZodError } from "zod";

// apps/api/src/config/env.ts
import { config as loadDotenv } from "dotenv";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var candidatePaths = [
  path.resolve(process.cwd(), ".env"),
  path.resolve(process.cwd(), "../../.env"),
  path.resolve(__dirname, "../../../../.env")
];
for (const envPath of candidatePaths) {
  if (fs.existsSync(envPath)) {
    loadDotenv({ path: envPath });
    break;
  }
}
function requiredEnv(name) {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Variable de entorno obligatoria no definida: ${name}`);
  }
  return value;
}
function requiredSecret(name) {
  const value = requiredEnv(name);
  if (value.length < 32 || /cambia-esto|local_dev|minimo_32|example|changeme/i.test(value)) {
    throw new Error(`${name} debe ser un secreto aleatorio de al menos 32 caracteres.`);
  }
  return value;
}
var nodeEnv = process.env.NODE_ENV ?? "development";
var appDomain = requiredEnv("APP_DOMAIN");
var corsOrigin = requiredEnv("CORS_ORIGIN").split(",").map((origin) => origin.trim()).filter(Boolean);
if (corsOrigin.length === 0) {
  throw new Error("CORS_ORIGIN debe contener al menos un origen.");
}
if (nodeEnv === "production" && (!appDomain.startsWith("https://") || corsOrigin.some((origin) => !origin.startsWith("https://")))) {
  throw new Error("APP_DOMAIN y CORS_ORIGIN deben usar HTTPS en producci\xF3n.");
}
var storagePath = process.env.VERCEL ? "/tmp/loyalty-uploads" : path.resolve(path.resolve(__dirname, "../../../../"), process.env.STORAGE_PATH ?? "./uploads");
var env = {
  NODE_ENV: nodeEnv,
  PORT: Number(process.env.PORT ?? 3e3),
  HOST: process.env.HOST ?? "0.0.0.0",
  DATABASE_URL: requiredEnv("DATABASE_URL"),
  REDIS_URL: requiredEnv("REDIS_URL"),
  JWT_SECRET: requiredSecret("JWT_SECRET"),
  REFRESH_TOKEN_SECRET: requiredSecret("REFRESH_TOKEN_SECRET"),
  COOKIE_SECRET: requiredSecret("COOKIE_SECRET"),
  QR_TOKEN_SECRET: requiredSecret("QR_TOKEN_SECRET"),
  APP_DOMAIN: appDomain,
  CORS_ORIGIN: corsOrigin,
  STORAGE_TYPE: process.env.STORAGE_TYPE ?? "local",
  STORAGE_PATH: storagePath
};

// apps/api/src/lib/errors.ts
var AppError = class extends Error {
  statusCode;
  fields;
  code;
  constructor(statusCode, message, options) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.fields = options?.fields;
    this.code = options?.code;
  }
};
function formatZodErrors(err) {
  const fields = {};
  for (const issue of err.issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "general";
    if (!fields[key]) {
      fields[key] = issue.message;
    }
  }
  return fields;
}

// apps/api/src/modules/auth/auth.routes.ts
import { eq as eq3 } from "drizzle-orm";
import { z } from "zod";

// packages/shared/src/constants.ts
var QR_PERSONAL_TTL_SECONDS = 300;
var ACCESS_TOKEN_TTL_SECONDS = 900;
var REFRESH_TOKEN_TTL_DAYS = 7;
var ACCOUNT_LOCK_TTL_SECONDS = 300;
var SELLOS_MIN = 1;
var SELLOS_MAX = 30;
var PRUEBA_GRATUITA_MAX_DIAS = 90;

// apps/api/src/db/index.ts
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

// apps/api/src/db/schema/index.ts
var schema_exports = {};
__export(schema_exports, {
  audit_log: () => audit_log,
  canjes: () => canjes,
  clientes: () => clientes,
  comercios: () => comercios,
  cuentas_clientes: () => cuentas_clientes,
  estado_historial: () => estado_historial,
  mensajes_soporte: () => mensajes_soporte,
  metodos_pago: () => metodos_pago,
  pagos: () => pagos,
  planes: () => planes,
  programas_fidelizacion: () => programas_fidelizacion,
  sellos: () => sellos,
  solicitudes_plan: () => solicitudes_plan,
  suscripciones: () => suscripciones,
  tarjetas: () => tarjetas,
  transacciones: () => transacciones,
  usuarios_comercio: () => usuarios_comercio,
  usuarios_superadmin: () => usuarios_superadmin
});

// apps/api/src/db/schema/planes.ts
import {
  pgTable,
  uuid,
  varchar,
  text,
  numeric,
  integer,
  jsonb,
  timestamp
} from "drizzle-orm/pg-core";
var planes = pgTable("planes", {
  id: uuid("id").primaryKey().defaultRandom(),
  nombre: varchar("nombre", { length: 255 }).notNull().unique(),
  precio_mensual: numeric("precio_mensual", { precision: 10, scale: 2 }).notNull(),
  precio_anual: numeric("precio_anual", { precision: 10, scale: 2 }),
  descripcion: text("descripcion"),
  limite_clientes: integer("limite_clientes"),
  limite_transacciones: integer("limite_transacciones"),
  limite_usuarios: integer("limite_usuarios"),
  funcionalidades: jsonb("funcionalidades").$type().notNull().default([]),
  estado: varchar("estado", { length: 50 }).notNull().default("activo"),
  created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updated_at: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
});

// apps/api/src/db/schema/usuarios_superadmin.ts
import { pgTable as pgTable2, uuid as uuid2, varchar as varchar2, timestamp as timestamp2 } from "drizzle-orm/pg-core";
var usuarios_superadmin = pgTable2("usuarios_superadmin", {
  id: uuid2("id").primaryKey().defaultRandom(),
  username: varchar2("username", { length: 100 }).notNull().unique(),
  nombre: varchar2("nombre", { length: 255 }).notNull(),
  email: varchar2("email", { length: 255 }).notNull().unique(),
  password_hash: varchar2("password_hash", { length: 255 }).notNull(),
  estado: varchar2("estado", { length: 50 }).notNull().default("activo"),
  created_at: timestamp2("created_at", { withTimezone: true }).notNull().defaultNow()
});

// apps/api/src/db/schema/comercios.ts
import { pgTable as pgTable3, uuid as uuid3, varchar as varchar3, date, timestamp as timestamp3 } from "drizzle-orm/pg-core";
var comercios = pgTable3("comercios", {
  id: uuid3("id").primaryKey().defaultRandom(),
  nombre: varchar3("nombre", { length: 255 }).notNull(),
  nombre_responsable: varchar3("nombre_responsable", { length: 255 }).notNull(),
  telefono: varchar3("telefono", { length: 50 }).notNull(),
  email: varchar3("email", { length: 255 }).notNull().unique(),
  slug: varchar3("slug", { length: 255 }).notNull().unique(),
  username: varchar3("username", { length: 100 }).notNull().unique(),
  password_hash: varchar3("password_hash", { length: 255 }).notNull(),
  estado: varchar3("estado", { length: 50 }).notNull().default("PRUEBA_ACTIVA"),
  plan_id: uuid3("plan_id").references(() => planes.id),
  fecha_inicio_prueba: date("fecha_inicio_prueba"),
  fecha_vencimiento: date("fecha_vencimiento"),
  politicas_aceptadas_at: timestamp3("politicas_aceptadas_at", { withTimezone: true }),
  created_at: timestamp3("created_at", { withTimezone: true }).notNull().defaultNow(),
  updated_at: timestamp3("updated_at", { withTimezone: true }).notNull().defaultNow()
});

// apps/api/src/db/schema/usuarios_comercio.ts
import { pgTable as pgTable4, uuid as uuid4, varchar as varchar4, timestamp as timestamp4 } from "drizzle-orm/pg-core";
var usuarios_comercio = pgTable4("usuarios_comercio", {
  id: uuid4("id").primaryKey().defaultRandom(),
  comercio_id: uuid4("comercio_id").notNull().references(() => comercios.id),
  nombre: varchar4("nombre", { length: 255 }).notNull().default("Usuario"),
  username: varchar4("username", { length: 100 }).notNull().unique(),
  password_hash: varchar4("password_hash", { length: 255 }).notNull(),
  rol: varchar4("rol", { length: 50 }).notNull(),
  // 'admin_comercio' | 'empleado'
  estado: varchar4("estado", { length: 50 }).notNull().default("activo"),
  created_at: timestamp4("created_at", { withTimezone: true }).notNull().defaultNow()
});

// apps/api/src/db/schema/estado_historial.ts
import { pgTable as pgTable5, uuid as uuid5, varchar as varchar5, text as text2, timestamp as timestamp5 } from "drizzle-orm/pg-core";
var estado_historial = pgTable5("estado_historial", {
  id: uuid5("id").primaryKey().defaultRandom(),
  comercio_id: uuid5("comercio_id").notNull().references(() => comercios.id),
  estado_anterior: varchar5("estado_anterior", { length: 50 }),
  estado_nuevo: varchar5("estado_nuevo", { length: 50 }).notNull(),
  motivo: text2("motivo"),
  usuario_id: uuid5("usuario_id"),
  // Puede ser null para transiciones automáticas
  cambiado_en: timestamp5("cambiado_en", { withTimezone: true }).notNull().defaultNow()
});

// apps/api/src/db/schema/suscripciones.ts
import { pgTable as pgTable6, uuid as uuid6, numeric as numeric2, varchar as varchar6, date as date2, timestamp as timestamp6 } from "drizzle-orm/pg-core";
var suscripciones = pgTable6("suscripciones", {
  id: uuid6("id").primaryKey().defaultRandom(),
  comercio_id: uuid6("comercio_id").notNull().references(() => comercios.id),
  plan_id: uuid6("plan_id").references(() => planes.id),
  tipo: varchar6("tipo", { length: 20 }).notNull().default("SUSCRIPCION"),
  // 'PRUEBA' | 'SUSCRIPCION'
  periodo_facturacion: varchar6("periodo_facturacion", { length: 30 }).notNull().default("MENSUAL"),
  // 'PRUEBA' | 'MENSUAL' | 'ANUAL' | 'PERSONALIZADO'
  importe: numeric2("importe", { precision: 10, scale: 2 }).notNull().default("0.00"),
  metodo_pago: varchar6("metodo_pago", { length: 100 }),
  fecha_inicio: date2("fecha_inicio").notNull(),
  fecha_vencimiento: date2("fecha_vencimiento").notNull(),
  estado: varchar6("estado", { length: 50 }).notNull().default("activa"),
  created_at: timestamp6("created_at", { withTimezone: true }).notNull().defaultNow(),
  updated_at: timestamp6("updated_at", { withTimezone: true }).notNull().defaultNow()
});

// apps/api/src/db/schema/metodos_pago.ts
import { pgTable as pgTable7, uuid as uuid7, varchar as varchar7, boolean, timestamp as timestamp7 } from "drizzle-orm/pg-core";
var metodos_pago = pgTable7("metodos_pago", {
  id: uuid7("id").primaryKey().defaultRandom(),
  codigo: varchar7("codigo", { length: 50 }).notNull().unique(),
  nombre: varchar7("nombre", { length: 100 }).notNull().unique(),
  activo: boolean("activo").notNull().default(true),
  created_at: timestamp7("created_at", { withTimezone: true }).notNull().defaultNow()
});

// apps/api/src/db/schema/pagos.ts
import { pgTable as pgTable8, uuid as uuid8, numeric as numeric3, varchar as varchar8, date as date3, text as text3, timestamp as timestamp8 } from "drizzle-orm/pg-core";
var pagos = pgTable8("pagos", {
  id: uuid8("id").primaryKey().defaultRandom(),
  comercio_id: uuid8("comercio_id").notNull().references(() => comercios.id),
  plan_id: uuid8("plan_id").notNull().references(() => planes.id),
  suscripcion_id: uuid8("suscripcion_id").references(() => suscripciones.id),
  importe: numeric3("importe", { precision: 10, scale: 2 }).notNull(),
  fecha_pago: date3("fecha_pago").notNull(),
  fecha_vencimiento_resultante: date3("fecha_vencimiento_resultante"),
  metodo_pago: varchar8("metodo_pago", { length: 100 }).notNull(),
  observaciones: text3("observaciones"),
  estado: varchar8("estado", { length: 50 }).notNull().default("PAGADO"),
  created_at: timestamp8("created_at", { withTimezone: true }).notNull().defaultNow()
});

// apps/api/src/db/schema/solicitudes_plan.ts
import { pgTable as pgTable9, uuid as uuid9, varchar as varchar9, text as text4, timestamp as timestamp9 } from "drizzle-orm/pg-core";
var solicitudes_plan = pgTable9("solicitudes_plan", {
  id: uuid9("id").primaryKey().defaultRandom(),
  comercio_id: uuid9("comercio_id").notNull().references(() => comercios.id),
  plan_id: uuid9("plan_id").notNull().references(() => planes.id),
  periodo_solicitado: varchar9("periodo_solicitado", { length: 30 }).notNull().default("MENSUAL"),
  mensaje: text4("mensaje"),
  estado: varchar9("estado", { length: 30 }).notNull().default("PENDIENTE"),
  // 'PENDIENTE' | 'ATENDIDA' | 'RECHAZADA'
  created_at: timestamp9("created_at", { withTimezone: true }).notNull().defaultNow(),
  atendida_en: timestamp9("atendida_en", { withTimezone: true })
});

// apps/api/src/db/schema/audit_log.ts
import { pgTable as pgTable10, uuid as uuid10, varchar as varchar10, jsonb as jsonb2, timestamp as timestamp10, index } from "drizzle-orm/pg-core";
var audit_log = pgTable10(
  "audit_log",
  {
    id: uuid10("id").primaryKey().defaultRandom(),
    usuario_id: uuid10("usuario_id"),
    comercio_id: uuid10("comercio_id").references(() => comercios.id),
    operacion: varchar10("operacion", { length: 100 }).notNull(),
    entidad: varchar10("entidad", { length: 100 }).notNull(),
    registro_id: uuid10("registro_id"),
    datos_anteriores: jsonb2("datos_anteriores"),
    datos_nuevos: jsonb2("datos_nuevos"),
    ocurrido_en: timestamp10("ocurrido_en", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    // Índice compuesto en comercio_id y ocurrido_en para consultas de auditoría
    index("audit_log_comercio_fecha_idx").on(table.comercio_id, table.ocurrido_en)
  ]
);

// apps/api/src/db/schema/programas_fidelizacion.ts
import {
  boolean as boolean2,
  integer as integer2,
  jsonb as jsonb3,
  pgTable as pgTable11,
  timestamp as timestamp11,
  uuid as uuid11,
  varchar as varchar11,
  index as index2
} from "drizzle-orm/pg-core";
var programas_fidelizacion = pgTable11(
  "programas_fidelizacion",
  {
    id: uuid11("id").primaryKey().defaultRandom(),
    comercio_id: uuid11("comercio_id").notNull().references(() => comercios.id),
    nombre: varchar11("nombre", { length: 60 }).notNull(),
    sellos_necesarios: integer2("sellos_necesarios").notNull(),
    descripcion_recompensa: varchar11("descripcion_recompensa", { length: 200 }).notNull(),
    logo_url: varchar11("logo_url", { length: 500 }),
    color_primario: varchar11("color_primario", { length: 7 }).notNull().default("#4f46e5"),
    color_secundario: varchar11("color_secundario", { length: 7 }).notNull().default("#0f172a"),
    usar_logo_como_sello: boolean2("usar_logo_como_sello").notNull().default(false),
    visibilidad_premios: varchar11("visibilidad_premios", { length: 30 }).$type().notNull().default("SIEMPRE"),
    premios_casillas: jsonb3("premios_casillas").$type().notNull().default([]),
    estado: varchar11("estado", { length: 50 }).notNull().default("activo"),
    created_at: timestamp11("created_at", { withTimezone: true }).notNull().defaultNow(),
    updated_at: timestamp11("updated_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [index2("programas_comercio_idx").on(table.comercio_id)]
);

// apps/api/src/db/schema/clientes.ts
import { pgTable as pgTable13, uuid as uuid13, varchar as varchar13, timestamp as timestamp13, uniqueIndex as uniqueIndex2, index as index3 } from "drizzle-orm/pg-core";

// apps/api/src/db/schema/cuentas_clientes.ts
import { pgTable as pgTable12, timestamp as timestamp12, uuid as uuid12, varchar as varchar12, uniqueIndex } from "drizzle-orm/pg-core";
var cuentas_clientes = pgTable12(
  "cuentas_clientes",
  {
    id: uuid12("id").primaryKey().defaultRandom(),
    telefono: varchar12("telefono", { length: 15 }).notNull(),
    nombre: varchar12("nombre", { length: 120 }).notNull(),
    pin_hash: varchar12("pin_hash", { length: 255 }).notNull(),
    created_at: timestamp12("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [uniqueIndex("cuentas_clientes_telefono_idx").on(table.telefono)]
);

// apps/api/src/db/schema/clientes.ts
var clientes = pgTable13(
  "clientes",
  {
    id: uuid13("id").primaryKey().defaultRandom(),
    comercio_id: uuid13("comercio_id").notNull().references(() => comercios.id),
    telefono: varchar13("telefono", { length: 15 }).notNull(),
    nombre: varchar13("nombre", { length: 255 }),
    cuenta_id: uuid13("cuenta_id").references(() => cuentas_clientes.id),
    pin_hash: varchar13("pin_hash", { length: 255 }),
    token_enlace: varchar13("token_enlace", { length: 255 }).notNull(),
    created_at: timestamp13("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    // Índice único compuesto: un cliente por comercio con el mismo teléfono
    uniqueIndex2("clientes_comercio_telefono_idx").on(table.comercio_id, table.telefono),
    // Índice único en token_enlace
    uniqueIndex2("clientes_token_enlace_idx").on(table.token_enlace),
    // Índice para búsquedas por nombre dentro del comercio
    index3("clientes_comercio_nombre_idx").on(table.comercio_id, table.nombre)
  ]
);

// apps/api/src/db/schema/tarjetas.ts
import { pgTable as pgTable14, uuid as uuid14, integer as integer3, varchar as varchar14, jsonb as jsonb4, timestamp as timestamp14, index as index4 } from "drizzle-orm/pg-core";
var tarjetas = pgTable14(
  "tarjetas",
  {
    id: uuid14("id").primaryKey().defaultRandom(),
    cliente_id: uuid14("cliente_id").notNull().references(() => clientes.id),
    comercio_id: uuid14("comercio_id").notNull().references(() => comercios.id),
    programa_id: uuid14("programa_id").notNull().references(() => programas_fidelizacion.id),
    sellos_necesarios_snapshot: integer3("sellos_necesarios_snapshot").notNull(),
    recompensa_snapshot: varchar14("recompensa_snapshot", { length: 200 }),
    sellos_acumulados: integer3("sellos_acumulados").notNull().default(0),
    premios_raspados: jsonb4("premios_raspados").$type().notNull().default([]),
    estado: varchar14("estado", { length: 50 }).notNull().default("activa"),
    created_at: timestamp14("created_at", { withTimezone: true }).notNull().defaultNow(),
    updated_at: timestamp14("updated_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    // Índice compuesto en cliente_id, comercio_id y estado
    index4("tarjetas_cliente_comercio_estado_idx").on(
      table.cliente_id,
      table.comercio_id,
      table.estado
    )
  ]
);

// apps/api/src/db/schema/sellos.ts
import { pgTable as pgTable15, uuid as uuid15, timestamp as timestamp15, uniqueIndex as uniqueIndex3, index as index5 } from "drizzle-orm/pg-core";
var sellos = pgTable15(
  "sellos",
  {
    id: uuid15("id").primaryKey().defaultRandom(),
    transaction_id: uuid15("transaction_id").notNull(),
    tarjeta_id: uuid15("tarjeta_id").notNull().references(() => tarjetas.id),
    cliente_id: uuid15("cliente_id").notNull().references(() => clientes.id),
    comercio_id: uuid15("comercio_id").notNull().references(() => comercios.id),
    empleado_id: uuid15("empleado_id").notNull().references(() => usuarios_comercio.id),
    acreditado_en: timestamp15("acreditado_en", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    // Índice único en transaction_id para prevenir duplicados
    uniqueIndex3("sellos_transaction_id_idx").on(table.transaction_id),
    // Índice en tarjeta_id para consultas rápidas de sellos por tarjeta
    index5("sellos_tarjeta_id_idx").on(table.tarjeta_id),
    index5("sellos_comercio_fecha_idx").on(table.comercio_id, table.acreditado_en)
  ]
);

// apps/api/src/db/schema/canjes.ts
import { pgTable as pgTable16, uuid as uuid16, varchar as varchar15, timestamp as timestamp16, uniqueIndex as uniqueIndex4, index as index6 } from "drizzle-orm/pg-core";
var canjes = pgTable16(
  "canjes",
  {
    id: uuid16("id").primaryKey().defaultRandom(),
    transaction_id: uuid16("transaction_id").notNull(),
    tarjeta_id: uuid16("tarjeta_id").notNull().references(() => tarjetas.id),
    cliente_id: uuid16("cliente_id").notNull().references(() => clientes.id),
    comercio_id: uuid16("comercio_id").notNull().references(() => comercios.id),
    empleado_id: uuid16("empleado_id").notNull().references(() => usuarios_comercio.id),
    descripcion_recompensa: varchar15("descripcion_recompensa", { length: 200 }).notNull(),
    canjeado_en: timestamp16("canjeado_en", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    uniqueIndex4("canjes_transaction_id_idx").on(table.transaction_id),
    uniqueIndex4("canjes_tarjeta_id_idx").on(table.tarjeta_id),
    index6("canjes_comercio_fecha_idx").on(table.comercio_id, table.canjeado_en)
  ]
);

// apps/api/src/db/schema/transacciones.ts
import { pgTable as pgTable17, uuid as uuid17, varchar as varchar16, timestamp as timestamp17, uniqueIndex as uniqueIndex5, index as index7 } from "drizzle-orm/pg-core";
var transacciones = pgTable17(
  "transacciones",
  {
    id: uuid17("id").primaryKey().defaultRandom(),
    transaction_id: uuid17("transaction_id").notNull(),
    comercio_id: uuid17("comercio_id").notNull().references(() => comercios.id),
    cliente_id: uuid17("cliente_id").notNull().references(() => clientes.id),
    tarjeta_id: uuid17("tarjeta_id").notNull().references(() => tarjetas.id),
    usuario_id: uuid17("usuario_id").notNull().references(() => usuarios_comercio.id),
    tipo: varchar16("tipo", { length: 20 }).notNull(),
    // 'SELLO' | 'CANJE'
    referencia_id: uuid17("referencia_id").notNull(),
    descripcion: varchar16("descripcion", { length: 255 }).notNull(),
    created_at: timestamp17("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    uniqueIndex5("transacciones_transaction_id_idx").on(table.transaction_id),
    index7("transacciones_comercio_fecha_idx").on(table.comercio_id, table.created_at)
  ]
);

// apps/api/src/db/schema/mensajes_soporte.ts
import { boolean as boolean3, index as index8, pgTable as pgTable18, text as text5, timestamp as timestamp18, uuid as uuid18, varchar as varchar17 } from "drizzle-orm/pg-core";
var mensajes_soporte = pgTable18(
  "mensajes_soporte",
  {
    id: uuid18("id").primaryKey().defaultRandom(),
    comercio_id: uuid18("comercio_id").notNull().references(() => comercios.id),
    remitente_rol: varchar17("remitente_rol", { length: 30 }).notNull(),
    // 'superadmin' | 'admin_comercio'
    remitente_id: uuid18("remitente_id").notNull(),
    remitente_nombre: varchar17("remitente_nombre", { length: 120 }).notNull(),
    contenido: text5("contenido").notNull(),
    imagen_base64: text5("imagen_base64"),
    leido: boolean3("leido").notNull().default(false),
    created_at: timestamp18("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [index8("mensajes_comercio_fecha_idx").on(table.comercio_id, table.created_at)]
);

// apps/api/src/db/index.ts
var connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL no est\xE1 definida en las variables de entorno");
}
var sql = postgres(connectionString, {
  max: 10,
  // Pool de 10 conexiones máximas
  idle_timeout: 20,
  // Cierra conexión inactiva después de 20 segundos
  connect_timeout: 10
  // Timeout de conexión 10 segundos
});
var db = drizzle(sql, { schema: schema_exports });

// apps/api/src/middleware/auth.ts
import { eq as eq2 } from "drizzle-orm";

// apps/api/src/lib/state-machine.ts
var TRANSICIONES_PERMITIDAS = {
  PRUEBA_ACTIVA: ["PRUEBA_VENCIDA", "CLIENTE_ACTIVO", "SUSPENDIDO"],
  PRUEBA_VENCIDA: ["PRUEBA_ACTIVA", "CLIENTE_ACTIVO", "SUSPENDIDO"],
  CLIENTE_ACTIVO: ["PAGO_PENDIENTE", "SUSCRIPCION_VENCIDA", "SUSPENDIDO"],
  PAGO_PENDIENTE: ["CLIENTE_ACTIVO", "SUSCRIPCION_VENCIDA", "SUSPENDIDO"],
  SUSCRIPCION_VENCIDA: ["CLIENTE_ACTIVO", "SUSPENDIDO"],
  SUSPENDIDO: ["PRUEBA_ACTIVA", "CLIENTE_ACTIVO"]
};
function esTransicionValida(actual, siguiente) {
  if (actual === siguiente) return true;
  return TRANSICIONES_PERMITIDAS[actual].includes(siguiente);
}
function esComercioOperativo(estado) {
  return estado === "PRUEBA_ACTIVA" || estado === "CLIENTE_ACTIVO";
}
function mensajeBloqueoOperacion(estado) {
  switch (estado) {
    case "PRUEBA_VENCIDA":
      return "La prueba gratuita ha finalizado. Contrata un plan para continuar.";
    case "SUSCRIPCION_VENCIDA":
      return "La suscripci\xF3n ha vencido. Contacta al administrador para renovar.";
    case "PAGO_PENDIENTE":
      return "La cuenta tiene un pago pendiente de confirmaci\xF3n. Contacta al administrador.";
    case "SUSPENDIDO":
      return "La cuenta del comercio se encuentra suspendida.";
    default:
      return "Operaci\xF3n no permitida: la cuenta del comercio no est\xE1 activa.";
  }
}

// apps/api/src/lib/audit.ts
async function registrarAuditoria(input, executor = db) {
  await executor.insert(audit_log).values({
    usuario_id: input.usuarioId ?? null,
    comercio_id: input.comercioId ?? null,
    operacion: input.operacion,
    entidad: input.entidad,
    registro_id: input.registroId ?? null,
    datos_anteriores: input.datosAnteriores ?? null,
    datos_nuevos: input.datosNuevos ?? null
  });
}

// apps/api/src/modules/auth/auth.service.ts
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";

// apps/api/src/lib/redis.ts
import { Redis } from "ioredis";
var redis = new Redis(env.REDIS_URL, {
  maxRetriesPerRequest: 3,
  enableReadyCheck: true,
  lazyConnect: false
});
redis.on("error", (err) => {
  if (env.NODE_ENV !== "test") {
    console.error("[Redis] Error de conexi\xF3n:", err.message);
  }
});

// apps/api/src/lib/password.ts
import { randomInt } from "node:crypto";
import bcrypt from "bcryptjs";
var BCRYPT_ROUNDS = 12;
async function hashPassword(plainText) {
  return bcrypt.hash(plainText, BCRYPT_ROUNDS);
}
async function verifyPassword(plainText, hash) {
  return bcrypt.compare(plainText, hash);
}
function generateSecurePassword(length = 12) {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const all = upper + lower + digits;
  const pick = (chars2) => chars2[randomInt(chars2.length)] ?? "A";
  const chars = [pick(upper), pick(lower), pick(digits)];
  for (let i = chars.length; i < length; i++) {
    chars.push(pick(all));
  }
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    const current = chars[i];
    const target = chars[j];
    if (current !== void 0 && target !== void 0) {
      chars[i] = target;
      chars[j] = current;
    }
  }
  return chars.join("");
}

// apps/api/src/modules/auth/auth.service.ts
var INACTIVITY_TTL_SECONDS = 60 * 60;
function lockKey(scope, username) {
  return `login:blocked:${scope}:${username.toLowerCase()}`;
}
function failsKey(scope, username) {
  return `login:fails:${scope}:${username.toLowerCase()}`;
}
function sessionKey(jti) {
  return `auth:session:${jti}`;
}
function blacklistKey(jti) {
  return `auth:blacklist:${jti}`;
}
async function assertActiveSession(jti) {
  const [blacklisted, activeSession] = await Promise.all([
    redis.get(blacklistKey(jti)),
    redis.get(sessionKey(jti))
  ]);
  if (blacklisted || !activeSession) {
    throw new AppError(401, "La sesi\xF3n ha expirado o fue cerrada.");
  }
}
async function signRefreshToken(app, payload) {
  return app.jwt.sign(payload, {
    key: env.REFRESH_TOKEN_SECRET,
    expiresIn: `${REFRESH_TOKEN_TTL_DAYS}d`
  });
}
async function verifyRefreshToken(app, token) {
  return app.jwt.verify(token, {
    key: env.REFRESH_TOKEN_SECRET
  });
}
async function loginUsuario(app, input) {
  const usernameNorm = input.username.trim().toLowerCase();
  const scopeKey = input.scope ?? "all";
  const bKey = lockKey(scopeKey, usernameNorm);
  const fKey = failsKey(scopeKey, usernameNorm);
  const isBlocked = await redis.get(bKey);
  if (isBlocked) {
    const ttl = Math.max(1, await redis.ttl(bKey));
    throw new AppError(
      429,
      `Cuenta bloqueada temporalmente. Intenta de nuevo en ${ttl} segundos.`,
      {
        code: "ACCOUNT_LOCKED",
        fields: { retryAfterSeconds: String(ttl) }
      }
    );
  }
  let usuarioEncontrado = null;
  if (!input.scope || input.scope === "superadmin") {
    const [admin] = await db.select().from(usuarios_superadmin).where(eq(usuarios_superadmin.username, usernameNorm)).limit(1);
    if (admin) {
      usuarioEncontrado = {
        id: admin.id,
        username: admin.username,
        nombre: admin.nombre,
        passwordHash: admin.password_hash,
        rol: "superadmin",
        comercioId: null,
        estado: admin.estado
      };
    }
  }
  if (!usuarioEncontrado && (!input.scope || input.scope === "comercio")) {
    const [userCom] = await db.select({
      id: usuarios_comercio.id,
      username: usuarios_comercio.username,
      nombre: usuarios_comercio.nombre,
      passwordHash: usuarios_comercio.password_hash,
      rol: usuarios_comercio.rol,
      comercioId: usuarios_comercio.comercio_id,
      estado: usuarios_comercio.estado,
      comercioEstado: comercios.estado
    }).from(usuarios_comercio).innerJoin(comercios, eq(usuarios_comercio.comercio_id, comercios.id)).where(eq(usuarios_comercio.username, usernameNorm)).limit(1);
    if (userCom) {
      usuarioEncontrado = {
        id: userCom.id,
        username: userCom.username,
        nombre: userCom.nombre,
        passwordHash: userCom.passwordHash,
        rol: userCom.rol,
        comercioId: userCom.comercioId,
        estado: userCom.estado,
        comercioEstado: userCom.comercioEstado
      };
    }
  }
  const passwordValida = usuarioEncontrado ? await verifyPassword(input.password, usuarioEncontrado.passwordHash) : false;
  if (!usuarioEncontrado || !passwordValida) {
    const attempts = await redis.incr(fKey);
    if (attempts === 1) {
      await redis.expire(fKey, ACCOUNT_LOCK_TTL_SECONDS);
    }
    if (attempts >= 8) {
      const lockLevelKey = `auth:lock-level:${input.username.toLowerCase()}`;
      const level = await redis.incr(lockLevelKey);
      await redis.expire(lockLevelKey, 86400 * 2);
      const lockDurations = [60, 180, 300, 600, 3600, 86400];
      const lockSeconds = lockDurations[Math.min(level - 1, lockDurations.length - 1)] ?? 86400;
      await redis.set(bKey, "1", "EX", lockSeconds);
      await redis.del(fKey);
      await redis.del(`auth:lock-level:${input.username.toLowerCase()}`);
      throw new AppError(
        429,
        `Cuenta bloqueada temporalmente. Intenta de nuevo en ${lockSeconds} segundos.`,
        {
          code: "ACCOUNT_LOCKED",
          fields: { retryAfterSeconds: String(lockSeconds) }
        }
      );
    }
    throw new AppError(401, "Usuario o contrase\xF1a incorrectos.");
  }
  if (usuarioEncontrado.estado !== "activo") {
    throw new AppError(403, "Tu usuario se encuentra desactivado.");
  }
  if (usuarioEncontrado.comercioEstado === "SUSPENDIDO") {
    throw new AppError(
      403,
      "La cuenta del comercio se encuentra suspendida. Contacta al administrador."
    );
  }
  await redis.del(fKey);
  await redis.del(`auth:lock-level:${input.username.toLowerCase()}`);
  const jti = randomUUID();
  const userSessionKey = `auth:user-active-jti:${usuarioEncontrado.id}`;
  const prevJti = await redis.get(userSessionKey);
  if (prevJti) {
    await redis.del(sessionKey(prevJti));
  }
  await redis.set(userSessionKey, jti, "EX", INACTIVITY_TTL_SECONDS);
  await redis.set(sessionKey(jti), usuarioEncontrado.id, "EX", INACTIVITY_TTL_SECONDS);
  const accessPayload = {
    sub: usuarioEncontrado.id,
    comercioId: usuarioEncontrado.comercioId,
    rol: usuarioEncontrado.rol,
    username: usuarioEncontrado.username,
    nombre: usuarioEncontrado.nombre,
    jti
  };
  const accessToken = app.jwt.sign(accessPayload, {
    expiresIn: ACCESS_TOKEN_TTL_SECONDS
  });
  const refreshToken = await signRefreshToken(app, {
    ...accessPayload,
    jti,
    type: "refresh"
  });
  await registrarAuditoria({
    usuarioId: usuarioEncontrado.id,
    comercioId: usuarioEncontrado.comercioId,
    operacion: "LOGIN",
    entidad: usuarioEncontrado.rol === "superadmin" ? "usuarios_superadmin" : "usuarios_comercio",
    registroId: usuarioEncontrado.id
  });
  return {
    response: {
      accessToken,
      usuario: {
        id: usuarioEncontrado.id,
        username: usuarioEncontrado.username,
        nombre: usuarioEncontrado.nombre,
        rol: usuarioEncontrado.rol,
        comercioId: usuarioEncontrado.comercioId
      }
    },
    refreshToken
  };
}
async function refreshAccessToken(app, refreshTokenCookie) {
  if (!refreshTokenCookie) {
    throw new AppError(401, "Sesi\xF3n no iniciada o expirada.");
  }
  let decoded;
  try {
    decoded = await verifyRefreshToken(app, refreshTokenCookie);
  } catch {
    throw new AppError(401, "Token de actualizaci\xF3n inv\xE1lido o expirado.");
  }
  if (decoded.type !== "refresh" || !decoded.jti) {
    throw new AppError(401, "Token inv\xE1lido.");
  }
  await assertActiveSession(decoded.jti);
  if (decoded.rol === "superadmin") {
    const [admin] = await db.select().from(usuarios_superadmin).where(eq(usuarios_superadmin.id, decoded.sub)).limit(1);
    if (!admin || admin.estado !== "activo") {
      throw new AppError(403, "Usuario inactivo.");
    }
  } else {
    const [userCom] = await db.select({
      estado: usuarios_comercio.estado,
      comercioEstado: comercios.estado
    }).from(usuarios_comercio).innerJoin(comercios, eq(usuarios_comercio.comercio_id, comercios.id)).where(eq(usuarios_comercio.id, decoded.sub)).limit(1);
    if (!userCom || userCom.estado !== "activo") {
      throw new AppError(403, "Usuario de comercio inactivo.");
    }
    if (userCom.comercioEstado === "SUSPENDIDO") {
      throw new AppError(403, "La cuenta del comercio se encuentra suspendida.");
    }
  }
  const nextJti = randomUUID();
  const rotated = await redis.multi().set(sessionKey(nextJti), decoded.sub, "EX", INACTIVITY_TTL_SECONDS).set(blacklistKey(decoded.jti), "1", "EX", REFRESH_TOKEN_TTL_DAYS * 86400).del(sessionKey(decoded.jti)).exec();
  if (!rotated) {
    throw new AppError(503, "No se pudo renovar la sesi\xF3n. Intenta nuevamente.");
  }
  const accessToken = app.jwt.sign(
    {
      sub: decoded.sub,
      comercioId: decoded.comercioId,
      rol: decoded.rol,
      username: decoded.username,
      nombre: decoded.nombre,
      jti: nextJti
    },
    { expiresIn: ACCESS_TOKEN_TTL_SECONDS }
  );
  const usuario = {
    id: decoded.sub,
    username: decoded.username,
    nombre: decoded.nombre,
    rol: decoded.rol,
    comercioId: decoded.comercioId
  };
  const refreshToken = await signRefreshToken(app, {
    sub: decoded.sub,
    comercioId: decoded.comercioId,
    rol: decoded.rol,
    username: decoded.username,
    nombre: decoded.nombre,
    jti: nextJti,
    type: "refresh"
  });
  return {
    response: {
      accessToken,
      usuario
    },
    refreshToken
  };
}
async function logoutUsuario(app, refreshTokenCookie) {
  if (!refreshTokenCookie) return;
  try {
    const decoded = await verifyRefreshToken(app, refreshTokenCookie);
    if (decoded.jti) {
      await redis.set(blacklistKey(decoded.jti), "1", "EX", REFRESH_TOKEN_TTL_DAYS * 86400);
      await redis.del(sessionKey(decoded.jti));
    }
  } catch {
  }
}

// apps/api/src/middleware/auth.ts
async function requireAuth(request, _reply) {
  try {
    const decoded = await request.jwtVerify();
    await assertActiveSession(decoded.jti);
    request.authUser = decoded;
  } catch {
    throw new AppError(401, "No autorizado. Inicia sesi\xF3n para continuar.");
  }
}
async function requireSuperadmin(request, _reply) {
  await requireAuth(request, _reply);
  if (request.authUser?.rol !== "superadmin") {
    throw new AppError(403, "Acceso no autorizado.");
  }
  const [admin] = await db.select({ id: usuarios_superadmin.id, estado: usuarios_superadmin.estado }).from(usuarios_superadmin).where(eq2(usuarios_superadmin.id, request.authUser.sub)).limit(1);
  if (!admin || admin.estado !== "activo") {
    throw new AppError(403, "Acceso no autorizado.");
  }
}
async function requireComercio(request, _reply) {
  await requireAuth(request, _reply);
  const auth = request.authUser;
  if (!auth || auth.rol !== "admin_comercio" && auth.rol !== "empleado" || !auth.comercioId) {
    throw new AppError(403, "No tienes permiso para acceder a esta secci\xF3n.");
  }
  const [userRow] = await db.select({
    id: usuarios_comercio.id,
    estado: usuarios_comercio.estado,
    comercioId: usuarios_comercio.comercio_id
  }).from(usuarios_comercio).where(eq2(usuarios_comercio.id, auth.sub)).limit(1);
  if (!userRow || userRow.estado !== "activo" || userRow.comercioId !== auth.comercioId) {
    throw new AppError(403, "Usuario de comercio inactivo o inv\xE1lido.");
  }
  const [comercio] = await db.select({
    id: comercios.id,
    nombre: comercios.nombre,
    slug: comercios.slug,
    estado: comercios.estado,
    planId: comercios.plan_id,
    fechaVencimiento: comercios.fecha_vencimiento
  }).from(comercios).where(eq2(comercios.id, auth.comercioId)).limit(1);
  if (!comercio) {
    throw new AppError(404, "Comercio no encontrado.");
  }
  const estado = comercio.estado;
  if (estado === "SUSPENDIDO") {
    throw new AppError(
      403,
      "La cuenta del comercio se encuentra suspendida. Contacta al administrador."
    );
  }
  request.comercioContext = {
    ...comercio,
    estado
  };
}
async function requireComercioAdmin(request, reply) {
  await requireComercio(request, reply);
  if (request.authUser?.rol !== "admin_comercio") {
    throw new AppError(403, "Solo el administrador del comercio puede realizar esta acci\xF3n.");
  }
}
async function requireComercioOperativo(request, reply) {
  await requireComercio(request, reply);
  const estado = request.comercioContext?.estado;
  if (!estado || !esComercioOperativo(estado)) {
    throw new AppError(403, mensajeBloqueoOperacion(estado ?? "SUSPENDIDO"));
  }
}
async function assertSameComercio(request, targetComercioId) {
  const auth = request.authUser;
  if (!auth) {
    throw new AppError(401, "No autorizado.");
  }
  if (auth.rol === "superadmin") return;
  if (auth.comercioId !== targetComercioId) {
    await registrarAuditoria({
      usuarioId: auth.sub,
      comercioId: auth.comercioId,
      operacion: "TENANT_VIOLATION",
      entidad: "comercios",
      registroId: targetComercioId,
      datosNuevos: { ruta: request.url }
    });
    throw new AppError(403, "No tienes permiso para acceder a esta secci\xF3n.");
  }
}

// apps/api/src/modules/auth/auth.routes.ts
var loginSchema = z.object({
  username: z.string().trim().min(1, "El nombre de usuario es obligatorio").max(100),
  password: z.string().min(1, "La contrase\xF1a es obligatoria").max(200),
  scope: z.enum(["superadmin", "comercio"]).optional()
});
var REFRESH_COOKIE_NAME = "loyalty_refresh";
async function authRoutes(app) {
  app.post(
    "/auth/login",
    {
      config: {
        rateLimit: {
          max: 8,
          timeWindow: "1 minute"
        }
      }
    },
    async (request, reply) => {
      const body = loginSchema.parse(request.body);
      const { response, refreshToken } = await loginUsuario(app, body);
      reply.setCookie(REFRESH_COOKIE_NAME, refreshToken, {
        httpOnly: true,
        sameSite: "strict",
        secure: env.NODE_ENV === "production",
        path: "/",
        maxAge: REFRESH_TOKEN_TTL_DAYS * 86400
      });
      return reply.send(response);
    }
  );
  app.post("/auth/refresh", async (request, reply) => {
    const token = request.cookies[REFRESH_COOKIE_NAME];
    const { response, refreshToken } = await refreshAccessToken(app, token);
    reply.setCookie(REFRESH_COOKIE_NAME, refreshToken, {
      httpOnly: true,
      sameSite: "strict",
      secure: env.NODE_ENV === "production",
      path: "/",
      maxAge: REFRESH_TOKEN_TTL_DAYS * 86400
    });
    return reply.send(response);
  });
  app.post("/auth/logout", async (request, reply) => {
    const token = request.cookies[REFRESH_COOKIE_NAME];
    await logoutUsuario(app, token);
    reply.clearCookie(REFRESH_COOKIE_NAME, { path: "/" });
    return reply.send({ ok: true });
  });
  app.get("/auth/me", { preHandler: requireAuth }, async (request, reply) => {
    const auth = request.authUser;
    if (!auth) throw new AppError(401, "No autorizado.");
    let comercio = null;
    if (auth.comercioId) {
      const [row] = await db.select({
        id: comercios.id,
        nombre: comercios.nombre,
        slug: comercios.slug,
        estado: comercios.estado,
        planId: comercios.plan_id,
        fechaInicioPrueba: comercios.fecha_inicio_prueba,
        fechaVencimiento: comercios.fecha_vencimiento
      }).from(comercios).where(eq3(comercios.id, auth.comercioId)).limit(1);
      comercio = row ?? null;
    }
    return reply.send({
      usuario: {
        id: auth.sub,
        username: auth.username,
        nombre: auth.nombre,
        rol: auth.rol,
        comercioId: auth.comercioId
      },
      comercio
    });
  });
}

// apps/api/src/modules/public/public.routes.ts
import { randomUUID as randomUUID3 } from "node:crypto";
import { and, count, desc, eq as eq4 } from "drizzle-orm";
import { z as z2 } from "zod";

// apps/api/src/modules/qr/qr.service.ts
import { randomUUID as randomUUID2 } from "node:crypto";
import PDFDocument from "pdfkit";
import QRCode from "qrcode";
function getPublicPortalUrl(slug) {
  const base = env.APP_DOMAIN.replace(/\/$/, "");
  return `${base}/a/${slug}`;
}
async function generarQRPublicoPng(slug) {
  const url = getPublicPortalUrl(slug);
  return QRCode.toBuffer(url, {
    type: "png",
    width: 512,
    margin: 2,
    color: {
      dark: "#0f172a",
      light: "#ffffff"
    }
  });
}
async function generarQRPublicoDataUrl(slug) {
  const url = getPublicPortalUrl(slug);
  return QRCode.toDataURL(url, {
    width: 512,
    margin: 2,
    color: {
      dark: "#0f172a",
      light: "#ffffff"
    }
  });
}
async function generarQRPublicoPdf(options) {
  const qrBuffer = await generarQRPublicoPng(options.slug);
  const url = getPublicPortalUrl(options.slug);
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 50 });
    const chunks = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    doc.rect(36, 36, doc.page.width - 72, doc.page.height - 72).lineWidth(2).stroke("#4f46e5");
    doc.fillColor("#0f172a").font("Helvetica-Bold").fontSize(26).text(options.comercioNombre, { align: "center" });
    doc.moveDown(0.5);
    doc.fillColor("#4f46e5").font("Helvetica-Bold").fontSize(16).text(options.programaNombre ?? "Programa de Fidelizaci\xF3n Digital", { align: "center" });
    if (options.descripcionRecompensa) {
      doc.moveDown(0.4);
      doc.fillColor("#334155").font("Helvetica").fontSize(13).text(`Recompensa: ${options.descripcionRecompensa}`, { align: "center" });
    }
    doc.moveDown(1.5);
    const qrSize = 280;
    const x = (doc.page.width - qrSize) / 2;
    doc.image(qrBuffer, x, doc.y, { width: qrSize, height: qrSize });
    doc.y += qrSize + 24;
    doc.fillColor("#0f172a").font("Helvetica-Bold").fontSize(15).text("Escanea este c\xF3digo QR con la c\xE1mara de tu celular", { align: "center" });
    doc.moveDown(0.4);
    doc.fillColor("#475569").font("Helvetica").fontSize(12).text("Suma sellos digitales en cada visita sin descargar aplicaciones.", {
      align: "center"
    });
    doc.moveDown(1.2);
    doc.fillColor("#64748b").font("Helvetica").fontSize(10).text(url, { align: "center" });
    doc.end();
  });
}
async function generarQRPersonalToken(app, clienteId, comercioId) {
  const nonce = randomUUID2();
  const qrToken = app.jwt.sign(
    {
      tipo: "qr_personal",
      clienteId,
      comercioId,
      nonce
    },
    {
      key: env.QR_TOKEN_SECRET,
      expiresIn: QR_PERSONAL_TTL_SECONDS
    }
  );
  const qrDataUrl = await QRCode.toDataURL(qrToken, {
    width: 360,
    margin: 2,
    color: {
      dark: "#0f172a",
      light: "#ffffff"
    }
  });
  const expiresAt = new Date(Date.now() + QR_PERSONAL_TTL_SECONDS * 1e3).toISOString();
  return {
    qrToken,
    qrDataUrl,
    expiresAt,
    ttlSeconds: QR_PERSONAL_TTL_SECONDS
  };
}
async function generarQRPersonalPng(qrToken) {
  return QRCode.toBuffer(qrToken, {
    type: "png",
    width: 360,
    margin: 2
  });
}
async function verificarQRPersonalToken(app, token) {
  try {
    const decoded = await app.jwt.verify(token, {
      key: env.QR_TOKEN_SECRET
    });
    if (decoded.tipo !== "qr_personal" || !decoded.clienteId || !decoded.comercioId || !decoded.nonce) {
      throw new Error("Payload inv\xE1lido");
    }
    return decoded;
  } catch {
    throw new AppError(400, "QR no v\xE1lido o expirado. Pide al cliente que actualice su tarjeta.");
  }
}
async function consumirQRPersonalToken(payload) {
  const ttl = Math.floor((payload.exp ?? 0) - Date.now() / 1e3);
  if (ttl <= 0) {
    throw new AppError(400, "QR no v\xE1lido o expirado.");
  }
  const result = await redis.set(`qr:used:${payload.nonce}`, "1", "EX", ttl, "NX");
  if (result !== "OK") {
    throw new AppError(409, "Este c\xF3digo QR ya fue utilizado. Pide al cliente que lo actualice.");
  }
}

// apps/api/src/modules/public/public.routes.ts
var identificarSchema = z2.object({
  slug: z2.string().trim().min(1, "Comercio inv\xE1lido").max(255),
  telefono: z2.string().trim().regex(/^\d{7,15}$/, "N\xFAmero de tel\xE9fono inv\xE1lido. Introduce entre 7 y 15 d\xEDgitos"),
  nombre: z2.string().trim().min(1).max(120).optional(),
  pin: z2.string().regex(/^\d{4,6}$/, "El PIN debe tener entre 4 y 6 d\xEDgitos").optional(),
  modo: z2.enum(["login", "registro"]).default("login")
});
async function publicRoutes(app) {
  const cuentaSchema = z2.object({
    telefono: z2.string().trim().regex(/^\d{7,15}$/, "N\xFAmero de tel\xE9fono inv\xE1lido."),
    pin: z2.string().regex(/^\d{4,6}$/, "El PIN debe tener entre 4 y 6 d\xEDgitos")
  });
  async function tarjetasDeCuenta(cuentaId) {
    const vinculaciones = await db.select({ id: clientes.id, token: clientes.token_enlace, comercioId: clientes.comercio_id }).from(clientes).where(eq4(clientes.cuenta_id, cuentaId));
    return Promise.all(
      vinculaciones.map(async (cliente) => {
        const [comercio] = await db.select({ nombre: comercios.nombre }).from(comercios).where(eq4(comercios.id, cliente.comercioId)).limit(1);
        const [tarjeta] = await db.select({
          sellos: tarjetas.sellos_acumulados,
          necesarios: tarjetas.sellos_necesarios_snapshot,
          estado: tarjetas.estado
        }).from(tarjetas).where(
          and(eq4(tarjetas.cliente_id, cliente.id), eq4(tarjetas.comercio_id, cliente.comercioId))
        ).orderBy(desc(tarjetas.created_at)).limit(1);
        return tarjeta && comercio ? {
          comercio: comercio.nombre,
          tarjetaToken: cliente.token,
          sellos: tarjeta.sellos,
          necesarios: tarjeta.necesarios,
          estado: tarjeta.estado
        } : null;
      })
    ).then((items) => items.filter((item) => item !== null));
  }
  async function cuentaAutenticada(request) {
    try {
      await request.jwtVerify();
    } catch {
      throw new AppError(401, "Inicia sesi\xF3n para continuar.");
    }
    const user = request.user;
    if (user.scope !== "cliente" || !user.cuentaId) {
      throw new AppError(401, "La sesi\xF3n de cliente no es v\xE1lida.");
    }
    return user.cuentaId;
  }
  function sesionCliente(cuenta) {
    return app.jwt.sign({ scope: "cliente", cuentaId: cuenta.id }, { expiresIn: "30d" });
  }
  app.post("/public/cuenta/registro", async (request, reply) => {
    const body = cuentaSchema.extend({ nombre: z2.string().trim().min(2).max(120) }).parse(request.body);
    const [existe] = await db.select().from(cuentas_clientes).where(eq4(cuentas_clientes.telefono, body.telefono)).limit(1);
    if (existe) throw new AppError(409, "Ya existe una cuenta con este tel\xE9fono. Inicia sesi\xF3n.");
    const [cuenta] = await db.insert(cuentas_clientes).values({
      telefono: body.telefono,
      nombre: body.nombre,
      pin_hash: await hashPassword(body.pin)
    }).returning();
    if (!cuenta) throw new AppError(500, "No se pudo crear la cuenta.");
    return reply.status(201).send({
      cuenta: { id: cuenta.id, nombre: cuenta.nombre, telefono: cuenta.telefono },
      accessToken: sesionCliente(cuenta),
      tarjetas: []
    });
  });
  app.post("/public/cuenta/login", async (request, reply) => {
    const body = cuentaSchema.parse(request.body);
    const [cuenta] = await db.select().from(cuentas_clientes).where(eq4(cuentas_clientes.telefono, body.telefono)).limit(1);
    if (!cuenta || !await verifyPassword(body.pin, cuenta.pin_hash))
      throw new AppError(401, "El tel\xE9fono o PIN no es correcto.");
    return reply.send({
      cuenta: { id: cuenta.id, nombre: cuenta.nombre, telefono: cuenta.telefono },
      accessToken: sesionCliente(cuenta),
      tarjetas: await tarjetasDeCuenta(cuenta.id)
    });
  });
  app.get("/public/cuenta/mis-tarjetas", async (request, reply) => {
    const cuentaId = await cuentaAutenticada(request);
    return reply.send({ tarjetas: await tarjetasDeCuenta(cuentaId) });
  });
  const vincularSchema = z2.object({ slug: z2.string().trim().min(1).max(255) });
  async function vincularCuenta(request, reply, activar) {
    const cuentaId = await cuentaAutenticada(request);
    const { slug } = vincularSchema.parse(request.body);
    const [cuenta] = await db.select().from(cuentas_clientes).where(eq4(cuentas_clientes.id, cuentaId)).limit(1);
    const [comercio] = await db.select().from(comercios).where(eq4(comercios.slug, slug)).limit(1);
    if (!cuenta || !comercio) throw new AppError(404, "Comercio o cuenta no encontrada.");
    if (!esComercioOperativo(comercio.estado))
      throw new AppError(403, "Este comercio no est\xE1 disponible.");
    const [programa] = await db.select().from(programas_fidelizacion).where(
      and(
        eq4(programas_fidelizacion.comercio_id, comercio.id),
        eq4(programas_fidelizacion.estado, "activo")
      )
    ).limit(1);
    if (!programa) throw new AppError(400, "Este comercio no tiene un programa activo.");
    let [cliente] = await db.select().from(clientes).where(and(eq4(clientes.comercio_id, comercio.id), eq4(clientes.telefono, cuenta.telefono))).limit(1);
    if (cliente && cliente.cuenta_id && cliente.cuenta_id !== cuentaId)
      throw new AppError(409, "Este tel\xE9fono ya est\xE1 vinculado a otra cuenta en este comercio.");
    if (!cliente) {
      const [creado] = await db.insert(clientes).values({
        comercio_id: comercio.id,
        cuenta_id: cuentaId,
        telefono: cuenta.telefono,
        nombre: cuenta.nombre,
        token_enlace: randomUUID3()
      }).returning();
      if (!creado) throw new AppError(500, "No se pudo vincular la cuenta.");
      cliente = creado;
    } else if (!cliente.cuenta_id) {
      const [actualizado] = await db.update(clientes).set({ cuenta_id: cuentaId, nombre: cuenta.nombre }).where(eq4(clientes.id, cliente.id)).returning();
      cliente = actualizado ?? cliente;
    }
    if (!activar) return reply.status(201).send({ estado: "pendiente", comercio: comercio.nombre });
    const [tarjeta] = await db.select().from(tarjetas).where(and(eq4(tarjetas.cliente_id, cliente.id), eq4(tarjetas.comercio_id, comercio.id))).orderBy(desc(tarjetas.created_at)).limit(1);
    if (!tarjeta)
      await db.insert(tarjetas).values({
        cliente_id: cliente.id,
        comercio_id: comercio.id,
        programa_id: programa.id,
        sellos_necesarios_snapshot: programa.sellos_necesarios,
        recompensa_snapshot: programa.descripcion_recompensa,
        estado: "activa"
      });
    return reply.send({
      estado: "activa",
      comercio: comercio.nombre,
      tarjetaToken: cliente.token_enlace
    });
  }
  app.post(
    "/public/cuenta/vincular",
    async (request, reply) => vincularCuenta(request, reply, false)
  );
  app.post(
    "/public/cuenta/activar",
    async (request, reply) => vincularCuenta(request, reply, true)
  );
  app.get("/public/comercio/:slug", async (request, reply) => {
    const { slug } = z2.object({ slug: z2.string().trim().min(1) }).parse(request.params);
    const cacheKey = `public:comercio:${slug}`;
    try {
      const cached = await redis.get(cacheKey);
      if (cached) {
        return reply.send(JSON.parse(cached));
      }
    } catch {
    }
    const [comercio] = await db.select().from(comercios).where(eq4(comercios.slug, slug)).limit(1);
    if (!comercio) {
      throw new AppError(404, "Comercio no encontrado.");
    }
    const estado = comercio.estado;
    const [programa] = await db.select().from(programas_fidelizacion).where(
      and(
        eq4(programas_fidelizacion.comercio_id, comercio.id),
        eq4(programas_fidelizacion.estado, "activo")
      )
    ).limit(1);
    const operativo = esComercioOperativo(estado);
    const payload = {
      disponible: operativo && Boolean(programa),
      mensaje: !operativo ? "Este servicio no est\xE1 disponible en este momento. Contacta al comercio para m\xE1s informaci\xF3n." : !programa ? "Este comercio no tiene un programa de fidelizaci\xF3n activo en este momento." : null,
      comercio: {
        id: comercio.id,
        nombre: comercio.nombre,
        slug: comercio.slug,
        logoUrl: programa?.logo_url ?? null,
        estado,
        programa: programa ? {
          id: programa.id,
          nombre: programa.nombre,
          sellosNecesarios: programa.sellos_necesarios,
          descripcionRecompensa: programa.descripcion_recompensa,
          colorPrimario: programa.color_primario,
          colorSecundario: programa.color_secundario,
          estado: programa.estado
        } : null
      }
    };
    try {
      await redis.set(cacheKey, JSON.stringify(payload), "EX", 60);
    } catch {
    }
    return reply.send(payload);
  });
  app.post("/public/cliente/identificar", async (request, reply) => {
    const body = identificarSchema.parse(request.body);
    const [comercio] = await db.select().from(comercios).where(eq4(comercios.slug, body.slug)).limit(1);
    if (!comercio) {
      throw new AppError(404, "Comercio no encontrado.");
    }
    const estado = comercio.estado;
    if (!esComercioOperativo(estado)) {
      throw new AppError(
        403,
        "Este servicio no est\xE1 disponible en este momento. Contacta al comercio para m\xE1s informaci\xF3n."
      );
    }
    const [programa] = await db.select().from(programas_fidelizacion).where(
      and(
        eq4(programas_fidelizacion.comercio_id, comercio.id),
        eq4(programas_fidelizacion.estado, "activo")
      )
    ).limit(1);
    if (!programa) {
      throw new AppError(
        400,
        "Este comercio no tiene un programa de fidelizaci\xF3n activo en este momento."
      );
    }
    let [cliente] = await db.select().from(clientes).where(and(eq4(clientes.comercio_id, comercio.id), eq4(clientes.telefono, body.telefono))).limit(1);
    let esNuevo = false;
    if (!cliente) {
      if (body.modo !== "registro" || !body.nombre || !body.pin) {
        throw new AppError(
          404,
          "No encontramos una cuenta con ese tel\xE9fono. Crea una cuenta nueva."
        );
      }
      if (comercio.plan_id) {
        const [plan] = await db.select({ limiteClientes: planes.limite_clientes }).from(planes).where(eq4(planes.id, comercio.plan_id)).limit(1);
        if (plan?.limiteClientes != null) {
          const [conteo] = await db.select({ total: count(clientes.id) }).from(clientes).where(eq4(clientes.comercio_id, comercio.id));
          if (Number(conteo?.total ?? 0) >= plan.limiteClientes) {
            throw new AppError(
              403,
              "Este comercio alcanz\xF3 el l\xEDmite de clientes de su plan actual."
            );
          }
        }
      }
      esNuevo = true;
      const nombreCliente = body.nombre?.trim() || `Cliente ${body.telefono.slice(-4)}`;
      const tokenEnlace = randomUUID3();
      cliente = await db.transaction(async (tx) => {
        const [nuevoCli] = await tx.insert(clientes).values({
          comercio_id: comercio.id,
          telefono: body.telefono,
          nombre: nombreCliente,
          pin_hash: await hashPassword(body.pin),
          token_enlace: tokenEnlace
        }).returning();
        if (!nuevoCli) {
          throw new AppError(500, "No se pudo registrar el cliente.");
        }
        const [nuevaTarjeta] = await tx.insert(tarjetas).values({
          cliente_id: nuevoCli.id,
          comercio_id: comercio.id,
          programa_id: programa.id,
          sellos_necesarios_snapshot: programa.sellos_necesarios,
          recompensa_snapshot: programa.descripcion_recompensa,
          sellos_acumulados: 0,
          estado: "activa"
        }).returning();
        await registrarAuditoria(
          {
            comercioId: comercio.id,
            operacion: "CREATE",
            entidad: "clientes",
            registroId: nuevoCli.id,
            datosNuevos: { telefono: nuevoCli.telefono, origen: "portal_cliente" }
          },
          tx
        );
        if (nuevaTarjeta) {
          await registrarAuditoria(
            {
              comercioId: comercio.id,
              operacion: "CREATE",
              entidad: "tarjetas",
              registroId: nuevaTarjeta.id,
              datosNuevos: { clienteId: nuevoCli.id }
            },
            tx
          );
        }
        return nuevoCli;
      });
    } else {
      if (body.modo === "registro") {
        throw new AppError(
          409,
          "Ya existe una cuenta con este tel\xE9fono. Inicia sesi\xF3n con tu PIN."
        );
      }
      if (!body.pin || !cliente.pin_hash || !await verifyPassword(body.pin, cliente.pin_hash)) {
        throw new AppError(401, "El tel\xE9fono o PIN no es correcto.");
      }
      const [tarjetaVigente] = await db.select().from(tarjetas).where(and(eq4(tarjetas.cliente_id, cliente.id), eq4(tarjetas.comercio_id, comercio.id))).orderBy(desc(tarjetas.created_at)).limit(1);
      if (!tarjetaVigente || tarjetaVigente.estado === "canjeada") {
        await db.insert(tarjetas).values({
          cliente_id: cliente.id,
          comercio_id: comercio.id,
          programa_id: programa.id,
          sellos_necesarios_snapshot: programa.sellos_necesarios,
          recompensa_snapshot: programa.descripcion_recompensa,
          sellos_acumulados: 0,
          estado: "activa"
        });
      }
    }
    return reply.status(esNuevo ? 201 : 200).send({
      cliente: {
        id: cliente.id,
        comercioId: cliente.comercio_id,
        telefono: cliente.telefono,
        nombre: cliente.nombre,
        tokenEnlace: cliente.token_enlace,
        createdAt: cliente.created_at.toISOString()
      },
      tarjetaToken: cliente.token_enlace,
      esNuevo
    });
  });
  app.get("/public/tarjeta/:token", async (request, reply) => {
    const { token } = z2.object({ token: z2.string().trim().min(1) }).parse(request.params);
    const [cliente] = await db.select().from(clientes).where(eq4(clientes.token_enlace, token)).limit(1);
    if (!cliente) {
      throw new AppError(
        404,
        "Enlace no v\xE1lido o expirado. Escanea el QR del comercio para acceder."
      );
    }
    const [comercio] = await db.select().from(comercios).where(eq4(comercios.id, cliente.comercio_id)).limit(1);
    if (!comercio) {
      throw new AppError(404, "Comercio no encontrado.");
    }
    const [programa] = await db.select().from(programas_fidelizacion).where(eq4(programas_fidelizacion.comercio_id, comercio.id)).orderBy(desc(programas_fidelizacion.updated_at)).limit(1);
    const listaTarjetas = await db.select().from(tarjetas).where(and(eq4(tarjetas.cliente_id, cliente.id), eq4(tarjetas.comercio_id, comercio.id))).orderBy(desc(tarjetas.created_at));
    let tarjetaActual = listaTarjetas.find((t) => t.estado === "completada") ?? listaTarjetas.find((t) => t.estado === "activa") ?? listaTarjetas[0];
    if (!tarjetaActual && programa) {
      const [creada] = await db.insert(tarjetas).values({
        cliente_id: cliente.id,
        comercio_id: comercio.id,
        programa_id: programa.id,
        sellos_necesarios_snapshot: programa.sellos_necesarios,
        recompensa_snapshot: programa.descripcion_recompensa,
        sellos_acumulados: 0,
        estado: "activa"
      }).returning();
      tarjetaActual = creada;
    }
    if (!tarjetaActual) {
      throw new AppError(404, "Tarjeta no encontrada.");
    }
    const historialRows = await db.select({
      id: sellos.id,
      acreditadoEn: sellos.acreditado_en,
      operadoPor: usuarios_comercio.nombre
    }).from(sellos).leftJoin(usuarios_comercio, eq4(sellos.empleado_id, usuarios_comercio.id)).where(eq4(sellos.tarjeta_id, tarjetaActual.id)).orderBy(desc(sellos.acreditado_en)).limit(100);
    const tarjetasAnteriores = listaTarjetas.filter(
      (t) => t.id !== tarjetaActual.id && (t.estado === "canjeada" || t.estado === "completada")
    );
    const canjesCliente = tarjetasAnteriores.length > 0 ? await db.select().from(canjes).where(and(eq4(canjes.cliente_id, cliente.id), eq4(canjes.comercio_id, comercio.id))) : [];
    const canjePorTarjeta = new Map(canjesCliente.map((c) => [c.tarjeta_id, c]));
    const todosSellosCliente = tarjetasAnteriores.length > 0 ? await db.select({
      id: sellos.id,
      tarjetaId: sellos.tarjeta_id,
      acreditadoEn: sellos.acreditado_en,
      operadoPor: usuarios_comercio.nombre
    }).from(sellos).leftJoin(usuarios_comercio, eq4(sellos.empleado_id, usuarios_comercio.id)).where(and(eq4(sellos.cliente_id, cliente.id), eq4(sellos.comercio_id, comercio.id))).orderBy(desc(sellos.acreditado_en)) : [];
    const sellosPorTarjeta = /* @__PURE__ */ new Map();
    for (const s of todosSellosCliente) {
      const list = sellosPorTarjeta.get(s.tarjetaId) ?? [];
      list.push({
        id: s.id,
        acreditadoEn: s.acreditadoEn.toISOString(),
        nombreComercio: comercio.nombre,
        operadoPor: s.operadoPor ?? "Comercio"
      });
      sellosPorTarjeta.set(s.tarjetaId, list);
    }
    const tarjetasCompletadas = tarjetasAnteriores.map((t) => {
      const canje = canjePorTarjeta.get(t.id);
      const raspadosTarjeta = t.premios_raspados ?? [];
      const premiosCasillaGanados = (programa?.premios_casillas ?? []).filter((p) => p.selloNumero <= t.sellos_acumulados).sort((a, b) => a.selloNumero - b.selloNumero).map(
        (p) => p.raspable && !raspadosTarjeta.includes(p.selloNumero) ? `${p.selloNumero}\xAA visita: Premio raspable` : `${p.selloNumero}\xAA visita: ${p.premio}`
      );
      const descCanje = canje?.descripcion_recompensa;
      const descGenerica = "Recompensa especial al completar tu tarjeta";
      const recompensaPrincipal = descCanje && descCanje !== descGenerica ? descCanje : programa?.descripcion_recompensa ?? descCanje ?? t.recompensa_snapshot ?? "Recompensa";
      const premioRecibido = premiosCasillaGanados.length > 0 ? recompensaPrincipal !== descGenerica && !recompensaPrincipal.includes("\xAA visita:") ? `${recompensaPrincipal} \xB7 ${premiosCasillaGanados.join(" \xB7 ")}` : premiosCasillaGanados.join(" \xB7 ") : recompensaPrincipal;
      return {
        id: t.id,
        sellosAcumulados: t.sellos_acumulados,
        sellosNecesariosSnapshot: t.sellos_necesarios_snapshot,
        estado: t.estado,
        premioRecibido,
        canjeadoEn: canje ? canje.canjeado_en.toISOString() : null,
        createdAt: t.created_at.toISOString(),
        historialSellos: sellosPorTarjeta.get(t.id) ?? []
      };
    });
    const estadoComercio = comercio.estado;
    const qrPersonal = esComercioOperativo(estadoComercio) ? await generarQRPersonalToken(app, cliente.id, comercio.id) : null;
    const visibilidadPremios = programa?.visibilidad_premios ?? "SIEMPRE";
    const premiosRaspados = tarjetaActual.premios_raspados ?? [];
    const premiosRaw = programa?.premios_casillas ?? [];
    const premiosCasillas = premiosRaw.filter((p) => p.selloNumero <= tarjetaActual.sellos_necesarios_snapshot).sort((a, b) => a.selloNumero - b.selloNumero).map((p) => {
      const desbloqueado = tarjetaActual.sellos_acumulados >= p.selloNumero;
      const raspado = premiosRaspados.includes(p.selloNumero);
      if (p.raspable) {
        return {
          selloNumero: p.selloNumero,
          raspable: true,
          desbloqueado,
          raspado,
          visible: raspado,
          texto: raspado ? p.premio : desbloqueado ? "\xA1Listo para raspar!" : "Premio raspable"
        };
      }
      const visible = visibilidadPremios === "SIEMPRE" || tarjetaActual.sellos_acumulados >= p.selloNumero - 1;
      return {
        selloNumero: p.selloNumero,
        raspable: false,
        desbloqueado,
        raspado: false,
        visible,
        texto: visible ? p.premio : "Premio"
      };
    });
    return reply.send({
      tarjeta: {
        id: tarjetaActual.id,
        clienteId: tarjetaActual.cliente_id,
        comercioId: tarjetaActual.comercio_id,
        programaId: tarjetaActual.programa_id,
        sellosNecesariosSnapshot: tarjetaActual.sellos_necesarios_snapshot,
        sellosAcumulados: tarjetaActual.sellos_acumulados,
        estado: tarjetaActual.estado,
        createdAt: tarjetaActual.created_at.toISOString(),
        updatedAt: tarjetaActual.updated_at.toISOString(),
        nombreComercio: comercio.nombre,
        slugComercio: comercio.slug,
        estadoComercio,
        nombrePrograma: programa?.nombre ?? "Programa de Fidelizaci\xF3n",
        nombreCliente: cliente.nombre,
        telefonoCliente: cliente.telefono,
        logoComercio: programa?.logo_url ?? null,
        colorPrimario: programa?.color_primario ?? "#6366f1",
        colorSecundario: programa?.color_secundario ?? "#0f172a",
        usarLogoComoSello: programa?.usar_logo_como_sello ?? false,
        visibilidadPremios,
        premiosCasillas,
        premiosRaspados,
        descripcionRecompensa: tarjetaActual.recompensa_snapshot ?? programa?.descripcion_recompensa ?? "Recompensa disponible",
        tokenEnlace: cliente.token_enlace,
        historialSellos: historialRows.map((h) => ({
          id: h.id,
          acreditadoEn: h.acreditadoEn.toISOString(),
          nombreComercio: comercio.nombre,
          operadoPor: h.operadoPor ?? "Comercio"
        })),
        tarjetasCompletadas
      },
      qrPersonal
    });
  });
  app.post("/public/tarjeta/:token/raspar", async (request, reply) => {
    const { token } = z2.object({ token: z2.string().trim().min(1) }).parse(request.params);
    const { selloNumero } = z2.object({ selloNumero: z2.coerce.number().int().min(1).max(30) }).parse(request.body);
    const [cliente] = await db.select().from(clientes).where(eq4(clientes.token_enlace, token)).limit(1);
    if (!cliente) {
      throw new AppError(404, "Enlace no v\xE1lido o expirado.");
    }
    const listaTarjetas = await db.select().from(tarjetas).where(
      and(eq4(tarjetas.cliente_id, cliente.id), eq4(tarjetas.comercio_id, cliente.comercio_id))
    ).orderBy(desc(tarjetas.created_at));
    const tarjetaActual = listaTarjetas.find((t) => t.estado === "completada") ?? listaTarjetas.find((t) => t.estado === "activa");
    if (!tarjetaActual) {
      throw new AppError(404, "Tarjeta no encontrada.");
    }
    const [programa] = await db.select().from(programas_fidelizacion).where(eq4(programas_fidelizacion.id, tarjetaActual.programa_id)).limit(1);
    const premioCfg = (programa?.premios_casillas ?? []).find(
      (p) => p.selloNumero === selloNumero && p.raspable
    );
    if (!premioCfg) {
      throw new AppError(404, "No hay un premio raspable configurado en esta casilla.");
    }
    if (tarjetaActual.sellos_acumulados < selloNumero) {
      throw new AppError(403, "A\xFAn te faltan sellos para desbloquear este raspable.");
    }
    const actuales = tarjetaActual.premios_raspados ?? [];
    const actualizados = actuales.includes(selloNumero) ? actuales : [...actuales, selloNumero];
    if (!actuales.includes(selloNumero)) {
      await db.update(tarjetas).set({ premios_raspados: actualizados, updated_at: /* @__PURE__ */ new Date() }).where(eq4(tarjetas.id, tarjetaActual.id));
    }
    return reply.send({
      ok: true,
      selloNumero,
      premio: premioCfg.premio,
      premiosRaspados: actualizados
    });
  });
  app.get("/public/tarjeta/:token/qr-personal", async (request, reply) => {
    const { token } = z2.object({ token: z2.string().trim().min(32).max(255) }).parse(request.params);
    const query = request.query;
    const [cliente] = await db.select().from(clientes).where(eq4(clientes.token_enlace, token)).limit(1);
    if (!cliente) {
      throw new AppError(404, "Cliente no encontrado para este comercio.");
    }
    const [comercio] = await db.select({ estado: comercios.estado }).from(comercios).where(eq4(comercios.id, cliente.comercio_id)).limit(1);
    if (!comercio || !esComercioOperativo(comercio.estado)) {
      throw new AppError(403, "El comercio no est\xE1 habilitado para operar en este momento.");
    }
    const qrData = await generarQRPersonalToken(app, cliente.id, cliente.comercio_id);
    if (query.format === "png") {
      const pngBuffer = await generarQRPersonalPng(qrData.qrToken);
      return reply.header("Content-Type", "image/png").header("Cache-Control", "no-store").send(pngBuffer);
    }
    return reply.header("Cache-Control", "no-store").send(qrData);
  });
}

// apps/api/src/modules/admin/planes.routes.ts
import { count as count2, eq as eq5, inArray, ne } from "drizzle-orm";
import { z as z3 } from "zod";

// apps/api/src/lib/cache.ts
var ADMIN_DASHBOARD_CACHE_KEY = "admin:dashboard:summary";
var ADMIN_DASHBOARD_CACHE_TTL_SECONDS = 300;
async function invalidateAdminDashboardCache() {
  try {
    await redis.del(ADMIN_DASHBOARD_CACHE_KEY);
  } catch {
  }
}
async function invalidatePublicComercioCache(slug) {
  try {
    await redis.del(`public:comercio:${slug}`);
  } catch {
  }
}

// apps/api/src/modules/admin/planes.routes.ts
var planSchema = z3.object({
  nombre: z3.string().trim().min(1, "El nombre del plan es obligatorio").max(60, "M\xE1ximo 60 caracteres"),
  precioMensual: z3.coerce.number().min(1, "El precio mensual debe ser mayor a 0").max(99999999, "Precio mensual fuera de rango"),
  precioAnual: z3.coerce.number().min(1, "El precio anual debe ser mayor a 0").max(99999999, "Precio anual fuera de rango").nullable().optional(),
  descripcion: z3.string().trim().max(300, "M\xE1ximo 300 caracteres").nullable().optional(),
  limiteClientes: z3.coerce.number().int().positive("Debe ser un entero positivo").nullable().optional(),
  limiteTransacciones: z3.coerce.number().int().positive("Debe ser un entero positivo").nullable().optional(),
  limiteUsuarios: z3.coerce.number().int().positive("Debe ser un entero positivo").nullable().optional(),
  funcionalidades: z3.array(z3.string().trim().min(1).max(120)).max(20).optional(),
  estado: z3.enum(["activo", "inactivo"]).default("activo")
});
var planParamsSchema = z3.object({
  id: z3.string().uuid("ID de plan inv\xE1lido")
});
async function adminPlanesRoutes(app) {
  app.get("/planes", async (_request, reply) => {
    const listaPlanes = await db.select().from(planes).orderBy(planes.precio_mensual);
    const conteos = await db.select({
      planId: comercios.plan_id,
      total: count2(comercios.id)
    }).from(comercios).groupBy(comercios.plan_id);
    const conteoMap = /* @__PURE__ */ new Map();
    for (const row of conteos) {
      if (row.planId) {
        conteoMap.set(row.planId, Number(row.total));
      }
    }
    return reply.send({
      planes: listaPlanes.map((p) => ({
        id: p.id,
        nombre: p.nombre,
        precioMensual: p.precio_mensual,
        precioAnual: p.precio_anual,
        descripcion: p.descripcion,
        limiteClientes: p.limite_clientes,
        limiteTransacciones: p.limite_transacciones,
        limiteUsuarios: p.limite_usuarios,
        funcionalidades: p.funcionalidades,
        estado: p.estado,
        comerciosAsignados: conteoMap.get(p.id) ?? 0,
        createdAt: p.created_at.toISOString()
      }))
    });
  });
  app.post("/planes", async (request, reply) => {
    const body = planSchema.parse(request.body);
    const authUser = request.authUser;
    const [existente] = await db.select({ id: planes.id }).from(planes).where(eq5(planes.nombre, body.nombre)).limit(1);
    if (existente) {
      throw new AppError(409, "Ya existe un plan con ese nombre.");
    }
    const [nuevo] = await db.insert(planes).values({
      nombre: body.nombre,
      precio_mensual: body.precioMensual.toFixed(2),
      precio_anual: body.precioAnual != null ? body.precioAnual.toFixed(2) : null,
      descripcion: body.descripcion ?? null,
      limite_clientes: body.limiteClientes ?? null,
      limite_transacciones: body.limiteTransacciones ?? null,
      limite_usuarios: body.limiteUsuarios ?? null,
      funcionalidades: body.funcionalidades ?? [],
      estado: body.estado
    }).returning();
    if (!nuevo) {
      throw new AppError(500, "No se pudo crear el plan.");
    }
    await registrarAuditoria({
      usuarioId: authUser?.sub ?? null,
      operacion: "CREATE",
      entidad: "planes",
      registroId: nuevo.id,
      datosNuevos: { nombre: nuevo.nombre, precioMensual: nuevo.precio_mensual }
    });
    return reply.status(201).send({
      plan: {
        id: nuevo.id,
        nombre: nuevo.nombre,
        precioMensual: nuevo.precio_mensual,
        precioAnual: nuevo.precio_anual,
        descripcion: nuevo.descripcion,
        limiteClientes: nuevo.limite_clientes,
        limiteTransacciones: nuevo.limite_transacciones,
        limiteUsuarios: nuevo.limite_usuarios,
        funcionalidades: nuevo.funcionalidades,
        estado: nuevo.estado,
        comerciosAsignados: 0,
        createdAt: nuevo.created_at.toISOString()
      }
    });
  });
  app.put("/planes/:id", async (request, reply) => {
    const { id } = planParamsSchema.parse(request.params);
    const body = planSchema.parse(request.body);
    const authUser = request.authUser;
    const [actual] = await db.select().from(planes).where(eq5(planes.id, id)).limit(1);
    if (!actual) {
      throw new AppError(404, "Plan no encontrado.");
    }
    const [duplicado] = await db.select({ id: planes.id }).from(planes).where(eq5(planes.nombre, body.nombre)).limit(1);
    if (duplicado && duplicado.id !== id) {
      throw new AppError(409, "Ya existe un plan con ese nombre.");
    }
    const [actualizado] = await db.update(planes).set({
      nombre: body.nombre,
      precio_mensual: body.precioMensual.toFixed(2),
      precio_anual: body.precioAnual != null ? body.precioAnual.toFixed(2) : null,
      descripcion: body.descripcion ?? null,
      limite_clientes: body.limiteClientes ?? null,
      limite_transacciones: body.limiteTransacciones ?? null,
      limite_usuarios: body.limiteUsuarios ?? null,
      funcionalidades: body.funcionalidades ?? [],
      estado: body.estado,
      updated_at: /* @__PURE__ */ new Date()
    }).where(eq5(planes.id, id)).returning();
    await registrarAuditoria({
      usuarioId: authUser?.sub ?? null,
      operacion: "UPDATE",
      entidad: "planes",
      registroId: id,
      datosAnteriores: { nombre: actual.nombre, precioMensual: actual.precio_mensual },
      datosNuevos: { nombre: body.nombre, precioMensual: body.precioMensual }
    });
    await invalidateAdminDashboardCache();
    return reply.send({ plan: actualizado });
  });
  app.delete("/planes/:id", async (request, reply) => {
    const { id } = planParamsSchema.parse(request.params);
    const authUser = request.authUser;
    const [actual] = await db.select().from(planes).where(eq5(planes.id, id)).limit(1);
    if (!actual) {
      throw new AppError(404, "Plan no encontrado.");
    }
    const asignados = await db.select({ id: comercios.id, nombre: comercios.nombre }).from(comercios).where(eq5(comercios.plan_id, id));
    const activos = await db.select({ id: comercios.id, nombre: comercios.nombre }).from(comercios).where(inArray(comercios.estado, ["PRUEBA_ACTIVA", "CLIENTE_ACTIVO", "PAGO_PENDIENTE"]));
    const activosDelPlan = asignados.filter((c) => activos.some((a) => a.id === c.id));
    if (activosDelPlan.length > 0) {
      const nombres = activosDelPlan.map((c) => c.nombre).join(", ");
      throw new AppError(
        409,
        `No se puede eliminar el plan porque tiene ${activosDelPlan.length} comercios asignados: ${nombres}`
      );
    }
    if (asignados.length > 0) {
      await db.update(comercios).set({ plan_id: null }).where(eq5(comercios.plan_id, id));
    }
    await db.delete(planes).where(eq5(planes.id, id));
    await registrarAuditoria({
      usuarioId: authUser?.sub ?? null,
      operacion: "DELETE",
      entidad: "planes",
      registroId: id,
      datosAnteriores: { nombre: actual.nombre }
    });
    return reply.send({ ok: true });
  });
  void ne;
}

// apps/api/src/modules/admin/comercios.routes.ts
import { count as count3, desc as desc2, eq as eq6, ilike, or } from "drizzle-orm";
import { z as z4 } from "zod";

// apps/api/src/lib/dates.ts
function todayUtcDateString(baseDate = /* @__PURE__ */ new Date()) {
  return baseDate.toISOString().slice(0, 10);
}
function addDaysUtc(dateInput, days) {
  const date4 = typeof dateInput === "string" ? /* @__PURE__ */ new Date(`${dateInput}T00:00:00.000Z`) : new Date(dateInput);
  date4.setUTCDate(date4.getUTCDate() + days);
  return date4.toISOString().slice(0, 10);
}
function diffDaysUtc(startDateStr, endDateStr) {
  const start = Date.parse(`${startDateStr}T00:00:00.000Z`);
  const end = Date.parse(`${endDateStr}T00:00:00.000Z`);
  return Math.round((end - start) / 864e5);
}
function slugify(text6) {
  return text6.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}

// apps/api/src/modules/admin/comercios.routes.ts
var createComercioSchema = z4.object({
  nombre: z4.string().trim().min(2, "El nombre del negocio es obligatorio").max(100),
  nombreResponsable: z4.string().trim().min(2, "El nombre del responsable es obligatorio").max(100),
  telefono: z4.string().trim().regex(/^\d{7,15}$/, "El tel\xE9fono debe tener entre 7 y 15 d\xEDgitos num\xE9ricos"),
  email: z4.string().trim().email("Correo electr\xF3nico inv\xE1lido").max(255),
  planId: z4.string().uuid("Plan inv\xE1lido").nullable().optional(),
  username: z4.string().trim().regex(
    /^[a-zA-Z0-9_.\- ]{2,50}$/,
    "Usuario inv\xE1lido (2\u201350 caracteres: letras, n\xFAmeros, espacios o _ . -)"
  ).optional(),
  password: z4.string().min(10, "La contrase\xF1a debe tener al menos 10 caracteres").max(100).optional(),
  activarPruebaAhora: z4.boolean().default(true),
  diasPrueba: z4.coerce.number().int().min(1).max(PRUEBA_GRATUITA_MAX_DIAS).optional(),
  fechaVencimientoPrueba: z4.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()
});
var updateComercioSchema = z4.object({
  nombre: z4.string().trim().min(2).max(100),
  nombreResponsable: z4.string().trim().min(2).max(100),
  telefono: z4.string().trim().regex(/^\d{7,15}$/, "Tel\xE9fono debe tener entre 7 y 15 d\xEDgitos"),
  email: z4.string().trim().email("Correo electr\xF3nico inv\xE1lido").max(255),
  planId: z4.string().uuid("Plan inv\xE1lido").nullable().optional()
});
var cambiarEstadoSchema = z4.object({
  estado: z4.enum([
    "PRUEBA_ACTIVA",
    "PRUEBA_VENCIDA",
    "CLIENTE_ACTIVO",
    "PAGO_PENDIENTE",
    "SUSCRIPCION_VENCIDA",
    "SUSPENDIDO"
  ]),
  motivo: z4.string().trim().max(300).optional()
});
var createUsuarioComercioSchema = z4.object({
  nombre: z4.string().trim().min(2, "Nombre obligatorio").max(120),
  username: z4.string().trim().regex(
    /^[a-zA-Z0-9_.\- ]{2,50}$/,
    "Usuario inv\xE1lido (2\u201350 caracteres: letras, n\xFAmeros, espacios o _ . -)"
  ),
  password: z4.string().min(8, "La contrase\xF1a debe tener al menos 8 caracteres").max(100).optional(),
  rol: z4.enum(["admin_comercio", "empleado"]).default("empleado")
});
var resetPasswordSchema = z4.object({
  password: z4.string().min(8, "M\xEDnimo 8 caracteres").max(100).optional()
});
var estadoUsuarioSchema = z4.object({
  estado: z4.enum(["activo", "inactivo"])
});
var idParamSchema = z4.object({ id: z4.string().uuid("ID inv\xE1lido") });
var usuarioParamSchema = z4.object({
  id: z4.string().uuid("ID de comercio inv\xE1lido"),
  usuarioId: z4.string().uuid("ID de usuario inv\xE1lido")
});
async function generarSlugUnico(nombre) {
  const base = slugify(nombre) || "comercio";
  let candidate = base;
  let suffix = 1;
  while (true) {
    const [existing] = await db.select({ id: comercios.id }).from(comercios).where(eq6(comercios.slug, candidate)).limit(1);
    if (!existing) return candidate;
    suffix++;
    candidate = `${base}-${suffix}`;
  }
}
async function generarUsernameUnico(nombre) {
  const base = slugify(nombre).replace(/-/g, "").slice(0, 18) || "comercio";
  let candidate = base;
  let suffix = 1;
  while (true) {
    const [existingComercio] = await db.select({ id: comercios.id }).from(comercios).where(eq6(comercios.username, candidate)).limit(1);
    const [existingUser] = await db.select({ id: usuarios_comercio.id }).from(usuarios_comercio).where(eq6(usuarios_comercio.username, candidate)).limit(1);
    if (!existingComercio && !existingUser) return candidate;
    suffix++;
    candidate = `${base}${suffix}`;
  }
}
async function adminComerciosRoutes(app) {
  app.get("/comercios", async (request, reply) => {
    const query = request.query;
    const allComercios = await db.select({
      id: comercios.id,
      nombre: comercios.nombre,
      nombreResponsable: comercios.nombre_responsable,
      telefono: comercios.telefono,
      email: comercios.email,
      slug: comercios.slug,
      username: comercios.username,
      estado: comercios.estado,
      planId: comercios.plan_id,
      planNombre: planes.nombre,
      fechaInicioPrueba: comercios.fecha_inicio_prueba,
      fechaVencimiento: comercios.fecha_vencimiento,
      createdAt: comercios.created_at,
      updatedAt: comercios.updated_at
    }).from(comercios).leftJoin(planes, eq6(comercios.plan_id, planes.id)).orderBy(desc2(comercios.created_at));
    const clientesPorComercio = await db.select({ comercioId: clientes.comercio_id, total: count3(clientes.id) }).from(clientes).groupBy(clientes.comercio_id);
    const clientesMap = new Map(clientesPorComercio.map((r) => [r.comercioId, Number(r.total)]));
    let filtrados = allComercios;
    if (query.estado && query.estado !== "TODOS") {
      filtrados = filtrados.filter((c) => c.estado === query.estado);
    }
    if (query.q && query.q.trim()) {
      const term = query.q.trim().toLowerCase();
      filtrados = filtrados.filter(
        (c) => c.nombre.toLowerCase().includes(term) || c.nombreResponsable.toLowerCase().includes(term) || c.email.toLowerCase().includes(term) || c.telefono.includes(term)
      );
    }
    return reply.send({
      comercios: filtrados.map((c) => ({
        ...c,
        totalClientes: clientesMap.get(c.id) ?? 0,
        createdAt: c.createdAt.toISOString(),
        updatedAt: c.updatedAt.toISOString()
      }))
    });
  });
  app.post("/comercios", async (request, reply) => {
    const body = createComercioSchema.parse(request.body);
    const authUser = request.authUser;
    const [dupEmail] = await db.select({ id: comercios.id }).from(comercios).where(eq6(comercios.email, body.email.toLowerCase())).limit(1);
    if (dupEmail) {
      throw new AppError(409, "Ya existe un comercio registrado con ese correo electr\xF3nico.");
    }
    if (body.planId) {
      const [planRow] = await db.select({ id: planes.id }).from(planes).where(eq6(planes.id, body.planId)).limit(1);
      if (!planRow) {
        throw new AppError(404, "El plan seleccionado no existe.");
      }
    }
    const usernameFinal = body.username ? body.username.toLowerCase() : await generarUsernameUnico(body.nombre);
    const [dupUser] = await db.select({ id: usuarios_comercio.id }).from(usuarios_comercio).where(eq6(usuarios_comercio.username, usernameFinal)).limit(1);
    if (dupUser) {
      throw new AppError(409, "El nombre de usuario ya est\xE1 en uso.");
    }
    const passwordPlano = body.password ?? generateSecurePassword(12);
    const passwordHash = await hashPassword(passwordPlano);
    const slug = await generarSlugUnico(body.nombre);
    const today = todayUtcDateString();
    let fechaVencimiento = null;
    if (body.activarPruebaAhora) {
      if (body.fechaVencimientoPrueba) {
        const diff = diffDaysUtc(today, body.fechaVencimientoPrueba);
        if (diff < 1 || diff > PRUEBA_GRATUITA_MAX_DIAS) {
          throw new AppError(
            422,
            `La fecha de vencimiento debe estar entre 1 y ${PRUEBA_GRATUITA_MAX_DIAS} d\xEDas desde hoy.`
          );
        }
        fechaVencimiento = body.fechaVencimientoPrueba;
      } else {
        fechaVencimiento = addDaysUtc(today, body.diasPrueba ?? 15);
      }
    }
    const nuevoComercio = await db.transaction(async (tx) => {
      const [comercio] = await tx.insert(comercios).values({
        nombre: body.nombre,
        nombre_responsable: body.nombreResponsable,
        telefono: body.telefono,
        email: body.email.toLowerCase(),
        slug,
        username: usernameFinal,
        password_hash: passwordHash,
        estado: "PRUEBA_ACTIVA",
        plan_id: body.planId ?? null,
        fecha_inicio_prueba: body.activarPruebaAhora ? today : null,
        fecha_vencimiento: fechaVencimiento
      }).returning();
      if (!comercio) {
        throw new AppError(500, "No se pudo crear el comercio.");
      }
      await tx.insert(usuarios_comercio).values({
        comercio_id: comercio.id,
        nombre: body.nombreResponsable,
        username: usernameFinal,
        password_hash: passwordHash,
        rol: "admin_comercio",
        estado: "activo"
      });
      await tx.insert(programas_fidelizacion).values({
        comercio_id: comercio.id,
        nombre: `Club ${body.nombre}`.slice(0, 60),
        sellos_necesarios: 10,
        descripcion_recompensa: "Recompensa especial al completar tu tarjeta",
        color_primario: "#6366f1",
        color_secundario: "#0f172a",
        estado: "activo"
      });
      if (body.activarPruebaAhora && fechaVencimiento) {
        await tx.insert(suscripciones).values({
          comercio_id: comercio.id,
          plan_id: body.planId ?? null,
          tipo: "PRUEBA",
          periodo_facturacion: "PRUEBA",
          importe: "0.00",
          metodo_pago: null,
          fecha_inicio: today,
          fecha_vencimiento: fechaVencimiento,
          estado: "activa"
        });
      }
      await tx.insert(estado_historial).values({
        comercio_id: comercio.id,
        estado_anterior: null,
        estado_nuevo: "PRUEBA_ACTIVA",
        motivo: body.activarPruebaAhora ? `Alta de comercio con prueba hasta ${fechaVencimiento}` : "Alta inicial de comercio",
        usuario_id: authUser?.sub ?? null
      });
      await registrarAuditoria(
        {
          usuarioId: authUser?.sub ?? null,
          comercioId: comercio.id,
          operacion: "CREATE",
          entidad: "comercios",
          registroId: comercio.id,
          datosNuevos: { nombre: comercio.nombre, email: comercio.email, estado: comercio.estado }
        },
        tx
      );
      return comercio;
    });
    await invalidateAdminDashboardCache();
    return reply.status(201).send({
      comercio: {
        id: nuevoComercio.id,
        nombre: nuevoComercio.nombre,
        nombreResponsable: nuevoComercio.nombre_responsable,
        telefono: nuevoComercio.telefono,
        email: nuevoComercio.email,
        slug: nuevoComercio.slug,
        username: nuevoComercio.username,
        estado: nuevoComercio.estado,
        planId: nuevoComercio.plan_id,
        fechaInicioPrueba: nuevoComercio.fecha_inicio_prueba,
        fechaVencimiento: nuevoComercio.fecha_vencimiento,
        createdAt: nuevoComercio.created_at.toISOString(),
        updatedAt: nuevoComercio.updated_at.toISOString()
      },
      credenciales: {
        username: usernameFinal,
        password: passwordPlano
      }
    });
  });
  app.get("/comercios/:id", async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    const [comercio] = await db.select({
      id: comercios.id,
      nombre: comercios.nombre,
      nombreResponsable: comercios.nombre_responsable,
      telefono: comercios.telefono,
      email: comercios.email,
      slug: comercios.slug,
      username: comercios.username,
      estado: comercios.estado,
      planId: comercios.plan_id,
      planNombre: planes.nombre,
      fechaInicioPrueba: comercios.fecha_inicio_prueba,
      fechaVencimiento: comercios.fecha_vencimiento,
      createdAt: comercios.created_at,
      updatedAt: comercios.updated_at
    }).from(comercios).leftJoin(planes, eq6(comercios.plan_id, planes.id)).where(eq6(comercios.id, id)).limit(1);
    if (!comercio) {
      throw new AppError(404, "Comercio no encontrado.");
    }
    const [usuarios, historialEstados, listaSuscripciones, listaPagos, listaSolicitudes, programa] = await Promise.all([
      db.select({
        id: usuarios_comercio.id,
        nombre: usuarios_comercio.nombre,
        username: usuarios_comercio.username,
        rol: usuarios_comercio.rol,
        estado: usuarios_comercio.estado,
        createdAt: usuarios_comercio.created_at
      }).from(usuarios_comercio).where(eq6(usuarios_comercio.comercio_id, id)).orderBy(desc2(usuarios_comercio.created_at)),
      db.select().from(estado_historial).where(eq6(estado_historial.comercio_id, id)).orderBy(desc2(estado_historial.cambiado_en)),
      db.select({
        id: suscripciones.id,
        planId: suscripciones.plan_id,
        planNombre: planes.nombre,
        tipo: suscripciones.tipo,
        periodoFacturacion: suscripciones.periodo_facturacion,
        importe: suscripciones.importe,
        metodoPago: suscripciones.metodo_pago,
        fechaInicio: suscripciones.fecha_inicio,
        fechaVencimiento: suscripciones.fecha_vencimiento,
        estado: suscripciones.estado,
        createdAt: suscripciones.created_at
      }).from(suscripciones).leftJoin(planes, eq6(suscripciones.plan_id, planes.id)).where(eq6(suscripciones.comercio_id, id)).orderBy(desc2(suscripciones.created_at)),
      db.select({
        id: pagos.id,
        planId: pagos.plan_id,
        planNombre: planes.nombre,
        suscripcionId: pagos.suscripcion_id,
        importe: pagos.importe,
        fechaPago: pagos.fecha_pago,
        fechaVencimientoResultante: pagos.fecha_vencimiento_resultante,
        metodoPago: pagos.metodo_pago,
        observaciones: pagos.observaciones,
        estado: pagos.estado,
        createdAt: pagos.created_at
      }).from(pagos).leftJoin(planes, eq6(pagos.plan_id, planes.id)).where(eq6(pagos.comercio_id, id)).orderBy(desc2(pagos.fecha_pago), desc2(pagos.created_at)),
      db.select({
        id: solicitudes_plan.id,
        planId: solicitudes_plan.plan_id,
        planNombre: planes.nombre,
        periodoSolicitado: solicitudes_plan.periodo_solicitado,
        mensaje: solicitudes_plan.mensaje,
        estado: solicitudes_plan.estado,
        createdAt: solicitudes_plan.created_at,
        atendidaEn: solicitudes_plan.atendida_en
      }).from(solicitudes_plan).leftJoin(planes, eq6(solicitudes_plan.plan_id, planes.id)).where(eq6(solicitudes_plan.comercio_id, id)).orderBy(desc2(solicitudes_plan.created_at)),
      db.select().from(programas_fidelizacion).where(eq6(programas_fidelizacion.comercio_id, id)).limit(1)
    ]);
    const [[cliCount], [selloCount], [canjeCount]] = await Promise.all([
      db.select({ total: count3(clientes.id) }).from(clientes).where(eq6(clientes.comercio_id, id)),
      db.select({ total: count3(sellos.id) }).from(sellos).where(eq6(sellos.comercio_id, id)),
      db.select({ total: count3(canjes.id) }).from(canjes).where(eq6(canjes.comercio_id, id))
    ]);
    return reply.send({
      comercio: {
        ...comercio,
        createdAt: comercio.createdAt.toISOString(),
        updatedAt: comercio.updatedAt.toISOString()
      },
      actividad: {
        totalClientes: Number(cliCount?.total ?? 0),
        totalSellos: Number(selloCount?.total ?? 0),
        totalCanjes: Number(canjeCount?.total ?? 0)
      },
      programa: programa[0] ?? null,
      usuarios: usuarios.map((u) => ({ ...u, createdAt: u.createdAt.toISOString() })),
      estadoHistorial: historialEstados.map((h) => ({
        id: h.id,
        estadoAnterior: h.estado_anterior,
        estadoNuevo: h.estado_nuevo,
        motivo: h.motivo,
        usuarioId: h.usuario_id,
        cambiadoEn: h.cambiado_en.toISOString()
      })),
      suscripciones: listaSuscripciones.map((s) => ({
        ...s,
        createdAt: s.createdAt.toISOString()
      })),
      pagos: listaPagos.map((p) => ({
        ...p,
        createdAt: p.createdAt.toISOString()
      })),
      solicitudesPlan: listaSolicitudes.map((s) => ({
        ...s,
        createdAt: s.createdAt.toISOString(),
        atendidaEn: s.atendidaEn ? s.atendidaEn.toISOString() : null
      }))
    });
  });
  app.put("/comercios/:id", async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    const body = updateComercioSchema.parse(request.body);
    const authUser = request.authUser;
    const [actual] = await db.select().from(comercios).where(eq6(comercios.id, id)).limit(1);
    if (!actual) {
      throw new AppError(404, "Comercio no encontrado.");
    }
    const emailNorm = body.email.toLowerCase();
    const [dupEmail] = await db.select({ id: comercios.id }).from(comercios).where(eq6(comercios.email, emailNorm)).limit(1);
    if (dupEmail && dupEmail.id !== id) {
      throw new AppError(409, "Ya existe un comercio registrado con ese correo electr\xF3nico.");
    }
    const [actualizado] = await db.update(comercios).set({
      nombre: body.nombre,
      nombre_responsable: body.nombreResponsable,
      telefono: body.telefono,
      email: emailNorm,
      plan_id: body.planId !== void 0 ? body.planId : actual.plan_id,
      updated_at: /* @__PURE__ */ new Date()
    }).where(eq6(comercios.id, id)).returning();
    await registrarAuditoria({
      usuarioId: authUser?.sub ?? null,
      comercioId: id,
      operacion: "UPDATE",
      entidad: "comercios",
      registroId: id,
      datosAnteriores: { nombre: actual.nombre, email: actual.email },
      datosNuevos: { nombre: body.nombre, email: emailNorm }
    });
    await invalidatePublicComercioCache(actual.slug);
    await invalidateAdminDashboardCache();
    return reply.send({ comercio: actualizado });
  });
  app.put("/comercios/:id/estado", async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    const body = cambiarEstadoSchema.parse(request.body);
    const authUser = request.authUser;
    const [actual] = await db.select().from(comercios).where(eq6(comercios.id, id)).limit(1);
    if (!actual) {
      throw new AppError(404, "Comercio no encontrado.");
    }
    const estadoActual = actual.estado;
    const estadoNuevo = body.estado;
    if (!esTransicionValida(estadoActual, estadoNuevo)) {
      throw new AppError(
        422,
        `Transici\xF3n de estado no permitida: de ${estadoActual} a ${estadoNuevo}.`
      );
    }
    await db.transaction(async (tx) => {
      await tx.update(comercios).set({ estado: estadoNuevo, updated_at: /* @__PURE__ */ new Date() }).where(eq6(comercios.id, id));
      await tx.insert(estado_historial).values({
        comercio_id: id,
        estado_anterior: estadoActual,
        estado_nuevo: estadoNuevo,
        motivo: body.motivo ?? null,
        usuario_id: authUser?.sub ?? null
      });
      await registrarAuditoria(
        {
          usuarioId: authUser?.sub ?? null,
          comercioId: id,
          operacion: "UPDATE_STATE",
          entidad: "comercios",
          registroId: id,
          datosAnteriores: { estado: estadoActual },
          datosNuevos: { estado: estadoNuevo, motivo: body.motivo ?? null }
        },
        tx
      );
    });
    await invalidatePublicComercioCache(actual.slug);
    await invalidateAdminDashboardCache();
    return reply.send({ ok: true, estado: estadoNuevo });
  });
  app.post("/comercios/:id/usuarios", async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    const body = createUsuarioComercioSchema.parse(request.body);
    const authUser = request.authUser;
    const [comercio] = await db.select({ id: comercios.id }).from(comercios).where(eq6(comercios.id, id)).limit(1);
    if (!comercio) {
      throw new AppError(404, "Comercio no encontrado.");
    }
    const usernameNorm = body.username.toLowerCase();
    const [dup] = await db.select({ id: usuarios_comercio.id }).from(usuarios_comercio).where(eq6(usuarios_comercio.username, usernameNorm)).limit(1);
    if (dup) {
      throw new AppError(409, "El nombre de usuario ya est\xE1 en uso.");
    }
    const passwordPlano = body.password ?? generateSecurePassword(10);
    const passwordHash = await hashPassword(passwordPlano);
    const [usuario] = await db.insert(usuarios_comercio).values({
      comercio_id: id,
      nombre: body.nombre,
      username: usernameNorm,
      password_hash: passwordHash,
      rol: body.rol,
      estado: "activo"
    }).returning();
    if (!usuario) {
      throw new AppError(500, "No se pudo crear el usuario.");
    }
    await registrarAuditoria({
      usuarioId: authUser?.sub ?? null,
      comercioId: id,
      operacion: "CREATE",
      entidad: "usuarios_comercio",
      registroId: usuario.id,
      datosNuevos: { username: usuario.username, rol: usuario.rol }
    });
    return reply.status(201).send({
      usuario: {
        id: usuario.id,
        nombre: usuario.nombre,
        username: usuario.username,
        rol: usuario.rol,
        estado: usuario.estado,
        createdAt: usuario.created_at.toISOString()
      },
      passwordGenerada: passwordPlano
    });
  });
  app.put("/comercios/:id/usuarios/:usuarioId/password", async (request, reply) => {
    const { id, usuarioId } = usuarioParamSchema.parse(request.params);
    const body = resetPasswordSchema.parse(request.body);
    const authUser = request.authUser;
    const [user] = await db.select().from(usuarios_comercio).where(eq6(usuarios_comercio.id, usuarioId)).limit(1);
    if (!user || user.comercio_id !== id) {
      throw new AppError(404, "Usuario no encontrado en este comercio.");
    }
    const passwordPlano = body.password ?? generateSecurePassword(10);
    const passwordHash = await hashPassword(passwordPlano);
    await db.update(usuarios_comercio).set({ password_hash: passwordHash }).where(eq6(usuarios_comercio.id, usuarioId));
    await registrarAuditoria({
      usuarioId: authUser?.sub ?? null,
      comercioId: id,
      operacion: "RESET_PASSWORD",
      entidad: "usuarios_comercio",
      registroId: usuarioId
    });
    return reply.send({ ok: true, passwordGenerada: passwordPlano });
  });
  app.put("/comercios/:id/usuarios/:usuarioId/estado", async (request, reply) => {
    const { id, usuarioId } = usuarioParamSchema.parse(request.params);
    const body = estadoUsuarioSchema.parse(request.body);
    const authUser = request.authUser;
    const [user] = await db.select().from(usuarios_comercio).where(eq6(usuarios_comercio.id, usuarioId)).limit(1);
    if (!user || user.comercio_id !== id) {
      throw new AppError(404, "Usuario no encontrado en este comercio.");
    }
    await db.update(usuarios_comercio).set({ estado: body.estado }).where(eq6(usuarios_comercio.id, usuarioId));
    await registrarAuditoria({
      usuarioId: authUser?.sub ?? null,
      comercioId: id,
      operacion: "UPDATE_USER_STATE",
      entidad: "usuarios_comercio",
      registroId: usuarioId,
      datosAnteriores: { estado: user.estado },
      datosNuevos: { estado: body.estado }
    });
    return reply.send({ ok: true, estado: body.estado });
  });
  void ilike;
  void or;
}

// apps/api/src/modules/admin/suscripciones.routes.ts
import { and as and2, asc, desc as desc3, eq as eq7, gte, lt, lte } from "drizzle-orm";
import { z as z5 } from "zod";
var activarPruebaSchema = z5.object({
  comercioId: z5.string().uuid("ID de comercio inv\xE1lido"),
  dias: z5.coerce.number().int().min(1).max(PRUEBA_GRATUITA_MAX_DIAS).optional(),
  fechaVencimiento: z5.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Formato YYYY-MM-DD requerido").optional(),
  planId: z5.string().uuid().nullable().optional()
});
var extenderPruebaSchema = z5.object({
  diasAdicionales: z5.coerce.number().int().min(1).max(PRUEBA_GRATUITA_MAX_DIAS).optional(),
  fechaVencimiento: z5.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Formato YYYY-MM-DD requerido").optional()
});
var crearSuscripcionSchema = z5.object({
  comercioId: z5.string().uuid("ID de comercio inv\xE1lido"),
  planId: z5.string().uuid("ID de plan inv\xE1lido"),
  importe: z5.coerce.number().min(1, "El importe debe ser un valor num\xE9rico mayor que cero").max(99999999),
  periodoFacturacion: z5.enum(["MENSUAL", "ANUAL", "PERSONALIZADO"]).default("MENSUAL"),
  fechaInicio: z5.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha de inicio inv\xE1lida"),
  fechaVencimiento: z5.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha de vencimiento inv\xE1lida"),
  metodoPago: z5.string().trim().min(1, "M\xE9todo de pago obligatorio").max(100),
  observaciones: z5.string().trim().max(500, "M\xE1ximo 500 caracteres").optional(),
  registrarPago: z5.boolean().default(true)
});
var registrarPagoRenovacionSchema = z5.object({
  importe: z5.coerce.number().min(1, "El importe debe ser un valor num\xE9rico mayor que cero").max(99999999),
  fechaPago: z5.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha de pago inv\xE1lida"),
  fechaVencimientoResultante: z5.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha de vencimiento inv\xE1lida"),
  metodoPago: z5.string().trim().min(1, "M\xE9todo de pago obligatorio").max(100),
  observaciones: z5.string().trim().max(500, "M\xE1ximo 500 caracteres").optional()
});
var crearPagoManualSchema = z5.object({
  comercioId: z5.string().uuid("ID de comercio inv\xE1lido"),
  planId: z5.string().uuid("ID de plan inv\xE1lido"),
  suscripcionId: z5.string().uuid().nullable().optional(),
  importe: z5.coerce.number().min(1, "El importe debe ser un valor num\xE9rico mayor que cero").max(99999999),
  fechaPago: z5.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha de pago inv\xE1lida"),
  fechaVencimientoResultante: z5.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha de vencimiento inv\xE1lida"),
  metodoPago: z5.string().trim().min(1, "M\xE9todo de pago obligatorio").max(100),
  observaciones: z5.string().trim().max(500, "M\xE1ximo 500 caracteres").optional(),
  estado: z5.enum(["PAGADO", "PENDIENTE"]).default("PAGADO")
});
var crearMetodoPagoSchema = z5.object({
  codigo: z5.string().trim().min(2).max(40).toUpperCase(),
  nombre: z5.string().trim().min(2).max(80)
});
var actualizarMetodoPagoSchema = z5.object({
  nombre: z5.string().trim().min(2).max(80).optional(),
  activo: z5.boolean().optional()
});
var comercioIdParam = z5.object({ comercioId: z5.string().uuid("ID de comercio inv\xE1lido") });
var idParam = z5.object({ id: z5.string().uuid("ID inv\xE1lido") });
async function adminSuscripcionesRoutes(app) {
  app.post("/suscripciones/prueba", async (request, reply) => {
    const body = activarPruebaSchema.parse(request.body);
    const authUser = request.authUser;
    const today = todayUtcDateString();
    const [comercio] = await db.select().from(comercios).where(eq7(comercios.id, body.comercioId)).limit(1);
    if (!comercio) {
      throw new AppError(404, "Comercio no encontrado.");
    }
    const [activa] = await db.select({ id: suscripciones.id }).from(suscripciones).where(and2(eq7(suscripciones.comercio_id, comercio.id), eq7(suscripciones.estado, "activa"))).limit(1);
    if (activa && (comercio.estado === "PRUEBA_ACTIVA" || comercio.estado === "CLIENTE_ACTIVO")) {
      throw new AppError(409, "Este comercio ya tiene una prueba o suscripci\xF3n activa.");
    }
    let fechaFin;
    if (body.fechaVencimiento) {
      const diff = diffDaysUtc(today, body.fechaVencimiento);
      if (diff < 1 || diff > PRUEBA_GRATUITA_MAX_DIAS) {
        throw new AppError(
          422,
          `La fecha de vencimiento debe estar entre 1 y ${PRUEBA_GRATUITA_MAX_DIAS} d\xEDas desde hoy.`
        );
      }
      fechaFin = body.fechaVencimiento;
    } else {
      fechaFin = addDaysUtc(today, body.dias ?? 15);
    }
    await db.transaction(async (tx) => {
      await tx.update(comercios).set({
        estado: "PRUEBA_ACTIVA",
        plan_id: body.planId !== void 0 ? body.planId : comercio.plan_id,
        fecha_inicio_prueba: today,
        fecha_vencimiento: fechaFin,
        updated_at: /* @__PURE__ */ new Date()
      }).where(eq7(comercios.id, comercio.id));
      await tx.insert(suscripciones).values({
        comercio_id: comercio.id,
        plan_id: body.planId !== void 0 ? body.planId : comercio.plan_id,
        tipo: "PRUEBA",
        periodo_facturacion: "PRUEBA",
        importe: "0.00",
        metodo_pago: null,
        fecha_inicio: today,
        fecha_vencimiento: fechaFin,
        estado: "activa"
      });
      await tx.insert(estado_historial).values({
        comercio_id: comercio.id,
        estado_anterior: comercio.estado,
        estado_nuevo: "PRUEBA_ACTIVA",
        motivo: `Activaci\xF3n de prueba gratuita hasta ${fechaFin}`,
        usuario_id: authUser?.sub ?? null
      });
      await registrarAuditoria(
        {
          usuarioId: authUser?.sub ?? null,
          comercioId: comercio.id,
          operacion: "START_TRIAL",
          entidad: "suscripciones",
          registroId: comercio.id,
          datosNuevos: { fechaInicio: today, fechaVencimiento: fechaFin }
        },
        tx
      );
    });
    await invalidatePublicComercioCache(comercio.slug);
    await invalidateAdminDashboardCache();
    return reply.status(201).send({
      ok: true,
      estado: "PRUEBA_ACTIVA",
      fechaInicio: today,
      fechaVencimiento: fechaFin
    });
  });
  app.put("/suscripciones/prueba/:comercioId/extender", async (request, reply) => {
    const { comercioId } = comercioIdParam.parse(request.params);
    const body = extenderPruebaSchema.parse(request.body);
    const authUser = request.authUser;
    const today = todayUtcDateString();
    const [comercio] = await db.select().from(comercios).where(eq7(comercios.id, comercioId)).limit(1);
    if (!comercio) {
      throw new AppError(404, "Comercio no encontrado.");
    }
    if (comercio.estado !== "PRUEBA_ACTIVA" && comercio.estado !== "PRUEBA_VENCIDA") {
      throw new AppError(422, "Solo se puede extender una cuenta en estado de prueba.");
    }
    let nuevaFecha;
    if (body.fechaVencimiento) {
      if (diffDaysUtc(today, body.fechaVencimiento) < 1) {
        throw new AppError(422, "La nueva fecha de vencimiento debe ser futura.");
      }
      nuevaFecha = body.fechaVencimiento;
    } else {
      const baseDate = comercio.fecha_vencimiento && comercio.fecha_vencimiento > today ? comercio.fecha_vencimiento : today;
      nuevaFecha = addDaysUtc(baseDate, body.diasAdicionales ?? 7);
    }
    await db.transaction(async (tx) => {
      await tx.update(comercios).set({
        estado: "PRUEBA_ACTIVA",
        fecha_vencimiento: nuevaFecha,
        updated_at: /* @__PURE__ */ new Date()
      }).where(eq7(comercios.id, comercioId));
      const [ultimaPrueba] = await tx.select().from(suscripciones).where(and2(eq7(suscripciones.comercio_id, comercioId), eq7(suscripciones.tipo, "PRUEBA"))).orderBy(desc3(suscripciones.created_at)).limit(1);
      if (ultimaPrueba) {
        await tx.update(suscripciones).set({
          fecha_vencimiento: nuevaFecha,
          estado: "activa",
          updated_at: /* @__PURE__ */ new Date()
        }).where(eq7(suscripciones.id, ultimaPrueba.id));
      } else {
        await tx.insert(suscripciones).values({
          comercio_id: comercioId,
          plan_id: comercio.plan_id,
          tipo: "PRUEBA",
          periodo_facturacion: "PRUEBA",
          importe: "0.00",
          metodo_pago: null,
          fecha_inicio: comercio.fecha_inicio_prueba ?? today,
          fecha_vencimiento: nuevaFecha,
          estado: "activa"
        });
      }
      if (comercio.estado !== "PRUEBA_ACTIVA") {
        await tx.insert(estado_historial).values({
          comercio_id: comercioId,
          estado_anterior: comercio.estado,
          estado_nuevo: "PRUEBA_ACTIVA",
          motivo: `Extensi\xF3n de prueba gratuita hasta ${nuevaFecha}`,
          usuario_id: authUser?.sub ?? null
        });
      }
      await registrarAuditoria(
        {
          usuarioId: authUser?.sub ?? null,
          comercioId,
          operacion: "EXTEND_TRIAL",
          entidad: "suscripciones",
          registroId: comercioId,
          datosAnteriores: { fechaVencimiento: comercio.fecha_vencimiento },
          datosNuevos: { fechaVencimiento: nuevaFecha }
        },
        tx
      );
    });
    await invalidatePublicComercioCache(comercio.slug);
    await invalidateAdminDashboardCache();
    return reply.send({ ok: true, estado: "PRUEBA_ACTIVA", fechaVencimiento: nuevaFecha });
  });
  app.post("/suscripciones/prueba/:comercioId/finalizar", async (request, reply) => {
    const { comercioId } = comercioIdParam.parse(request.params);
    const authUser = request.authUser;
    const today = todayUtcDateString();
    const [comercio] = await db.select().from(comercios).where(eq7(comercios.id, comercioId)).limit(1);
    if (!comercio) {
      throw new AppError(404, "Comercio no encontrado.");
    }
    if (comercio.estado !== "PRUEBA_ACTIVA") {
      throw new AppError(422, "El comercio no tiene una prueba activa para finalizar.");
    }
    await db.transaction(async (tx) => {
      await tx.update(comercios).set({
        estado: "PRUEBA_VENCIDA",
        fecha_vencimiento: today,
        updated_at: /* @__PURE__ */ new Date()
      }).where(eq7(comercios.id, comercioId));
      await tx.update(suscripciones).set({ estado: "finalizada", fecha_vencimiento: today, updated_at: /* @__PURE__ */ new Date() }).where(
        and2(
          eq7(suscripciones.comercio_id, comercioId),
          eq7(suscripciones.tipo, "PRUEBA"),
          eq7(suscripciones.estado, "activa")
        )
      );
      await tx.insert(estado_historial).values({
        comercio_id: comercioId,
        estado_anterior: "PRUEBA_ACTIVA",
        estado_nuevo: "PRUEBA_VENCIDA",
        motivo: "Finalizaci\xF3n anticipada de prueba gratuita por Superadmin",
        usuario_id: authUser?.sub ?? null
      });
      await registrarAuditoria(
        {
          usuarioId: authUser?.sub ?? null,
          comercioId,
          operacion: "END_TRIAL_EARLY",
          entidad: "comercios",
          registroId: comercioId
        },
        tx
      );
    });
    await invalidatePublicComercioCache(comercio.slug);
    await invalidateAdminDashboardCache();
    return reply.send({ ok: true, estado: "PRUEBA_VENCIDA" });
  });
  app.post("/suscripciones", async (request, reply) => {
    const body = crearSuscripcionSchema.parse(request.body);
    const authUser = request.authUser;
    if (body.fechaVencimiento < body.fechaInicio) {
      throw new AppError(422, "La fecha de vencimiento debe ser posterior a la fecha de inicio.");
    }
    const [comercio] = await db.select().from(comercios).where(eq7(comercios.id, body.comercioId)).limit(1);
    if (!comercio) {
      throw new AppError(404, "Comercio no encontrado.");
    }
    const [plan] = await db.select().from(planes).where(eq7(planes.id, body.planId)).limit(1);
    if (!plan) {
      throw new AppError(404, "Plan no encontrado.");
    }
    const resultado = await db.transaction(async (tx) => {
      await tx.update(suscripciones).set({ estado: "convertida", updated_at: /* @__PURE__ */ new Date() }).where(
        and2(eq7(suscripciones.comercio_id, body.comercioId), eq7(suscripciones.estado, "activa"))
      );
      const [nuevaSub] = await tx.insert(suscripciones).values({
        comercio_id: body.comercioId,
        plan_id: body.planId,
        tipo: "SUSCRIPCION",
        periodo_facturacion: body.periodoFacturacion,
        importe: body.importe.toFixed(2),
        metodo_pago: body.metodoPago,
        fecha_inicio: body.fechaInicio,
        fecha_vencimiento: body.fechaVencimiento,
        estado: "activa"
      }).returning();
      if (!nuevaSub) {
        throw new AppError(500, "No se pudo registrar la suscripci\xF3n.");
      }
      if (body.registrarPago) {
        await tx.insert(pagos).values({
          comercio_id: body.comercioId,
          plan_id: body.planId,
          suscripcion_id: nuevaSub.id,
          importe: body.importe.toFixed(2),
          fecha_pago: body.fechaInicio,
          fecha_vencimiento_resultante: body.fechaVencimiento,
          metodo_pago: body.metodoPago,
          observaciones: body.observaciones ?? "Activaci\xF3n de suscripci\xF3n",
          estado: "PAGADO"
        });
      }
      await tx.update(comercios).set({
        estado: "CLIENTE_ACTIVO",
        plan_id: body.planId,
        fecha_vencimiento: body.fechaVencimiento,
        updated_at: /* @__PURE__ */ new Date()
      }).where(eq7(comercios.id, body.comercioId));
      await tx.update(solicitudes_plan).set({ estado: "ATENDIDA", atendida_en: /* @__PURE__ */ new Date() }).where(
        and2(
          eq7(solicitudes_plan.comercio_id, body.comercioId),
          eq7(solicitudes_plan.estado, "PENDIENTE")
        )
      );
      await tx.insert(estado_historial).values({
        comercio_id: body.comercioId,
        estado_anterior: comercio.estado,
        estado_nuevo: "CLIENTE_ACTIVO",
        motivo: `Conversi\xF3n/activaci\xF3n de suscripci\xF3n (${plan.nombre})`,
        usuario_id: authUser?.sub ?? null
      });
      await registrarAuditoria(
        {
          usuarioId: authUser?.sub ?? null,
          comercioId: body.comercioId,
          operacion: "CREATE",
          entidad: "suscripciones",
          registroId: nuevaSub.id,
          datosNuevos: {
            planId: body.planId,
            importe: body.importe,
            fechaVencimiento: body.fechaVencimiento
          }
        },
        tx
      );
      return nuevaSub;
    });
    await invalidatePublicComercioCache(comercio.slug);
    await invalidateAdminDashboardCache();
    return reply.status(201).send({ suscripcion: resultado, estadoComercio: "CLIENTE_ACTIVO" });
  });
  app.post("/suscripciones/:id/pagos", async (request, reply) => {
    const { id } = idParam.parse(request.params);
    const body = registrarPagoRenovacionSchema.parse(request.body);
    const authUser = request.authUser;
    const [sub] = await db.select().from(suscripciones).where(eq7(suscripciones.id, id)).limit(1);
    if (!sub) {
      throw new AppError(404, "Suscripci\xF3n no encontrada.");
    }
    if (!sub.plan_id) {
      throw new AppError(422, "La suscripci\xF3n no tiene un plan asignado.");
    }
    const [comercio] = await db.select().from(comercios).where(eq7(comercios.id, sub.comercio_id)).limit(1);
    if (!comercio) {
      throw new AppError(404, "Comercio no encontrado.");
    }
    const planId = sub.plan_id;
    const pagoCreado = await db.transaction(async (tx) => {
      const [pago] = await tx.insert(pagos).values({
        comercio_id: sub.comercio_id,
        plan_id: planId,
        suscripcion_id: sub.id,
        importe: body.importe.toFixed(2),
        fecha_pago: body.fechaPago,
        fecha_vencimiento_resultante: body.fechaVencimientoResultante,
        metodo_pago: body.metodoPago,
        observaciones: body.observaciones ?? null,
        estado: "PAGADO"
      }).returning();
      await tx.update(suscripciones).set({
        fecha_vencimiento: body.fechaVencimientoResultante,
        estado: "activa",
        updated_at: /* @__PURE__ */ new Date()
      }).where(eq7(suscripciones.id, sub.id));
      const estadoActual = comercio.estado;
      const debeActivar = estadoActual === "PAGO_PENDIENTE" || estadoActual === "SUSCRIPCION_VENCIDA" || estadoActual === "PRUEBA_VENCIDA" || estadoActual === "PRUEBA_ACTIVA";
      await tx.update(comercios).set({
        fecha_vencimiento: body.fechaVencimientoResultante,
        estado: debeActivar ? "CLIENTE_ACTIVO" : estadoActual,
        updated_at: /* @__PURE__ */ new Date()
      }).where(eq7(comercios.id, comercio.id));
      if (debeActivar) {
        await tx.insert(estado_historial).values({
          comercio_id: comercio.id,
          estado_anterior: estadoActual,
          estado_nuevo: "CLIENTE_ACTIVO",
          motivo: "Renovaci\xF3n de suscripci\xF3n por pago registrado",
          usuario_id: authUser?.sub ?? null
        });
      }
      await registrarAuditoria(
        {
          usuarioId: authUser?.sub ?? null,
          comercioId: comercio.id,
          operacion: "CREATE",
          entidad: "pagos",
          registroId: pago?.id ?? null,
          datosNuevos: {
            importe: body.importe,
            fechaVencimientoResultante: body.fechaVencimientoResultante
          }
        },
        tx
      );
      return pago;
    });
    await invalidatePublicComercioCache(comercio.slug);
    await invalidateAdminDashboardCache();
    return reply.status(201).send({ pago: pagoCreado });
  });
  app.get("/pagos", async (_request, reply) => {
    const today = todayUtcDateString();
    const en7Dias = addDaysUtc(today, 7);
    const [pagados, pendientes, proximosVencer, vencidos] = await Promise.all([
      db.select({
        id: pagos.id,
        comercioId: pagos.comercio_id,
        comercioNombre: comercios.nombre,
        planId: pagos.plan_id,
        planNombre: planes.nombre,
        suscripcionId: pagos.suscripcion_id,
        importe: pagos.importe,
        fechaPago: pagos.fecha_pago,
        fechaVencimientoResultante: pagos.fecha_vencimiento_resultante,
        metodoPago: pagos.metodo_pago,
        observaciones: pagos.observaciones,
        estado: pagos.estado,
        createdAt: pagos.created_at
      }).from(pagos).innerJoin(comercios, eq7(pagos.comercio_id, comercios.id)).innerJoin(planes, eq7(pagos.plan_id, planes.id)).where(eq7(pagos.estado, "PAGADO")).orderBy(desc3(pagos.fecha_pago), desc3(pagos.created_at)),
      db.select({
        id: pagos.id,
        comercioId: pagos.comercio_id,
        comercioNombre: comercios.nombre,
        planId: pagos.plan_id,
        planNombre: planes.nombre,
        suscripcionId: pagos.suscripcion_id,
        importe: pagos.importe,
        fechaPago: pagos.fecha_pago,
        fechaVencimientoResultante: pagos.fecha_vencimiento_resultante,
        metodoPago: pagos.metodo_pago,
        observaciones: pagos.observaciones,
        estado: pagos.estado,
        createdAt: pagos.created_at
      }).from(pagos).innerJoin(comercios, eq7(pagos.comercio_id, comercios.id)).innerJoin(planes, eq7(pagos.plan_id, planes.id)).where(eq7(pagos.estado, "PENDIENTE")).orderBy(asc(pagos.fecha_vencimiento_resultante)),
      db.select({
        id: suscripciones.id,
        comercioId: comercios.id,
        comercioNombre: comercios.nombre,
        comercioEstado: comercios.estado,
        planNombre: planes.nombre,
        tipo: suscripciones.tipo,
        importe: suscripciones.importe,
        fechaVencimiento: suscripciones.fecha_vencimiento,
        estado: suscripciones.estado
      }).from(suscripciones).innerJoin(comercios, eq7(suscripciones.comercio_id, comercios.id)).leftJoin(planes, eq7(suscripciones.plan_id, planes.id)).where(
        and2(
          eq7(suscripciones.estado, "activa"),
          gte(suscripciones.fecha_vencimiento, today),
          lte(suscripciones.fecha_vencimiento, en7Dias)
        )
      ).orderBy(asc(suscripciones.fecha_vencimiento)),
      db.select({
        id: suscripciones.id,
        comercioId: comercios.id,
        comercioNombre: comercios.nombre,
        comercioEstado: comercios.estado,
        planNombre: planes.nombre,
        tipo: suscripciones.tipo,
        importe: suscripciones.importe,
        fechaVencimiento: suscripciones.fecha_vencimiento,
        estado: suscripciones.estado
      }).from(suscripciones).innerJoin(comercios, eq7(suscripciones.comercio_id, comercios.id)).leftJoin(planes, eq7(suscripciones.plan_id, planes.id)).where(lt(suscripciones.fecha_vencimiento, today)).orderBy(desc3(suscripciones.fecha_vencimiento))
    ]);
    return reply.send({
      pagados: pagados.map((p) => ({ ...p, createdAt: p.createdAt.toISOString() })),
      pendientes: pendientes.map((p) => ({ ...p, createdAt: p.createdAt.toISOString() })),
      proximosVencer,
      vencidos: vencidos.filter(
        (v) => v.estado === "vencida" || v.comercioEstado === "SUSCRIPCION_VENCIDA" || v.comercioEstado === "PRUEBA_VENCIDA" || v.estado === "activa"
      )
    });
  });
  app.post("/pagos", async (request, reply) => {
    const body = crearPagoManualSchema.parse(request.body);
    const authUser = request.authUser;
    const [comercio] = await db.select().from(comercios).where(eq7(comercios.id, body.comercioId)).limit(1);
    if (!comercio) throw new AppError(404, "Comercio no encontrado.");
    const [plan] = await db.select().from(planes).where(eq7(planes.id, body.planId)).limit(1);
    if (!plan) throw new AppError(404, "Plan no encontrado.");
    const pagoCreado = await db.transaction(async (tx) => {
      let suscripcionId = body.suscripcionId ?? null;
      if (!suscripcionId) {
        const [subExistente] = await tx.select().from(suscripciones).where(
          and2(
            eq7(suscripciones.comercio_id, body.comercioId),
            eq7(suscripciones.tipo, "SUSCRIPCION")
          )
        ).orderBy(desc3(suscripciones.created_at)).limit(1);
        if (subExistente) {
          suscripcionId = subExistente.id;
        } else {
          const [nuevaSub] = await tx.insert(suscripciones).values({
            comercio_id: body.comercioId,
            plan_id: body.planId,
            tipo: "SUSCRIPCION",
            periodo_facturacion: "MENSUAL",
            importe: body.importe.toFixed(2),
            metodo_pago: body.metodoPago,
            fecha_inicio: body.fechaPago,
            fecha_vencimiento: body.fechaVencimientoResultante,
            estado: body.estado === "PAGADO" ? "activa" : "pendiente"
          }).returning();
          suscripcionId = nuevaSub?.id ?? null;
        }
      }
      const [pago] = await tx.insert(pagos).values({
        comercio_id: body.comercioId,
        plan_id: body.planId,
        suscripcion_id: suscripcionId,
        importe: body.importe.toFixed(2),
        fecha_pago: body.fechaPago,
        fecha_vencimiento_resultante: body.fechaVencimientoResultante,
        metodo_pago: body.metodoPago,
        observaciones: body.observaciones ?? null,
        estado: body.estado
      }).returning();
      if (body.estado === "PAGADO") {
        if (suscripcionId) {
          await tx.update(suscripciones).set({
            plan_id: body.planId,
            fecha_vencimiento: body.fechaVencimientoResultante,
            estado: "activa",
            updated_at: /* @__PURE__ */ new Date()
          }).where(eq7(suscripciones.id, suscripcionId));
        }
        const estadoPrevio = comercio.estado;
        await tx.update(comercios).set({
          plan_id: body.planId,
          fecha_vencimiento: body.fechaVencimientoResultante,
          estado: "CLIENTE_ACTIVO",
          updated_at: /* @__PURE__ */ new Date()
        }).where(eq7(comercios.id, comercio.id));
        if (estadoPrevio !== "CLIENTE_ACTIVO") {
          await tx.insert(estado_historial).values({
            comercio_id: comercio.id,
            estado_anterior: estadoPrevio,
            estado_nuevo: "CLIENTE_ACTIVO",
            motivo: "Pago registrado en panel Superadmin",
            usuario_id: authUser?.sub ?? null
          });
        }
      } else if (comercio.estado === "CLIENTE_ACTIVO") {
        await tx.update(comercios).set({ estado: "PAGO_PENDIENTE", updated_at: /* @__PURE__ */ new Date() }).where(eq7(comercios.id, comercio.id));
      }
      await registrarAuditoria(
        {
          usuarioId: authUser?.sub ?? null,
          comercioId: comercio.id,
          operacion: "CREATE",
          entidad: "pagos",
          registroId: pago?.id ?? null,
          datosNuevos: {
            importe: body.importe,
            estado: body.estado,
            fechaVencimientoResultante: body.fechaVencimientoResultante
          }
        },
        tx
      );
      return pago;
    });
    await invalidatePublicComercioCache(comercio.slug);
    await invalidateAdminDashboardCache();
    return reply.status(201).send({ pago: pagoCreado });
  });
  app.put("/pagos/:id/estado", async (request, reply) => {
    const { id } = idParam.parse(request.params);
    const body = z5.object({ estado: z5.enum(["PAGADO", "PENDIENTE"]) }).parse(request.body);
    const authUser = request.authUser;
    const [pago] = await db.select().from(pagos).where(eq7(pagos.id, id)).limit(1);
    if (!pago) throw new AppError(404, "Pago no encontrado.");
    const [comercio] = await db.select().from(comercios).where(eq7(comercios.id, pago.comercio_id)).limit(1);
    await db.transaction(async (tx) => {
      await tx.update(pagos).set({ estado: body.estado }).where(eq7(pagos.id, id));
      if (body.estado === "PAGADO" && comercio) {
        if (pago.suscripcion_id && pago.fecha_vencimiento_resultante) {
          await tx.update(suscripciones).set({
            fecha_vencimiento: pago.fecha_vencimiento_resultante,
            estado: "activa",
            updated_at: /* @__PURE__ */ new Date()
          }).where(eq7(suscripciones.id, pago.suscripcion_id));
        }
        const estadoPrev = comercio.estado;
        await tx.update(comercios).set({
          estado: "CLIENTE_ACTIVO",
          plan_id: pago.plan_id,
          fecha_vencimiento: pago.fecha_vencimiento_resultante ?? comercio.fecha_vencimiento,
          updated_at: /* @__PURE__ */ new Date()
        }).where(eq7(comercios.id, comercio.id));
        if (estadoPrev !== "CLIENTE_ACTIVO") {
          await tx.insert(estado_historial).values({
            comercio_id: comercio.id,
            estado_anterior: estadoPrev,
            estado_nuevo: "CLIENTE_ACTIVO",
            motivo: "Confirmaci\xF3n de pago pendiente",
            usuario_id: authUser?.sub ?? null
          });
        }
      }
      await registrarAuditoria(
        {
          usuarioId: authUser?.sub ?? null,
          comercioId: pago.comercio_id,
          operacion: "UPDATE_PAYMENT_STATUS",
          entidad: "pagos",
          registroId: id,
          datosAnteriores: { estado: pago.estado },
          datosNuevos: { estado: body.estado }
        },
        tx
      );
    });
    if (comercio) await invalidatePublicComercioCache(comercio.slug);
    await invalidateAdminDashboardCache();
    return reply.send({ ok: true, estado: body.estado });
  });
  app.get("/metodos-pago", async (_request, reply) => {
    const lista = await db.select().from(metodos_pago).orderBy(asc(metodos_pago.nombre));
    return reply.send({ metodosPago: lista });
  });
  app.post("/metodos-pago", async (request, reply) => {
    const body = crearMetodoPagoSchema.parse(request.body);
    const [existente] = await db.select({ id: metodos_pago.id }).from(metodos_pago).where(eq7(metodos_pago.codigo, body.codigo)).limit(1);
    if (existente) {
      throw new AppError(409, "Ya existe un m\xE9todo de pago con ese c\xF3digo.");
    }
    const [nuevo] = await db.insert(metodos_pago).values({ codigo: body.codigo, nombre: body.nombre, activo: true }).returning();
    return reply.status(201).send({ metodoPago: nuevo });
  });
  app.put("/metodos-pago/:id", async (request, reply) => {
    const { id } = idParam.parse(request.params);
    const body = actualizarMetodoPagoSchema.parse(request.body);
    const [actual] = await db.select().from(metodos_pago).where(eq7(metodos_pago.id, id)).limit(1);
    if (!actual) throw new AppError(404, "M\xE9todo de pago no encontrado.");
    const [actualizado] = await db.update(metodos_pago).set({
      nombre: body.nombre ?? actual.nombre,
      activo: body.activo ?? actual.activo
    }).where(eq7(metodos_pago.id, id)).returning();
    return reply.send({ metodoPago: actualizado });
  });
  app.get("/solicitudes-plan", async (_request, reply) => {
    const lista = await db.select({
      id: solicitudes_plan.id,
      comercioId: solicitudes_plan.comercio_id,
      comercioNombre: comercios.nombre,
      comercioEstado: comercios.estado,
      planId: solicitudes_plan.plan_id,
      planNombre: planes.nombre,
      periodoSolicitado: solicitudes_plan.periodo_solicitado,
      mensaje: solicitudes_plan.mensaje,
      estado: solicitudes_plan.estado,
      createdAt: solicitudes_plan.created_at,
      atendidaEn: solicitudes_plan.atendida_en
    }).from(solicitudes_plan).innerJoin(comercios, eq7(solicitudes_plan.comercio_id, comercios.id)).innerJoin(planes, eq7(solicitudes_plan.plan_id, planes.id)).orderBy(desc3(solicitudes_plan.created_at));
    return reply.send({
      solicitudes: lista.map((s) => ({
        ...s,
        createdAt: s.createdAt.toISOString(),
        atendidaEn: s.atendidaEn ? s.atendidaEn.toISOString() : null
      }))
    });
  });
  app.put("/solicitudes-plan/:id", async (request, reply) => {
    const { id } = idParam.parse(request.params);
    const body = z5.object({ estado: z5.enum(["ATENDIDA", "RECHAZADA"]) }).parse(request.body);
    const [actualizada] = await db.update(solicitudes_plan).set({ estado: body.estado, atendida_en: /* @__PURE__ */ new Date() }).where(eq7(solicitudes_plan.id, id)).returning();
    if (!actualizada) throw new AppError(404, "Solicitud no encontrada.");
    await invalidateAdminDashboardCache();
    return reply.send({ solicitud: actualizada });
  });
}

// apps/api/src/modules/admin/dashboard.routes.ts
import { and as and3, asc as asc2, count as count4, eq as eq8, gte as gte2, inArray as inArray2, lte as lte2, sql as drizzleSql } from "drizzle-orm";
async function adminDashboardRoutes(app) {
  app.get("/dashboard", async (_request, reply) => {
    try {
      const cached = await redis.get(ADMIN_DASHBOARD_CACHE_KEY);
      if (cached) {
        return reply.send(JSON.parse(cached));
      }
    } catch {
    }
    const today = todayUtcDateString();
    const en7Dias = addDaysUtc(today, 7);
    const inicioMes = `${today.slice(0, 7)}-01`;
    const errors = {};
    let totalComercios = 0;
    let comerciosActivos = 0;
    let pruebasActivas = 0;
    let pruebasProximasAVencer = 0;
    let pruebasVencidas = 0;
    let suscripcionesActivas = 0;
    let suscripcionesVencidas = 0;
    let ingresosMensuales = 0;
    let pagosPendientesCantidad = 0;
    let pagosPendientesMonto = 0;
    let solicitudesPendientes = 0;
    let proximosVencimientos = [];
    const tasks = await Promise.allSettled([
      db.select({ estado: comercios.estado, total: count4(comercios.id) }).from(comercios).groupBy(comercios.estado),
      db.select({
        id: comercios.id,
        nombre: comercios.nombre,
        estado: comercios.estado,
        fechaVencimiento: comercios.fecha_vencimiento,
        planNombre: planes.nombre
      }).from(comercios).leftJoin(planes, eq8(comercios.plan_id, planes.id)).where(
        and3(
          inArray2(comercios.estado, ["PRUEBA_ACTIVA", "CLIENTE_ACTIVO", "PAGO_PENDIENTE"]),
          gte2(comercios.fecha_vencimiento, today),
          lte2(comercios.fecha_vencimiento, en7Dias)
        )
      ).orderBy(asc2(comercios.fecha_vencimiento)),
      db.select({
        total: drizzleSql`COALESCE(SUM(${pagos.importe}), 0)`
      }).from(pagos).where(and3(eq8(pagos.estado, "PAGADO"), gte2(pagos.fecha_pago, inicioMes))),
      db.select({
        cantidad: count4(pagos.id),
        monto: drizzleSql`COALESCE(SUM(${pagos.importe}), 0)`
      }).from(pagos).where(eq8(pagos.estado, "PENDIENTE")),
      db.select({ total: count4(solicitudes_plan.id) }).from(solicitudes_plan).where(eq8(solicitudes_plan.estado, "PENDIENTE"))
    ]);
    if (tasks[0].status === "fulfilled") {
      const porEstado = /* @__PURE__ */ new Map();
      for (const row of tasks[0].value) {
        const c = Number(row.total);
        porEstado.set(row.estado, c);
        totalComercios += c;
      }
      pruebasActivas = porEstado.get("PRUEBA_ACTIVA") ?? 0;
      pruebasVencidas = porEstado.get("PRUEBA_VENCIDA") ?? 0;
      suscripcionesActivas = porEstado.get("CLIENTE_ACTIVO") ?? 0;
      suscripcionesVencidas = porEstado.get("SUSCRIPCION_VENCIDA") ?? 0;
      comerciosActivos = pruebasActivas + suscripcionesActivas;
    } else {
      errors.comercios = "No se pudo cargar el conteo de comercios. Intenta de nuevo";
    }
    if (tasks[1].status === "fulfilled") {
      proximosVencimientos = tasks[1].value;
      pruebasProximasAVencer = proximosVencimientos.filter(
        (c) => c.estado === "PRUEBA_ACTIVA"
      ).length;
    } else {
      errors.proximosVencimientos = "No se pudo cargar los pr\xF3ximos vencimientos. Intenta de nuevo";
    }
    if (tasks[2].status === "fulfilled") {
      ingresosMensuales = Number(tasks[2].value[0]?.total ?? 0);
    } else {
      errors.ingresosMensuales = "No se pudo cargar ingresos mensuales. Intenta de nuevo";
    }
    if (tasks[3].status === "fulfilled") {
      pagosPendientesCantidad = Number(tasks[3].value[0]?.cantidad ?? 0);
      pagosPendientesMonto = Number(tasks[3].value[0]?.monto ?? 0);
    } else {
      errors.pagosPendientes = "No se pudo cargar pagos pendientes. Intenta de nuevo";
    }
    if (tasks[4].status === "fulfilled") {
      solicitudesPendientes = Number(tasks[4].value[0]?.total ?? 0);
    }
    const payload = {
      metricas: {
        totalComercios,
        comerciosActivos,
        pruebasActivas,
        pruebasProximasAVencer,
        pruebasVencidas,
        suscripcionesActivas,
        suscripcionesVencidas,
        ingresosMensuales,
        pagosPendientesCantidad,
        pagosPendientesMonto,
        solicitudesPendientes
      },
      proximosVencimientos,
      errors,
      generadoEn: (/* @__PURE__ */ new Date()).toISOString()
    };
    if (Object.keys(errors).length === 0) {
      try {
        await redis.set(
          ADMIN_DASHBOARD_CACHE_KEY,
          JSON.stringify(payload),
          "EX",
          ADMIN_DASHBOARD_CACHE_TTL_SECONDS
        );
      } catch {
      }
    }
    return reply.send(payload);
  });
}

// apps/api/src/modules/admin/mensajes.routes.ts
import { and as and4, asc as asc3, desc as desc4, eq as eq9 } from "drizzle-orm";
import { z as z6 } from "zod";

// apps/api/src/lib/typing-status.ts
var typingMap = /* @__PURE__ */ new Map();
function marcarEscribiendo(comercioId, rol) {
  typingMap.set(`${comercioId}:${rol}`, Date.now() + 4500);
}
function estaEscribiendo(comercioId, rol) {
  const exp = typingMap.get(`${comercioId}:${rol}`);
  if (!exp) return false;
  if (Date.now() > exp) {
    typingMap.delete(`${comercioId}:${rol}`);
    return false;
  }
  return true;
}

// apps/api/src/modules/admin/mensajes.routes.ts
var enviarMensajeSchema = z6.object({
  contenido: z6.string().trim().max(1e3, "M\xE1ximo 1000 caracteres").optional().default(""),
  imagenBase64: z6.string().regex(/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i, "Formato de imagen inv\xE1lido").max(3e6, "La imagen excede el tama\xF1o m\xE1ximo permitido").optional()
}).refine((d) => d.contenido.length > 0 || Boolean(d.imagenBase64), {
  message: "Debes escribir un mensaje o adjuntar una imagen"
});
var comercioIdParams = z6.object({
  comercioId: z6.string().uuid("ID de comercio inv\xE1lido")
});
async function adminMensajesRoutes(app) {
  app.get("/mensajes", async (_request, reply) => {
    const [listaComercios, todosMensajes] = await Promise.all([
      db.select({
        id: comercios.id,
        nombre: comercios.nombre,
        estado: comercios.estado
      }).from(comercios).orderBy(asc3(comercios.nombre)),
      db.select().from(mensajes_soporte).orderBy(desc4(mensajes_soporte.created_at))
    ]);
    const ultimoPorComercio = /* @__PURE__ */ new Map();
    const noLeidosPorComercio = /* @__PURE__ */ new Map();
    let totalNoLeidos = 0;
    for (const m of todosMensajes) {
      if (!ultimoPorComercio.has(m.comercio_id)) {
        ultimoPorComercio.set(m.comercio_id, m);
      }
      if (m.remitente_rol !== "superadmin" && !m.leido) {
        noLeidosPorComercio.set(m.comercio_id, (noLeidosPorComercio.get(m.comercio_id) ?? 0) + 1);
        totalNoLeidos++;
      }
    }
    const conversaciones = listaComercios.filter((c) => ultimoPorComercio.has(c.id)).map((c) => {
      const ultimo = ultimoPorComercio.get(c.id);
      return {
        comercioId: c.id,
        comercioNombre: c.nombre,
        comercioEstado: c.estado,
        noLeidos: noLeidosPorComercio.get(c.id) ?? 0,
        ultimoMensaje: ultimo ? {
          contenido: ultimo.contenido,
          remitenteRol: ultimo.remitente_rol,
          createdAt: ultimo.created_at.toISOString()
        } : null
      };
    }).sort((a, b) => {
      if (a.noLeidos !== b.noLeidos) return b.noLeidos - a.noLeidos;
      const tA = a.ultimoMensaje ? Date.parse(a.ultimoMensaje.createdAt) : 0;
      const tB = b.ultimoMensaje ? Date.parse(b.ultimoMensaje.createdAt) : 0;
      return tB - tA;
    });
    return reply.send({ conversaciones, totalNoLeidos });
  });
  app.get("/mensajes/:comercioId", async (request, reply) => {
    const { comercioId } = comercioIdParams.parse(request.params);
    const [comercio] = await db.select({ id: comercios.id, nombre: comercios.nombre, estado: comercios.estado }).from(comercios).where(eq9(comercios.id, comercioId)).limit(1);
    if (!comercio) throw new AppError(404, "Comercio no encontrado.");
    await db.update(mensajes_soporte).set({ leido: true }).where(
      and4(
        eq9(mensajes_soporte.comercio_id, comercioId),
        eq9(mensajes_soporte.remitente_rol, "admin_comercio"),
        eq9(mensajes_soporte.leido, false)
      )
    );
    const lista = await db.select().from(mensajes_soporte).where(eq9(mensajes_soporte.comercio_id, comercioId)).orderBy(asc3(mensajes_soporte.created_at));
    return reply.send({
      comercio,
      otroEscribiendo: estaEscribiendo(comercioId, "admin_comercio"),
      mensajes: lista.map((m) => ({
        id: m.id,
        comercioId: m.comercio_id,
        remitenteRol: m.remitente_rol,
        remitenteNombre: m.remitente_nombre,
        contenido: m.contenido,
        imagenBase64: m.imagen_base64 ?? null,
        leido: m.leido,
        createdAt: m.created_at.toISOString()
      }))
    });
  });
  app.post("/mensajes/:comercioId/escribiendo", async (request, reply) => {
    const { comercioId } = comercioIdParams.parse(request.params);
    marcarEscribiendo(comercioId, "superadmin");
    return reply.send({ ok: true });
  });
  app.post("/mensajes/:comercioId", async (request, reply) => {
    const { comercioId } = comercioIdParams.parse(request.params);
    const authUser = request.authUser;
    if (!authUser) throw new AppError(401, "No autorizado.");
    const body = enviarMensajeSchema.parse(request.body);
    const [comercio] = await db.select({ id: comercios.id }).from(comercios).where(eq9(comercios.id, comercioId)).limit(1);
    if (!comercio) throw new AppError(404, "Comercio no encontrado.");
    const [nuevo] = await db.insert(mensajes_soporte).values({
      comercio_id: comercioId,
      remitente_rol: "superadmin",
      remitente_id: authUser.sub,
      remitente_nombre: authUser.nombre,
      contenido: body.contenido,
      imagen_base64: body.imagenBase64 ?? null,
      leido: false
    }).returning();
    return reply.status(201).send({
      mensaje: nuevo ? {
        id: nuevo.id,
        comercioId: nuevo.comercio_id,
        remitenteRol: nuevo.remitente_rol,
        remitenteNombre: nuevo.remitente_nombre,
        contenido: nuevo.contenido,
        imagenBase64: nuevo.imagen_base64 ?? null,
        leido: nuevo.leido,
        createdAt: nuevo.created_at.toISOString()
      } : null
    });
  });
}

// apps/api/src/modules/admin/index.ts
async function adminModuleRoutes(app) {
  app.addHook("preHandler", requireSuperadmin);
  await app.register(adminDashboardRoutes);
  await app.register(adminPlanesRoutes);
  await app.register(adminComerciosRoutes);
  await app.register(adminSuscripcionesRoutes);
  await app.register(adminMensajesRoutes);
}

// apps/api/src/modules/comercio/dashboard.routes.ts
import { count as count5, desc as desc5, eq as eq10 } from "drizzle-orm";
async function comercioDashboardRoutes(app) {
  app.get("/dashboard", async (request, reply) => {
    const comercio = request.comercioContext;
    if (!comercio) throw new AppError(403, "Contexto de comercio requerido.");
    const [
      [cliCount],
      [selloCount],
      [completadasCount],
      [canjeCount],
      [programa],
      planRows,
      ultimosMovimientos
    ] = await Promise.all([
      db.select({ total: count5(clientes.id) }).from(clientes).where(eq10(clientes.comercio_id, comercio.id)),
      db.select({ total: count5(sellos.id) }).from(sellos).where(eq10(sellos.comercio_id, comercio.id)),
      db.select({ total: count5(tarjetas.id) }).from(tarjetas).where(eq10(tarjetas.comercio_id, comercio.id)),
      db.select({ total: count5(canjes.id) }).from(canjes).where(eq10(canjes.comercio_id, comercio.id)),
      db.select().from(programas_fidelizacion).where(eq10(programas_fidelizacion.comercio_id, comercio.id)).limit(1),
      comercio.planId ? db.select().from(planes).where(eq10(planes.id, comercio.planId)).limit(1) : Promise.resolve([]),
      db.select({
        id: transacciones.id,
        tipo: transacciones.tipo,
        descripcion: transacciones.descripcion,
        createdAt: transacciones.created_at,
        clienteNombre: clientes.nombre,
        clienteTelefono: clientes.telefono,
        operadoPor: usuarios_comercio.nombre
      }).from(transacciones).innerJoin(clientes, eq10(transacciones.cliente_id, clientes.id)).innerJoin(usuarios_comercio, eq10(transacciones.usuario_id, usuarios_comercio.id)).where(eq10(transacciones.comercio_id, comercio.id)).orderBy(desc5(transacciones.created_at)).limit(8)
    ]);
    const tarjetasCompletadasRows = await db.select({ estado: tarjetas.estado }).from(tarjetas).where(eq10(tarjetas.comercio_id, comercio.id));
    const totalTarjetasCompletadas = tarjetasCompletadasRows.filter(
      (t) => t.estado === "completada" || t.estado === "canjeada"
    ).length;
    void completadasCount;
    return reply.send({
      metricas: {
        totalClientes: Number(cliCount?.total ?? 0),
        sellosEntregados: Number(selloCount?.total ?? 0),
        tarjetasCompletadas: totalTarjetasCompletadas,
        recompensasCanjeadas: Number(canjeCount?.total ?? 0)
      },
      comercio: {
        ...comercio,
        operativo: esComercioOperativo(comercio.estado),
        planNombre: planRows[0]?.nombre ?? null
      },
      programa: programa ? {
        id: programa.id,
        nombre: programa.nombre,
        sellosNecesarios: programa.sellos_necesarios,
        descripcionRecompensa: programa.descripcion_recompensa,
        logoUrl: programa.logo_url,
        colorPrimario: programa.color_primario,
        colorSecundario: programa.color_secundario,
        estado: programa.estado
      } : null,
      movimientosRecientes: ultimosMovimientos.map((m) => ({
        ...m,
        createdAt: m.createdAt.toISOString()
      }))
    });
  });
  app.get("/politicas", async (request, reply) => {
    const comercio = request.comercioContext;
    if (!comercio) throw new AppError(403, "Contexto de comercio requerido.");
    const [row] = await db.select({ politicas_aceptadas_at: comercios.politicas_aceptadas_at }).from(comercios).where(eq10(comercios.id, comercio.id)).limit(1);
    return reply.send({ aceptadas: Boolean(row?.politicas_aceptadas_at) });
  });
  app.post("/aceptar-politicas", async (request, reply) => {
    const comercio = request.comercioContext;
    if (!comercio) throw new AppError(403, "Contexto de comercio requerido.");
    const now = /* @__PURE__ */ new Date();
    await db.update(comercios).set({ politicas_aceptadas_at: now, updated_at: now }).where(eq10(comercios.id, comercio.id));
    return reply.send({ ok: true, aceptadas: true });
  });
}

// apps/api/src/modules/comercio/clientes.routes.ts
import { randomUUID as randomUUID4 } from "node:crypto";
import { and as and5, count as count6, desc as desc6, eq as eq11, ilike as ilike2, or as or2 } from "drizzle-orm";
import { z as z7 } from "zod";
var crearClienteSchema = z7.object({
  nombre: z7.string().trim().min(2, "El nombre es obligatorio").max(120),
  telefono: z7.string().trim().regex(/^\d{7,15}$/, "El tel\xE9fono debe tener entre 7 y 15 d\xEDgitos num\xE9ricos")
});
var clienteIdParams = z7.object({
  id: z7.string().uuid("ID de cliente inv\xE1lido")
});
async function comercioClientesRoutes(app) {
  app.get("/clientes", async (request, reply) => {
    const comercio = request.comercioContext;
    if (!comercio) throw new AppError(403, "Contexto de comercio requerido.");
    const query = request.query;
    const termino = (query.q ?? query.telefono ?? "").trim();
    const condicionBase = eq11(clientes.comercio_id, comercio.id);
    const whereClause = termino ? and5(
      condicionBase,
      or2(ilike2(clientes.nombre, `%${termino}%`), ilike2(clientes.telefono, `%${termino}%`))
    ) : condicionBase;
    const listaClientes = await db.select().from(clientes).where(whereClause).orderBy(desc6(clientes.created_at)).limit(100);
    if (listaClientes.length === 0) {
      return reply.send({
        clientes: [],
        ofrecerRegistro: Boolean(termino),
        mensaje: termino ? "No se encontr\xF3 ning\xFAn cliente con ese criterio" : null
      });
    }
    const todasTarjetas = await db.select().from(tarjetas).where(eq11(tarjetas.comercio_id, comercio.id)).orderBy(desc6(tarjetas.created_at));
    const tarjetaPorCliente = /* @__PURE__ */ new Map();
    for (const t of todasTarjetas) {
      const prev = tarjetaPorCliente.get(t.cliente_id);
      if (!prev || prev.estado === "canjeada" && t.estado !== "canjeada") {
        tarjetaPorCliente.set(t.cliente_id, t);
      }
    }
    return reply.send({
      clientes: listaClientes.map((c) => {
        const t = tarjetaPorCliente.get(c.id);
        return {
          id: c.id,
          comercioId: c.comercio_id,
          nombre: c.nombre,
          telefono: c.telefono,
          tokenEnlace: c.token_enlace,
          createdAt: c.created_at.toISOString(),
          tarjetaActual: t ? {
            id: t.id,
            sellosAcumulados: t.sellos_acumulados,
            sellosNecesariosSnapshot: t.sellos_necesarios_snapshot,
            recompensaSnapshot: t.recompensa_snapshot,
            estado: t.estado
          } : null
        };
      }),
      ofrecerRegistro: false,
      mensaje: null
    });
  });
  app.post("/clientes", { preHandler: requireComercioOperativo }, async (request, reply) => {
    const comercio = request.comercioContext;
    const authUser = request.authUser;
    if (!comercio || !authUser) throw new AppError(403, "Acceso denegado.");
    const body = crearClienteSchema.parse(request.body);
    const [existente] = await db.select({ id: clientes.id }).from(clientes).where(and5(eq11(clientes.comercio_id, comercio.id), eq11(clientes.telefono, body.telefono))).limit(1);
    if (existente) {
      throw new AppError(409, "Ya existe un cliente registrado con ese n\xFAmero de tel\xE9fono.");
    }
    if (comercio.planId) {
      const [plan] = await db.select({ limiteClientes: planes.limite_clientes }).from(planes).where(eq11(planes.id, comercio.planId)).limit(1);
      if (plan?.limiteClientes != null) {
        const [conteo] = await db.select({ total: count6(clientes.id) }).from(clientes).where(eq11(clientes.comercio_id, comercio.id));
        if (Number(conteo?.total ?? 0) >= plan.limiteClientes) {
          throw new AppError(403, "Has alcanzado el l\xEDmite de clientes de tu plan actual.");
        }
      }
    }
    const [programa] = await db.select().from(programas_fidelizacion).where(
      and5(
        eq11(programas_fidelizacion.comercio_id, comercio.id),
        eq11(programas_fidelizacion.estado, "activo")
      )
    ).limit(1);
    if (!programa) {
      throw new AppError(
        422,
        "Debes tener un programa de fidelizaci\xF3n activo antes de registrar clientes."
      );
    }
    const result = await db.transaction(async (tx) => {
      const [nuevoCliente] = await tx.insert(clientes).values({
        comercio_id: comercio.id,
        nombre: body.nombre,
        telefono: body.telefono,
        token_enlace: randomUUID4()
      }).returning();
      if (!nuevoCliente) {
        throw new AppError(500, "No se pudo registrar el cliente.");
      }
      const [tarjeta] = await tx.insert(tarjetas).values({
        cliente_id: nuevoCliente.id,
        comercio_id: comercio.id,
        programa_id: programa.id,
        sellos_necesarios_snapshot: programa.sellos_necesarios,
        recompensa_snapshot: programa.descripcion_recompensa,
        sellos_acumulados: 0,
        estado: "activa"
      }).returning();
      await registrarAuditoria(
        {
          usuarioId: authUser.sub,
          comercioId: comercio.id,
          operacion: "CREATE",
          entidad: "clientes",
          registroId: nuevoCliente.id,
          datosNuevos: { nombre: body.nombre, telefono: body.telefono }
        },
        tx
      );
      return { cliente: nuevoCliente, tarjeta };
    });
    return reply.status(201).send({
      cliente: {
        id: result.cliente.id,
        comercioId: result.cliente.comercio_id,
        nombre: result.cliente.nombre,
        telefono: result.cliente.telefono,
        tokenEnlace: result.cliente.token_enlace,
        createdAt: result.cliente.created_at.toISOString()
      },
      tarjeta: result.tarjeta
    });
  });
  app.get("/clientes/:id/tarjeta", async (request, reply) => {
    const comercio = request.comercioContext;
    if (!comercio) throw new AppError(403, "Contexto de comercio requerido.");
    const { id } = clienteIdParams.parse(request.params);
    const [cliente] = await db.select().from(clientes).where(eq11(clientes.id, id)).limit(1);
    if (!cliente) {
      throw new AppError(404, "Cliente no encontrado.");
    }
    await assertSameComercio(request, cliente.comercio_id);
    const [programa] = await db.select().from(programas_fidelizacion).where(eq11(programas_fidelizacion.comercio_id, comercio.id)).limit(1);
    const listaTarjetas = await db.select().from(tarjetas).where(and5(eq11(tarjetas.cliente_id, cliente.id), eq11(tarjetas.comercio_id, comercio.id))).orderBy(desc6(tarjetas.created_at));
    let tarjetaActual = listaTarjetas.find((t) => t.estado === "completada") ?? listaTarjetas.find((t) => t.estado === "activa") ?? listaTarjetas[0];
    if (!tarjetaActual && programa) {
      const [creada] = await db.insert(tarjetas).values({
        cliente_id: cliente.id,
        comercio_id: comercio.id,
        programa_id: programa.id,
        sellos_necesarios_snapshot: programa.sellos_necesarios,
        recompensa_snapshot: programa.descripcion_recompensa,
        sellos_acumulados: 0,
        estado: "activa"
      }).returning();
      tarjetaActual = creada;
    }
    const [historialSellos, historialCanjes] = await Promise.all([
      db.select({
        id: sellos.id,
        transactionId: sellos.transaction_id,
        tarjetaId: sellos.tarjeta_id,
        acreditadoEn: sellos.acreditado_en,
        operadoPor: usuarios_comercio.nombre
      }).from(sellos).innerJoin(usuarios_comercio, eq11(sellos.empleado_id, usuarios_comercio.id)).where(and5(eq11(sellos.cliente_id, cliente.id), eq11(sellos.comercio_id, comercio.id))).orderBy(desc6(sellos.acreditado_en)).limit(50),
      db.select({
        id: canjes.id,
        tarjetaId: canjes.tarjeta_id,
        descripcionRecompensa: canjes.descripcion_recompensa,
        canjeadoEn: canjes.canjeado_en,
        operadoPor: usuarios_comercio.nombre
      }).from(canjes).innerJoin(usuarios_comercio, eq11(canjes.empleado_id, usuarios_comercio.id)).where(and5(eq11(canjes.cliente_id, cliente.id), eq11(canjes.comercio_id, comercio.id))).orderBy(desc6(canjes.canjeado_en)).limit(50)
    ]);
    return reply.send({
      cliente: {
        id: cliente.id,
        nombre: cliente.nombre,
        telefono: cliente.telefono,
        tokenEnlace: cliente.token_enlace,
        createdAt: cliente.created_at.toISOString()
      },
      tarjeta: tarjetaActual ? {
        id: tarjetaActual.id,
        sellosAcumulados: tarjetaActual.sellos_acumulados,
        sellosNecesariosSnapshot: tarjetaActual.sellos_necesarios_snapshot,
        recompensaSnapshot: tarjetaActual.recompensa_snapshot ?? programa?.descripcion_recompensa ?? "",
        estado: tarjetaActual.estado,
        updatedAt: tarjetaActual.updated_at.toISOString()
      } : null,
      historialSellos: historialSellos.map((s) => ({
        ...s,
        acreditadoEn: s.acreditadoEn.toISOString()
      })),
      historialCanjes: historialCanjes.map((c) => ({
        ...c,
        canjeadoEn: c.canjeadoEn.toISOString()
      }))
    });
  });
}

// apps/api/src/modules/comercio/sellos.routes.ts
import { and as and6, desc as desc7, eq as eq12, ilike as ilike3, or as or3, sql as drizzleSql2 } from "drizzle-orm";
import { z as z8 } from "zod";
var previsualizarSchema = z8.object({
  qrToken: z8.string().trim().min(1, "C\xF3digo QR inv\xE1lido")
});
var acreditarSelloSchema = z8.object({
  qrToken: z8.string().trim().min(1).optional(),
  clienteId: z8.string().uuid("Cliente inv\xE1lido").optional(),
  transactionId: z8.string().uuid("Identificador de transacci\xF3n inv\xE1lido")
}).refine((data) => Boolean(data.qrToken || data.clienteId), {
  message: "Se requiere qrToken o clienteId para acreditar el sello"
});
var registrarCanjeSchema = z8.object({
  tarjetaId: z8.string().uuid("Tarjeta inv\xE1lida"),
  transactionId: z8.string().uuid("Identificador de transacci\xF3n inv\xE1lido")
});
async function comercioSellosRoutes(app) {
  app.post(
    "/sellos/previsualizar",
    { preHandler: requireComercioOperativo },
    async (request, reply) => {
      const comercio = request.comercioContext;
      if (!comercio) throw new AppError(403, "Contexto de comercio requerido.");
      const { qrToken } = previsualizarSchema.parse(request.body);
      const decoded = await verificarQRPersonalToken(app, qrToken);
      if (decoded.comercioId !== comercio.id) {
        throw new AppError(
          403,
          "C\xF3digo QR no reconocido. Verifica que sea el c\xF3digo del cliente para este comercio."
        );
      }
      const [cliente] = await db.select().from(clientes).where(and6(eq12(clientes.id, decoded.clienteId), eq12(clientes.comercio_id, comercio.id))).limit(1);
      if (!cliente) {
        throw new AppError(
          404,
          "QR no v\xE1lido o expirado. Pide al cliente que actualice su tarjeta."
        );
      }
      const listaTarjetas = await db.select().from(tarjetas).where(and6(eq12(tarjetas.cliente_id, cliente.id), eq12(tarjetas.comercio_id, comercio.id))).orderBy(desc7(tarjetas.created_at));
      const tarjetaActual = listaTarjetas.find((t) => t.estado === "completada") ?? listaTarjetas.find((t) => t.estado === "activa") ?? listaTarjetas[0];
      if (!tarjetaActual) {
        throw new AppError(404, "El cliente no tiene una tarjeta activa.");
      }
      return reply.send({
        cliente: {
          id: cliente.id,
          nombre: cliente.nombre,
          telefono: cliente.telefono
        },
        tarjeta: {
          id: tarjetaActual.id,
          sellosAcumulados: tarjetaActual.sellos_acumulados,
          sellosNecesariosSnapshot: tarjetaActual.sellos_necesarios_snapshot,
          recompensaSnapshot: tarjetaActual.recompensa_snapshot,
          estado: tarjetaActual.estado
        },
        qrToken
      });
    }
  );
  app.post("/sellos", { preHandler: requireComercioOperativo }, async (request, reply) => {
    const comercio = request.comercioContext;
    const authUser = request.authUser;
    if (!comercio || !authUser) throw new AppError(403, "Acceso denegado.");
    const body = acreditarSelloSchema.parse(request.body);
    let targetClienteId = body.clienteId ?? "";
    if (body.qrToken) {
      const decoded = await verificarQRPersonalToken(app, body.qrToken);
      if (decoded.comercioId !== comercio.id) {
        throw new AppError(
          403,
          "C\xF3digo QR no reconocido. Verifica que sea el c\xF3digo del cliente para este comercio."
        );
      }
      targetClienteId = decoded.clienteId;
      await consumirQRPersonalToken(decoded);
    }
    const [cliente] = await db.select().from(clientes).where(eq12(clientes.id, targetClienteId)).limit(1);
    if (!cliente) {
      throw new AppError(404, "Cliente no encontrado.");
    }
    await assertSameComercio(request, cliente.comercio_id);
    const resultado = await db.transaction(async (tx) => {
      const listaTarjetas = await tx.select().from(tarjetas).where(and6(eq12(tarjetas.cliente_id, cliente.id), eq12(tarjetas.comercio_id, comercio.id))).orderBy(desc7(tarjetas.created_at));
      let tarjetaActual = listaTarjetas.find((t) => t.estado === "activa") ?? listaTarjetas.find((t) => t.estado === "completada");
      if (!tarjetaActual) {
        const [programa] = await tx.select().from(programas_fidelizacion).where(eq12(programas_fidelizacion.comercio_id, comercio.id)).limit(1);
        if (!programa) {
          throw new AppError(422, "No hay un programa de fidelizaci\xF3n configurado.");
        }
        const [creada] = await tx.insert(tarjetas).values({
          cliente_id: cliente.id,
          comercio_id: comercio.id,
          programa_id: programa.id,
          sellos_necesarios_snapshot: programa.sellos_necesarios,
          recompensa_snapshot: programa.descripcion_recompensa,
          sellos_acumulados: 0,
          estado: "activa"
        }).returning();
        tarjetaActual = creada;
      }
      if (!tarjetaActual) {
        throw new AppError(500, "No se pudo obtener la tarjeta del cliente.");
      }
      if (tarjetaActual.estado === "completada") {
        throw new AppError(
          409,
          "Esta tarjeta ya complet\xF3 todos los sellos. Registra el canje de recompensa antes de acreditar nuevos sellos."
        );
      }
      const [insertedSello] = await tx.insert(sellos).values({
        transaction_id: body.transactionId,
        tarjeta_id: tarjetaActual.id,
        cliente_id: cliente.id,
        comercio_id: comercio.id,
        empleado_id: authUser.sub
      }).onConflictDoNothing({ target: sellos.transaction_id }).returning();
      if (!insertedSello) {
        return { duplicated: true };
      }
      const nuevosSellos = tarjetaActual.sellos_acumulados + 1;
      const completada = nuevosSellos >= tarjetaActual.sellos_necesarios_snapshot;
      const nuevoEstado = completada ? "completada" : "activa";
      const [tarjetaActualizada] = await tx.update(tarjetas).set({
        sellos_acumulados: nuevosSellos,
        estado: nuevoEstado,
        updated_at: /* @__PURE__ */ new Date()
      }).where(eq12(tarjetas.id, tarjetaActual.id)).returning();
      await tx.insert(transacciones).values({
        transaction_id: body.transactionId,
        comercio_id: comercio.id,
        cliente_id: cliente.id,
        tarjeta_id: tarjetaActual.id,
        usuario_id: authUser.sub,
        tipo: "SELLO",
        referencia_id: insertedSello.id,
        descripcion: `Sello ${nuevosSellos}/${tarjetaActual.sellos_necesarios_snapshot} acreditado`
      });
      await registrarAuditoria(
        {
          usuarioId: authUser.sub,
          comercioId: comercio.id,
          operacion: "CREATE",
          entidad: "sellos",
          registroId: insertedSello.id,
          datosNuevos: {
            transactionId: body.transactionId,
            clienteId: cliente.id,
            tarjetaId: tarjetaActual.id,
            sellosAcumulados: nuevosSellos
          }
        },
        tx
      );
      return {
        duplicated: false,
        sello: insertedSello,
        tarjeta: tarjetaActualizada,
        mostrarOpcionCanje: completada
      };
    });
    if (resultado.duplicated) {
      await registrarAuditoria({
        usuarioId: authUser.sub,
        comercioId: comercio.id,
        operacion: "DUPLICATE_STAMP_ATTEMPT",
        entidad: "sellos",
        datosNuevos: { transactionId: body.transactionId, clienteId: cliente.id }
      });
      throw new AppError(409, "Operaci\xF3n duplicada. Este sello ya fue registrado anteriormente.");
    }
    return reply.status(201).send({
      sello: {
        id: resultado.sello.id,
        transactionId: resultado.sello.transaction_id,
        acreditadoEn: resultado.sello.acreditado_en.toISOString()
      },
      tarjeta: resultado.tarjeta,
      mostrarOpcionCanje: resultado.mostrarOpcionCanje
    });
  });
  app.post("/canjes", { preHandler: requireComercioOperativo }, async (request, reply) => {
    const comercio = request.comercioContext;
    const authUser = request.authUser;
    if (!comercio || !authUser) throw new AppError(403, "Acceso denegado.");
    const body = registrarCanjeSchema.parse(request.body);
    const resultado = await db.transaction(async (tx) => {
      const [tarjeta] = await tx.select().from(tarjetas).where(eq12(tarjetas.id, body.tarjetaId)).limit(1);
      if (!tarjeta) {
        throw new AppError(404, "Tarjeta no encontrada.");
      }
      if (tarjeta.comercio_id !== comercio.id) {
        throw new AppError(403, "No tienes permiso para acceder a esta secci\xF3n.");
      }
      if (tarjeta.estado === "canjeada") {
        throw new AppError(409, "Esta tarjeta ya fue canjeada anteriormente.");
      }
      if (tarjeta.estado !== "completada") {
        throw new AppError(
          422,
          "No es posible canjear: la tarjeta no tiene todos los sellos requeridos."
        );
      }
      const [programa] = await tx.select().from(programas_fidelizacion).where(eq12(programas_fidelizacion.comercio_id, comercio.id)).orderBy(desc7(programas_fidelizacion.updated_at)).limit(1);
      const premiosDesbloqueados = (programa?.premios_casillas ?? []).filter((p) => p.selloNumero <= tarjeta.sellos_acumulados).sort((a, b) => a.selloNumero - b.selloNumero).map((p) => `${p.selloNumero}\xAA visita: ${p.premio}`);
      const recompensaBase = programa?.descripcion_recompensa ?? tarjeta.recompensa_snapshot ?? "Recompensa del programa";
      const descripcionRecompensa = (premiosDesbloqueados.length > 0 ? `${recompensaBase} \xB7 ${premiosDesbloqueados.join(" \xB7 ")}` : recompensaBase).slice(0, 200);
      const [canjeCreado] = await tx.insert(canjes).values({
        transaction_id: body.transactionId,
        tarjeta_id: tarjeta.id,
        cliente_id: tarjeta.cliente_id,
        comercio_id: comercio.id,
        empleado_id: authUser.sub,
        descripcion_recompensa: descripcionRecompensa
      }).onConflictDoNothing({ target: canjes.transaction_id }).returning();
      if (!canjeCreado) {
        throw new AppError(409, "Operaci\xF3n duplicada. Este canje ya fue registrado anteriormente.");
      }
      await tx.update(tarjetas).set({ estado: "canjeada", updated_at: /* @__PURE__ */ new Date() }).where(eq12(tarjetas.id, tarjeta.id));
      const [nuevaTarjeta] = await tx.insert(tarjetas).values({
        cliente_id: tarjeta.cliente_id,
        comercio_id: comercio.id,
        programa_id: programa?.id ?? tarjeta.programa_id,
        sellos_necesarios_snapshot: programa?.sellos_necesarios ?? tarjeta.sellos_necesarios_snapshot,
        recompensa_snapshot: programa?.descripcion_recompensa ?? tarjeta.recompensa_snapshot,
        sellos_acumulados: 0,
        estado: "activa"
      }).returning();
      await tx.insert(transacciones).values({
        transaction_id: body.transactionId,
        comercio_id: comercio.id,
        cliente_id: tarjeta.cliente_id,
        tarjeta_id: tarjeta.id,
        usuario_id: authUser.sub,
        tipo: "CANJE",
        referencia_id: canjeCreado.id,
        descripcion: `Canje: ${descripcionRecompensa}`.slice(0, 255)
      });
      await registrarAuditoria(
        {
          usuarioId: authUser.sub,
          comercioId: comercio.id,
          operacion: "CREATE",
          entidad: "canjes",
          registroId: canjeCreado.id,
          datosNuevos: {
            tarjetaCanjeadaId: tarjeta.id,
            nuevaTarjetaId: nuevaTarjeta?.id ?? null,
            recompensa: descripcionRecompensa
          }
        },
        tx
      );
      return { canje: canjeCreado, nuevaTarjeta };
    });
    return reply.status(201).send({
      canje: {
        id: resultado.canje.id,
        transactionId: resultado.canje.transaction_id,
        tarjetaId: resultado.canje.tarjeta_id,
        descripcionRecompensa: resultado.canje.descripcion_recompensa,
        canjeadoEn: resultado.canje.canjeado_en.toISOString()
      },
      nuevaTarjeta: resultado.nuevaTarjeta
    });
  });
  app.get("/canjes", async (request, reply) => {
    const comercio = request.comercioContext;
    if (!comercio) throw new AppError(403, "Contexto de comercio requerido.");
    const lista = await db.select({
      id: canjes.id,
      transactionId: canjes.transaction_id,
      tarjetaId: canjes.tarjeta_id,
      clienteId: canjes.cliente_id,
      comercioId: canjes.comercio_id,
      empleadoId: canjes.empleado_id,
      canjeadoEn: canjes.canjeado_en,
      nombreCliente: clientes.nombre,
      telefonoCliente: clientes.telefono,
      operadoPor: usuarios_comercio.nombre,
      descripcionRecompensa: canjes.descripcion_recompensa
    }).from(canjes).innerJoin(clientes, eq12(canjes.cliente_id, clientes.id)).innerJoin(usuarios_comercio, eq12(canjes.empleado_id, usuarios_comercio.id)).where(eq12(canjes.comercio_id, comercio.id)).orderBy(desc7(canjes.canjeado_en)).limit(200);
    return reply.send({
      canjes: lista.map((c) => ({
        ...c,
        nombreCliente: c.nombreCliente ?? c.telefonoCliente,
        canjeadoEn: c.canjeadoEn.toISOString()
      }))
    });
  });
  app.get("/movimientos", async (request, reply) => {
    const comercio = request.comercioContext;
    if (!comercio) throw new AppError(403, "Contexto de comercio requerido.");
    const query = request.query;
    const condiciones = [eq12(transacciones.comercio_id, comercio.id)];
    if (query.tipo === "SELLO" || query.tipo === "CANJE") {
      condiciones.push(eq12(transacciones.tipo, query.tipo));
    }
    if (query.q && query.q.trim()) {
      const term = `%${query.q.trim()}%`;
      condiciones.push(
        or3(ilike3(clientes.nombre, term), ilike3(clientes.telefono, term)) ?? drizzleSql2`true`
      );
    }
    const lista = await db.select({
      id: transacciones.id,
      transactionId: transacciones.transaction_id,
      tipo: transacciones.tipo,
      descripcion: transacciones.descripcion,
      createdAt: transacciones.created_at,
      clienteId: clientes.id,
      clienteNombre: clientes.nombre,
      clienteTelefono: clientes.telefono,
      operadoPor: usuarios_comercio.nombre
    }).from(transacciones).innerJoin(clientes, eq12(transacciones.cliente_id, clientes.id)).innerJoin(usuarios_comercio, eq12(transacciones.usuario_id, usuarios_comercio.id)).where(and6(...condiciones)).orderBy(desc7(transacciones.created_at)).limit(250);
    return reply.send({
      movimientos: lista.map((m) => ({
        ...m,
        createdAt: m.createdAt.toISOString()
      }))
    });
  });
}

// apps/api/src/modules/comercio/programa.routes.ts
import { randomUUID as randomUUID5 } from "node:crypto";
import fs2 from "node:fs/promises";
import path2 from "node:path";
import { and as and7, count as count7, desc as desc8, eq as eq13 } from "drizzle-orm";
import { z as z9 } from "zod";
var premioCasillaSchema = z9.object({
  selloNumero: z9.coerce.number().int().min(1).max(SELLOS_MAX),
  premio: z9.string().trim().min(1, "El texto del premio es obligatorio").max(120),
  raspable: z9.boolean().default(false)
});
var programaSchema = z9.object({
  nombre: z9.string().trim().min(1, "El nombre del programa es obligatorio").max(60, "El nombre no puede superar 60 caracteres"),
  sellosNecesarios: z9.coerce.number().int("Debe ser un n\xFAmero entero").min(SELLOS_MIN, `M\xEDnimo ${SELLOS_MIN} sello`).max(SELLOS_MAX, `M\xE1ximo ${SELLOS_MAX} sellos`),
  descripcionRecompensa: z9.string().trim().min(1, "La descripci\xF3n de la recompensa es obligatoria").max(200, "La descripci\xF3n no puede superar 200 caracteres"),
  colorPrimario: z9.string().regex(/^#[0-9a-fA-F]{6}$/, "El color primario debe estar en formato hexadecimal (#RRGGBB)"),
  colorSecundario: z9.string().regex(/^#[0-9a-fA-F]{6}$/, "El color secundario debe estar en formato hexadecimal (#RRGGBB)"),
  usarLogoComoSello: z9.boolean().default(false),
  visibilidadPremios: z9.enum(["SIEMPRE", "UNA_CASILLA_ANTES"]).default("SIEMPRE"),
  premiosCasillas: z9.array(premioCasillaSchema).max(30).default([]),
  estado: z9.enum(["activo", "inactivo"]).default("activo")
});
var crearEmpleadoSchema = z9.object({
  nombre: z9.string().trim().min(2, "Nombre obligatorio").max(120),
  username: z9.string().trim().regex(
    /^[a-zA-Z0-9_.\- ]{2,50}$/,
    "Usuario inv\xE1lido (2\u201350 caracteres: letras, n\xFAmeros, espacios o _ . -)"
  ),
  password: z9.string().min(8, "M\xEDnimo 8 caracteres").max(100),
  rol: z9.enum(["admin_comercio", "empleado"]).default("empleado")
});
var solicitarPlanSchema = z9.object({
  planId: z9.string().uuid("Plan inv\xE1lido"),
  periodoSolicitado: z9.enum(["MENSUAL", "ANUAL"]).default("MENSUAL"),
  mensaje: z9.string().trim().max(400).optional()
});
var ALLOWED_LOGO_MIMES = /* @__PURE__ */ new Map([
  ["image/png", ".png"],
  ["image/jpeg", ".jpg"],
  ["image/jpg", ".jpg"]
]);
function hasValidImageSignature(buffer, mimetype) {
  if (mimetype === "image/png") {
    return buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  }
  return buffer.length >= 3 && buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255;
}
async function comercioProgramaRoutes(app) {
  app.get("/programa", async (request, reply) => {
    const comercio = request.comercioContext;
    if (!comercio) throw new AppError(403, "Contexto de comercio requerido.");
    const [programa] = await db.select().from(programas_fidelizacion).where(eq13(programas_fidelizacion.comercio_id, comercio.id)).orderBy(desc8(programas_fidelizacion.updated_at)).limit(1);
    const qrDataUrl = await generarQRPublicoDataUrl(comercio.slug);
    const qrUrl = getPublicPortalUrl(comercio.slug);
    return reply.send({
      programa: programa ? {
        id: programa.id,
        nombre: programa.nombre,
        sellosNecesarios: programa.sellos_necesarios,
        descripcionRecompensa: programa.descripcion_recompensa,
        logoUrl: programa.logo_url,
        colorPrimario: programa.color_primario,
        colorSecundario: programa.color_secundario,
        usarLogoComoSello: programa.usar_logo_como_sello,
        visibilidadPremios: programa.visibilidad_premios,
        premiosCasillas: programa.premios_casillas,
        estado: programa.estado
      } : null,
      qrPublico: {
        url: qrUrl,
        qrDataUrl
      }
    });
  });
  app.put(
    "/programa",
    { preHandler: [requireComercioAdmin, requireComercioOperativo] },
    async (request, reply) => {
      const comercio = request.comercioContext;
      const authUser = request.authUser;
      if (!comercio || !authUser) throw new AppError(403, "Acceso denegado.");
      const body = programaSchema.parse(request.body);
      const seenCasillas = /* @__PURE__ */ new Set();
      for (const p of body.premiosCasillas) {
        if (p.selloNumero > body.sellosNecesarios) {
          throw new AppError(
            422,
            `El premio de la casilla ${p.selloNumero} supera el total de sellos (${body.sellosNecesarios}).`
          );
        }
        if (seenCasillas.has(p.selloNumero)) {
          throw new AppError(
            422,
            `Hay m\xE1s de un premio configurado en la casilla ${p.selloNumero}.`
          );
        }
        seenCasillas.add(p.selloNumero);
      }
      const [existente] = await db.select().from(programas_fidelizacion).where(eq13(programas_fidelizacion.comercio_id, comercio.id)).limit(1);
      let programaGuardado;
      if (existente) {
        const [actualizado] = await db.update(programas_fidelizacion).set({
          nombre: body.nombre,
          sellos_necesarios: body.sellosNecesarios,
          descripcion_recompensa: body.descripcionRecompensa,
          color_primario: body.colorPrimario,
          color_secundario: body.colorSecundario,
          usar_logo_como_sello: body.usarLogoComoSello,
          visibilidad_premios: body.visibilidadPremios,
          premios_casillas: body.premiosCasillas,
          estado: body.estado,
          updated_at: /* @__PURE__ */ new Date()
        }).where(eq13(programas_fidelizacion.id, existente.id)).returning();
        programaGuardado = actualizado;
        await db.update(tarjetas).set({ recompensa_snapshot: body.descripcionRecompensa, updated_at: /* @__PURE__ */ new Date() }).where(and7(eq13(tarjetas.programa_id, existente.id), eq13(tarjetas.estado, "activa")));
      } else {
        const [creado] = await db.insert(programas_fidelizacion).values({
          comercio_id: comercio.id,
          nombre: body.nombre,
          sellos_necesarios: body.sellosNecesarios,
          descripcion_recompensa: body.descripcionRecompensa,
          color_primario: body.colorPrimario,
          color_secundario: body.colorSecundario,
          usar_logo_como_sello: body.usarLogoComoSello,
          visibilidad_premios: body.visibilidadPremios,
          premios_casillas: body.premiosCasillas,
          estado: body.estado
        }).returning();
        programaGuardado = creado;
      }
      await registrarAuditoria({
        usuarioId: authUser.sub,
        comercioId: comercio.id,
        operacion: existente ? "UPDATE" : "CREATE",
        entidad: "programas_fidelizacion",
        registroId: programaGuardado?.id ?? null,
        datosAnteriores: existente ? {
          nombre: existente.nombre,
          sellosNecesarios: existente.sellos_necesarios,
          colorPrimario: existente.color_primario
        } : null,
        datosNuevos: body
      });
      await invalidatePublicComercioCache(comercio.slug);
      return reply.send({
        programa: programaGuardado ? {
          id: programaGuardado.id,
          nombre: programaGuardado.nombre,
          sellosNecesarios: programaGuardado.sellos_necesarios,
          descripcionRecompensa: programaGuardado.descripcion_recompensa,
          logoUrl: programaGuardado.logo_url,
          colorPrimario: programaGuardado.color_primario,
          colorSecundario: programaGuardado.color_secundario,
          usarLogoComoSello: programaGuardado.usar_logo_como_sello,
          visibilidadPremios: programaGuardado.visibilidad_premios,
          premiosCasillas: programaGuardado.premios_casillas,
          estado: programaGuardado.estado
        } : null
      });
    }
  );
  app.post(
    "/programa/logo",
    { preHandler: [requireComercioAdmin, requireComercioOperativo] },
    async (request, reply) => {
      const comercio = request.comercioContext;
      const authUser = request.authUser;
      if (!comercio || !authUser) throw new AppError(403, "Acceso denegado.");
      const file = await request.file();
      if (!file) {
        throw new AppError(422, "Debes adjuntar un archivo de imagen PNG o JPG.");
      }
      const ext = ALLOWED_LOGO_MIMES.get(file.mimetype);
      if (!ext) {
        throw new AppError(422, "Formato no soportado. Usa PNG o JPG.");
      }
      const buffer = await file.toBuffer();
      if (buffer.length > 2 * 1024 * 1024) {
        throw new AppError(422, "El logotipo no puede superar los 2 MB.");
      }
      if (!hasValidImageSignature(buffer, file.mimetype)) {
        throw new AppError(422, "El contenido del archivo no coincide con una imagen v\xE1lida.");
      }
      const logosDir = path2.join(env.STORAGE_PATH, "logos");
      await fs2.mkdir(logosDir, { recursive: true });
      const fileName = `${comercio.id}-${randomUUID5()}${ext}`;
      const filePath = path2.join(logosDir, fileName);
      await fs2.writeFile(filePath, buffer);
      const logoUrl = `/uploads/logos/${fileName}`;
      await db.update(programas_fidelizacion).set({ logo_url: logoUrl, updated_at: /* @__PURE__ */ new Date() }).where(eq13(programas_fidelizacion.comercio_id, comercio.id));
      await registrarAuditoria({
        usuarioId: authUser.sub,
        comercioId: comercio.id,
        operacion: "UPLOAD_LOGO",
        entidad: "programas_fidelizacion",
        datosNuevos: { logoUrl }
      });
      await invalidatePublicComercioCache(comercio.slug);
      return reply.send({ logoUrl });
    }
  );
  app.get("/qr-publico", async (request, reply) => {
    const comercio = request.comercioContext;
    if (!comercio) throw new AppError(403, "Contexto de comercio requerido.");
    const query = request.query;
    if (query.format === "png") {
      const pngBuffer = await generarQRPublicoPng(comercio.slug);
      return reply.header("Content-Type", "image/png").header("Content-Disposition", `attachment; filename="qr-${comercio.slug}.png"`).send(pngBuffer);
    }
    if (query.format === "pdf") {
      const [programa] = await db.select().from(programas_fidelizacion).where(eq13(programas_fidelizacion.comercio_id, comercio.id)).limit(1);
      const pdfBuffer = await generarQRPublicoPdf({
        comercioNombre: comercio.nombre,
        programaNombre: programa?.nombre ?? null,
        descripcionRecompensa: programa?.descripcion_recompensa ?? null,
        slug: comercio.slug
      });
      return reply.header("Content-Type", "application/pdf").header("Content-Disposition", `attachment; filename="qr-${comercio.slug}.pdf"`).send(pdfBuffer);
    }
    return reply.send({
      url: getPublicPortalUrl(comercio.slug),
      qrDataUrl: await generarQRPublicoDataUrl(comercio.slug),
      slug: comercio.slug
    });
  });
  app.get("/usuarios", { preHandler: requireComercioAdmin }, async (request, reply) => {
    const comercio = request.comercioContext;
    if (!comercio) throw new AppError(403, "Contexto de comercio requerido.");
    const lista = await db.select({
      id: usuarios_comercio.id,
      nombre: usuarios_comercio.nombre,
      username: usuarios_comercio.username,
      rol: usuarios_comercio.rol,
      estado: usuarios_comercio.estado,
      createdAt: usuarios_comercio.created_at
    }).from(usuarios_comercio).where(eq13(usuarios_comercio.comercio_id, comercio.id)).orderBy(desc8(usuarios_comercio.created_at));
    return reply.send({
      usuarios: lista.map((u) => ({ ...u, createdAt: u.createdAt.toISOString() }))
    });
  });
  app.post(
    "/usuarios",
    { preHandler: [requireComercioAdmin, requireComercioOperativo] },
    async (request, reply) => {
      const comercio = request.comercioContext;
      const authUser = request.authUser;
      if (!comercio || !authUser) throw new AppError(403, "Acceso denegado.");
      const body = crearEmpleadoSchema.parse(request.body);
      const usernameNorm = body.username.toLowerCase();
      if (comercio.planId) {
        const [plan] = await db.select({ limiteUsuarios: planes.limite_usuarios }).from(planes).where(eq13(planes.id, comercio.planId)).limit(1);
        if (plan?.limiteUsuarios != null) {
          const [conteo] = await db.select({ total: count7(usuarios_comercio.id) }).from(usuarios_comercio).where(eq13(usuarios_comercio.comercio_id, comercio.id));
          if (Number(conteo?.total ?? 0) >= plan.limiteUsuarios) {
            throw new AppError(403, "Has alcanzado el l\xEDmite de usuarios de tu plan actual.");
          }
        }
      }
      const [dup] = await db.select({ id: usuarios_comercio.id }).from(usuarios_comercio).where(eq13(usuarios_comercio.username, usernameNorm)).limit(1);
      if (dup) {
        throw new AppError(409, "El nombre de usuario ya est\xE1 en uso.");
      }
      const passwordHash = await hashPassword(body.password);
      const [nuevo] = await db.insert(usuarios_comercio).values({
        comercio_id: comercio.id,
        nombre: body.nombre,
        username: usernameNorm,
        password_hash: passwordHash,
        rol: body.rol,
        estado: "activo"
      }).returning();
      if (!nuevo) throw new AppError(500, "No se pudo crear el usuario.");
      await registrarAuditoria({
        usuarioId: authUser.sub,
        comercioId: comercio.id,
        operacion: "CREATE",
        entidad: "usuarios_comercio",
        registroId: nuevo.id,
        datosNuevos: { username: nuevo.username, rol: nuevo.rol }
      });
      return reply.status(201).send({
        usuario: {
          id: nuevo.id,
          nombre: nuevo.nombre,
          username: nuevo.username,
          rol: nuevo.rol,
          estado: nuevo.estado,
          createdAt: nuevo.created_at.toISOString()
        }
      });
    }
  );
  app.put(
    "/usuarios/:usuarioId/estado",
    { preHandler: requireComercioAdmin },
    async (request, reply) => {
      const comercio = request.comercioContext;
      const authUser = request.authUser;
      if (!comercio || !authUser) throw new AppError(403, "Acceso denegado.");
      const { usuarioId } = z9.object({ usuarioId: z9.string().uuid("ID inv\xE1lido") }).parse(request.params);
      const { estado } = z9.object({ estado: z9.enum(["activo", "inactivo"]) }).parse(request.body);
      if (usuarioId === authUser.sub && estado === "inactivo") {
        throw new AppError(422, "No puedes desactivar tu propio usuario.");
      }
      const [user] = await db.select().from(usuarios_comercio).where(
        and7(eq13(usuarios_comercio.id, usuarioId), eq13(usuarios_comercio.comercio_id, comercio.id))
      ).limit(1);
      if (!user) throw new AppError(404, "Usuario no encontrado en este comercio.");
      await db.update(usuarios_comercio).set({ estado }).where(eq13(usuarios_comercio.id, usuarioId));
      return reply.send({ ok: true, estado });
    }
  );
  app.get("/planes", async (request, reply) => {
    const comercio = request.comercioContext;
    if (!comercio) throw new AppError(403, "Contexto de comercio requerido.");
    const [planesActivos, solicitudes, subActivaRows] = await Promise.all([
      db.select().from(planes).where(eq13(planes.estado, "activo")).orderBy(planes.precio_mensual),
      db.select({
        id: solicitudes_plan.id,
        planId: solicitudes_plan.plan_id,
        planNombre: planes.nombre,
        periodoSolicitado: solicitudes_plan.periodo_solicitado,
        mensaje: solicitudes_plan.mensaje,
        estado: solicitudes_plan.estado,
        createdAt: solicitudes_plan.created_at
      }).from(solicitudes_plan).innerJoin(planes, eq13(solicitudes_plan.plan_id, planes.id)).where(eq13(solicitudes_plan.comercio_id, comercio.id)).orderBy(desc8(solicitudes_plan.created_at)),
      db.select({ periodoFacturacion: suscripciones.periodo_facturacion }).from(suscripciones).where(and7(eq13(suscripciones.comercio_id, comercio.id), eq13(suscripciones.estado, "activa"))).orderBy(desc8(suscripciones.created_at)).limit(1)
    ]);
    return reply.send({
      planActualId: comercio.planId,
      estadoComercio: comercio.estado,
      fechaVencimiento: comercio.fechaVencimiento,
      periodoFacturacionActual: subActivaRows[0]?.periodoFacturacion ?? null,
      planes: planesActivos.map((p) => ({
        id: p.id,
        nombre: p.nombre,
        precioMensual: p.precio_mensual,
        precioAnual: p.precio_anual,
        descripcion: p.descripcion,
        limiteClientes: p.limite_clientes,
        limiteTransacciones: p.limite_transacciones,
        limiteUsuarios: p.limite_usuarios,
        funcionalidades: p.funcionalidades,
        estado: p.estado
      })),
      solicitudes: solicitudes.map((s) => ({
        ...s,
        createdAt: s.createdAt.toISOString()
      }))
    });
  });
  app.post("/solicitudes-plan", async (request, reply) => {
    const comercio = request.comercioContext;
    const authUser = request.authUser;
    if (!comercio || !authUser) throw new AppError(403, "Acceso denegado.");
    if (authUser.rol !== "admin_comercio") {
      throw new AppError(403, "Solo el administrador del comercio puede solicitar planes.");
    }
    const body = solicitarPlanSchema.parse(request.body);
    const [plan] = await db.select().from(planes).where(and7(eq13(planes.id, body.planId), eq13(planes.estado, "activo"))).limit(1);
    if (!plan) {
      throw new AppError(404, "El plan seleccionado no est\xE1 disponible.");
    }
    const [solicitud] = await db.insert(solicitudes_plan).values({
      comercio_id: comercio.id,
      plan_id: body.planId,
      periodo_solicitado: body.periodoSolicitado,
      mensaje: body.mensaje ?? null,
      estado: "PENDIENTE"
    }).returning();
    await registrarAuditoria({
      usuarioId: authUser.sub,
      comercioId: comercio.id,
      operacion: "REQUEST_PLAN",
      entidad: "solicitudes_plan",
      registroId: solicitud?.id ?? null,
      datosNuevos: { planId: body.planId, periodo: body.periodoSolicitado }
    });
    await invalidateAdminDashboardCache();
    return reply.status(201).send({
      solicitud: solicitud ? {
        id: solicitud.id,
        planId: solicitud.plan_id,
        periodoSolicitado: solicitud.periodo_solicitado,
        estado: solicitud.estado,
        createdAt: solicitud.created_at.toISOString()
      } : null,
      mensaje: "Solicitud enviada correctamente. El administrador se pondr\xE1 en contacto para activar el plan."
    });
  });
  app.delete("/solicitudes-plan/:id", async (request, reply) => {
    const comercio = request.comercioContext;
    const authUser = request.authUser;
    if (!comercio || !authUser) throw new AppError(403, "Acceso denegado.");
    if (authUser.rol !== "admin_comercio") {
      throw new AppError(403, "Solo el administrador del comercio puede cancelar solicitudes.");
    }
    const { id } = z9.object({ id: z9.string().uuid("ID de solicitud inv\xE1lido") }).parse(request.params);
    const [eliminada] = await db.delete(solicitudes_plan).where(
      and7(
        eq13(solicitudes_plan.id, id),
        eq13(solicitudes_plan.comercio_id, comercio.id),
        eq13(solicitudes_plan.estado, "PENDIENTE")
      )
    ).returning();
    if (!eliminada) {
      throw new AppError(404, "Solicitud pendiente no encontrada.");
    }
    await invalidateAdminDashboardCache();
    return reply.send({ ok: true });
  });
  void comercios;
}

// apps/api/src/modules/comercio/mensajes.routes.ts
import { and as and8, asc as asc4, count as count8, eq as eq14 } from "drizzle-orm";
import { z as z10 } from "zod";
var enviarMensajeSchema2 = z10.object({
  contenido: z10.string().trim().max(1e3, "M\xE1ximo 1000 caracteres").optional().default(""),
  imagenBase64: z10.string().regex(/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i, "Formato de imagen inv\xE1lido").max(3e6, "La imagen excede el tama\xF1o m\xE1ximo permitido").optional()
}).refine((d) => d.contenido.length > 0 || Boolean(d.imagenBase64), {
  message: "Debes escribir un mensaje o adjuntar una imagen"
});
async function comercioMensajesRoutes(app) {
  app.get("/mensajes", async (request, reply) => {
    const comercio = request.comercioContext;
    if (!comercio) throw new AppError(403, "Contexto de comercio requerido.");
    const query = request.query;
    if (query.marcarLeidos === "1") {
      await db.update(mensajes_soporte).set({ leido: true }).where(
        and8(
          eq14(mensajes_soporte.comercio_id, comercio.id),
          eq14(mensajes_soporte.remitente_rol, "superadmin"),
          eq14(mensajes_soporte.leido, false)
        )
      );
    }
    const [lista, [noLeidosRow]] = await Promise.all([
      db.select().from(mensajes_soporte).where(eq14(mensajes_soporte.comercio_id, comercio.id)).orderBy(asc4(mensajes_soporte.created_at)),
      db.select({ total: count8(mensajes_soporte.id) }).from(mensajes_soporte).where(
        and8(
          eq14(mensajes_soporte.comercio_id, comercio.id),
          eq14(mensajes_soporte.remitente_rol, "superadmin"),
          eq14(mensajes_soporte.leido, false)
        )
      )
    ]);
    return reply.send({
      mensajes: lista.map((m) => ({
        id: m.id,
        comercioId: m.comercio_id,
        remitenteRol: m.remitente_rol,
        remitenteNombre: m.remitente_nombre,
        contenido: m.contenido,
        imagenBase64: m.imagen_base64 ?? null,
        leido: m.leido,
        createdAt: m.created_at.toISOString()
      })),
      noLeidos: Number(noLeidosRow?.total ?? 0),
      otroEscribiendo: estaEscribiendo(comercio.id, "superadmin")
    });
  });
  app.post("/mensajes/escribiendo", async (request, reply) => {
    const comercio = request.comercioContext;
    if (!comercio) throw new AppError(403, "Contexto de comercio requerido.");
    marcarEscribiendo(comercio.id, "admin_comercio");
    return reply.send({ ok: true });
  });
  app.post("/mensajes", async (request, reply) => {
    const comercio = request.comercioContext;
    const authUser = request.authUser;
    if (!comercio || !authUser) throw new AppError(403, "Acceso denegado.");
    const body = enviarMensajeSchema2.parse(request.body);
    const [nuevo] = await db.insert(mensajes_soporte).values({
      comercio_id: comercio.id,
      remitente_rol: "admin_comercio",
      remitente_id: authUser.sub,
      remitente_nombre: `${authUser.nombre} (${comercio.nombre})`.slice(0, 120),
      contenido: body.contenido,
      imagen_base64: body.imagenBase64 ?? null,
      leido: false
    }).returning();
    return reply.status(201).send({
      mensaje: nuevo ? {
        id: nuevo.id,
        comercioId: nuevo.comercio_id,
        remitenteRol: nuevo.remitente_rol,
        remitenteNombre: nuevo.remitente_nombre,
        contenido: nuevo.contenido,
        imagenBase64: nuevo.imagen_base64 ?? null,
        leido: nuevo.leido,
        createdAt: nuevo.created_at.toISOString()
      } : null
    });
  });
}

// apps/api/src/modules/comercio/index.ts
async function comercioModuleRoutes(app) {
  app.addHook("preHandler", requireComercio);
  await app.register(comercioDashboardRoutes);
  await app.register(comercioClientesRoutes);
  await app.register(comercioSellosRoutes);
  await app.register(comercioProgramaRoutes);
  await app.register(comercioMensajesRoutes);
}

// apps/api/src/app.ts
async function buildApp(options) {
  const useLogger = options?.logger ?? env.NODE_ENV === "development";
  const app = Fastify({
    bodyLimit: 5 * 1024 * 1024,
    trustProxy: env.NODE_ENV === "production",
    logger: useLogger ? {
      transport: {
        target: "pino-pretty",
        options: { colorize: true }
      }
    } : false
  });
  await app.register(helmet, {
    crossOriginResourcePolicy: { policy: "cross-origin" }
  });
  await app.register(rateLimit, {
    global: true,
    max: 120,
    timeWindow: "1 minute",
    errorResponseBuilder: () => ({
      error: "Demasiadas solicitudes. Intenta nuevamente en un minuto."
    })
  });
  await app.register(cors, {
    origin: env.CORS_ORIGIN,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]
  });
  await app.register(cookie, {
    secret: env.COOKIE_SECRET
  });
  await app.register(jwt, {
    secret: env.JWT_SECRET
  });
  await app.register(multipart, {
    limits: {
      fileSize: 2 * 1024 * 1024 + 1024,
      // 2 MB + margen mínimo
      files: 1
    }
  });
  await fs3.mkdir(env.STORAGE_PATH, { recursive: true });
  await app.register(fastifyStatic, {
    root: env.STORAGE_PATH,
    prefix: "/uploads/",
    decorateReply: false,
    setHeaders: (res) => {
      res.header("X-Content-Type-Options", "nosniff");
      res.header("Cache-Control", "public, max-age=86400, immutable");
    }
  });
  app.setErrorHandler((err, _request, reply) => {
    if (err instanceof ZodError) {
      return reply.status(422).send({
        error: "Datos de entrada inv\xE1lidos.",
        fields: formatZodErrors(err)
      });
    }
    if (err instanceof AppError) {
      return reply.status(err.statusCode).send({
        error: err.message,
        ...err.fields ? { fields: err.fields } : {},
        ...err.code ? { code: err.code } : {}
      });
    }
    const fastifyErr = err;
    if (fastifyErr.code === "FST_REQ_FILE_TOO_LARGE") {
      return reply.status(422).send({ error: "El archivo supera el tama\xF1o m\xE1ximo de 2 MB." });
    }
    if (fastifyErr.statusCode && fastifyErr.statusCode < 500) {
      return reply.status(fastifyErr.statusCode).send({
        error: fastifyErr.message ?? "Solicitud inv\xE1lida."
      });
    }
    app.log.error(err);
    return reply.status(500).send({ error: "Error interno del servidor." });
  });
  app.get("/health", () => {
    return { status: "ok", timestamp: (/* @__PURE__ */ new Date()).toISOString() };
  });
  await app.register(authRoutes);
  await app.register(publicRoutes);
  await app.register(adminModuleRoutes, { prefix: "/admin" });
  await app.register(comercioModuleRoutes, { prefix: "/comercio" });
  return app;
}

// apps/api/api/index.ts
var appPromise = null;
async function handler(req, res) {
  if (!appPromise) {
    appPromise = buildApp({ logger: false }).then(async (app2) => {
      await app2.ready();
      return app2;
    });
  }
  const app = await appPromise;
  app.server.emit("request", req, res);
}
export {
  handler as default
};
