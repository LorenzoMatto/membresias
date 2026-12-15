export type EstadoTarjeta = 'activa' | 'completada' | 'canjeada';
export type VisibilidadPremios = 'SIEMPRE' | 'UNA_CASILLA_ANTES';

export interface PremioCasilla {
  selloNumero: number;
  premio: string;
  raspable: boolean;
}

export interface PremioCasillaPublico {
  selloNumero: number;
  raspable: boolean;
  desbloqueado: boolean;
  raspado: boolean;
  visible: boolean;
  texto: string;
}

export interface Tarjeta {
  id: string;
  clienteId: string;
  comercioId: string;
  programaId: string;
  sellosNecesariosSnapshot: number;
  recompensaSnapshot?: string | null;
  sellosAcumulados: number;
  estado: EstadoTarjeta;
  createdAt: string;
  updatedAt: string;
}

export interface HistorialSello {
  id: string;
  acreditadoEn: string;
  nombreComercio: string;
  operadoPor?: string;
}

export interface TarjetaCompletadaResumen {
  id: string;
  sellosAcumulados: number;
  sellosNecesariosSnapshot: number;
  estado: EstadoTarjeta;
  premioRecibido: string;
  canjeadoEn: string | null;
  createdAt: string;
  historialSellos: HistorialSello[];
}

export interface TarjetaConHistorial extends Tarjeta {
  nombreComercio: string;
  nombrePrograma: string;
  nombreCliente: string | null;
  telefonoCliente: string;
  slugComercio: string;
  logoComercio: string | null;
  colorPrimario: string;
  colorSecundario: string;
  usarLogoComoSello?: boolean;
  visibilidadPremios?: VisibilidadPremios;
  premiosCasillas?: PremioCasillaPublico[];
  premiosRaspados?: number[];
  descripcionRecompensa: string;
  tokenEnlace: string;
  historialSellos: HistorialSello[];
  tarjetasCompletadas?: TarjetaCompletadaResumen[];
}

export interface Canje {
  id: string;
  transactionId: string;
  tarjetaId: string;
  clienteId: string;
  comercioId: string;
  empleadoId: string;
  canjeadoEn: string;
  nombreCliente: string;
  operadoPor: string;
  descripcionRecompensa: string;
}
