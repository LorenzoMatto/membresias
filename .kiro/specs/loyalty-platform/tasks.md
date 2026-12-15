# Implementation Plan: Loyalty Platform

## Overview

Plan de implementación para la plataforma SaaS multitenant de fidelización digital. Cubre backend (Fastify + PostgreSQL + Redis), tres frontends (PWA del Cliente, Panel del Comercio, Panel del Superadmin) y la infraestructura de tareas programadas.

## Tasks

- [x] 1. Configurar monorepo y estructura base del proyecto
  - [x] 1.1 Inicializar monorepo con workspaces: `apps/api`, `apps/pwa`, `apps/panel-comercio`, `apps/panel-admin`, `packages/shared`
    _Requirements: 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17_
  - [x] 1.2 Configurar TypeScript estricto, ESLint y Prettier en todos los workspaces
    _Requirements: 14, 17_
  - [x] 1.3 Crear `docker-compose.yml` con servicios PostgreSQL y Redis para desarrollo local
    _Requirements: 14, 15_
  - [x] 1.4 Configurar variables de entorno: `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET`, `REFRESH_TOKEN_SECRET`, `STORAGE_PATH`, `APP_DOMAIN`
    _Requirements: 14, 15_

- [ ] 2. Definir esquemas de base de datos y migraciones
  - [ ] 2.1 Instalar y configurar Drizzle ORM con driver de PostgreSQL
    _Requirements: 3, 4, 15_
  - [ ] 2.2 Definir esquema de tablas: `comercios`, `planes`, `usuarios_comercio`, `estado_historial`
    _Requirements: 8, 11, 14, 15_
  - [ ] 2.3 Definir esquema de tablas: `programas_fidelizacion`, `clientes`, `tarjetas`, `sellos`, `canjes`
    _Requirements: 1, 2, 3, 4, 5_
  - [ ] 2.4 Definir esquema de tablas: `suscripciones`, `pagos`, `audit_log`
    _Requirements: 10, 12, 13, 15_
  - [ ] 2.5 Crear índices: `sellos.transaction_id` (UNIQUE), `clientes(comercio_id, telefono)` (UNIQUE), `tarjetas(cliente_id, comercio_id, estado)`, `clientes.token_enlace` (UNIQUE)
    _Requirements: 3, 1, 2, 17_
  - [ ] 2.6 Generar y aplicar migración inicial con Drizzle Kit
    _Requirements: 2, 3, 4_
  - [ ] 2.7 Crear script de seed: 1 Superadmin, 2 Comercios, 1 Plan, Empleados, Clientes con Tarjetas en distintos estados
    _Requirements: 8, 10, 14_

- [ ] 3. Implementar módulo Autenticador (backend)
  - [ ] 3.1 Implementar `POST /auth/login`: validar credenciales, comprobar bloqueo Redis, incrementar contador de fallos, emitir JWT access (15 min) + refresh httpOnly cookie (7 días)
    _Requirements: 14_
  - [ ] 3.2 Implementar lógica de bloqueo: tras 3 intentos fallidos escribir `login:blocked:{username}` en Redis TTL 300 s; restablecer contador al expirar
    _Requirements: 14_
  - [ ] 3.3 Implementar `POST /auth/refresh` y `POST /auth/logout` (blacklist del refresh token en Redis)
    _Requirements: 14_
  - [ ] 3.4 Implementar middleware de guardia JWT: extraer `usuario_id`, `comercio_id`, `rol` del token y adjuntarlos al contexto de la petición
    _Requirements: 14, 15_
  - [ ] 3.5 Implementar middleware de guardia multitenant: comparar `comercio_id` del token con el recurso solicitado; devolver HTTP 403 si difieren
    _Requirements: 14, 15_
  - [ ] 3.6 Almacenar contraseñas con bcrypt cost 12 en creación de Comercios y usuarios
    _Requirements: 14_
  - [ ] 3.7 Escribir tests de integración: login correcto, bloqueo tras 3 fallos, desbloqueo tras 300 s, refresh y logout
    _Requirements: 14_

- [ ] 4. Implementar gestión de Planes (backend)
  - [ ] 4.1 Implementar `POST /admin/planes`: validar campos (nombre único, rangos de precio, límites) y crear registro
    _Requirements: 11_
  - [ ] 4.2 Implementar `PUT /admin/planes/:id`: mismas validaciones, conservar asociaciones con Comercios
    _Requirements: 11_
  - [ ] 4.3 Implementar `GET /admin/planes`: listar con nombre, precios, estado y conteo de Comercios asignados
    _Requirements: 11_
  - [ ] 4.4 Implementar `DELETE /admin/planes/:id`: rechazar HTTP 409 si tiene Comercios activos asignados e incluir lista de nombres
    _Requirements: 11_
  - [ ] 4.5 Escribir tests de integración: CRUD de planes, unicidad de nombre, bloqueo de eliminación
    _Requirements: 11_

- [ ] 5. Implementar gestión de Comercios y ciclo de vida (backend)
  - [ ] 5.1 Implementar `POST /admin/comercios`: validar campos, rechazar email duplicado, generar credenciales automáticas (username + password ≥10 chars), presentarlas una única vez
    _Requirements: 8_
  - [ ] 5.2 Implementar `PUT /admin/comercios/:id`: mismas validaciones de registro, no modificar si hay errores
    _Requirements: 8_
  - [ ] 5.3 Implementar `PUT /admin/comercios/:id/estado`: validar transiciones permitidas, escribir en `estado_historial`, bloquear o restaurar acceso según estado nuevo
    _Requirements: 8_
  - [ ] 5.4 Implementar `GET /admin/comercios/:id`: devolver detalle con `estado_historial`, suscripciones y pagos
    _Requirements: 8_
  - [ ] 5.5 Disparar creación de QR_Publico al registrar un Comercio (llamar al Módulo Generador_QR)
    _Requirements: 6_
  - [ ] 5.6 Escribir tests de integración: registro con email duplicado, transiciones de estado válidas e inválidas, bloqueo y restauración de acceso
    _Requirements: 8_

- [ ] 6. Implementar módulo Generador_QR (backend)
  - [ ] 6.1 Implementar función `generarQRPublico(comercio_id)`: genera URL canónica, la almacena y devuelve buffer PNG mediante `qrcode`
    _Requirements: 6_
  - [ ] 6.2 Implementar `GET /comercio/qr-publico?format=png`: devuelve imagen PNG del QR_Publico
    _Requirements: 6_
  - [ ] 6.3 Implementar `GET /comercio/qr-publico?format=pdf`: genera PDF con `pdfkit` que incluye QR + nombre del Comercio
    _Requirements: 6_
  - [ ] 6.4 Implementar `GET /public/qr-personal/:cliente_id/:comercio_id`: firma JWT con `{cliente_id, comercio_id, nonce, exp: now+300}` y devuelve imagen QR
    _Requirements: 1, 6_
  - [ ] 6.5 Implementar verificación de QR_Personal en el Motor_de_Sellos: decodificar JWT, validar `exp` y `comercio_id`
    _Requirements: 3, 6_
  - [ ] 6.6 Escribir tests unitarios para generación y verificación de QR_Personal (expirado, comercio incorrecto, nonce inválido)
    _Requirements: 3, 6_

- [ ] 7. Implementar acceso del Cliente mediante QR público (backend + PWA)
  - [ ] 7.1 Implementar `GET /public/comercio/:slug`: devolver datos del Comercio y estado del Programa; si está SUSPENDIDO o SUSCRIPCION_VENCIDA devolver mensaje de no disponible
    _Requirements: 1, 6_
  - [ ] 7.2 Implementar `POST /public/cliente/identificar`: validar teléfono (7–15 dígitos), buscar o crear Cliente + Tarjeta, devolver token de enlace; si el Programa no está activo devolver error específico
    _Requirements: 1_
  - [ ] 7.3 Implementar `GET /public/tarjeta/:token`: buscar Tarjeta por token de enlace; si no existe devolver mensaje de enlace inválido
    _Requirements: 2_
  - [ ] 7.4 Crear página de identificación del Portal del Cliente (PWA): campo de teléfono con validación, logo y nombre del Comercio
    _Requirements: 1_
  - [ ] 7.5 Crear vista de Tarjeta en el Portal del Cliente: nombre del Comercio, logotipo (con placeholder), nombre del Cliente, sellos visuales, estado de recompensa, historial (máx. 100, orden desc), enlace personal único
    _Requirements: 2_
  - [ ] 7.6 Mostrar QR_Personal en la vista de Tarjeta con cuenta regresiva de 5 minutos y botón de regeneración
    _Requirements: 1, 6_
  - [ ] 7.7 Implementar actualización automática de la Tarjeta en ≤30 s mediante polling o WebSocket al acreditarse un Sello
    _Requirements: 2_
  - [ ] 7.8 Escribir tests de integración: identificación de cliente existente, creación de cliente nuevo, teléfono inválido, Programa inactivo, enlace personal inválido
    _Requirements: 1, 2_

- [ ] 8. Implementar Motor de Sellos — acreditación y canjes (backend)
  - [ ] 8.1 Implementar `POST /comercio/sellos`: validar estado del Comercio, decodificar QR_Personal, verificar que el Cliente pertenece al Comercio, confirmar flujo de dos pasos (scan → confirmación explícita)
    _Requirements: 3, 17_
  - [ ] 8.2 Registrar Sello con `INSERT ... ON CONFLICT (transaction_id) DO NOTHING`; si ya existía devolver HTTP 409 y registrar en audit_log como `DUPLICATE_STAMP_ATTEMPT`
    _Requirements: 3, 17_
  - [ ] 8.3 Al acreditar el último Sello necesario, marcar Tarjeta como `completada` y devolver flag `mostrar_opcion_canje: true`
    _Requirements: 3_
  - [ ] 8.4 Implementar `POST /comercio/canjes`: dentro de una transacción PostgreSQL, marcar Tarjeta como `canjeada` + crear nueva Tarjeta vacía; rollback si cualquier operación falla; guardar registro de Canje
    _Requirements: 4_
  - [ ] 8.5 Validar precondiciones de canje: Tarjeta debe estar `completada` y no estar ya `canjeada`
    _Requirements: 4_
  - [ ] 8.6 Implementar `GET /comercio/canjes`: historial del Comercio ordenado desc con fecha, hora, nombre del Cliente y descripción de recompensa
    _Requirements: 4_
  - [ ] 8.7 Implementar `GET /comercio/clientes?telefono=`: búsqueda por teléfono; si no hay resultados devolver mensaje y flag `ofrecer_registro`
    _Requirements: 3_
  - [ ] 8.8 Registrar toda operación de Sello y Canje en `audit_log`
    _Requirements: 15_
  - [ ] 8.9 Escribir tests de integración: sello duplicado (idempotencia), canje atómico con fallo simulado, canje sobre tarjeta incompleta, canje sobre tarjeta ya canjeada
    _Requirements: 3, 4_

- [ ] 9. Implementar configuración del Programa de Fidelización (backend + Panel del Comercio)
  - [ ] 9.1 Implementar `PUT /comercio/programa`: validar todos los campos (nombre ≤60, sellos 1–30, descripción ≤200, logo JPG/PNG/SVG ≤2 MB, colores hex 6 dígitos); guardar logotipo en almacenamiento de archivos
    _Requirements: 5_
  - [ ] 9.2 Al guardar la configuración, invalidar caché del Portal del Cliente garantizando propagación visual en ≤5 s
    _Requirements: 5_
  - [ ] 9.3 Al modificar `sellos_necesarios`, conservar `sellos_necesarios_snapshot` en Tarjetas existentes; las Tarjetas nuevas usan el valor actualizado
    _Requirements: 5_
  - [ ] 9.4 Crear formulario de configuración del Programa en el Panel del Comercio con selector de color, carga de logotipo y vista previa
    _Requirements: 5_
  - [ ] 9.5 Escribir tests de integración para validación de cada campo fuera de rango y para el snapshot de Tarjetas existentes
    _Requirements: 5_

- [ ] 10. Implementar escáner QR y dashboard del Panel del Comercio
  - [ ] 10.1 Implementar módulo de escáner QR en el Panel del Comercio usando `jsQR` y la API de cámara del browser; accesible en máximo 2 clics desde el dashboard
    _Requirements: 6_
  - [ ] 10.2 Al escanear QR_Personal exitosamente, mostrar nombre del Cliente y saldo de Sellos en ≤3 s; si el QR es inválido o expirado, mostrar mensaje de error
    _Requirements: 3, 6_
  - [ ] 10.3 Implementar flujo de confirmación explícita: tras escanear mostrar pantalla de confirmación antes de acreditar Sello, sin acreditación automática
    _Requirements: 3_
  - [ ] 10.4 Implementar `GET /comercio/dashboard`: consultar las cuatro métricas del Comercio autenticado (clientes totales, sellos totales, tarjetas completadas, canjes totales)
    _Requirements: 7_
  - [ ] 10.5 Crear vista de dashboard del Panel del Comercio con las cuatro métricas, elementos táctiles ≥44×44 dp y diseño responsive; mostrar mensaje de error si no cargan
    _Requirements: 7_
  - [ ] 10.6 Escribir tests de integración para las métricas del dashboard y test E2E para el flujo escáner QR → confirmación → sello
    _Requirements: 7_

- [ ] 11. Implementar Prueba Gratuita y Suscripciones (backend)
  - [ ] 11.1 Implementar `POST /admin/suscripciones/prueba`: seleccionar duración (7/15/30 días o fecha personalizada 1–90 días); rechazar si ya tiene prueba o suscripción activa; cambiar estado a PRUEBA_ACTIVA en ≤5 s
    _Requirements: 10_
  - [ ] 11.2 Implementar tarea `node-cron` a 00:00 UTC: cambiar a PRUEBA_VENCIDA las pruebas con `fecha_vencimiento = today`; cambiar a SUSCRIPCION_VENCIDA las suscripciones vencidas sin pago
    _Requirements: 10, 12_
  - [ ] 11.3 Mientras estado sea PRUEBA_VENCIDA: rechazar operaciones de Sello y Canje con mensaje específico; exponer historial en modo solo lectura; conservar todos los datos
    _Requirements: 10_
  - [ ] 11.4 Implementar extensión de Prueba_Gratuita: actualizar fecha de vencimiento; si estado era PRUEBA_VENCIDA, restaurar a PRUEBA_ACTIVA
    _Requirements: 10_
  - [ ] 11.5 Implementar `POST /admin/suscripciones`: convertir prueba a suscripción, registrar todos los campos requeridos y cambiar estado a CLIENTE_ACTIVO
    _Requirements: 12_
  - [ ] 11.6 Implementar `POST /admin/suscripciones/:id/pagos`: registrar pago de renovación, actualizar fecha de vencimiento; si estado era PAGO_PENDIENTE o SUSCRIPCION_VENCIDA, cambiar a CLIENTE_ACTIVO
    _Requirements: 12_
  - [ ] 11.7 Mientras estado sea SUSCRIPCION_VENCIDA: rechazar operaciones de Sello y Canje con mensaje específico; conservar todos los datos
    _Requirements: 12_
  - [ ] 11.8 Escribir tests de integración para la tarea cron, rechazo de operaciones en estados vencidos y restauración de acceso tras pago
    _Requirements: 10, 12_

- [ ] 12. Implementar gestión de Cobros (backend + Panel del Superadmin)
  - [ ] 12.1 Implementar `POST /admin/pagos`: validar todos los campos (importe >0, método OTRO ≤50 chars, observación ≤500 chars, estado PAGADO/PENDIENTE); si estado PAGADO, actualizar fecha de vencimiento de la Suscripción
    _Requirements: 13_
  - [ ] 12.2 Implementar `GET /admin/pagos`: devolver listas separadas: PAGADO (desc), PENDIENTE (asc por vencimiento), próximos a vencer en 7 días (asc), ya vencidos (desc)
    _Requirements: 13_
  - [ ] 12.3 Incluir historial completo de Pagos de un Comercio en `GET /admin/comercios/:id` ordenado desc por fecha
    _Requirements: 13_
  - [ ] 12.4 Crear vistas del Panel del Superadmin para registro y listado de cobros con secciones separadas
    _Requirements: 13_
  - [ ] 12.5 Escribir tests de integración: registro con importe inválido, actualización de fecha de vencimiento al registrar pago PAGADO
    _Requirements: 13_

- [ ] 13. Implementar dashboard del Superadmin
  - [ ] 13.1 Implementar `GET /admin/dashboard`: calcular todas las métricas requeridas; usar caché Redis con TTL 5 min; en error parcial devolver métricas disponibles con error por las afectadas
    _Requirements: 9_
  - [ ] 13.2 Incluir en el dashboard sección de Comercios que vencen en los próximos 7 días con nombre y fecha de vencimiento
    _Requirements: 9_
  - [ ] 13.3 Crear vista del dashboard del Superadmin con todas las métricas y sección de próximos vencimientos
    _Requirements: 9_
  - [ ] 13.4 Escribir test de integración: métricas correctas con datos de seed y error parcial no afecta las demás métricas
    _Requirements: 9_

- [ ] 14. Implementar separación de datos multitenant y auditoría (backend)
  - [ ] 14.1 Añadir middleware de guardia multitenant a todas las rutas del Panel del Comercio; devolver HTTP 403 si `comercio_id` del JWT no coincide con el recurso
    _Requirements: 15_
  - [ ] 14.2 Implementar servicio de auditoría `registrarAuditoria(...)` llamado desde cada mutación (Sello, Canje, Tarjeta, Cliente, Suscripción, Pago)
    _Requirements: 15_
  - [ ] 14.3 Escribir tests de integración de multitenancy: empleado de Comercio A intenta acceder a datos de Comercio B; verificar HTTP 403 y ausencia de datos cruzados
    _Requirements: 15_

- [ ] 15. Implementar Progressive Web App (PWA)
  - [ ] 15.1 Crear `manifest.json` con `name`, `short_name`, `start_url`, `display: standalone`, `background_color`, `theme_color`, íconos 192×192 y 512×512 px
    _Requirements: 16_
  - [ ] 15.2 Implementar service worker con estrategia Cache-First para assets estáticos y Network-First con fallback para datos de Tarjeta del Cliente
    _Requirements: 16_
  - [ ] 15.3 Mostrar banner de advertencia cuando el service worker sirve datos cacheados (sin conexión)
    _Requirements: 16_
  - [ ] 15.4 Implementar prompt de instalación PWA: mostrar una vez por sesión; no volver a mostrar si ya instaló o descartó
    _Requirements: 16_
  - [ ] 15.5 Verificar diseño responsive en breakpoints 320, 375, 768, 1024 y 1440 px; garantizar elementos de interacción táctil ≥44×44 dp en todas las vistas
    _Requirements: 7, 16_
  - [ ] 15.6 Ejecutar Lighthouse CI y alcanzar puntuación PWA ≥90
    _Requirements: 16_

- [ ] 16. Implementar validación backend y protección contra fraudes
  - [ ] 16.1 Instalar y configurar Zod; definir esquemas de validación para todos los endpoints de la API (tipos, longitud, formato)
    _Requirements: 17_
  - [ ] 16.2 Verificar en cada endpoint de Sello el estado del Comercio en base de datos antes de procesar; devolver HTTP 403 con mensaje específico si no está activo
    _Requirements: 17_
  - [ ] 16.3 Configurar manejador global de errores de validación Zod: devolver HTTP 422 con lista de campos inválidos y descripción
    _Requirements: 17_
  - [ ] 16.4 Escribir tests de integración para rechazo de solicitudes con esquema inválido (HTTP 422) y para Comercio inactivo (HTTP 403)
    _Requirements: 17_

- [ ] 17. Tests E2E y checkpoint de integración final
  - [ ] 17.1 Escribir test E2E (Playwright): flujo completo Cliente — escanear QR → identificarse → ver tarjeta → ver QR_Personal
    _Requirements: 1, 2_
  - [ ] 17.2 Escribir test E2E: flujo completo Empleado — escanear QR_Personal → confirmar → acreditar sello → completar tarjeta → registrar canje
    _Requirements: 3, 4_
  - [ ] 17.3 Escribir test E2E: flujo de autenticación — login incorrecto × 3 → bloqueo → esperar 5 min → desbloqueo
    _Requirements: 14_
  - [ ] 17.4 Escribir test E2E: Superadmin — crear Comercio → asignar prueba → vencer prueba → convertir a suscripción → registrar pago
    _Requirements: 8, 10, 12_
  - [ ]* 17.5 Crear documentación de despliegue: variables de entorno, comandos de migración, configuración de `node-cron` en producción
    _Requirements: 10, 12_

## Notes

- La numeración de tareas sigue la jerarquía `N.M` donde `N` es el grupo funcional y `M` la subtarea concreta.
- Las tareas marcadas con `*` son opcionales.
- El DAG garantiza que la infraestructura base (olas 0–1) queda lista antes que los módulos de dominio (olas 2–3), que a su vez preceden a las capas de presentación y tests transversales (olas 4–7).

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "1.3", "1.4"] },
    { "id": 1, "tasks": ["2.1", "2.2", "2.3", "2.4", "2.5", "2.6", "2.7"] },
    { "id": 2, "tasks": ["3.1", "3.2", "3.3", "3.4", "3.5", "3.6", "4.1", "4.2", "4.3", "4.4"] },
    { "id": 3, "tasks": ["3.7", "4.5", "5.1", "5.2", "5.3", "5.4", "5.5", "6.1", "6.2", "6.3", "6.4", "6.5"] },
    { "id": 4, "tasks": ["5.6", "6.6", "7.1", "7.2", "7.3", "8.1", "8.2", "8.3", "8.4", "8.5", "9.1", "9.2", "9.3"] },
    { "id": 5, "tasks": ["7.4", "7.5", "7.6", "7.7", "8.6", "8.7", "8.8", "9.4", "10.1", "10.2", "10.3", "10.4", "11.1", "11.2", "11.3", "11.4", "11.5", "11.6", "11.7", "12.1", "12.2", "12.3"] },
    { "id": 6, "tasks": ["7.8", "8.9", "9.5", "10.5", "10.6", "11.8", "12.4", "12.5", "13.1", "13.2", "13.3", "14.1", "14.2", "15.1", "15.2", "15.3", "15.4", "15.5", "16.1", "16.2", "16.3"] },
    { "id": 7, "tasks": ["13.4", "14.3", "15.6", "16.4", "17.1", "17.2", "17.3", "17.4", "17.5"] }
  ]
}
```
