import { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { formatFecha, formatGuaranies } from '@loyalty/shared';
import { apiRequest } from '../api';
import { GuaraniesIcon } from '../components/GuaraniesIcon';
import { ToastNotification } from '../components/ToastNotification';

interface PagoRow {
  id: string;
  comercioId: string;
  comercioNombre: string;
  planId: string;
  planNombre: string;
  suscripcionId: string | null;
  importe: string;
  fechaPago: string;
  fechaVencimientoResultante: string | null;
  metodoPago: string;
  observaciones: string | null;
  estado: 'PAGADO' | 'PENDIENTE';
}

interface VencimientoRow {
  id: string;
  comercioId: string;
  comercioNombre: string;
  comercioEstado: string;
  planNombre: string | null;
  tipo: string;
  importe: string;
  fechaVencimiento: string;
}

interface MetodoPagoItem {
  id: string;
  codigo: string;
  nombre: string;
  activo: boolean;
}

interface ComercioLite {
  id: string;
  nombre: string;
  planId: string | null;
}

interface PlanLite {
  id: string;
  nombre: string;
  precioMensual: string;
}

let cachedCobros: {
  pagados: PagoRow[];
  metodos: MetodoPagoItem[];
  comercios: ComercioLite[];
  planes: PlanLite[];
} | null = null;

export function CobrosView() {
  const [pagados, setPagados] = useState<PagoRow[]>(cachedCobros?.pagados ?? []);
  const [metodos, setMetodos] = useState<MetodoPagoItem[]>(cachedCobros?.metodos ?? []);
  const [comercios, setComercios] = useState<ComercioLite[]>(cachedCobros?.comercios ?? []);
  const [planes, setPlanes] = useState<PlanLite[]>(cachedCobros?.planes ?? []);
  const [loading, setLoading] = useState(!cachedCobros);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const hoy = new Date().toISOString().slice(0, 10);
  const mas30 = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);

  const [comercioId, setComercioId] = useState('');
  const [planId, setPlanId] = useState('');
  const [importe, setImporte] = useState('');
  const [fechaPago, setFechaPago] = useState(hoy);
  const [fechaVencimientoResultante, setFechaVencimientoResultante] = useState(mas30);
  const [metodoPago, setMetodoPago] = useState('EFECTIVO');
  const [metodoOtroDesc, setMetodoOtroDesc] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [estadoPago, setEstadoPago] = useState<'PAGADO' | 'PENDIENTE'>('PAGADO');


  const cargar = useCallback(async () => {
    setLoading(true);
    try {
      const [pagosRes, metRes, comRes, plRes] = await Promise.all([
        apiRequest<{
          pagados: PagoRow[];
          pendientes: PagoRow[];
          proximosVencer: VencimientoRow[];
          vencidos: VencimientoRow[];
        }>('/admin/pagos'),
        apiRequest<{ metodosPago: MetodoPagoItem[] }>('/admin/metodos-pago'),
        apiRequest<{ comercios: ComercioLite[] }>('/admin/comercios'),
        apiRequest<{ planes: PlanLite[] }>('/admin/planes'),
      ]);
      setPagados(pagosRes.pagados);
      setMetodos(metRes.metodosPago);
      setComercios(comRes.comercios);
      setPlanes(plRes.planes);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  async function registrarPago(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setErr(null);

    const metodoFinal =
      metodoPago === 'OTRO' && metodoOtroDesc.trim()
        ? `OTRO: ${metodoOtroDesc.trim()}`
        : metodoPago;

    try {
      await apiRequest('/admin/pagos', {
        method: 'POST',
        body: JSON.stringify({
          comercioId,
          planId,
          importe: Number(importe),
          fechaPago,
          fechaVencimientoResultante,
          metodoPago: metodoFinal,
          observaciones: observaciones.trim() || undefined,
          estado: estadoPago,
        }),
      });
      setMsg('Pago registrado correctamente.');
      setComercioId('');
      setPlanId('');
      setImporte('');
      setObservaciones('');
      setMetodoOtroDesc('');
      await cargar();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'No se pudo registrar el pago');
    }
  }

  return (
    <>
      <div className="top-bar">
        <div>
          <h1 style={{ fontSize: '1.5rem' }}>Cobros y Renovaciones</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Registra pagos manuales, controla vencimientos y configura métodos de pago.
          </p>
        </div>
      </div>

      <ToastNotification message={msg} onClose={() => setMsg(null)} />
      <ToastNotification message={err} variant="error" onClose={() => setErr(null)} />

      <div>
        <section className="panel-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
            <GuaraniesIcon size={19} color="#34d399" />
            <h2 style={{ fontSize: '1.15rem' }}>Registrar pago o renovación</h2>
          </div>

          <form
            onSubmit={(e) => void registrarPago(e)}
            style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
          >
            <div className="form-grid">
              <div className="form-field">
                <label htmlFor="pago-com">Comercio</label>
                <select
                  id="pago-com"
                  className="select-control"
                  value={comercioId}
                  onChange={(e) => {
                    const cid = e.target.value;
                    setComercioId(cid);
                    const c = comercios.find((x) => x.id === cid);
                    if (c?.planId) {
                      setPlanId(c.planId);
                      const pl = planes.find((p) => p.id === c.planId);
                      if (pl) setImporte(pl.precioMensual);
                    }
                  }}
                  required
                >
                  <option value="">Selecciona comercio...</option>
                  {comercios.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <label htmlFor="pago-plan">Plan</label>
                <select
                  id="pago-plan"
                  className="select-control"
                  value={planId}
                  onChange={(e) => {
                    const pid = e.target.value;
                    setPlanId(pid);
                    const pl = planes.find((p) => p.id === pid);
                    if (pl && !importe) setImporte(pl.precioMensual);
                  }}
                  required
                >
                  <option value="">Selecciona plan...</option>
                  {planes.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nombre} ({formatGuaranies(p.precioMensual)}/mes)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-grid">
              <div className="form-field">
                <label htmlFor="pago-imp">Importe (Gs.)</label>
                <input
                  id="pago-imp"
                  type="number"
                  step="1"
                  min="1"
                  className="input-control"
                  value={importe}
                  onChange={(e) => setImporte(e.target.value)}
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="pago-fp">Fecha de pago</label>
                <input
                  id="pago-fp"
                  type="date"
                  className="input-control"
                  value={fechaPago}
                  onChange={(e) => setFechaPago(e.target.value)}
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="pago-fv">Nuevo vencimiento</label>
                <input
                  id="pago-fv"
                  type="date"
                  className="input-control"
                  value={fechaVencimientoResultante}
                  onChange={(e) => setFechaVencimientoResultante(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="form-grid">
              <div className="form-field">
                <label htmlFor="pago-met">Método de pago</label>
                <select
                  id="pago-met"
                  className="select-control"
                  value={metodoPago}
                  onChange={(e) => setMetodoPago(e.target.value)}
                >
                  {metodos
                    .filter((m) => m.activo)
                    .map((m) => (
                      <option key={m.id} value={m.codigo}>
                        {m.nombre}
                      </option>
                    ))}
                </select>
              </div>

              {metodoPago === 'OTRO' && (
                <div className="form-field">
                  <label htmlFor="pago-otro">Detalle del método (máx. 50)</label>
                  <input
                    id="pago-otro"
                    className="input-control"
                    maxLength={50}
                    value={metodoOtroDesc}
                    onChange={(e) => setMetodoOtroDesc(e.target.value)}
                    placeholder="Ej: Mercado Pago"
                  />
                </div>
              )}

              <div className="form-field">
                <label htmlFor="pago-est">Estado del pago</label>
                <select
                  id="pago-est"
                  className="select-control"
                  value={estadoPago}
                  onChange={(e) => setEstadoPago(e.target.value as 'PAGADO' | 'PENDIENTE')}
                >
                  <option value="PAGADO">PAGADO (activa/renueva inmediatamente)</option>
                  <option value="PENDIENTE">PENDIENTE</option>
                </select>
              </div>
            </div>

            <div className="form-field">
              <label htmlFor="pago-obs">Observación (opcional)</label>
              <input
                id="pago-obs"
                className="input-control"
                maxLength={500}
                value={observaciones}
                onChange={(e) => setObservaciones(e.target.value)}
                placeholder="Comprobante, referencia bancaria, etc."
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ alignSelf: 'flex-start', width: 'auto' }}
            >
              <Plus size={17} /> Registrar pago
            </button>
          </form>
        </section>

      </div>

      {!loading && (
        <>
          <section className="panel-card">
            <h2 style={{ fontSize: '1.1rem', marginBottom: 12 }}>
              Historial de pagos realizados ({pagados.length})
            </h2>
            {pagados.length === 0 ? (
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
                Aún no hay pagos registrados.
              </p>
            ) : (
              <div className="table-wrap" style={{ overflowX: 'auto', maxWidth: '100%' }}>
                <table className="data-table" style={{ minWidth: 860, tableLayout: 'auto' }}>
                  <thead>
                    <tr>
                      <th>Fecha pago</th>
                      <th>Comercio</th>
                      <th>Plan</th>
                      <th>Importe</th>
                      <th>Método</th>
                      <th>Vencimiento resultante</th>
                      <th>Observación</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagados.map((p) => (
                      <tr key={p.id}>
                        <td>{formatFecha(p.fechaPago)}</td>
                        <td style={{ fontWeight: 600 }}>{p.comercioNombre}</td>
                        <td>{p.planNombre}</td>
                        <td>{formatGuaranies(p.importe)}</td>
                        <td>{p.metodoPago}</td>
                        <td>{formatFecha(p.fechaVencimientoResultante)}</td>
                        <td style={{ color: 'var(--text-secondary)' }}>{p.observaciones ?? '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </>
  );
}
