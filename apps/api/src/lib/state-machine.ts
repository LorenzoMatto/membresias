import type { EstadoComercio } from '@loyalty/shared';

export const TRANSICIONES_PERMITIDAS: Record<EstadoComercio, readonly EstadoComercio[]> = {
  PRUEBA_ACTIVA: ['PRUEBA_VENCIDA', 'CLIENTE_ACTIVO', 'SUSPENDIDO'],
  PRUEBA_VENCIDA: ['PRUEBA_ACTIVA', 'CLIENTE_ACTIVO', 'SUSPENDIDO'],
  CLIENTE_ACTIVO: ['PAGO_PENDIENTE', 'SUSCRIPCION_VENCIDA', 'SUSPENDIDO'],
  PAGO_PENDIENTE: ['CLIENTE_ACTIVO', 'SUSCRIPCION_VENCIDA', 'SUSPENDIDO'],
  SUSCRIPCION_VENCIDA: ['CLIENTE_ACTIVO', 'SUSPENDIDO'],
  SUSPENDIDO: ['PRUEBA_ACTIVA', 'CLIENTE_ACTIVO'],
};

export function esTransicionValida(actual: EstadoComercio, siguiente: EstadoComercio): boolean {
  if (actual === siguiente) return true;
  return TRANSICIONES_PERMITIDAS[actual].includes(siguiente);
}

export function esComercioOperativo(estado: EstadoComercio): boolean {
  return estado === 'PRUEBA_ACTIVA' || estado === 'CLIENTE_ACTIVO';
}

export function mensajeBloqueoOperacion(estado: EstadoComercio): string {
  switch (estado) {
    case 'PRUEBA_VENCIDA':
      return 'La prueba gratuita ha finalizado. Contrata un plan para continuar.';
    case 'SUSCRIPCION_VENCIDA':
      return 'La suscripción ha vencido. Contacta al administrador para renovar.';
    case 'PAGO_PENDIENTE':
      return 'La cuenta tiene un pago pendiente de confirmación. Contacta al administrador.';
    case 'SUSPENDIDO':
      return 'La cuenta del comercio se encuentra suspendida.';
    default:
      return 'Operación no permitida: la cuenta del comercio no está activa.';
  }
}
