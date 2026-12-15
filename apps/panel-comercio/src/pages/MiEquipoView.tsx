import { useCallback, useEffect, useState } from 'react';
import { Eye, EyeOff, Plus, Users } from 'lucide-react';
import { apiRequest } from '../api';
import { ToastNotification } from '../components/ToastNotification';

interface UsuarioItem {
  id: string;
  nombre: string;
  username: string;
  rol: string;
  estado: 'activo' | 'inactivo';
  createdAt: string;
}

export function MiEquipoView({ esAdmin }: { esAdmin: boolean }) {
  const [usuarios, setUsuarios] = useState<UsuarioItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [uNombre, setUNombre] = useState('');
  const [uUser, setUUser] = useState('');
  const [uPass, setUPass] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [uRol, setURol] = useState<'empleado' | 'admin_comercio'>('empleado');

  const cargar = useCallback(async () => {
    if (!esAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest<{ usuarios: UsuarioItem[] }>('/comercio/usuarios');
      setUsuarios(res.usuarios);
    } finally {
      setLoading(false);
    }
  }, [esAdmin]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  async function crearUsuario(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setErr(null);
    try {
      await apiRequest('/comercio/usuarios', {
        method: 'POST',
        body: JSON.stringify({
          nombre: uNombre,
          username: uUser,
          password: uPass,
          rol: uRol,
        }),
      });
      setUNombre('');
      setUUser('');
      setUPass('');
      setMsg('Usuario creado correctamente.');
      await cargar();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'No se pudo crear el usuario');
    }
  }

  async function toggleUsuarioEstado(usuario: UsuarioItem) {
    setMsg(null);
    setErr(null);
    const next = usuario.estado === 'activo' ? 'inactivo' : 'activo';
    try {
      await apiRequest(`/comercio/usuarios/${usuario.id}/estado`, {
        method: 'PUT',
        body: JSON.stringify({ estado: next }),
      });
      setMsg(next === 'inactivo' ? 'Usuario desactivado.' : 'Usuario activado.');
      await cargar();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'No se pudo cambiar el estado del usuario');
    }
  }

  if (!esAdmin) {
    return (
      <div className="panel-card">
        <p style={{ color: 'var(--text-secondary)' }}>
          Solo el administrador del comercio puede gestionar el equipo.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="top-bar">
        <div>
          <h1 style={{ fontSize: '1.5rem' }}>Mi equipo</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Crea y administra los accesos de tus empleados y administradores.
          </p>
        </div>
      </div>

      <ToastNotification message={msg} onClose={() => setMsg(null)} />
      <ToastNotification message={err} variant="error" onClose={() => setErr(null)} />

      <section className="panel-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
          <Users size={19} color="#818cf8" />
          <h2 style={{ fontSize: '1.15rem' }}>Usuarios del comercio</h2>
        </div>

        <form
          onSubmit={(e) => void crearUsuario(e)}
          className="form-grid"
          style={{ marginBottom: 18 }}
        >
          <div className="form-field">
            <label htmlFor="emp-nombre">Nombre</label>
            <input
              id="emp-nombre"
              className="input-control"
              value={uNombre}
              onChange={(e) => setUNombre(e.target.value)}
              autoFocus
              required
            />
          </div>
          <div className="form-field">
            <label htmlFor="emp-user">Usuario</label>
            <input
              id="emp-user"
              className="input-control"
              value={uUser}
              onChange={(e) => setUUser(e.target.value)}
              required
            />
          </div>
          <div className="form-field">
            <label htmlFor="emp-pass">Contraseña (mín. 8)</label>
            <div className="password-input-wrapper">
              <input
                id="emp-pass"
                type={passwordVisible ? 'text' : 'password'}
                className="input-control"
                value={uPass}
                onChange={(e) => setUPass(e.target.value)}
                minLength={8}
                required
              />
              <button
                type="button"
                className="password-visibility-toggle"
                onClick={() => setPasswordVisible((visible) => !visible)}
                aria-label={passwordVisible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                title={passwordVisible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              >
                {passwordVisible ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>
          <div className="form-field">
            <label htmlFor="emp-rol">Rol</label>
            <select
              id="emp-rol"
              className="select-control"
              value={uRol}
              onChange={(e) => setURol(e.target.value as 'empleado' | 'admin_comercio')}
            >
              <option value="empleado">Empleado (caja)</option>
              <option value="admin_comercio">Administrador</option>
            </select>
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end' }}>
            <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
              <Plus size={17} /> Crear usuario
            </button>
          </div>
        </form>

        {loading ? (
          <p style={{ color: 'var(--text-secondary)' }}>Cargando usuarios...</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Usuario</th>
                  <th>Rol</th>
                  <th>Estado</th>
                  <th>Acción</th>
                </tr>
              </thead>
              <tbody>
                {usuarios.map((u) => (
                  <tr key={u.id}>
                    <td style={{ fontWeight: 600 }}>{u.nombre}</td>
                    <td>{u.username}</td>
                    <td>{u.rol === 'admin_comercio' ? 'Administrador' : 'Empleado'}</td>
                    <td>
                      <span
                        className={`badge ${u.estado === 'activo' ? 'badge-success' : 'badge-danger'}`}
                      >
                        {u.estado}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ minHeight: 38, padding: '6px 12px', fontSize: '0.84rem' }}
                        onClick={() => void toggleUsuarioEstado(u)}
                      >
                        {u.estado === 'activo' ? 'Desactivar' : 'Activar'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
