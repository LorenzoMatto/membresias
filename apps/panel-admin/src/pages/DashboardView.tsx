import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  Hourglass,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import { formatFecha, formatGuaranies } from '@loyalty/shared';
import { apiRequest } from '../api';
import { GuaraniesIcon } from '../components/GuaraniesIcon';

interface AdminDashboardResponse {
  metricas: {
    totalComercios: number;
    comerciosActivos: number;
    pruebasActivas: number;
    pruebasProximasAVencer: number;
    pruebasVencidas: number;
    suscripcionesActivas: number;
    suscripcionesVencidas: number;
    ingresosMensuales: number;
    pagosPendientesCantidad: number;
    pagosPendientesMonto: number;
    solicitudesPendientes: number;
  };
  proximosVencimientos: Array<{
    id: string;
    nombre: string;
    estado: string;
    fechaVencimiento: string | null;
    planNombre: string | null;
  }>;
  errors: Record<string, string>;
  generadoEn: string;
}

interface SolicitudItem {
  id: string;
  comercioId: string;
  comercioNombre: string;
  comercioEstado: string;
  planId: string;
  planNombre: string;
  periodoSolicitado: string;
  estado: string;
  createdAt: string;
}

let cachedDash: AdminDashboardResponse | null = null;
let cachedSolicitudes: SolicitudItem[] | null = null;

export function DashboardView() {
  const [data, setData] = useState<AdminDashboardResponse | null>(cachedDash);
  const [solicitudes, setSolicitudes] = useState<SolicitudItem[]>(cachedSolicitudes ?? []);
  const [loading, setLoading] = useState(!cachedDash);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async (silent = false) => {
    if (!silent && !cachedDash) setLoading(true);
    if (!silent) setError(null);
    try {
      const [dash, sol] = await Promise.all([
        apiRequest<AdminDashboardResponse>('/admin/dashboard'),
        apiRequest<{ solicitudes: SolicitudItem[] }>('/admin/solicitudes-plan'),
      ]);
      const pendientes = sol.solicitudes.filter((s) => s.estado === 'PENDIENTE');
      cachedDash = dash;
      cachedSolicitudes = pendientes;
      setData(dash);
      setSolicitudes(pendientes);
    } catch (err) {
      if (!silent) setError(err instanceof Error ? err.message : 'Error al cargar métricas');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void cargar(Boolean(cachedDash));
    const timer = window.setInterval(() => {
      void cargar(true);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [cargar]);

  if (loading) {
    return (
      <div className="panel-card">
        <p style={{ color: 'var(--text-secondary)' }}>Cargando métricas de la plataforma...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="panel-card">
        <div className="alert-box alert-danger">
          <span>{error ?? 'No se pudieron cargar las métricas'}</span>
          <button type="button" className="btn btn-secondary" onClick={() => void cargar()}>
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  const { metricas, proximosVencimientos, errors } = data;
  const errorMessages = Object.values(errors);

  return (
    <>
      <div className="top-bar">
        <div>
          <h1 style={{ fontSize: '1.6rem' }}>Dashboard SaaS</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Resumen ejecutivo de comercios, pruebas gratuitas, suscripciones y cobros.
          </p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={() => void cargar()}>
          Actualizar datos
        </button>
      </div>

      {errorMessages.length > 0 && (
        <div className="alert-box alert-warning">
          <span>{errorMessages.join(' · ')}</span>
        </div>
      )}

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-top">
            <span>Total de comercios</span>
            <Building2 size={18} color="#818cf8" />
          </div>
          <div className="kpi-value">{metricas.totalComercios}</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Comercios activos</span>
            <CheckCircle2 size={18} color="#34d399" />
          </div>
          <div className="kpi-value">{metricas.comerciosActivos}</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>En período de prueba</span>
            <Hourglass size={18} color="#38bdf8" />
          </div>
          <div className="kpi-value">{metricas.pruebasActivas}</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Pruebas próximas a vencer</span>
            <Clock size={18} color="#fbbf24" />
          </div>
          <div className="kpi-value">{metricas.pruebasProximasAVencer}</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Pruebas vencidas</span>
            <AlertCircle size={18} color="#f87171" />
          </div>
          <div className="kpi-value">{metricas.pruebasVencidas}</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Suscripciones activas</span>
            <CreditCard size={18} color="#34d399" />
          </div>
          <div className="kpi-value">{metricas.suscripcionesActivas}</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Suscripciones vencidas</span>
            <ShieldAlert size={18} color="#f87171" />
          </div>
          <div className="kpi-value">{metricas.suscripcionesVencidas}</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Ingresos del mes</span>
            <TrendingUp size={18} color="#34d399" />
          </div>
          <div className="kpi-value">{formatGuaranies(metricas.ingresosMensuales)}</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Pagos pendientes</span>
            <GuaraniesIcon size={18} color="#fbbf24" />
          </div>
          <div className="kpi-value">
            {metricas.pagosPendientesCantidad}
            <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginLeft: 6 }}>
              ({formatGuaranies(metricas.pagosPendientesMonto)})
            </span>
          </div>
        </div>
      </div>

      <div className="split-grid">
        <section className="panel-card">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 14,
            }}
          >
            <h2 style={{ fontSize: '1.15rem' }}>Vencimientos en los próximos 7 días</h2>
            <Link to="/cobros" className="btn btn-secondary btn-sm">
              Ir a cobros
            </Link>
          </div>
          {proximosVencimientos.length === 0 ? (
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
              No hay pruebas ni suscripciones que venzan en los próximos 7 días.
            </p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Comercio</th>
                    <th>Estado</th>
                    <th>Plan</th>
                    <th>Vencimiento</th>
                  </tr>
                </thead>
                <tbody>
                  {proximosVencimientos.map((item) => (
                    <tr key={item.id}>
                      <td style={{ fontWeight: 600 }}>
                        <Link
                          to={`/comercios?id=${item.id}`}
                          style={{ color: '#93c5fd', textDecoration: 'none' }}
                        >
                          {item.nombre}
                        </Link>
                      </td>
                      <td>
                        <span className="badge badge-warning">
                          {item.estado.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td>{item.planNombre ?? 'Sin plan'}</td>
                      <td>{formatFecha(item.fechaVencimiento)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="panel-card">
          <h2 style={{ fontSize: '1.15rem', marginBottom: 14 }}>
            Solicitudes de plan ({solicitudes.length})
          </h2>
          {solicitudes.length === 0 ? (
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
              No hay solicitudes pendientes de comercios.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {solicitudes.map((s) => (
                <div
                  key={s.id}
                  style={{
                    padding: 12,
                    borderRadius: 12,
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10,
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>{s.comercioNombre}</div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                      Solicita: {s.planNombre} ({s.periodoSolicitado})
                    </div>
                  </div>
                  <Link to={`/comercios?id=${s.comercioId}`} className="btn btn-primary btn-sm">
                    Gestionar
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
