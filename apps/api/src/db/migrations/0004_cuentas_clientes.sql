CREATE TABLE "cuentas_clientes" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "telefono" varchar(15) NOT NULL,
  "nombre" varchar(120) NOT NULL,
  "pin_hash" varchar(255) NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "cuentas_clientes_telefono_idx" ON "cuentas_clientes" USING btree ("telefono");
--> statement-breakpoint
ALTER TABLE "clientes" ADD COLUMN "cuenta_id" uuid;
--> statement-breakpoint
ALTER TABLE "clientes" ADD CONSTRAINT "clientes_cuenta_id_cuentas_clientes_id_fk" FOREIGN KEY ("cuenta_id") REFERENCES "public"."cuentas_clientes"("id") ON DELETE no action ON UPDATE no action;
