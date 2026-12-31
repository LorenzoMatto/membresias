import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { formatFecha, formatGuaranies } from '@loyalty/shared';
import { apiRequest } from '../api';

interface VencimientoItem {
  id: string;
  comercioId: string;
  comercioNombre: string;
  tipo: string;
  planId: string | null;
  planNombre: string | null;
  fechaVencimiento: string;
  importe: string;
}

interface PagoItem {
  id: string;
  comercioId: string;
  comercioNombre: string;
  planNombre: string | null;
  importe: string;
  fechaPago: string;
  fechaVencimiento: string;
  metodoPago: string;
  observacion: string | null;
  estado: 'PAGADO' | 'PENDIENTE' | 'ANULADO';
}

let cachedVencimientos: {
  proximosVencer: VencimientoItem[];
  vencidas: VencimientoItem[];
  pagosPendientes: PagoItem[];
} | null = null;

export function VencimientosView() {
  const navigate = useNavigate();
  const [proximosVencer, setProximosVencer] = useState<VencimientoItem[]>(cachedVencimientos?.proximosVencer ?? []);
  const [vencidas, setVencidas] = useState<VencimientoItem[]>(cachedVencimientos?.vencidas ?? []);
  const [pagosPendientes, setPagosPendientes] = useState<PagoItem[]>(cachedVencimientos?.pagosPendientes ?? []);
  const [loading, setLoading] = useState(!cachedVencimientos);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    if (!cachedVencimientos) setLoading(true);
    try {
      const res = await apiRequest<{
        pagos: PagoItem[];
        proximosVencer: VencimientoItem[];
        vencidas: VencimientoItem[];
      }>('/admin/pagos');
      const prox = res.proximosVencer ?? [];
      const venc = res.vencidas ?? [];
      const pend = (res.pagos ?? []).filter((p) => p.estado === 'PENDIENTE');
      cachedVencimientos = { proximosVencer: prox, vencidas: venc, pagosPendientes: pend };
      setProximosVencer(prox);
      setVencidas(venc);
      setPagosPendientes(pend);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'No se pudieron cargar los vencimientos');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  async function confirmarPagoPendiente(pagoId: string) {
    setErr(null);
    setMsg(null);
    try {
      await apiRequest(`/admin/pagos/${pagoId}/estado`, {
        method: 'PUT',
        body: JSON.stringify({ estado: 'PAGADO' }),
      });
      setMsg('Pago pendiente confirmado como PAGADO.');
      await cargar();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'No se pudo confirmar el pago');
    }
  }

  return (
    <div className="page-stack" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <header>
        <h1 style={{ fontSize: '1.5rem' }}>Vencimientos y Renovaciones</h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
          Controla suscripciones próximas a vencer, cuentas vencidas y pagos pendientes.
        </p>
      </header>

      {msg && <div className="alert-success">{msg}</div>}
      {err && <div className="alert-error">{err}</div>}

      {loading ? (
        <div className="panel-card">
          <p style={{ color: 'var(--text-secondary)' }}>Cargando vencimientos...</p>
        </div>
      ) : (
        <>
          <div className="split-grid">
            <section className="panel-card">
              <h2 style={{ fontSize: '1.1rem', marginBottom: 12 }}>
                Suscripciones próximas a vencer (7 días)
              </h2>
              {proximosVencer.length === 0 ? (
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
                  Sin vencimientos próximos.
                </p>
              ) : (
                <div className="table-wrap" style={{ overflowX: 'auto', maxWidth: '100%' }}>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Comercio</th>
                        <th>Tipo</th>
                        <th>Vence</th>
                        <th>Acción</th>
                      </tr>
                    </thead>
                    <tbody>
                      {proximosVencer.map((v) => (
                        <tr key={v.id}>
                          <td style={{ fontWeight: 600 }}>{v.comercioNombre}</td>
                          <td>{v.tipo}</td>
                          <td>{formatFecha(v.fechaVencimiento)}</td>
                          <td>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => navigate(`/cobros?comercioId=${v.comercioId}`)}
                            >
                              Renovar
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="panel-card">
              <h2 style={{ fontSize: '1.1rem', marginBottom: 12 }}>
                Suscripciones y pruebas vencidas
              </h2>
              {vencidas.length === 0 ? (
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
                  No hay suscripciones vencidas.
                </p>
              ) : (
                <div className="table-wrap" style={{ overflowX: 'auto', maxWidth: '100%' }}>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Comercio</th>
                        <th>Tipo</th>
                        <th>Venció</th>
                        <th>Acción</th>
                      </tr>
                    </thead>
                    <tbody>
                      {vencidas.map((v) => (
                        <tr key={v.id}>
                          <td style={{ fontWeight: 600 }}>{v.comercioNombre}</td>
                          <td>{v.tipo}</td>
                          <td>{formatFecha(v.fechaVencimiento)}</td>
                          <td>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => navigate(`/cobros?comercioId=${v.comercioId}`)}
                            >
                              Renovar
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>

          <div className="split-grid">
            <section className="panel-card">
              <h2 style={{ fontSize: '1.1rem', marginBottom: 12 }}>
                Pagos pendientes ({pagosPendientes.length})
              </h2>
            {pagosPendientes.length === 0 ? (
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
                No hay pagos pendientes.
              </p>
            ) : (
              <div className="table-wrap" style={{ overflowX: 'auto', maxWidth: '100%' }}>
                <table className="data-table" style={{ minWidth: 760, tableLayout: 'auto' }}>
                  <thead>
                    <tr>
                      <th>Comercio</th>
                      <th>Plan</th>
                      <th>Importe</th>
                      <th>Método</th>
                      <th>Vencimiento</th>
                      <th>Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagosPendientes.map((p) => (
                      <tr key={p.id}>
                        <td style={{ fontWeight: 600 }}>{p.comercioNombre}</td>
                        <td>{p.planNombre ?? '—'}</td>
                        <td>{formatGuaranies(p.importe)}</td>
                        <td>{p.metodoPago}</td>
                        <td>{formatFecha(p.fechaVencimiento)}</td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => void confirmarPagoPendiente(p.id)}
                          >
                            Confirmar pago
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
