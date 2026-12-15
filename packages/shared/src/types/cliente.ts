export interface Cliente {
  id: string;
  comercioId: string;
  telefono: string;
  nombre: string | null;
  tokenEnlace: string;
  createdAt: string;
}

export interface IdentificarClienteRequest {
  telefono: string;
  nombre?: string;
}

export interface IdentificarClienteResponse {
  cliente: Cliente;
  tarjetaToken: string;
  esNuevo: boolean;
}
