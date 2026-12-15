CREATE TABLE "audit_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid,
	"comercio_id" uuid,
	"operacion" varchar(100) NOT NULL,
	"entidad" varchar(100) NOT NULL,
	"registro_id" uuid,
	"datos_anteriores" jsonb,
	"datos_nuevos" jsonb,
	"ocurrido_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "canjes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"transaction_id" uuid NOT NULL,
	"tarjeta_id" uuid NOT NULL,
	"cliente_id" uuid NOT NULL,
	"comercio_id" uuid NOT NULL,
	"empleado_id" uuid NOT NULL,
	"descripcion_recompensa" varchar(200) NOT NULL,
	"canjeado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "clientes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"comercio_id" uuid NOT NULL,
	"telefono" varchar(15) NOT NULL,
	"nombre" varchar(255),
	"token_enlace" varchar(255) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "comercios" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nombre" varchar(255) NOT NULL,
	"nombre_responsable" varchar(255) NOT NULL,
	"telefono" varchar(50) NOT NULL,
	"email" varchar(255) NOT NULL,
	"slug" varchar(255) NOT NULL,
	"username" varchar(100) NOT NULL,
	"password_hash" varchar(255) NOT NULL,
	"estado" varchar(50) DEFAULT 'PRUEBA_ACTIVA' NOT NULL,
	"plan_id" uuid,
	"fecha_inicio_prueba" date,
	"fecha_vencimiento" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "comercios_email_unique" UNIQUE("email"),
	CONSTRAINT "comercios_slug_unique" UNIQUE("slug"),
	CONSTRAINT "comercios_username_unique" UNIQUE("username")
);
--> statement-breakpoint
CREATE TABLE "estado_historial" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"comercio_id" uuid NOT NULL,
	"estado_anterior" varchar(50),
	"estado_nuevo" varchar(50) NOT NULL,
	"motivo" text,
	"usuario_id" uuid,
	"cambiado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "planes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nombre" varchar(255) NOT NULL,
	"precio_mensual" numeric(10, 2) NOT NULL,
	"precio_anual" numeric(10, 2),
	"descripcion" text,
	"limite_clientes" integer,
	"limite_transacciones" integer,
	"limite_usuarios" integer,
	"funcionalidades" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"estado" varchar(50) DEFAULT 'activo' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "planes_nombre_unique" UNIQUE("nombre")
);
--> statement-breakpoint
CREATE TABLE "usuarios_superadmin" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"username" varchar(100) NOT NULL,
	"nombre" varchar(255) NOT NULL,
	"email" varchar(255) NOT NULL,
	"password_hash" varchar(255) NOT NULL,
	"estado" varchar(50) DEFAULT 'activo' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "usuarios_superadmin_username_unique" UNIQUE("username"),
	CONSTRAINT "usuarios_superadmin_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "usuarios_comercio" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"comercio_id" uuid NOT NULL,
	"nombre" varchar(255) DEFAULT 'Usuario' NOT NULL,
	"username" varchar(100) NOT NULL,
	"password_hash" varchar(255) NOT NULL,
	"rol" varchar(50) NOT NULL,
	"estado" varchar(50) DEFAULT 'activo' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "usuarios_comercio_username_unique" UNIQUE("username")
);
--> statement-breakpoint
CREATE TABLE "suscripciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"comercio_id" uuid NOT NULL,
	"plan_id" uuid,
	"tipo" varchar(20) DEFAULT 'SUSCRIPCION' NOT NULL,
	"periodo_facturacion" varchar(30) DEFAULT 'MENSUAL' NOT NULL,
	"importe" numeric(10, 2) DEFAULT '0.00' NOT NULL,
	"metodo_pago" varchar(100),
	"fecha_inicio" date NOT NULL,
	"fecha_vencimiento" date NOT NULL,
	"estado" varchar(50) DEFAULT 'activa' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "metodos_pago" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"codigo" varchar(50) NOT NULL,
	"nombre" varchar(100) NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "metodos_pago_codigo_unique" UNIQUE("codigo"),
	CONSTRAINT "metodos_pago_nombre_unique" UNIQUE("nombre")
);
--> statement-breakpoint
CREATE TABLE "pagos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"comercio_id" uuid NOT NULL,
	"plan_id" uuid NOT NULL,
	"suscripcion_id" uuid,
	"importe" numeric(10, 2) NOT NULL,
	"fecha_pago" date NOT NULL,
	"fecha_vencimiento_resultante" date,
	"metodo_pago" varchar(100) NOT NULL,
	"observaciones" text,
	"estado" varchar(50) DEFAULT 'PAGADO' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "solicitudes_plan" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"comercio_id" uuid NOT NULL,
	"plan_id" uuid NOT NULL,
	"periodo_solicitado" varchar(30) DEFAULT 'MENSUAL' NOT NULL,
	"mensaje" text,
	"estado" varchar(30) DEFAULT 'PENDIENTE' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"atendida_en" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "programas_fidelizacion" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"comercio_id" uuid NOT NULL,
	"nombre" varchar(60) NOT NULL,
	"sellos_necesarios" integer NOT NULL,
	"descripcion_recompensa" varchar(200) NOT NULL,
	"logo_url" varchar(500),
	"color_primario" varchar(7) DEFAULT '#4f46e5' NOT NULL,
	"color_secundario" varchar(7) DEFAULT '#0f172a' NOT NULL,
	"estado" varchar(50) DEFAULT 'activo' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tarjetas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cliente_id" uuid NOT NULL,
	"comercio_id" uuid NOT NULL,
	"programa_id" uuid NOT NULL,
	"sellos_necesarios_snapshot" integer NOT NULL,
	"recompensa_snapshot" varchar(200),
	"sellos_acumulados" integer DEFAULT 0 NOT NULL,
	"estado" varchar(50) DEFAULT 'activa' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sellos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"transaction_id" uuid NOT NULL,
	"tarjeta_id" uuid NOT NULL,
	"cliente_id" uuid NOT NULL,
	"comercio_id" uuid NOT NULL,
	"empleado_id" uuid NOT NULL,
	"acreditado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "transacciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"transaction_id" uuid NOT NULL,
	"comercio_id" uuid NOT NULL,
	"cliente_id" uuid NOT NULL,
	"tarjeta_id" uuid NOT NULL,
	"usuario_id" uuid NOT NULL,
	"tipo" varchar(20) NOT NULL,
	"referencia_id" uuid NOT NULL,
	"descripcion" varchar(255) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_comercio_id_comercios_id_fk" FOREIGN KEY ("comercio_id") REFERENCES "public"."comercios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "canjes" ADD CONSTRAINT "canjes_tarjeta_id_tarjetas_id_fk" FOREIGN KEY ("tarjeta_id") REFERENCES "public"."tarjetas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "canjes" ADD CONSTRAINT "canjes_cliente_id_clientes_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "canjes" ADD CONSTRAINT "canjes_comercio_id_comercios_id_fk" FOREIGN KEY ("comercio_id") REFERENCES "public"."comercios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "canjes" ADD CONSTRAINT "canjes_empleado_id_usuarios_comercio_id_fk" FOREIGN KEY ("empleado_id") REFERENCES "public"."usuarios_comercio"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clientes" ADD CONSTRAINT "clientes_comercio_id_comercios_id_fk" FOREIGN KEY ("comercio_id") REFERENCES "public"."comercios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comercios" ADD CONSTRAINT "comercios_plan_id_planes_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."planes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "estado_historial" ADD CONSTRAINT "estado_historial_comercio_id_comercios_id_fk" FOREIGN KEY ("comercio_id") REFERENCES "public"."comercios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "usuarios_comercio" ADD CONSTRAINT "usuarios_comercio_comercio_id_comercios_id_fk" FOREIGN KEY ("comercio_id") REFERENCES "public"."comercios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "suscripciones" ADD CONSTRAINT "suscripciones_comercio_id_comercios_id_fk" FOREIGN KEY ("comercio_id") REFERENCES "public"."comercios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "suscripciones" ADD CONSTRAINT "suscripciones_plan_id_planes_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."planes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pagos" ADD CONSTRAINT "pagos_comercio_id_comercios_id_fk" FOREIGN KEY ("comercio_id") REFERENCES "public"."comercios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pagos" ADD CONSTRAINT "pagos_plan_id_planes_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."planes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pagos" ADD CONSTRAINT "pagos_suscripcion_id_suscripciones_id_fk" FOREIGN KEY ("suscripcion_id") REFERENCES "public"."suscripciones"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "solicitudes_plan" ADD CONSTRAINT "solicitudes_plan_comercio_id_comercios_id_fk" FOREIGN KEY ("comercio_id") REFERENCES "public"."comercios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "solicitudes_plan" ADD CONSTRAINT "solicitudes_plan_plan_id_planes_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."planes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "programas_fidelizacion" ADD CONSTRAINT "programas_fidelizacion_comercio_id_comercios_id_fk" FOREIGN KEY ("comercio_id") REFERENCES "public"."comercios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tarjetas" ADD CONSTRAINT "tarjetas_cliente_id_clientes_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tarjetas" ADD CONSTRAINT "tarjetas_comercio_id_comercios_id_fk" FOREIGN KEY ("comercio_id") REFERENCES "public"."comercios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tarjetas" ADD CONSTRAINT "tarjetas_programa_id_programas_fidelizacion_id_fk" FOREIGN KEY ("programa_id") REFERENCES "public"."programas_fidelizacion"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sellos" ADD CONSTRAINT "sellos_tarjeta_id_tarjetas_id_fk" FOREIGN KEY ("tarjeta_id") REFERENCES "public"."tarjetas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sellos" ADD CONSTRAINT "sellos_cliente_id_clientes_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sellos" ADD CONSTRAINT "sellos_comercio_id_comercios_id_fk" FOREIGN KEY ("comercio_id") REFERENCES "public"."comercios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sellos" ADD CONSTRAINT "sellos_empleado_id_usuarios_comercio_id_fk" FOREIGN KEY ("empleado_id") REFERENCES "public"."usuarios_comercio"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transacciones" ADD CONSTRAINT "transacciones_comercio_id_comercios_id_fk" FOREIGN KEY ("comercio_id") REFERENCES "public"."comercios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transacciones" ADD CONSTRAINT "transacciones_cliente_id_clientes_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transacciones" ADD CONSTRAINT "transacciones_tarjeta_id_tarjetas_id_fk" FOREIGN KEY ("tarjeta_id") REFERENCES "public"."tarjetas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transacciones" ADD CONSTRAINT "transacciones_usuario_id_usuarios_comercio_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios_comercio"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "audit_log_comercio_fecha_idx" ON "audit_log" USING btree ("comercio_id","ocurrido_en");--> statement-breakpoint
CREATE UNIQUE INDEX "canjes_transaction_id_idx" ON "canjes" USING btree ("transaction_id");--> statement-breakpoint
CREATE UNIQUE INDEX "canjes_tarjeta_id_idx" ON "canjes" USING btree ("tarjeta_id");--> statement-breakpoint
CREATE INDEX "canjes_comercio_fecha_idx" ON "canjes" USING btree ("comercio_id","canjeado_en");--> statement-breakpoint
CREATE UNIQUE INDEX "clientes_comercio_telefono_idx" ON "clientes" USING btree ("comercio_id","telefono");--> statement-breakpoint
CREATE UNIQUE INDEX "clientes_token_enlace_idx" ON "clientes" USING btree ("token_enlace");--> statement-breakpoint
CREATE INDEX "clientes_comercio_nombre_idx" ON "clientes" USING btree ("comercio_id","nombre");--> statement-breakpoint
CREATE INDEX "programas_comercio_idx" ON "programas_fidelizacion" USING btree ("comercio_id");--> statement-breakpoint
CREATE INDEX "tarjetas_cliente_comercio_estado_idx" ON "tarjetas" USING btree ("cliente_id","comercio_id","estado");--> statement-breakpoint
CREATE UNIQUE INDEX "sellos_transaction_id_idx" ON "sellos" USING btree ("transaction_id");--> statement-breakpoint
CREATE INDEX "sellos_tarjeta_id_idx" ON "sellos" USING btree ("tarjeta_id");--> statement-breakpoint
CREATE INDEX "sellos_comercio_fecha_idx" ON "sellos" USING btree ("comercio_id","acreditado_en");--> statement-breakpoint
CREATE UNIQUE INDEX "transacciones_transaction_id_idx" ON "transacciones" USING btree ("transaction_id");--> statement-breakpoint
CREATE INDEX "transacciones_comercio_fecha_idx" ON "transacciones" USING btree ("comercio_id","created_at");