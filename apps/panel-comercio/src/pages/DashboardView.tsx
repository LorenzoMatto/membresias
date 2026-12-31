import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  QrCode,
  Search,
  Settings,
  Sparkles,
  Stamp,
  Users,
} from 'lucide-react';
import { formatFecha, formatFechaHora } from '@loyalty/shared';
import { apiRequest } from '../api';

export interface ComercioDashboardData {
  metricas: {
    totalClientes: number;
    sellosEntregados: number;
    tarjetasCompletadas: number;
    recompensasCanjeadas: number;
  };
  comercio: {
    id: string;
    nombre: string;
    slug: string;
    estado: string;
    operativo: boolean;
    fechaVencimiento: string | null;
    planNombre: string | null;
  };
  programa: {
    id: string;
    nombre: string;
    sellosNecesarios: number;
    descripcionRecompensa: string;
    logoUrl: string | null;
    colorPrimario: string;
    colorSecundario: string;
  } | null;
  movimientosRecientes: Array<{
    id: string;
    tipo: 'SELLO' | 'CANJE';
    descripcion: string;
    createdAt: string;
    clienteNombre: string | null;
    clienteTelefono: string;
    operadoPor: string;
  }>;
}

let cachedComercioDash: ComercioDashboardData | null = null;

export function DashboardView() {
  const [data, setData] = useState<ComercioDashboardData | null>(cachedComercioDash);
  const [loading, setLoading] = useState(!cachedComercioDash);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async (silent = false) => {
    if (!silent && !cachedComercioDash) setLoading(true);
    if (!silent) setError(null);
    try {
      const res = await apiRequest<ComercioDashboardData>('/comercio/dashboard');
      cachedComercioDash = res;
      setData(res);
    } catch {
      if (!silent) setError('No se pudieron cargar los datos. Intenta de nuevo');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void cargar(Boolean(cachedComercioDash));
  }, [cargar]);

  if (loading) {
    return (
      <div className="panel-card">
        <p style={{ color: 'var(--text-secondary)' }}>Cargando resumen del comercio...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="panel-card">
        <div className="alert-box alert-danger">
          <span>{error ?? 'No se pudieron cargar los datos. Intenta de nuevo'}</span>
          <button type="button" className="btn btn-secondary" onClick={() => void cargar()}>
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  const { metricas, comercio, movimientosRecientes } = data;

  return (
    <>
      <div className="top-bar">
        <div>
          <h1 style={{ fontSize: '1.6rem' }}>{comercio.nombre}</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
            Resumen general de tu programa de fidelización
          </p>
        </div>
        <span
          className={`badge ${
            comercio.operativo
              ? comercio.estado === 'PRUEBA_ACTIVA'
                ? 'badge-info'
                : 'badge-success'
              : 'badge-danger'
          }`}
        >
          {comercio.estado === 'CLIENTE_ACTIVO'
            ? `Suscripción activa${
                comercio.fechaVencimiento
                  ? ` · Próximo pago: ${formatFecha(comercio.fechaVencimiento)}`
                  : ''
              }`
            : `${comercio.estado.replace(/_/g, ' ')}${
                comercio.fechaVencimiento
                  ? ` · Vence ${formatFecha(comercio.fechaVencimiento)}`
                  : ''
              }`}
        </span>
      </div>

      {!comercio.operativo && (
        <div className="alert-box alert-danger">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <AlertTriangle size={20} />
            <div>
              <strong>
                {comercio.estado === 'PRUEBA_VENCIDA'
                  ? 'Tu período de prueba ha finalizado.'
                  : 'Tu suscripción está vencida o pendiente de pago.'}
              </strong>
              <div style={{ fontSize: '0.88rem', opacity: 0.9 }}>
                Tus clientes, tarjetas e historial se conservan intactos en modo solo lectura.
                Solicita un plan para reactivar los sellos y canjes.
              </div>
            </div>
          </div>
          <Link to="/plan" className="btn btn-primary">
            Ver planes disponibles
          </Link>
        </div>
      )}

      {comercio.operativo && (
        <div className="hero-scan-cta">
          <div>
            <h2 style={{ fontSize: '1.25rem', marginBottom: 4 }}>¿Cliente en mostrador?</h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
              Escanea su código QR personal o búscalo por teléfono para acreditar un sello en
              segundos.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Link to="/escaner" className="btn btn-primary">
              <QrCode size={19} />
              Escanear QR
            </Link>
            <Link to="/clientes" className="btn btn-secondary">
              <Search size={18} />
              Buscar cliente
            </Link>
          </div>
        </div>
      )}

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-top">
            <span>Total de clientes</span>
            <Users size={18} color="#818cf8" />
          </div>
          <div className="kpi-value">{metricas.totalClientes}</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Sellos entregados</span>
            <Stamp size={18} color="#34d399" />
          </div>
          <div className="kpi-value">{metricas.sellosEntregados}</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Tarjetas completadas</span>
            <CheckCircle2 size={18} color="#fbbf24" />
          </div>
          <div className="kpi-value">{metricas.tarjetasCompletadas}</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Recompensas canjeadas</span>
            <Award size={18} color="#f472b6" />
          </div>
          <div className="kpi-value">{metricas.recompensasCanjeadas}</div>
        </div>
      </div>

      <div className="split-grid">
        <section className="panel-card">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 14,
            }}
          >
            <h2 style={{ fontSize: '1.15rem' }}>Actividad reciente</h2>
            <Link
              to="/movimientos"
              className="btn btn-secondary"
              style={{ minHeight: 38, padding: '6px 12px', fontSize: '0.84rem' }}
            >
              Ver historial
            </Link>
          </div>

          {movimientosRecientes.length === 0 ? (
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
              Todavía no hay sellos ni canjes registrados.
            </p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Cliente</th>
                    <th>Operación</th>
                    <th>Operador</th>
                    <th>Fecha</th>
                  </tr>
                </thead>
                <tbody>
                  {movimientosRecientes.map((m) => (
                    <tr key={m.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>
                          {m.clienteNombre ?? m.clienteTelefono}
                        </div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                          {m.clienteTelefono}
                        </div>
                      </td>
                      <td>
                        <span
                          className={`badge ${m.tipo === 'CANJE' ? 'badge-warning' : 'badge-success'}`}
                        >
                          {m.tipo}
                        </span>
                        <div style={{ fontSize: '0.82rem', marginTop: 4 }}>{m.descripcion}</div>
                      </td>
                      <td>{m.operadoPor}</td>
                      <td style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                        {formatFechaHora(m.createdAt)}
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
          <h2 style={{ fontSize: '1.15rem' }}>Accesos rápidos</h2>
          <Link
            to="/programa"
            className="btn btn-secondary"
            style={{ justifyContent: 'flex-start' }}
          >
            <QrCode size={18} />
            Descargar QR de mi comercio
          </Link>
          <Link
            to="/programa"
            className="btn btn-secondary"
            style={{ justifyContent: 'flex-start' }}
          >
            <Settings size={18} />
            Configurar tarjeta y colores
          </Link>
          <Link
            to="/clientes"
            className="btn btn-secondary"
            style={{ justifyContent: 'flex-start' }}
          >
            <Sparkles size={18} />
            Registrar o consultar clientes
          </Link>
        </section>
      </div>
    </>
  );
}
