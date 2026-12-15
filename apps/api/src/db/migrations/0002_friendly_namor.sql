CREATE TABLE "mensajes_soporte" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"comercio_id" uuid NOT NULL,
	"remitente_rol" varchar(30) NOT NULL,
	"remitente_id" uuid NOT NULL,
	"remitente_nombre" varchar(120) NOT NULL,
	"contenido" text NOT NULL,
	"leido" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "mensajes_soporte" ADD CONSTRAINT "mensajes_soporte_comercio_id_comercios_id_fk" FOREIGN KEY ("comercio_id") REFERENCES "public"."comercios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "mensajes_comercio_fecha_idx" ON "mensajes_soporte" USING btree ("comercio_id","created_at");