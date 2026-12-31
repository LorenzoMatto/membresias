import { useCallback, useEffect, useState } from 'react';
import { Check, CreditCard, Send } from 'lucide-react';
import { formatFecha, formatGuaranies } from '@loyalty/shared';
import { apiRequest } from '../api';
import { ToastNotification } from '../components/ToastNotification';

interface PlanesComercioResponse {
  planActualId: string | null;
  estadoComercio: string;
  fechaVencimiento: string | null;
  periodoFacturacionActual: string | null;
  planes: Array<{
    id: string;
    nombre: string;
    precioMensual: string;
    precioAnual: string | null;
    descripcion: string | null;
    limiteClientes: number | null;
    limiteUsuarios: number | null;
    funcionalidades: string[];
  }>;
  solicitudes: Array<{
    id: string;
    planId: string;
    planNombre: string;
    periodoSolicitado: string;
    mensaje: string | null;
    estado: string;
    createdAt: string;
  }>;
}

let cachedPlanesComercio: PlanesComercioResponse | null = null;

export function CuentaYPlanView({ esAdmin }: { esAdmin: boolean }) {
  const [planesData, setPlanesData] = useState<PlanesComercioResponse | null>(cachedPlanesComercio);
  const [loading, setLoading] = useState(!cachedPlanesComercio);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [periodoVista, setPeriodoVista] = useState<'MENSUAL' | 'ANUAL'>('MENSUAL');

  const cargar = useCallback(async () => {
    if (!cachedPlanesComercio) setLoading(true);
    try {
      const pRes = await apiRequest<PlanesComercioResponse>('/comercio/planes');
      cachedPlanesComercio = pRes;
      setPlanesData(pRes);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  async function solicitarPlan(planId: string, periodo: 'MENSUAL' | 'ANUAL') {
    setMsg(null);
    setErr(null);
    try {
      const res = await apiRequest<{ mensaje: string }>('/comercio/solicitudes-plan', {
        method: 'POST',
        body: JSON.stringify({ planId, periodoSolicitado: periodo }),
      });
      setMsg(res.mensaje);
      await cargar();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'No se pudo enviar la solicitud');
    }
  }

  async function cancelarSolicitud(id: string) {
    setMsg(null);
    setErr(null);
    try {
      await apiRequest(`/comercio/solicitudes-plan/${id}`, { method: 'DELETE' });
      setMsg('Solicitud cancelada correctamente.');
      await cargar();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'No se pudo cancelar la solicitud');
    }
  }

  if (loading || !planesData) {
    return (
      <div className="panel-card">
        <p style={{ color: 'var(--text-secondary)' }}>Cargando información de cuenta...</p>
      </div>
    );
  }

  const statusClass =
    planesData.estadoComercio === 'PRUEBA_ACTIVA'
      ? 'status-blink-trial'
      : planesData.estadoComercio === 'CLIENTE_ACTIVO'
        ? planesData.periodoFacturacionActual === 'ANUAL'
          ? 'status-blink-annual'
          : 'status-blink-monthly'
        : 'status-blink-expired';

  return (
    <>
      <div className="top-bar">
        <div>
          <h1 style={{ fontSize: '1.5rem' }}>Plan y Suscripción</h1>
          <div className={`status-blink-pill ${statusClass}`}>
            <span>
              {planesData.estadoComercio === 'CLIENTE_ACTIVO'
                ? `Suscripción activa · Plan actual: ${
                    planesData.planes.find((p) => p.id === planesData.planActualId)?.nombre ?? 'Sin plan'
                  }${
                    planesData.fechaVencimiento
                      ? ` · Próximo pago: ${formatFecha(planesData.fechaVencimiento)}`
                      : ''
                  }`
                : `Estado actual: ${planesData.estadoComercio.replace(/_/g, ' ')}${
                    planesData.fechaVencimiento
                      ? ` · Vencimiento: ${formatFecha(planesData.fechaVencimiento)}`
                      : ''
                  }`}
            </span>
          </div>
        </div>
      </div>

      <ToastNotification message={msg} onClose={() => setMsg(null)} />
      <ToastNotification message={err} variant="error" onClose={() => setErr(null)} />
      {void esAdmin}

      <section className="panel-card" style={{ width: 'fit-content', maxWidth: '100%' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
            marginBottom: 18,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <CreditCard size={19} color="#818cf8" />
            <h2 style={{ fontSize: '1.15rem' }}>Planes disponibles</h2>
          </div>

          <div
            style={{
              display: 'inline-flex',
              padding: 4,
              borderRadius: 999,
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
              gap: 4,
            }}
          >
            <button
              type="button"
              onClick={() => setPeriodoVista('MENSUAL')}
              style={{
                padding: '6px 14px',
                borderRadius: 999,
                border: 'none',
                cursor: 'pointer',
                fontSize: '0.84rem',
                fontWeight: 600,
                background: periodoVista === 'MENSUAL' ? 'var(--accent)' : 'transparent',
                color: periodoVista === 'MENSUAL' ? '#ffffff' : 'var(--text-secondary)',
              }}
            >
              Mensual
            </button>
            <button
              type="button"
              onClick={() => setPeriodoVista('ANUAL')}
              style={{
                padding: '6px 14px',
                borderRadius: 999,
                border: 'none',
                cursor: 'pointer',
                fontSize: '0.84rem',
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                background: periodoVista === 'ANUAL' ? 'var(--accent)' : 'transparent',
                color: periodoVista === 'ANUAL' ? '#ffffff' : 'var(--text-secondary)',
              }}
            >
              <span>Anual</span>
            </button>
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridAutoFlow: 'column',
            gridAutoColumns: 'minmax(270px, 300px)',
            gap: 18,
            overflowX: 'auto',
            maxWidth: '100%',
            alignItems: 'stretch',
          }}
        >
          {planesData.planes.map((plan) => {
            const esActual = planesData.planActualId === plan.id;
            const usaAnual = periodoVista === 'ANUAL' && Boolean(plan.precioAnual);
            const precioMostrado = usaAnual ? plan.precioAnual : plan.precioMensual;
            const ahorroPct =
              plan.precioAnual && Number(plan.precioMensual) > 0
                ? Math.round(
                    (1 - Number(plan.precioAnual) / (Number(plan.precioMensual) * 12)) * 100,
                  )
                : 0;

            return (
              <div
                key={plan.id}
                className="kpi-card"
                style={{
                  width: 'min(300px, 100%)',
                  flex: '0 0 auto',
                  justifyContent: 'space-between',
                  padding: '24px 22px',
                  borderColor: esActual ? 'hsl(161, 35%, 70%)' : undefined,
                }}
              >
                <div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 6,
                    }}
                  >
                    <h3 style={{ fontSize: '1.25rem' }}>{plan.nombre}</h3>
                    {esActual && <span className="badge badge-info">Plan actual</span>}
                  </div>

                  {plan.descripcion && (
                    <p
                      style={{
                        fontSize: '0.86rem',
                        color: 'var(--text-secondary)',
                        marginBottom: 16,
                      }}
                    >
                      {plan.descripcion}
                    </p>
                  )}

                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 4 }}>
                    <span style={{ fontSize: '2rem', fontWeight: 800, fontFamily: 'Outfit' }}>
                      {formatGuaranies(precioMostrado)}
                    </span>
                    <span style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                      {usaAnual ? '/ año' : '/ mes'}
                    </span>
                  </div>

                  <div
                    style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 16 }}
                  >
                    {usaAnual
                      ? `Facturado anualmente${ahorroPct > 0 ? ` · Ahorra ${ahorroPct}%` : ''}`
                      : 'Facturado mensualmente'}
                  </div>

                  <button
                    type="button"
                    className="btn plan-cta-btn"
                    onClick={() => void solicitarPlan(plan.id, usaAnual ? 'ANUAL' : 'MENSUAL')}
                  >
                    <Send size={15} />
                    {esActual ? `Renovar ${plan.nombre}` : `Obtener ${plan.nombre}`}
                  </button>

                  <div
                    style={{
                      borderTop: '1px solid var(--border-subtle)',
                      marginTop: 18,
                      paddingTop: 14,
                    }}
                  >
                    <ul
                      style={{
                        listStyle: 'none',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8,
                        fontSize: '0.86rem',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      <li style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Check size={15} color="#34d399" />
                        Clientes: {plan.limiteClientes ?? 'Ilimitados'}
                      </li>
                      <li style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Check size={15} color="#34d399" />
                        Usuarios: {plan.limiteUsuarios ?? 'Ilimitados'}
                      </li>
                      {plan.funcionalidades.map((f) => (
                        <li key={f} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <Check size={15} color="#34d399" /> {f}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {planesData.solicitudes.length > 0 && (
        <section className="panel-card" style={{ marginTop: 18 }}>
          <h3 style={{ fontSize: '1rem', marginBottom: 12 }}>Mis solicitudes enviadas</h3>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Plan</th>
                    <th>Período</th>
                    <th>Estado</th>
                    <th>Fecha</th>
                    <th>Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {planesData.solicitudes.map((s) => (
                    <tr key={s.id}>
                      <td>{s.planNombre}</td>
                      <td>{s.periodoSolicitado}</td>
                      <td>
                        <span
                          className={`badge ${
                            s.estado === 'ATENDIDA'
                              ? 'badge-success'
                              : s.estado === 'RECHAZADA'
                                ? 'badge-danger'
                                : 'badge-warning'
                          }`}
                        >
                          {s.estado}
                        </span>
                      </td>
                      <td>{formatFecha(s.createdAt)}</td>
                      <td>
                        {s.estado === 'PENDIENTE' ? (
                          <button
                            type="button"
                            className="btn btn-danger"
                            style={{ minHeight: 32, padding: '4px 10px', fontSize: '0.78rem' }}
                            onClick={() => void cancelarSolicitud(s.id)}
                          >
                            Cancelar
                          </button>
                        ) : (
                          <span style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
        </section>
      )}
    </>
  );
}
