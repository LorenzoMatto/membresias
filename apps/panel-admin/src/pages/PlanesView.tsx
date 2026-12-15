import { useCallback, useEffect, useState } from 'react';
import { Edit3, Plus, Trash2 } from 'lucide-react';
import { formatGuaranies } from '@loyalty/shared';
import { apiRequest } from '../api';
import { ToastNotification } from '../components/ToastNotification';

interface PlanItem {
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
  comerciosAsignados: number;
}

export function PlanesView() {
  const [planes, setPlanes] = useState<PlanItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const [editId, setEditId] = useState<string | null>(null);
  const [modalAbierto, setModalAbierto] = useState(false);
  const [nombre, setNombre] = useState('');
  const [precioMensual, setPrecioMensual] = useState('');
  const [precioAnual, setPrecioAnual] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [limiteClientes, setLimiteClientes] = useState('');
  const [limiteUsuarios, setLimiteUsuarios] = useState('');
  const [funcionalidadesText, setFuncionalidadesText] = useState('');
  const [estado, setEstado] = useState<'activo' | 'inactivo'>('activo');

  const cargar = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ planes: PlanItem[] }>('/admin/planes');
      setPlanes(res.planes);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  function limpiarForm() {
    setEditId(null);
    setNombre('');
    setPrecioMensual('');
    setPrecioAnual('');
    setDescripcion('');
    setLimiteClientes('');
    setLimiteUsuarios('');
    setFuncionalidadesText('');
    setEstado('activo');
  }

  function cargarEnForm(p: PlanItem) {
    setEditId(p.id);
    setNombre(p.nombre);
    setPrecioMensual(p.precioMensual);
    setPrecioAnual(p.precioAnual ?? '');
    setDescripcion(p.descripcion ?? '');
    setLimiteClientes(p.limiteClientes != null ? String(p.limiteClientes) : '');
    setLimiteUsuarios(p.limiteUsuarios != null ? String(p.limiteUsuarios) : '');
    setFuncionalidadesText(p.funcionalidades.join('\n'));
    setEstado(p.estado);
    setError(null);
    setMsg(null);
  }

  async function guardarPlan(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMsg(null);
    const funcionalidades = funcionalidadesText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      nombre: nombre.trim(),
      precioMensual: Number(precioMensual),
      precioAnual: precioAnual.trim() ? Number(precioAnual) : null,
      descripcion: descripcion.trim() || null,
      limiteClientes: limiteClientes.trim() ? Number(limiteClientes) : null,
      limiteUsuarios: limiteUsuarios.trim() ? Number(limiteUsuarios) : null,
      funcionalidades,
      estado,
    };

    try {
      if (editId) {
        await apiRequest(`/admin/planes/${editId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setMsg('Plan actualizado correctamente.');
      } else {
        await apiRequest('/admin/planes', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setMsg('Plan creado correctamente.');
      }
      limpiarForm();
      await cargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el plan');
    }
  }

  async function eliminarPlan(id: string) {
    setError(null);
    setMsg(null);
    try {
      await apiRequest(`/admin/planes/${id}`, { method: 'DELETE' });
      setMsg('Plan eliminado.');
      await cargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar el plan');
    }
  }

  return (
    <>
      <div className="top-bar">
        <div>
          <h1 style={{ fontSize: '1.5rem' }}>Planes y Tarifas</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Crea y administra los planes de suscripción para ofrecer a tus comercios.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            limpiarForm();
            setModalAbierto(true);
          }}
        >
          <Plus size={17} /> Generar Nuevo plan
        </button>
      </div>

      <ToastNotification message={error} variant="error" onClose={() => setError(null)} />
      <ToastNotification message={msg} onClose={() => setMsg(null)} />

      <div>
        <section className="panel-card" style={{ minWidth: 0, overflow: 'hidden' }}>
          <h2 style={{ fontSize: '1.15rem', marginBottom: 14 }}>Planes configurados</h2>
          {loading ? (
            <p style={{ color: 'var(--text-secondary)' }}>Cargando planes...</p>
          ) : (
            <div className="table-wrap" style={{ overflowX: 'auto', maxWidth: '100%' }}>
              <table className="data-table" style={{ minWidth: 980, tableLayout: 'auto' }}>
                <colgroup>
                  <col style={{ width: '20%' }} />
                  <col style={{ width: '12%' }} />
                  <col style={{ width: '12%' }} />
                  <col style={{ width: '21%' }} />
                  <col style={{ width: '10%' }} />
                  <col style={{ width: '10%' }} />
                  <col style={{ width: '15%' }} />
                </colgroup>
                <thead>
                  <tr>
                    <th>Plan</th>
                    <th>Mensual</th>
                    <th>Anual</th>
                    <th>Límites</th>
                    <th>Comercios</th>
                    <th>Estado</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {planes.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{p.nombre}</div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                          {p.descripcion}
                        </div>
                      </td>
                      <td>{formatGuaranies(p.precioMensual)}</td>
                      <td>{p.precioAnual ? formatGuaranies(p.precioAnual) : '-'}</td>
                      <td style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                        Clientes: {p.limiteClientes ?? '∞'} - Usuarios: {p.limiteUsuarios ?? '∞'}
                      </td>
                      <td>{p.comerciosAsignados}</td>
                      <td>
                        <span
                          className={`badge ${p.estado === 'activo' ? 'badge-success' : 'badge-danger'}`}
                        >
                          {p.estado}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => cargarEnForm(p)}
                          >
                            <Edit3 size={14} /> Editar
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => void eliminarPlan(p.id)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {(modalAbierto || Boolean(editId)) && (
          <div
            onClick={() => {
              limpiarForm();
              setModalAbierto(false);
            }}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 90,
              background: 'rgba(15, 23, 42, 0.55)',
              backdropFilter: 'blur(4px)',
              display: 'grid',
              placeItems: 'center',
              padding: 16,
            }}
          >
            <section
              className="panel-card"
              onClick={(e) => e.stopPropagation()}
              style={{
                width: 'min(560px, 100%)',
                maxHeight: '90vh',
                overflowY: 'auto',
                boxShadow: '0 24px 64px rgba(15, 23, 42, 0.35)',
              }}
            >
          <h2 style={{ fontSize: '1.15rem', marginBottom: 14 }}>
            {editId ? 'Editar plan' : 'Crear nuevo plan'}
          </h2>
          <form
            onSubmit={(e) => void guardarPlan(e)}
            style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
          >
            <div className="form-field">
              <label htmlFor="plan-nombre">Nombre del plan</label>
              <input
                id="plan-nombre"
                className="input-control"
                maxLength={60}
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                autoFocus
                required
              />
            </div>
            <div className="form-grid">
              <div className="form-field">
                <label htmlFor="plan-pm">Precio mensual (Gs.)</label>
                <input
                  id="plan-pm"
                  type="number"
                  step="1"
                  min="1"
                  className="input-control"
                  value={precioMensual}
                  onChange={(e) => setPrecioMensual(e.target.value)}
                  required
                />
              </div>
              <div className="form-field">
                <label htmlFor="plan-pa">Precio anual (Gs., opcional)</label>
                <input
                  id="plan-pa"
                  type="number"
                  step="1"
                  min="1"
                  className="input-control"
                  value={precioAnual}
                  onChange={(e) => setPrecioAnual(e.target.value)}
                />
              </div>
            </div>
            <div className="form-grid">
              <div className="form-field">
                <label htmlFor="plan-lc">Límite de clientes (vacío = ilimitado)</label>
                <input
                  id="plan-lc"
                  type="number"
                  min="1"
                  className="input-control"
                  value={limiteClientes}
                  onChange={(e) => setLimiteClientes(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="plan-lu">Límite de usuarios (vacío = ilimitado)</label>
                <input
                  id="plan-lu"
                  type="number"
                  min="1"
                  className="input-control"
                  value={limiteUsuarios}
                  onChange={(e) => setLimiteUsuarios(e.target.value)}
                />
              </div>
            </div>
            <div className="form-field">
              <label htmlFor="plan-desc">Descripción</label>
              <textarea
                id="plan-desc"
                className="textarea-control"
                maxLength={300}
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="plan-func">Funcionalidades incluidas (una por línea)</label>
              <textarea
                id="plan-func"
                className="textarea-control"
                value={funcionalidadesText}
                onChange={(e) => setFuncionalidadesText(e.target.value)}
                placeholder={'Tarjeta digital personalizable\nEscáner QR desde celular'}
              />
            </div>
            <div className="form-field">
              <label htmlFor="plan-estado">Estado</label>
              <select
                id="plan-estado"
                className="select-control"
                value={estado}
                onChange={(e) => setEstado(e.target.value as 'activo' | 'inactivo')}
              >
                <option value="activo">Activo</option>
                <option value="inactivo">Inactivo</option>
              </select>
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>
                <Plus size={17} /> {editId ? 'Actualizar plan' : 'Crear plan'}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ flex: 1 }}
                onClick={() => {
                  limpiarForm();
                  setModalAbierto(false);
                }}
              >
                Cancelar
              </button>
            </div>
          </form>
          </section>
        </div>
        )}
      </div>
    </>
  );
}
