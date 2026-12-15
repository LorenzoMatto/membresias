export interface Plan {
  id: string;
  nombre: string;
  precioMensual: string;
  precioAnual: string | null;
  descripcion: string | null;
  limiteClientes: number | null;
  limiteTransacciones: number | null;
  limiteUsuarios: number | null;
  funcionalidades: string[];
  estado: 'activo' | 'inactivo';
  comerciosAsignados?: number;
  createdAt: string;
}

export interface Suscripcion {
  id: string;
  comercioId: string;
  planId: string | null;
  planNombre?: string | null;
  tipo: 'PRUEBA' | 'SUSCRIPCION';
  periodoFacturacion: 'PRUEBA' | 'MENSUAL' | 'ANUAL' | 'PERSONALIZADO';
  importe: string;
  metodoPago: string | null;
  fechaInicio: string;
  fechaVencimiento: string;
  estado: string;
  createdAt: string;
}

export interface Pago {
  id: string;
  comercioId: string;
  comercioNombre?: string;
  planId: string;
  planNombre?: string;
  suscripcionId: string | null;
  importe: string;
  fechaPago: string;
  fechaVencimientoResultante: string | null;
  metodoPago: string;
  observaciones: string | null;
  estado: 'PAGADO' | 'PENDIENTE';
  createdAt: string;
}

export interface MetodoPagoCatalogo {
  id: string;
  codigo: string;
  nombre: string;
  activo: boolean;
  createdAt: string;
}

export interface SolicitudPlan {
  id: string;
  comercioId: string;
  comercioNombre?: string;
  planId: string;
  planNombre?: string;
  periodoSolicitado: string;
  mensaje: string | null;
  estado: 'PENDIENTE' | 'ATENDIDA' | 'RECHAZADA';
  createdAt: string;
  atendidaEn: string | null;
}
