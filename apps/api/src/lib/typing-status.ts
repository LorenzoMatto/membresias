const typingMap = new Map<string, number>();

export function marcarEscribiendo(comercioId: string, rol: 'superadmin' | 'admin_comercio'): void {
  typingMap.set(`${comercioId}:${rol}`, Date.now() + 4500);
}

export function estaEscribiendo(comercioId: string, rol: 'superadmin' | 'admin_comercio'): boolean {
  const exp = typingMap.get(`${comercioId}:${rol}`);
  if (!exp) return false;
  if (Date.now() > exp) {
    typingMap.delete(`${comercioId}:${rol}`);
    return false;
  }
  return true;
}
