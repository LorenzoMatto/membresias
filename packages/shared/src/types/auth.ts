export type RolUsuario = 'superadmin' | 'admin_comercio' | 'empleado';

export interface JwtPayload {
  sub: string; // usuario_id
  comercioId: string | null;
  rol: RolUsuario;
  username: string;
  nombre: string;
  jti: string;
  iat: number;
  exp: number;
}

export interface LoginRequest {
  username: string;
  password: string;
  scope?: 'superadmin' | 'comercio';
}

export interface LoginResponse {
  accessToken: string;
  usuario: {
    id: string;
    username: string;
    nombre: string;
    rol: RolUsuario;
    comercioId: string | null;
  };
}
