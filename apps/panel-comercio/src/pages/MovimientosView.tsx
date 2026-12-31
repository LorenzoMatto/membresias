import { useCallback, useEffect, useState } from 'react';
import { Award, Search, Stamp } from 'lucide-react';
import { formatFechaHora } from '@loyalty/shared';
import { apiRequest } from '../api';

interface Movimiento {
  id: string;
  tipo: 'SELLO' | 'CANJE';
  descripcion: string;
  createdAt: string;
  clienteNombre: string | null;
  clienteTelefono: string;
  operadoPor: string;
}

interface CanjeItem {
  id: string;
  canjeadoEn: string;
  nombreCliente: string;
  operadoPor: string;
  descripcionRecompensa: string;
}

let cachedMovimientos: Movimiento[] | null = null;
let cachedCanjes: CanjeItem[] | null = null;

export function MovimientosView() {
  const [tab, setTab] = useState<'todos' | 'canjes'>('todos');
  const [tipoFiltro, setTipoFiltro] = useState<'TODOS' | 'SELLO' | 'CANJE'>('TODOS');
  const [q, setQ] = useState('');
  const [movimientos, setMovimientos] = useState<Movimiento[]>(cachedMovimientos ?? []);
  const [canjes, setCanjes] = useState<CanjeItem[]>(cachedCanjes ?? []);
  const [loading, setLoading] = useState(!cachedMovimientos);

  const cargar = useCallback(async () => {
    if ((tab === 'todos' && !cachedMovimientos) || (tab === 'canjes' && !cachedCanjes)) {
      setLoading(true);
    }
    try {
      if (tab === 'todos') {
        const params = new URLSearchParams();
        if (tipoFiltro !== 'TODOS') params.set('tipo', tipoFiltro);
        if (q.trim()) params.set('q', q.trim());
        const res = await apiRequest<{ movimientos: Movimiento[] }>(
          `/comercio/movimientos?${params.toString()}`,
        );
        if (tipoFiltro === 'TODOS' && !q.trim()) cachedMovimientos = res.movimientos;
        setMovimientos(res.movimientos);
      } else {
        const res = await apiRequest<{ canjes: CanjeItem[] }>('/comercio/canjes');
        cachedCanjes = res.canjes;
        setCanjes(res.canjes);
      }
    } finally {
      setLoading(false);
    }
  }, [tab, tipoFiltro, q]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  return (
    <>
      <div className="top-bar">
        <div>
          <h1 style={{ fontSize: '1.5rem' }}>Historial de Movimientos</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Auditoría de sellos acreditados y recompensas canjeadas en tu comercio.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className={`btn ${tab === 'todos' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setTab('todos')}
          >
            <Stamp size={17} /> Movimientos
          </button>
          <button
            type="button"
            className={`btn ${tab === 'canjes' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setTab('canjes')}
          >
            <Award size={17} /> Canjes
          </button>
        </div>
      </div>

      <section className="panel-card">
        {tab === 'todos' && (
          <div style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
            <input
              className="input-control"
              style={{ flex: 1, minWidth: 200 }}
              placeholder="Filtrar por nombre o teléfono del cliente..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <select
              className="select-control"
              style={{ width: 180 }}
              value={tipoFiltro}
              onChange={(e) => setTipoFiltro(e.target.value as 'TODOS' | 'SELLO' | 'CANJE')}
            >
              <option value="TODOS">Todos</option>
              <option value="SELLO">Solo sellos</option>
              <option value="CANJE">Solo canjes</option>
            </select>
            <button type="button" className="btn btn-secondary" onClick={() => void cargar()}>
              <Search size={18} /> Filtrar
            </button>
          </div>
        )}

        {loading ? (
          <p style={{ color: 'var(--text-secondary)' }}>Cargando historial...</p>
        ) : tab === 'todos' ? (
          movimientos.length === 0 ? (
            <p style={{ color: 'var(--text-secondary)' }}>No hay movimientos registrados.</p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Fecha y hora</th>
                    <th>Tipo</th>
                    <th>Cliente</th>
                    <th>Detalle</th>
                    <th>Usuario</th>
                  </tr>
                </thead>
                <tbody>
                  {movimientos.map((m) => (
                    <tr key={m.id}>
                      <td>{formatFechaHora(m.createdAt)}</td>
                      <td>
                        <span
                          className={`badge ${m.tipo === 'CANJE' ? 'badge-warning' : 'badge-success'}`}
                        >
                          {m.tipo}
                        </span>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>
                          {m.clienteNombre ?? m.clienteTelefono}
                        </div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                          {m.clienteTelefono}
                        </div>
                      </td>
                      <td>{m.descripcion}</td>
                      <td>{m.operadoPor}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : canjes.length === 0 ? (
          <p style={{ color: 'var(--text-secondary)' }}>Todavía no se registraron canjes.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Fecha y hora</th>
                  <th>Cliente</th>
                  <th>Recompensa entregada</th>
                  <th>Entregado por</th>
                </tr>
              </thead>
              <tbody>
                {canjes.map((c) => (
                  <tr key={c.id}>
                    <td>{formatFechaHora(c.canjeadoEn)}</td>
                    <td style={{ fontWeight: 600 }}>{c.nombreCliente}</td>
                    <td>{c.descripcionRecompensa}</td>
                    <td>{c.operadoPor}</td>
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
