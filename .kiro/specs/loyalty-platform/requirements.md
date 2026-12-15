# Requirements Document

## Introduction

Plataforma SaaS multiempresa de fidelización digital para comercios (restaurantes, cafeterías, barberías, tiendas, etc.). Permite a los clientes acumular sellos digitales escaneando códigos QR, sin necesidad de descargar aplicaciones. La plataforma se estructura en tres áreas: el Panel del Superadministrador (propietario de la plataforma), el Panel de Comercios y el Portal del Cliente (PWA). La gestión de suscripciones y cobros es manual, sin pasarela de pagos automática.

---

## Glossary

- **Superadministrador**: Propietario y operador de la plataforma SaaS que gestiona los comercios, planes y cobros.
- **Comercio**: Empresa o negocio (restaurante, cafetería, barbería, tienda, etc.) suscrito a la plataforma que utiliza el sistema de fidelización.
- **Cliente**: Usuario final del comercio que acumula sellos digitales mediante el Portal del Cliente.
- **Empleado**: Usuario del panel del Comercio autorizado para acreditar sellos y gestionar canjes.
- **Portal_del_Cliente**: Aplicación web progresiva (PWA) sin registro complejo mediante la cual el Cliente interactúa con su tarjeta de fidelización.
- **Panel_del_Comercio**: Interfaz de gestión para los Empleados y administradores del Comercio.
- **Panel_del_Superadmin**: Interfaz de gestión exclusiva del Superadministrador.
- **Programa_de_Fidelizacion**: Configuración del Comercio que define las reglas de acumulación de sellos y la recompensa asociada.
- **Tarjeta**: Instancia del Programa_de_Fidelizacion asignada a un Cliente específico que registra sus sellos acumulados.
- **Sello**: Unidad de recompensa acreditada en la Tarjeta de un Cliente.
- **Canje**: Acción mediante la cual el Cliente utiliza una Tarjeta completada para obtener la recompensa.
- **Plan**: Conjunto de condiciones comerciales (precio, límites, funcionalidades) que el Superadministrador define y asigna a los Comercios.
- **Suscripcion**: Contrato activo entre la plataforma y un Comercio bajo un Plan determinado.
- **Prueba_Gratuita**: Período de acceso completo a la plataforma sin costo, con duración limitada (1–90 días).
- **QR_Publico**: Código QR del Comercio que el Cliente escanea para acceder al Portal_del_Cliente.
- **QR_Personal**: Código QR único del Cliente que el Empleado escanea para identificarlo en el Panel_del_Comercio. Tiene una validez de 5 minutos desde su generación.
- **Sistema**: La plataforma SaaS de fidelización digital en su conjunto.
- **Autenticador**: Módulo de autenticación y control de acceso del Sistema.
- **Generador_QR**: Módulo responsable de crear y gestionar los códigos QR del Sistema.
- **Motor_de_Sellos**: Módulo encargado de validar y registrar sellos en las Tarjetas.
- **Gestor_de_Suscripciones**: Módulo que administra planes, suscripciones y pagos en el Panel_del_Superadmin.

---

## Requirements

---

### Requisito 1: Acceso del Cliente mediante QR público

**Historia de usuario:** Como Cliente, quiero escanear el QR del comercio para acceder a mi tarjeta de fidelización desde el navegador, sin necesidad de descargar ninguna aplicación.

#### Criterios de aceptación

1. WHEN el Cliente escanea el QR_Publico de un Comercio, THE Portal_del_Cliente SHALL cargar la página de identificación del Comercio en el navegador del dispositivo en un plazo máximo de 3 segundos.
2. WHEN el Cliente introduce su número de teléfono y el número corresponde a un Cliente existente en ese Comercio, THE Portal_del_Cliente SHALL mostrar directamente la Tarjeta activa de ese Cliente sin solicitar datos adicionales.
3. IF el número de teléfono ingresado no tiene entre 7 y 15 dígitos numéricos, THEN THE Portal_del_Cliente SHALL mostrar el mensaje "Número de teléfono inválido. Introduce entre 7 y 15 dígitos" sin procesar la solicitud.
4. THE Portal_del_Cliente SHALL funcionar sin requerir descarga ni instalación de aplicaciones nativas.
5. WHEN el Cliente introduce su número de teléfono por primera vez en un Comercio y el Programa_de_Fidelizacion de ese Comercio está activo, THE Sistema SHALL crear un registro de Cliente y una Tarjeta nueva asociada a ese Programa_de_Fidelizacion.
6. IF el Cliente introduce su número de teléfono pero el Comercio no tiene un Programa_de_Fidelizacion activo, THEN THE Portal_del_Cliente SHALL mostrar el mensaje "Este comercio no tiene un programa de fidelización activo en este momento".
7. WHEN el Cliente se identifica correctamente, THE Portal_del_Cliente SHALL generar y mostrar el QR_Personal del Cliente, válido por 5 minutos, para que el Empleado pueda escanearlo.

---

### Requisito 2: Tarjeta digital del Cliente

**Historia de usuario:** Como Cliente, quiero ver mi tarjeta de fidelización actualizada con todos mis sellos e información relevante, para saber cuánto me falta para obtener mi recompensa.

#### Criterios de aceptación

1. THE Portal_del_Cliente SHALL mostrar en la Tarjeta: nombre del Comercio, logotipo del Comercio (o un placeholder si no hay logotipo configurado), nombre del Cliente, cantidad de sellos obtenidos, cantidad de sellos necesarios para completar la Tarjeta, representación visual donde cada sello acreditado es visualmente distinguible de un espacio vacío, estado de la recompensa disponible e historial de sellos.
2. WHEN el Cliente completa todos los sellos requeridos por el Programa_de_Fidelizacion, THE Portal_del_Cliente SHALL mostrar la recompensa como disponible para canje con el texto de la descripción de la recompensa configurada.
3. WHEN el Cliente accede por primera vez a su Tarjeta, THE Portal_del_Cliente SHALL generar un enlace personal único (URL con token) para ese par Cliente-Comercio y mostrárselo al Cliente para que pueda guardarlo.
4. IF el Cliente accede a un enlace personal que no corresponde a ningún registro válido, THEN THE Portal_del_Cliente SHALL mostrar el mensaje "Enlace no válido o expirado. Escanea el QR del comercio para acceder".
5. WHEN el Empleado acredita un Sello, THE Portal_del_Cliente SHALL reflejar el nuevo sello en la Tarjeta del Cliente en un plazo máximo de 30 segundos tras la acreditación.
6. THE Portal_del_Cliente SHALL mostrar el historial de Sellos ordenado del más reciente al más antiguo, con: fecha, hora y nombre del Comercio de cada Sello acreditado, mostrando un máximo de 100 registros.

---

### Requisito 3: Acreditación de sellos por el Comercio

**Historia de usuario:** Como Empleado del comercio, quiero acreditar sellos a los clientes de forma rápida y segura, para registrar correctamente cada visita o compra.

#### Criterios de aceptación

1. WHEN el Empleado escanea el QR_Personal del Cliente mediante el escáner del Panel_del_Comercio, THE Motor_de_Sellos SHALL identificar al Cliente y mostrar su nombre y el saldo actual de Sellos en la Tarjeta activa en un plazo máximo de 3 segundos.
2. IF el QR escaneado no corresponde a ningún Cliente registrado en ese Comercio o ha expirado, THEN THE Motor_de_Sellos SHALL mostrar el mensaje "QR no válido o expirado. Pide al cliente que actualice su tarjeta" sin registrar ninguna operación.
3. WHEN el Empleado confirma la acreditación de un Sello, THE Motor_de_Sellos SHALL registrar el Sello con: ID único de transacción (UUID v4), identificador del Cliente, identificador del Comercio, fecha y hora en UTC, e identificador del Empleado que operó.
4. IF el Motor_de_Sellos detecta que ya existe un Sello registrado con el mismo ID de transacción, THEN THE Motor_de_Sellos SHALL rechazar la operación sin modificar ningún registro y mostrar el mensaje "Operación duplicada. Este sello ya fue registrado anteriormente".
5. WHEN el Empleado visualiza la Tarjeta de un Cliente, THE Motor_de_Sellos SHALL mostrar un botón de confirmación explícita antes de acreditar el Sello, sin acreditar automáticamente al escanear el QR_Personal ni al escanear el QR_Publico.
6. WHEN el Empleado acredita el último Sello necesario para completar la Tarjeta, THE Motor_de_Sellos SHALL marcar la Tarjeta como completada y mostrar al Empleado una opción de "Registrar Canje" disponible de forma visible.
7. THE Panel_del_Comercio SHALL permitir buscar a un Cliente por número de teléfono como alternativa al escaneo del QR_Personal y mostrar su Tarjeta activa al seleccionarlo.
8. IF la búsqueda por número de teléfono no retorna resultados, THEN THE Panel_del_Comercio SHALL mostrar el mensaje "No se encontró ningún cliente con ese número" y ofrecer la opción de registrar un nuevo Cliente.

---

### Requisito 4: Gestión de canjes de recompensas

**Historia de usuario:** Como Empleado del comercio, quiero registrar el canje de una recompensa cuando el cliente la solicita, para controlar correctamente las recompensas entregadas.

#### Criterios de aceptación

1. WHEN el Empleado registra un Canje sobre una Tarjeta completada, THE Motor_de_Sellos SHALL ejecutar de forma atómica: marcar la Tarjeta anterior como canjeada y crear una nueva Tarjeta vacía para el mismo Cliente en el mismo Programa_de_Fidelizacion. Si cualquiera de las dos operaciones falla, el sistema revertirá ambas sin modificar ningún registro.
2. WHEN se registra un Canje, THE Sistema SHALL guardar: identificador del Canje (UUID v4), identificador de la Tarjeta canjeada, identificador del Cliente, identificador del Empleado que operó, fecha y hora en UTC del Canje.
3. IF el Empleado intenta registrar un Canje sobre una Tarjeta que no está completada, THEN THE Motor_de_Sellos SHALL rechazar la operación y mostrar el mensaje "No es posible canjear: la tarjeta no tiene todos los sellos requeridos".
4. IF el Empleado intenta registrar un Canje sobre una Tarjeta que ya fue canjeada anteriormente, THEN THE Motor_de_Sellos SHALL rechazar la operación y mostrar el mensaje "Esta tarjeta ya fue canjeada anteriormente".
5. THE Panel_del_Comercio SHALL mostrar el historial de Canjes del Comercio ordenado del más reciente al más antiguo, con: fecha, hora, nombre del Cliente y descripción de la recompensa entregada.

---

### Requisito 5: Configuración del Programa de Fidelización

**Historia de usuario:** Como administrador del comercio, quiero configurar mi programa de fidelización, para definir las reglas y la identidad visual de mi tarjeta digital.

#### Criterios de aceptación

1. THE Panel_del_Comercio SHALL permitir configurar el Programa_de_Fidelizacion con los siguientes campos y límites: nombre del programa (texto, máximo 60 caracteres, obligatorio), cantidad de sellos necesarios (número entero entre 1 y 30, obligatorio), descripción de la recompensa (texto, máximo 200 caracteres, obligatorio), logotipo del Comercio (imagen en formato JPG/PNG/SVG, máximo 2 MB, opcional), color primario y color secundario de la tarjeta (formato hexadecimal de 6 dígitos, obligatorios).
2. WHEN el administrador del Comercio guarda la configuración del Programa_de_Fidelizacion, THE Sistema SHALL aplicar los cambios visuales en el Portal_del_Cliente del Comercio en un plazo máximo de 5 segundos.
3. IF el administrador del Comercio intenta guardar una configuración con campos obligatorios vacíos o con la cantidad de sellos fuera del rango 1–30, THEN THE Sistema SHALL mostrar un mensaje de error indicando cada campo inválido o vacío, sin guardar los cambios.
4. WHEN el administrador modifica la cantidad de sellos del Programa_de_Fidelizacion, THE Sistema SHALL conservar las Tarjetas ya existentes de los Clientes con la configuración vigente en el momento de su creación, y las Tarjetas nuevas se crearán con la nueva configuración.

---

### Requisito 6: Generación y gestión de códigos QR

**Historia de usuario:** Como administrador del comercio, quiero tener mi código QR público disponible para mostrarlo a mis clientes, para que puedan acceder a mi programa de fidelización fácilmente.

#### Criterios de aceptación

1. WHEN el Superadministrador registra un nuevo Comercio en la plataforma, THE Generador_QR SHALL crear automáticamente un QR_Publico único para ese Comercio y asociarlo a su registro.
2. THE Panel_del_Comercio SHALL permitir visualizar el QR_Publico en pantalla, descargarlo en formato PNG y generar un PDF imprimible que incluya el QR_Publico y el nombre del Comercio.
3. WHEN el Cliente escanea el QR_Publico de un Comercio por primera vez, THE Generador_QR SHALL crear un QR_Personal único para el par Cliente-Comercio resultante de la identificación.
4. WHEN el Cliente se identifica correctamente mediante el Portal_del_Cliente, THE Portal_del_Cliente SHALL mostrar el QR_Personal vigente (válido por 5 minutos) para que el Empleado lo escanee.
5. IF un QR_Publico es escaneado pero el Comercio tiene el estado SUSPENDIDO o SUSCRIPCION_VENCIDA, THEN THE Portal_del_Cliente SHALL mostrar el mensaje "Este servicio no está disponible en este momento. Contacta al comercio para más información".
6. THE Panel_del_Comercio SHALL incluir un módulo de escáner QR accesible con un máximo de 2 clics desde el dashboard, que use la cámara del dispositivo para leer el QR_Personal del Cliente.
7. WHEN el Empleado escanea exitosamente el QR_Personal de un Cliente, THE Sistema SHALL registrar la interacción y mostrar el nombre del Cliente y el estado actual de su Tarjeta.
8. IF el QR escaneado por el Empleado no es un QR_Personal válido para ese Comercio, THEN THE Sistema SHALL mostrar el mensaje "Código QR no reconocido. Verifica que sea el código del cliente para este comercio".

---

### Requisito 7: Dashboard del Panel de Comercios

**Historia de usuario:** Como Empleado o administrador del comercio, quiero ver un resumen de la actividad de mi programa de fidelización, para conocer el rendimiento del negocio de forma rápida.

#### Criterios de aceptación

1. WHEN el Empleado o administrador accede al Panel_del_Comercio, THE Panel_del_Comercio SHALL mostrar las siguientes métricas correspondientes exclusivamente al Comercio autenticado: total de Clientes registrados, total de Sellos entregados, total de Tarjetas completadas y total de recompensas canjeadas.
2. WHEN el Empleado o administrador carga el dashboard, THE Panel_del_Comercio SHALL mostrar las métricas actualizadas reflejando todas las operaciones registradas hasta ese momento.
3. THE Panel_del_Comercio SHALL tener una interfaz con elementos de interacción táctil de al menos 44×44 dp, optimizada para dispositivos móviles.
4. IF el sistema no puede cargar las métricas del dashboard, THEN THE Panel_del_Comercio SHALL mostrar el mensaje "No se pudieron cargar los datos. Intenta de nuevo" sin mostrar valores incorrectos.

---

### Requisito 8: Gestión de comercios por el Superadministrador

**Historia de usuario:** Como Superadministrador, quiero gestionar el ciclo de vida completo de cada comercio en la plataforma, para controlar el acceso y mantener la información actualizada.

#### Criterios de aceptación

1. WHEN el Superadministrador registra un nuevo Comercio, THE Panel_del_Superadmin SHALL requerir y validar: nombre del negocio (máximo 100 caracteres), nombre del responsable (máximo 100 caracteres), teléfono (7–15 dígitos), correo electrónico (formato válido), plan asignado (selección de planes existentes). El estado inicial por defecto será PRUEBA_ACTIVA.
2. WHEN el Superadministrador completa el registro de un nuevo Comercio, THE Sistema SHALL generar automáticamente credenciales de acceso compuestas por un nombre de usuario y una contraseña de al menos 10 caracteres con mayúscula, minúscula y número, y presentarlas al Superadministrador una única vez.
3. IF el Superadministrador intenta registrar un Comercio con un correo electrónico ya existente en la plataforma, THEN THE Sistema SHALL rechazar la operación y mostrar el mensaje "Ya existe un comercio registrado con ese correo electrónico".
4. WHEN el Superadministrador edita los datos de un Comercio existente, THE Panel_del_Superadmin SHALL aplicar las mismas reglas de validación del registro y mostrar un mensaje de error por cada campo inválido sin guardar los cambios.
5. IF el Superadministrador intenta guardar una edición con datos inválidos, THEN THE Sistema SHALL mostrar los errores de validación sin modificar el registro existente.
6. THE Panel_del_Superadmin SHALL permitir las siguientes transiciones de estado para un Comercio: de PRUEBA_ACTIVA a PRUEBA_VENCIDA o SUSPENDIDO; de PRUEBA_VENCIDA a PRUEBA_ACTIVA, CLIENTE_ACTIVO o SUSPENDIDO; de CLIENTE_ACTIVO a PAGO_PENDIENTE, SUSCRIPCION_VENCIDA o SUSPENDIDO; de PAGO_PENDIENTE a CLIENTE_ACTIVO o SUSPENDIDO; de SUSCRIPCION_VENCIDA a CLIENTE_ACTIVO o SUSPENDIDO; de SUSPENDIDO a PRUEBA_ACTIVA o CLIENTE_ACTIVO.
7. WHEN el Superadministrador cambia el estado de un Comercio a SUSPENDIDO, THE Sistema SHALL bloquear el acceso al Panel_del_Comercio y deshabilitar el registro de visitas, la acumulación de Sellos y el canje de recompensas para ese Comercio, sin eliminar ningún dato.
8. WHEN el Superadministrador cambia el estado de un Comercio a CLIENTE_ACTIVO desde SUSPENDIDO, THE Sistema SHALL restaurar el acceso al Panel_del_Comercio y habilitar el registro de visitas, la acumulación de Sellos y el canje de recompensas, conservando todos los datos previos.
9. WHEN el Superadministrador consulta el detalle de un Comercio, THE Panel_del_Superadmin SHALL mostrar el historial de cambios de estado (con fecha, hora y usuario que realizó el cambio), las suscripciones (plan, fecha de inicio, fecha de vencimiento, estado) y los pagos registrados (fecha, importe, método, estado).

---

### Requisito 9: Dashboard del Panel del Superadministrador

**Historia de usuario:** Como Superadministrador, quiero ver un resumen ejecutivo de toda la plataforma, para monitorear el estado general del negocio SaaS.

#### Criterios de aceptación

1. WHEN el Superadministrador accede al Panel_del_Superadmin, THE Panel_del_Superadmin SHALL mostrar las siguientes métricas calculadas en tiempo real: total de Comercios registrados, Comercios con estado CLIENTE_ACTIVO, Comercios con estado PRUEBA_ACTIVA, Comercios con Prueba_Gratuita o Suscripcion que vencen en los próximos 7 días calendario, Comercios con estado PRUEBA_VENCIDA, Comercios con estado SUSCRIPCION_VENCIDA, suma de importes de Pagos con estado "pagado" en el mes calendario en curso, y total de Pagos con estado "pendiente".
2. WHEN el Superadministrador carga el dashboard, THE Panel_del_Superadmin SHALL mostrar una sección diferenciada con el nombre y la fecha de vencimiento de cada Comercio cuya Prueba_Gratuita o Suscripcion vence en los próximos 7 días calendario.
3. WHEN el Superadministrador carga el dashboard, THE Panel_del_Superadmin SHALL reflejar el estado actual de la plataforma con datos con una antigüedad máxima de 5 minutos.
4. IF el sistema no puede cargar alguna métrica del dashboard, THEN THE Panel_del_Superadmin SHALL mostrar el mensaje "No se pudo cargar [nombre de la métrica]. Intenta de nuevo" para cada métrica afectada, sin mostrar valores incorrectos en las demás.

---

### Requisito 10: Sistema de Prueba Gratuita (Trial)

**Historia de usuario:** Como Superadministrador, quiero crear cuentas de prueba gratuita para los comercios, para que puedan evaluar la plataforma antes de contratar una suscripción.

#### Criterios de aceptación

1. WHEN el Superadministrador crea una Prueba_Gratuita para un Comercio, THE Gestor_de_Suscripciones SHALL permitir seleccionar la duración entre las opciones: 7 días, 15 días, 30 días o fecha de vencimiento personalizada dentro del rango de 1 a 90 días desde la fecha de creación.
2. WHEN el Superadministrador activa una Prueba_Gratuita, THE Sistema SHALL asignar al Comercio el estado PRUEBA_ACTIVA y habilitar el acceso completo al conjunto de funciones del plan estándar de la plataforma en un plazo máximo de 5 segundos.
3. WHILE un Comercio tiene estado PRUEBA_ACTIVA, THE Panel_del_Comercio SHALL funcionar con acceso completo al conjunto de funciones del plan estándar sin restricciones operativas.
4. WHEN la fecha de vencimiento de la Prueba_Gratuita es alcanzada (al inicio del día 00:00 UTC), THE Sistema SHALL cambiar automáticamente el estado del Comercio a PRUEBA_VENCIDA.
5. WHILE un Comercio tiene estado PRUEBA_VENCIDA, THE Panel_del_Comercio SHALL mostrar un mensaje indicando que la prueba ha finalizado junto con los planes disponibles para contratar, y el historial de Clientes, Tarjetas y Sellos seguirá siendo accesible en modo solo lectura.
6. WHILE un Comercio tiene estado PRUEBA_VENCIDA, THE Motor_de_Sellos SHALL rechazar nuevas operaciones de acreditación de Sellos y Canjes, mostrando el mensaje "La prueba gratuita ha finalizado. Contrata un plan para continuar".
7. WHILE un Comercio tiene estado PRUEBA_VENCIDA, THE Sistema SHALL conservar todos los datos del Comercio, Clientes, Tarjetas, Sellos e historial sin eliminar ni modificar ningún registro.
8. WHEN el Superadministrador extiende la fecha de vencimiento de una Prueba_Gratuita, THE Gestor_de_Suscripciones SHALL actualizar la fecha de vencimiento y mantener el estado PRUEBA_ACTIVA si el Comercio estaba en ese estado, o restaurarlo a PRUEBA_ACTIVA si estaba en PRUEBA_VENCIDA.
9. IF el Superadministrador intenta crear una Prueba_Gratuita para un Comercio que ya tiene una Prueba_Gratuita activa o una Suscripcion activa, THEN THE Gestor_de_Suscripciones SHALL rechazar la operación y mostrar el mensaje "Este comercio ya tiene una prueba o suscripción activa".

---

### Requisito 11: Gestión de Planes

**Historia de usuario:** Como Superadministrador, quiero crear y administrar los planes de suscripción disponibles, para ofrecer diferentes niveles de servicio a los comercios.

#### Criterios de aceptación

1. WHEN el Superadministrador crea un nuevo Plan, THE Panel_del_Superadmin SHALL requerir y validar: nombre (máximo 60 caracteres, único en la plataforma), precio mensual (valor numérico entre 0.01 y 9999.99), precio anual (valor numérico entre 0.01 y 99999.99, opcional), descripción (máximo 300 caracteres), límite máximo de transacciones por mes (entero positivo o "ilimitado"), límite máximo de usuarios del Comercio (entero positivo o "ilimitado"), y estado inicial (activo o inactivo).
2. WHEN el Superadministrador edita un Plan existente, THE Panel_del_Superadmin SHALL aplicar las mismas reglas de validación del criterio anterior y actualizar el Plan conservando la asociación con los Comercios ya asignados.
3. WHEN el Superadministrador accede a la sección de Planes, THE Panel_del_Superadmin SHALL listar todos los Planes con su nombre, precios, estado y número de Comercios actualmente asignados.
4. IF el Superadministrador intenta eliminar un Plan que tiene Comercios activos asignados, THEN THE Sistema SHALL rechazar la eliminación y mostrar el mensaje "No se puede eliminar el plan porque tiene [N] comercios asignados: [lista de nombres]".
5. IF el Superadministrador intenta crear o editar un Plan con un nombre igual al de otro Plan ya existente, THEN THE Sistema SHALL rechazar la operación y mostrar el mensaje "Ya existe un plan con ese nombre".

---

### Requisito 12: Conversión de Prueba a Suscripción y gestión de Suscripciones

**Historia de usuario:** Como Superadministrador, quiero convertir una cuenta de prueba en una suscripción de pago y gestionar las suscripciones activas, para administrar el cobro manual de los comercios.

#### Criterios de aceptación

1. WHEN el Superadministrador convierte una Prueba_Gratuita a Suscripcion, THE Gestor_de_Suscripciones SHALL registrar: Comercio, Plan seleccionado, importe acordado (entre 0.01 y 999999.99), fecha de inicio, fecha de vencimiento, y método de pago (EFECTIVO, TRANSFERENCIA o TARJETA), conservando todos los datos existentes del Comercio sin modificación.
2. WHEN el Superadministrador activa una Suscripcion, THE Sistema SHALL cambiar el estado del Comercio a CLIENTE_ACTIVO.
3. WHEN el Superadministrador registra un pago de renovación para una Suscripcion, THE Gestor_de_Suscripciones SHALL requerir: importe (entre 0.01 y 999999.99), fecha de pago, fecha de nuevo vencimiento, método de pago (EFECTIVO, TRANSFERENCIA o TARJETA) y observaciones (máximo 500 caracteres, opcional).
4. WHEN el Superadministrador registra un pago de renovación, THE Sistema SHALL actualizar la fecha de vencimiento de la Suscripcion al nuevo valor registrado. IF el estado del Comercio era PAGO_PENDIENTE o SUSCRIPCION_VENCIDA, THEN THE Sistema SHALL cambiar adicionalmente el estado del Comercio a CLIENTE_ACTIVO.
5. WHEN la fecha de vencimiento de una Suscripcion es alcanzada al inicio del día (00:00 UTC) sin que se haya registrado un pago de renovación, THE Sistema SHALL cambiar automáticamente el estado del Comercio a SUSCRIPCION_VENCIDA.
6. WHILE un Comercio tiene estado SUSCRIPCION_VENCIDA, THE Motor_de_Sellos SHALL rechazar nuevas operaciones de acreditación de Sellos y Canjes mostrando el mensaje "La suscripción ha vencido. Contacta al administrador para renovar", conservando todos los datos existentes.

---

### Requisito 13: Gestión de Cobros

**Historia de usuario:** Como Superadministrador, quiero registrar y consultar los pagos de los comercios de forma manual, para llevar un control financiero de la plataforma sin pasarela de pagos automática.

#### Criterios de aceptación

1. WHEN el Superadministrador registra un Pago, THE Panel_del_Superadmin SHALL requerir y validar: Comercio (selección de comercios existentes), Plan (selección de planes existentes), importe (valor numérico entre 0.01 y 999999.99), fecha del pago, fecha de vencimiento resultante, método de pago (EFECTIVO, TRANSFERENCIA, o OTRO con descripción libre de máximo 50 caracteres), observación (máximo 500 caracteres, opcional) y estado del pago (PAGADO o PENDIENTE).
2. WHEN el Superadministrador registra un Pago con estado PAGADO, THE Sistema SHALL actualizar automáticamente la fecha de vencimiento de la Suscripcion del Comercio a la fecha de vencimiento registrada en el Pago.
3. WHEN el Superadministrador accede a la sección de cobros, THE Panel_del_Superadmin SHALL mostrar: pagos con estado PAGADO (ordenados por fecha descendente), pagos con estado PENDIENTE (ordenados por fecha de vencimiento ascendente), Suscripciones cuya fecha de vencimiento está dentro de los próximos 7 días calendario (ordenadas por fecha de vencimiento ascendente), y Suscripciones con fecha de vencimiento anterior a la fecha actual (ordenadas por fecha de vencimiento descendente).
4. WHEN el Superadministrador consulta el detalle de un Comercio, THE Panel_del_Superadmin SHALL mostrar el historial completo de Pagos de ese Comercio ordenado por fecha descendente.
5. IF el Superadministrador intenta registrar un Pago con un importe que no sea un valor numérico positivo mayor que cero, THEN THE Sistema SHALL rechazar la operación y mostrar el mensaje "El importe debe ser un valor numérico mayor que cero".

---

### Requisito 14: Autenticación y control de acceso por roles

**Historia de usuario:** Como usuario de la plataforma, quiero que mi acceso esté protegido y limitado a las funciones de mi rol, para garantizar la seguridad y la separación de datos.

#### Criterios de aceptación

1. WHEN un usuario intenta acceder al Panel_del_Superadmin o al Panel_del_Comercio, THE Autenticador SHALL presentar un formulario de inicio de sesión y requerir credenciales válidas (usuario y contraseña) antes de permitir el acceso.
2. WHEN un Empleado autenticado intenta acceder a una URL que contiene datos de un Comercio distinto al suyo, THE Autenticador SHALL denegar el acceso y mostrar el mensaje "No tienes permiso para acceder a esta sección".
3. THE Sistema SHALL almacenar las contraseñas de los usuarios de forma que no sea posible recuperar el texto original a partir del valor almacenado.
4. WHEN un usuario introduce credenciales incorrectas tres veces consecutivas para el mismo nombre de usuario, THE Autenticador SHALL bloquear ese nombre de usuario durante exactamente 5 minutos, mostrar el mensaje "Cuenta bloqueada temporalmente. Intenta de nuevo en [tiempo restante]" y actualizar el tiempo restante mostrado cada 30 segundos.
5. IF un usuario con rol distinto al de Superadministrador intenta acceder al Panel_del_Superadmin, THEN THE Autenticador SHALL denegar el acceso y mostrar el mensaje "Acceso no autorizado".
6. WHEN la sesión de un usuario permanece inactiva durante 60 minutos, THE Autenticador SHALL cerrar la sesión automáticamente y redirigir a la pantalla de inicio de sesión.
7. WHEN el período de bloqueo de 5 minutos expira, THE Autenticador SHALL restablecer el contador de intentos fallidos a cero, permitiendo nuevos intentos de inicio de sesión para ese nombre de usuario.

---

### Requisito 15: Separación de datos multiempresa (Multitenancy)

**Historia de usuario:** Como Superadministrador, quiero que los datos de cada comercio estén completamente separados, para garantizar la privacidad y seguridad de la información de cada negocio.

#### Criterios de aceptación

1. IF un Empleado autenticado en un Comercio realiza una petición a cualquier endpoint que devuelva Clientes, Tarjetas, Sellos, Canjes o configuraciones, THEN THE Sistema SHALL retornar únicamente los registros cuyo campo comercio_id coincida con el identificador del Comercio del Empleado autenticado, rechazando con error 403 cualquier petición que intente acceder a registros de otro Comercio.
2. WHEN el Panel_del_Comercio consulta cualquier listado de Clientes, Tarjetas, Sellos o Canjes, THE Sistema SHALL filtrar los resultados en el servidor retornando únicamente los registros pertenecientes al Comercio autenticado.
3. WHEN un usuario realiza cualquier operación de creación, modificación o eliminación sobre Clientes, Tarjetas, Sellos, Canjes, Suscripciones o Pagos, THE Sistema SHALL registrar en el historial de auditoría: identificador del usuario, identificador del Comercio, tipo de operación (CREATE/UPDATE/DELETE), nombre de la entidad afectada, identificador del registro afectado, fecha y hora en UTC.

---

### Requisito 16: Progressive Web App (PWA)

**Historia de usuario:** Como Cliente, quiero poder instalar la tarjeta de fidelización en mi teléfono como si fuera una app, sin necesidad de ir a una tienda de aplicaciones, para acceder a ella fácilmente.

#### Criterios de aceptación

1. THE Portal_del_Cliente SHALL implementar un archivo manifest.json conforme a la especificación W3C Web App Manifest que incluya al menos: name, short_name, start_url, display (standalone), background_color, theme_color, e íconos en resoluciones 192×192 px y 512×512 px.
2. THE Portal_del_Cliente SHALL registrar un service worker que almacene en caché los archivos HTML, CSS y JavaScript del portal, de forma que la vista de la Tarjeta, el saldo de Sellos y el historial sean accesibles sin conexión a internet usando los datos cacheados más recientes.
3. IF el service worker no puede actualizar la caché (sin conexión), THEN THE Portal_del_Cliente SHALL servir la versión cacheada más reciente y mostrar un indicador visual que informe al Cliente que los datos pueden no estar actualizados.
4. THE Sistema SHALL ser completamente responsive para anchos de pantalla entre 320 px y 2560 px, con puntos de control en 320 px (móvil pequeño), 375 px (móvil estándar), 768 px (tablet), 1024 px (escritorio pequeño) y 1440 px (escritorio estándar), sin pérdida de funcionalidad en ninguno de estos tamaños.
5. WHERE el navegador del dispositivo soporte la instalación de PWA, THE Portal_del_Cliente SHALL ofrecer al Cliente la opción de instalar la aplicación en su pantalla de inicio una vez por sesión, sin volver a mostrar el prompt si el Cliente ya instaló la aplicación o descartó el prompt en esa sesión.

---

### Requisito 17: Validación backend y protección contra fraudes

**Historia de usuario:** Como Superadministrador y administrador del comercio, quiero que la plataforma valide todas las operaciones en el servidor, para evitar fraudes, duplicados y manipulaciones desde el cliente.

#### Criterios de aceptación

1. WHEN el Motor_de_Sellos recibe una solicitud de acreditación de Sello, THE Motor_de_Sellos SHALL ejecutar todas las validaciones en el servidor antes de registrar el Sello, rechazando cualquier solicitud cuyos parámetros no pasen la validación del esquema definido en la API del servidor.
2. WHEN el Motor_de_Sellos recibe una solicitud de acreditación de Sello, THE Motor_de_Sellos SHALL consultar el estado del Comercio en la base de datos y rechazar la operación si el estado no es CLIENTE_ACTIVO ni PRUEBA_ACTIVA, mostrando al Empleado el mensaje "Operación no permitida: la cuenta del comercio no está activa".
3. IF el Motor_de_Sellos recibe una solicitud de acreditación de Sello con un ID de transacción ya existente en la base de datos, THEN THE Motor_de_Sellos SHALL rechazar la operación con el código de error HTTP 409, no modificar ningún registro, y registrar el intento en el historial de auditoría con el tipo de operación "DUPLICATE_STAMP_ATTEMPT".
4. WHEN el Sistema recibe datos de entrada en cualquier formulario, THE Sistema SHALL validar en el servidor que cada campo cumpla el tipo de dato, longitud máxima y formato especificados en el esquema de validación de la API, rechazando la solicitud con código HTTP 422 y una descripción de cada campo inválido si alguno no cumple.
