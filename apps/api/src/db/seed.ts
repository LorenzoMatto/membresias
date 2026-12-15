import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import '../config/env.js';
import { db, sql } from './index.js';
import {
  usuarios_superadmin,
  planes,
  metodos_pago,
  comercios,
  usuarios_comercio,
  programas_fidelizacion,
  suscripciones,
  pagos,
  clientes,
  tarjetas,
  sellos,
  transacciones,
  estado_historial,
} from './schema/index.js';
import { hashPassword } from '../lib/password.js';
import { addDaysUtc, todayUtcDateString } from '../lib/dates.js';

async function seed(): Promise<void> {
  console.log('Iniciando seed de base de datos...');
  const today = todayUtcDateString();

  // 1. Superadmin
  const existingAdmin = await db
    .select()
    .from(usuarios_superadmin)
    .where(eq(usuarios_superadmin.username, 'superadmin'));

  if (existingAdmin.length === 0) {
    await db.insert(usuarios_superadmin).values({
      username: 'superadmin',
      nombre: 'Administrador General',
      email: 'admin@fidelizacion.local',
      password_hash: await hashPassword('Superadmin2026!'),
      estado: 'activo',
    });
    console.log('✓ Superadmin creado (usuario: superadmin / Superadmin2026!)');
  }

  // 2. Métodos de pago configurables
  const metodosBase = [
    { codigo: 'EFECTIVO', nombre: 'Efectivo' },
    { codigo: 'TRANSFERENCIA', nombre: 'Transferencia bancaria' },
    { codigo: 'TARJETA', nombre: 'Tarjeta de débito/crédito' },
    { codigo: 'OTRO', nombre: 'Otros' },
  ];

  for (const m of metodosBase) {
    await db
      .insert(metodos_pago)
      .values({ ...m, activo: true })
      .onConflictDoNothing();
  }

  // 3. Planes
  let [planEmprendedor] = await db
    .select()
    .from(planes)
    .where(eq(planes.nombre, 'Plan Emprendedor'));

  if (!planEmprendedor) {
    [planEmprendedor] = await db
      .insert(planes)
      .values({
        nombre: 'Plan Emprendedor',
        precio_mensual: '150000',
        precio_anual: '1500000',
        descripcion: 'Ideal para cafeterías, barberías y comercios locales en crecimiento.',
        limite_clientes: 500,
        limite_transacciones: 2000,
        limite_usuarios: 3,
        funcionalidades: [
          'Tarjeta digital personalizable',
          'QR público en mostrador (PNG y PDF)',
          'Escáner QR desde celular o PC',
          'Historial de sellos y canjes',
        ],
        estado: 'activo',
      })
      .returning();
  }

  let [planPro] = await db.select().from(planes).where(eq(planes.nombre, 'Plan Pro'));
  if (!planPro) {
    [planPro] = await db
      .insert(planes)
      .values({
        nombre: 'Plan Pro',
        precio_mensual: '250000',
        precio_anual: '2500000',
        descripcion: 'Para comercios consolidados con alto volumen y múltiples empleados.',
        limite_clientes: null,
        limite_transacciones: null,
        limite_usuarios: 10,
        funcionalidades: [
          'Clientes y sellos ilimitados',
          'Hasta 10 usuarios empleados',
          'Tarjeta digital con marca propia',
          'Soporte prioritario',
        ],
        estado: 'activo',
      })
      .returning();
  }

  if (!planEmprendedor || !planPro) {
    throw new Error('No se pudieron inicializar los planes base');
  }

  // 4. Comercio 1: Café Aroma (CLIENTE_ACTIVO)
  const [existingCafe] = await db.select().from(comercios).where(eq(comercios.slug, 'cafe-aroma'));

  if (!existingCafe) {
    const cafePass = await hashPassword('Comercio2026!');
    const vencimientoCafe = addDaysUtc(today, 25);

    const [cafe] = await db
      .insert(comercios)
      .values({
        nombre: 'Café Aroma',
        nombre_responsable: 'Laura Gómez',
        telefono: '1155443322',
        email: 'contacto@cafearoma.local',
        slug: 'cafe-aroma',
        username: 'cafearoma',
        password_hash: cafePass,
        estado: 'CLIENTE_ACTIVO',
        plan_id: planEmprendedor.id,
        fecha_vencimiento: vencimientoCafe,
      })
      .returning();

    if (cafe) {
      await db.insert(estado_historial).values({
        comercio_id: cafe.id,
        estado_anterior: null,
        estado_nuevo: 'CLIENTE_ACTIVO',
        motivo: 'Alta inicial con suscripción activa (seed)',
      });

      const [adminCafe] = await db
        .insert(usuarios_comercio)
        .values({
          comercio_id: cafe.id,
          nombre: 'Laura Gómez',
          username: 'cafearoma',
          password_hash: cafePass,
          rol: 'admin_comercio',
          estado: 'activo',
        })
        .returning();

      await db.insert(usuarios_comercio).values({
        comercio_id: cafe.id,
        nombre: 'Marcos Cajero',
        username: 'marcos_cafe',
        password_hash: await hashPassword('Empleado2026!'),
        rol: 'empleado',
        estado: 'activo',
      });

      const [progCafe] = await db
        .insert(programas_fidelizacion)
        .values({
          comercio_id: cafe.id,
          nombre: 'Club Café Aroma',
          sellos_necesarios: 8,
          descripcion_recompensa: '1 Café de especialidad grande + 1 medialuna gratis',
          color_primario: '#c08457',
          color_secundario: '#1f1612',
          estado: 'activo',
        })
        .returning();

      const [subCafe] = await db
        .insert(suscripciones)
        .values({
          comercio_id: cafe.id,
          plan_id: planEmprendedor.id,
          tipo: 'SUSCRIPCION',
          periodo_facturacion: 'MENSUAL',
          importe: '150000',
          metodo_pago: 'TRANSFERENCIA',
          fecha_inicio: addDaysUtc(today, -5),
          fecha_vencimiento: vencimientoCafe,
          estado: 'activa',
        })
        .returning();

      if (subCafe) {
        await db.insert(pagos).values({
          comercio_id: cafe.id,
          plan_id: planEmprendedor.id,
          suscripcion_id: subCafe.id,
          importe: '150000',
          fecha_pago: addDaysUtc(today, -5),
          fecha_vencimiento_resultante: vencimientoCafe,
          metodo_pago: 'TRANSFERENCIA',
          observaciones: 'Primer mes abonado por transferencia',
          estado: 'PAGADO',
        });
      }

      if (adminCafe && progCafe) {
        // Cliente con tarjeta en progreso (4/8)
        const [cli1] = await db
          .insert(clientes)
          .values({
            comercio_id: cafe.id,
            telefono: '1122334455',
            nombre: 'Sofía Martínez',
            token_enlace: randomUUID(),
          })
          .returning();

        if (cli1) {
          const [tarj1] = await db
            .insert(tarjetas)
            .values({
              cliente_id: cli1.id,
              comercio_id: cafe.id,
              programa_id: progCafe.id,
              sellos_necesarios_snapshot: progCafe.sellos_necesarios,
              recompensa_snapshot: progCafe.descripcion_recompensa,
              sellos_acumulados: 4,
              estado: 'activa',
            })
            .returning();

          if (tarj1) {
            for (let i = 0; i < 4; i++) {
              const txId = randomUUID();
              const [s] = await db
                .insert(sellos)
                .values({
                  transaction_id: txId,
                  tarjeta_id: tarj1.id,
                  cliente_id: cli1.id,
                  comercio_id: cafe.id,
                  empleado_id: adminCafe.id,
                })
                .returning();
              if (s) {
                await db.insert(transacciones).values({
                  transaction_id: txId,
                  comercio_id: cafe.id,
                  cliente_id: cli1.id,
                  tarjeta_id: tarj1.id,
                  usuario_id: adminCafe.id,
                  tipo: 'SELLO',
                  referencia_id: s.id,
                  descripcion: 'Sello acreditado en Club Café Aroma',
                });
              }
            }
          }
        }

        // Cliente con tarjeta completada (8/8) lista para canje
        const [cli2] = await db
          .insert(clientes)
          .values({
            comercio_id: cafe.id,
            telefono: '1166778899',
            nombre: 'Diego Fernández',
            token_enlace: randomUUID(),
          })
          .returning();

        if (cli2) {
          const [tarj2] = await db
            .insert(tarjetas)
            .values({
              cliente_id: cli2.id,
              comercio_id: cafe.id,
              programa_id: progCafe.id,
              sellos_necesarios_snapshot: progCafe.sellos_necesarios,
              recompensa_snapshot: progCafe.descripcion_recompensa,
              sellos_acumulados: 8,
              estado: 'completada',
            })
            .returning();

          if (tarj2) {
            for (let i = 0; i < 8; i++) {
              const txId = randomUUID();
              const [s] = await db
                .insert(sellos)
                .values({
                  transaction_id: txId,
                  tarjeta_id: tarj2.id,
                  cliente_id: cli2.id,
                  comercio_id: cafe.id,
                  empleado_id: adminCafe.id,
                })
                .returning();
              if (s) {
                await db.insert(transacciones).values({
                  transaction_id: txId,
                  comercio_id: cafe.id,
                  cliente_id: cli2.id,
                  tarjeta_id: tarj2.id,
                  usuario_id: adminCafe.id,
                  tipo: 'SELLO',
                  referencia_id: s.id,
                  descripcion: 'Sello acreditado en Club Café Aroma',
                });
              }
            }
          }
        }
      }
      console.log('✓ Comercio demo 1 creado: cafearoma / Comercio2026!');
    }
  }

  // 5. Comercio 2: Barbería El Clásico (PRUEBA_ACTIVA)
  const [existingBarberia] = await db
    .select()
    .from(comercios)
    .where(eq(comercios.slug, 'barberia-el-clasico'));

  if (!existingBarberia) {
    const barbPass = await hashPassword('Prueba2026!');
    const vencimientoPrueba = addDaysUtc(today, 14);

    const [barberia] = await db
      .insert(comercios)
      .values({
        nombre: 'Barbería El Clásico',
        nombre_responsable: 'Julio Paredes',
        telefono: '1199887766',
        email: 'julio@elclasico.local',
        slug: 'barberia-el-clasico',
        username: 'barberia',
        password_hash: barbPass,
        estado: 'PRUEBA_ACTIVA',
        plan_id: planPro.id,
        fecha_inicio_prueba: today,
        fecha_vencimiento: vencimientoPrueba,
      })
      .returning();

    if (barberia) {
      await db.insert(estado_historial).values({
        comercio_id: barberia.id,
        estado_anterior: null,
        estado_nuevo: 'PRUEBA_ACTIVA',
        motivo: 'Alta inicial en prueba gratuita de 15 días (seed)',
      });

      await db.insert(usuarios_comercio).values({
        comercio_id: barberia.id,
        nombre: 'Julio Paredes',
        username: 'barberia',
        password_hash: barbPass,
        rol: 'admin_comercio',
        estado: 'activo',
      });

      await db.insert(programas_fidelizacion).values({
        comercio_id: barberia.id,
        nombre: 'Tarjeta VIP Barbería',
        sellos_necesarios: 6,
        descripcion_recompensa: '1 Corte + Perfilado de barba sin cargo',
        color_primario: '#10b981',
        color_secundario: '#0f172a',
        estado: 'activo',
      });

      await db.insert(suscripciones).values({
        comercio_id: barberia.id,
        plan_id: planPro.id,
        tipo: 'PRUEBA',
        periodo_facturacion: 'PRUEBA',
        importe: '0.00',
        metodo_pago: null,
        fecha_inicio: today,
        fecha_vencimiento: vencimientoPrueba,
        estado: 'activa',
      });

      console.log('✓ Comercio demo 2 creado: barberia / Prueba2026! (PRUEBA_ACTIVA)');
    }
  }

  console.log('Seed completado correctamente.');
}

seed()
  .catch((err) => {
    console.error('Error ejecutando seed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await sql.end();
  });
