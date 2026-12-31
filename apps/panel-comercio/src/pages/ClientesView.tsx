import { useCallback, useEffect, useState } from 'react';
import { Gift, Plus, Search, Sparkles, UserPlus } from 'lucide-react';
import { formatFechaHora } from '@loyalty/shared';
import { apiRequest } from '../api';
import { ToastNotification } from '../components/ToastNotification';

interface ClienteItem {
  id: string;
  nombre: string | null;
  telefono: string;
  tokenEnlace: string;
  createdAt: string;
  tarjetaActual: {
    id: string;
    sellosAcumulados: number;
    sellosNecesariosSnapshot: number;
    recompensaSnapshot: string | null;
    estado: 'activa' | 'completada' | 'canjeada';
  } | null;
}

interface TarjetaDetalle {
  cliente: {
    id: string;
    nombre: string | null;
    telefono: string;
    tokenEnlace: string;
  };
  tarjeta: {
    id: string;
    sellosAcumulados: number;
    sellosNecesariosSnapshot: number;
    recompensaSnapshot: string;
    estado: 'activa' | 'completada' | 'canjeada';
  } | null;
  historialSellos: Array<{
    id: string;
    acreditadoEn: string;
    operadoPor: string;
  }>;
  historialCanjes: Array<{
    id: string;
    descripcionRecompensa: string;
    canjeadoEn: string;
    operadoPor: string;
  }>;
}

let cachedClientes: ClienteItem[] | null = null;

export function ClientesView() {
  const [query, setQuery] = useState('');
  const [clientes, setClientes] = useState<ClienteItem[]>(cachedClientes ?? []);
  const [ofrecerRegistro, setOfrecerRegistro] = useState(false);
  const [mensajeVacio, setMensajeVacio] = useState<string | null>(null);
  const [loading, setLoading] = useState(!cachedClientes);

  const [nuevoNombre, setNuevoNombre] = useState('');
  const [nuevoTelefono, setNuevoTelefono] = useState('');
  const [mostrarFormRegistro, setMostrarFormRegistro] = useState(false);
  const [errorForm, setErrorForm] = useState<string | null>(null);

  const [detalle, setDetalle] = useState<TarjetaDetalle | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState(false);

  const buscar = useCallback(async (q: string) => {
    setLoading(true);
    try {
      const res = await apiRequest<{
        clientes: ClienteItem[];
        ofrecerRegistro: boolean;
        mensaje: string | null;
      }>(`/comercio/clientes?q=${encodeURIComponent(q)}`);
      setClientes(res.clientes);
      setOfrecerRegistro(res.ofrecerRegistro);
      setMensajeVacio(res.mensaje);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void buscar('');
  }, [buscar]);

  async function abrirDetalle(clienteId: string) {
    setActionError(null);
    setActionMsg(null);
    const res = await apiRequest<TarjetaDetalle>(`/comercio/clientes/${clienteId}/tarjeta`);
    setDetalle(res);
  }

  async function handleRegistrarCliente(e: React.FormEvent) {
    e.preventDefault();
    setErrorForm(null);
    try {
      const res = await apiRequest<{ cliente: ClienteItem }>('/comercio/clientes', {
        method: 'POST',
        body: JSON.stringify({ nombre: nuevoNombre.trim(), telefono: nuevoTelefono.trim() }),
      });
      setMostrarFormRegistro(false);
      setNuevoNombre('');
      setNuevoTelefono('');
      await buscar('');
      await abrirDetalle(res.cliente.id);
    } catch (err) {
      setErrorForm(err instanceof Error ? err.message : 'No se pudo registrar el cliente');
    }
  }

  async function handleAcreditarSello() {
    if (!detalle) return;
    setBusyAction(true);
    setActionError(null);
    setActionMsg(null);
    try {
      const res = await apiRequest<{ mostrarOpcionCanje: boolean }>('/comercio/sellos', {
        method: 'POST',
        body: JSON.stringify({
          clienteId: detalle.cliente.id,
          transactionId: crypto.randomUUID(),
        }),
      });
      await abrirDetalle(detalle.cliente.id);
      await buscar(query);
      setActionMsg(
        res.mostrarOpcionCanje
          ? '¡Último sello acreditado! La tarjeta ya está lista para canje.'
          : 'Sello acreditado correctamente.',
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'No se pudo acreditar el sello');
    } finally {
      setBusyAction(false);
    }
  }

  async function handleCanjear() {
    if (!detalle?.tarjeta) return;
    setBusyAction(true);
    setActionError(null);
    setActionMsg(null);
    try {
      await apiRequest('/comercio/canjes', {
        method: 'POST',
        body: JSON.stringify({
          tarjetaId: detalle.tarjeta.id,
          transactionId: crypto.randomUUID(),
        }),
      });
      await abrirDetalle(detalle.cliente.id);
      await buscar(query);
      setActionMsg('¡Canje registrado! Se creó una nueva tarjeta en 0.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'No se pudo registrar el canje');
    } finally {
      setBusyAction(false);
    }
  }

  return (
    <>
      <div className="top-bar">
        <div>
          <h1 style={{ fontSize: '1.5rem' }}>Clientes y Tarjetas</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Busca por nombre o teléfono, registra clientes y consulta sus sellos.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setMostrarFormRegistro((v) => !v)}
        >
          <UserPlus size={18} />
          Nuevo cliente
        </button>
      </div>

      {mostrarFormRegistro && (
        <section className="panel-card">
          <h2 style={{ fontSize: '1.15rem', marginBottom: 14 }}>Registrar nuevo cliente</h2>
          <form onSubmit={(e) => void handleRegistrarCliente(e)} className="form-grid">
            <div className="form-field">
              <label htmlFor="cli-nombre">Nombre completo</label>
              <input
                id="cli-nombre"
                className="input-control"
                value={nuevoNombre}
                onChange={(e) => setNuevoNombre(e.target.value)}
                autoFocus
                required
              />
            </div>
            <div className="form-field">
              <label htmlFor="cli-tel">Teléfono (7–15 dígitos)</label>
              <input
                id="cli-tel"
                className="input-control"
                inputMode="numeric"
                value={nuevoTelefono}
                onChange={(e) => setNuevoTelefono(e.target.value)}
                required
              />
            </div>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10 }}>
              <button type="submit" className="btn btn-primary">
                <Plus size={18} /> Guardar cliente
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setMostrarFormRegistro(false)}
              >
                Cancelar
              </button>
            </div>
          </form>
          <ToastNotification
            message={errorForm}
            variant="error"
            onClose={() => setErrorForm(null)}
          />
        </section>
      )}

      <div className="split-grid">
        <section className="panel-card">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void buscar(query);
            }}
            style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}
          >
            <input
              className="input-control"
              style={{ flex: 1, minWidth: 200 }}
              placeholder="Buscar por nombre o número de teléfono..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoFocus
            />
            <button type="submit" className="btn btn-secondary">
              <Search size={18} />
              Buscar
            </button>
          </form>

          {loading ? (
            <p style={{ color: 'var(--text-secondary)' }}>Buscando clientes...</p>
          ) : clientes.length === 0 ? (
            <div className="alert-box alert-warning">
              <span>{mensajeVacio ?? 'No hay clientes registrados todavía.'}</span>
              {ofrecerRegistro && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    const digits = query.replace(/\D/g, '');
                    if (digits.length >= 7) {
                      setNuevoTelefono(digits);
                    } else {
                      setNuevoNombre(query);
                    }
                    setMostrarFormRegistro(true);
                  }}
                >
                  Registrar cliente
                </button>
              )}
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Cliente</th>
                    <th>Teléfono</th>
                    <th>Sellos</th>
                    <th>Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {clientes.map((c) => (
                    <tr key={c.id}>
                      <td style={{ fontWeight: 600 }}>{c.nombre ?? 'Sin nombre'}</td>
                      <td>{c.telefono}</td>
                      <td>
                        {c.tarjetaActual ? (
                          <span
                            className={`badge ${
                              c.tarjetaActual.estado === 'completada'
                                ? 'badge-warning'
                                : 'badge-info'
                            }`}
                          >
                            {c.tarjetaActual.sellosAcumulados} /{' '}
                            {c.tarjetaActual.sellosNecesariosSnapshot}
                          </span>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          style={{ minHeight: 38, padding: '6px 12px', fontSize: '0.84rem' }}
                          onClick={() => void abrirDetalle(c.id)}
                        >
                          Ver tarjeta
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section
          className="panel-card"
          style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          <h2 style={{ fontSize: '1.15rem' }}>Tarjeta seleccionada</h2>

          <ToastNotification
            message={actionError}
            variant="error"
            onClose={() => setActionError(null)}
          />
          <ToastNotification message={actionMsg} onClose={() => setActionMsg(null)} />

          {!detalle ? (
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
              Selecciona un cliente del listado para ver su progreso, acreditar sellos o canjear
              recompensas.
            </p>
          ) : (
            <>
              <div
                style={{
                  padding: 16,
                  borderRadius: 14,
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                  {detalle.cliente.nombre ?? detalle.cliente.telefono}
                </div>
                <div style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
                  Tel: {detalle.cliente.telefono}
                </div>
                {detalle.tarjeta && (
                  <div style={{ marginTop: 12 }}>
                    <div
                      style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}
                    >
                      <span>Progreso actual</span>
                      <strong>
                        {detalle.tarjeta.sellosAcumulados} /{' '}
                        {detalle.tarjeta.sellosNecesariosSnapshot} sellos
                      </strong>
                    </div>
                    <div style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                      Premio: {detalle.tarjeta.recompensaSnapshot}
                    </div>
                  </div>
                )}
              </div>

              {detalle.tarjeta &&
                (detalle.tarjeta.estado === 'completada' ? (
                  <button
                    type="button"
                    className="btn btn-success"
                    disabled={busyAction}
                    onClick={() => void handleCanjear()}
                  >
                    <Gift size={18} />
                    Registrar canje de recompensa
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={busyAction}
                    onClick={() => void handleAcreditarSello()}
                  >
                    <Sparkles size={18} />
                    Confirmar y acreditar 1 sello
                  </button>
                ))}

              <div>
                <h3 style={{ fontSize: '0.95rem', marginBottom: 8 }}>Últimos sellos</h3>
                {detalle.historialSellos.length === 0 ? (
                  <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Sin sellos aún.</p>
                ) : (
                  <ul
                    style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 6 }}
                  >
                    {detalle.historialSellos.slice(0, 6).map((s) => (
                      <li
                        key={s.id}
                        style={{
                          fontSize: '0.84rem',
                          color: 'var(--text-secondary)',
                          display: 'flex',
                          justifyContent: 'space-between',
                        }}
                      >
                        <span>Por {s.operadoPor}</span>
                        <span>{formatFechaHora(s.acreditadoEn)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </>
  );
}
