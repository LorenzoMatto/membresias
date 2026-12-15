ALTER TABLE "programas_fidelizacion" ADD COLUMN "usar_logo_como_sello" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "programas_fidelizacion" ADD COLUMN "visibilidad_premios" varchar(30) DEFAULT 'SIEMPRE' NOT NULL;--> statement-breakpoint
ALTER TABLE "programas_fidelizacion" ADD COLUMN "premios_casillas" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "tarjetas" ADD COLUMN "premios_raspados" jsonb DEFAULT '[]'::jsonb NOT NULL;