/**
 * Estados posibles de un Comercio en la plataforma.
 */
export type EstadoComercio =
  | 'PRUEBA_ACTIVA'
  | 'PRUEBA_VENCIDA'
  | 'CLIENTE_ACTIVO'
  | 'PAGO_PENDIENTE'
  | 'SUSCRIPCION_VENCIDA'
  | 'SUSPENDIDO';

export interface Comercio {
  id: string;
  nombre: string;
  nombreResponsable: string;
  telefono: string;
  email: string;
  slug: string;
  username: string;
  estado: EstadoComercio;
  planId: string | null;
  fechaInicioPrueba: string | null;
  fechaVencimiento: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ComercioPublico {
  id: string;
  nombre: string;
  slug: string;
  logoUrl: string | null;
  estado: EstadoComercio;
  programa?: {
    id: string;
    nombre: string;
    sellosNecesarios: number;
    descripcionRecompensa: string;
    colorPrimario: string;
    colorSecundario: string;
    estado: string;
  } | null;
}

export interface UsuarioComercio {
  id: string;
  comercioId: string;
  nombre: string;
  username: string;
  rol: 'admin_comercio' | 'empleado';
  estado: 'activo' | 'inactivo';
  createdAt: string;
}
