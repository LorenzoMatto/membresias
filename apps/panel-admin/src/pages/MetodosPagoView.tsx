import { useCallback, useEffect, useState } from 'react';
import { Wallet } from 'lucide-react';
import { apiRequest } from '../api';

interface MetodoPagoItem {
  id: string;
  nombre: string;
  codigo: string;
  activo: boolean;
}

export function MetodosPagoView() {
  const [metodos, setMetodos] = useState<MetodoPagoItem[]>([]);
  const [nuevoMetodo, setNuevoMetodo] = useState('');
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ metodosPago: MetodoPagoItem[] }>('/admin/metodos-pago');
      setMetodos(res.metodosPago ?? []);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'No se pudieron cargar los métodos de pago');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  async function agregarMetodo(e: React.FormEvent) {
    e.preventDefault();
    if (!nuevoMetodo.trim()) return;
    setErr(null);
    setMsg(null);
    try {
      const codigo = nuevoMetodo
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '_')
        .slice(0, 30);
      await apiRequest('/admin/metodos-pago', {
        method: 'POST',
        body: JSON.stringify({ codigo, nombre: nuevoMetodo.trim() }),
      });
      setNuevoMetodo('');
      setMsg('Método de pago agregado.');
      await cargar();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'No se pudo agregar el método');
    }
  }

  async function toggleMetodo(m: MetodoPagoItem) {
    setErr(null);
    setMsg(null);
    try {
      await apiRequest(`/admin/metodos-pago/${m.id}`, {
        method: 'PUT',
        body: JSON.stringify({ activo: !m.activo }),
      });
      setMsg(`Método "${m.nombre}" ${!m.activo ? 'activado' : 'desactivado'}.`);
      await cargar();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'No se pudo actualizar el método');
    }
  }

  return (
    <div className="page-stack" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <header>
        <h1 style={{ fontSize: '1.5rem' }}>Métodos de Pago</h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
          Configura los medios de pago disponibles para registrar cobros y renovaciones.
        </p>
      </header>

      {msg && <div className="alert-success">{msg}</div>}
      {err && <div className="alert-error">{err}</div>}

      <section className="panel-card" style={{ maxWidth: 640 }}>
        <h2 style={{ fontSize: '1.1rem', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Wallet size={18} color="#818cf8" /> Métodos de pago configurables
        </h2>

        <form onSubmit={(e) => void agregarMetodo(e)} style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
          <input
            className="input-control"
            placeholder="Nuevo método (ej: Mercado Pago)"
            value={nuevoMetodo}
            onChange={(e) => setNuevoMetodo(e.target.value)}
            maxLength={60}
          />
          <button type="submit" className="btn btn-secondary">
            Agregar
          </button>
        </form>

        {loading ? (
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>Cargando métodos...</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {metodos.map((m) => (
              <div
                key={m.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '10px 12px',
                  borderRadius: 10,
                  border: '1px solid var(--border-subtle)',
                  background: 'var(--bg-card)',
                }}
              >
                <div>
                  <span style={{ fontWeight: 600 }}>{m.nombre}</span>{' '}
                  <span style={{ color: 'var(--text-secondary)', fontSize: '0.78rem' }}>
                    ({m.codigo})
                  </span>
                </div>
                <button
                  type="button"
                  className={`btn btn-sm ${m.activo ? 'btn-secondary' : 'btn-danger'}`}
                  onClick={() => void toggleMetodo(m)}
                >
                  {m.activo ? 'Activo' : 'Inactivo'}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
