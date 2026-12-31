import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Check,
  Copy,
  CreditCard,
  Edit3,
  Eye,
  EyeOff,
  Hourglass,
  KeyRound,
  Plus,
  Search,
  ShieldAlert,
  X,
  UserPlus,
} from 'lucide-react';
import type { EstadoComercio } from '@loyalty/shared';
import { formatFecha, formatGuaranies } from '@loyalty/shared';
import { apiRequest } from '../api';
import { ToastNotification } from '../components/ToastNotification';

interface ComercioRow {
  id: string;
  nombre: string;
  nombreResponsable: string;
  telefono: string;
  email: string;
  slug: string;
  username: string;
  estado: EstadoComercio;
  planId: string | null;
  planNombre: string | null;
  fechaInicioPrueba: string | null;
  fechaVencimiento: string | null;
  totalClientes: number;
  createdAt: string;
}

interface ComercioDetalle {
  comercio: ComercioRow;
  actividad: {
    totalClientes: number;
    totalSellos: number;
    totalCanjes: number;
  };
  usuarios: Array<{
    id: string;
    nombre: string;
    username: string;
    rol: string;
    estado: 'activo' | 'inactivo';
    createdAt: string;
  }>;
  estadoHistorial: Array<{
    id: string;
    estadoAnterior: string | null;
    estadoNuevo: string;
    motivo: string | null;
    cambiadoEn: string;
  }>;
  suscripciones: Array<{
    id: string;
    planNombre: string | null;
    tipo: string;
    periodoFacturacion: string;
    importe: string;
    metodoPago: string | null;
    fechaInicio: string;
    fechaVencimiento: string;
    estado: string;
  }>;
  pagos: Array<{
    id: string;
    planNombre: string | null;
    importe: string;
    fechaPago: string;
    fechaVencimientoResultante: string | null;
    metodoPago: string;
    estado: string;
    observaciones: string | null;
  }>;
}

interface PlanItem {
  id: string;
  nombre: string;
  precioMensual: string;
  precioAnual: string | null;
}

const ESTADOS_FILTRO: Array<{ key: string; label: string }> = [
  { key: 'TODOS', label: 'Todos' },
  { key: 'PRUEBA_ACTIVA', label: 'Prueba activa' },
  { key: 'PRUEBA_VENCIDA', label: 'Prueba vencida' },
  { key: 'CLIENTE_ACTIVO', label: 'Cliente activo' },
  { key: 'PAGO_PENDIENTE', label: 'Pago pendiente' },
  { key: 'SUSCRIPCION_VENCIDA', label: 'Suscripción vencida' },
  { key: 'SUSPENDIDO', label: 'Suspendido' },
];

function badgeClass(estado: EstadoComercio): string {
  switch (estado) {
    case 'CLIENTE_ACTIVO':
      return 'badge-success';
    case 'PRUEBA_ACTIVA':
      return 'badge-info';
    case 'PAGO_PENDIENTE':
      return 'badge-warning';
    default:
      return 'badge-danger';
  }
}

let cachedComercios: ComercioRow[] | null = null;
let cachedPlanes: PlanItem[] | null = null;
let cachedMetodos: Array<{ codigo: string; nombre: string }> | null = null;

export function ComerciosView() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [comercios, setComercios] = useState<ComercioRow[]>(cachedComercios ?? []);
  const [planes, setPlanes] = useState<PlanItem[]>(cachedPlanes ?? []);
  const [metodosPago, setMetodosPago] = useState<Array<{ codigo: string; nombre: string }>>(cachedMetodos ?? []);
  const [estadoFiltro, setEstadoFiltro] = useState('TODOS');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(!cachedComercios);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // Alta de comercio
  const [mostrarAlta, setMostrarAlta] = useState(false);
  const [altaNombre, setAltaNombre] = useState('');
  const [altaResp, setAltaResp] = useState('');
  const [altaTel, setAltaTel] = useState('');
  const [altaEmail, setAltaEmail] = useState('');
  const [altaPlanId, setAltaPlanId] = useState('');
  const [altaUsername, setAltaUsername] = useState('');
  const [altaPassword, setAltaPassword] = useState('');
  const [altaPasswordVisible, setAltaPasswordVisible] = useState(false);
  const [altaModoTrial, setAltaModoTrial] = useState<'7' | '15' | '30' | 'custom'>('15');
  const [altaFechaCustom, setAltaFechaCustom] = useState('');
  const [credencialesUnicas, setCredencialesUnicas] = useState<{
    username: string;
    password: string;
  } | null>(null);

  // Detalle seleccionado
  const [detalle, setDetalle] = useState<ComercioDetalle | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [editNombre, setEditNombre] = useState('');
  const [editResp, setEditResp] = useState('');
  const [editTel, setEditTel] = useState('');
  const [editEmail, setEditEmail] = useState('');

  // Conversión a suscripción
  const [mostrarConversion, setMostrarConversion] = useState(false);
  const [convPlanId, setConvPlanId] = useState('');
  const [convPeriodo, setConvPeriodo] = useState<'MENSUAL' | 'ANUAL' | 'PERSONALIZADO'>('MENSUAL');
  const [convImporte, setConvImporte] = useState('');
  const [convInicio, setConvInicio] = useState(new Date().toISOString().slice(0, 10));
  const [convVenc, setConvVenc] = useState(
    new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10),
  );
  const [convMetodo, setConvMetodo] = useState('TRANSFERENCIA');
  const [convObs, setConvObs] = useState('');

  // Nuevo usuario del comercio
  const [newUserNombre, setNewUserNombre] = useState('');
  const [newUserUsername, setNewUserUsername] = useState('');
  const [newUserPass, setNewUserPass] = useState('');
  const [newUserPasswordVisible, setNewUserPasswordVisible] = useState(false);
  const [newUserRol, setNewUserRol] = useState<'empleado' | 'admin_comercio'>('empleado');

  // Extensión de prueba
  const [customExtDate, setCustomExtDate] = useState('');
  const [copiedPass, setCopiedPass] = useState(false);

  const cargarListado = useCallback(async () => {
    if (!cachedComercios) setLoading(true);
    try {
      const params = new URLSearchParams();
      if (estadoFiltro !== 'TODOS') params.set('estado', estadoFiltro);
      if (q.trim()) params.set('q', q.trim());

      const [cRes, pRes, mRes] = await Promise.all([
        apiRequest<{ comercios: ComercioRow[] }>(`/admin/comercios?${params.toString()}`),
        apiRequest<{ planes: PlanItem[] }>('/admin/planes'),
        apiRequest<{ metodosPago: Array<{ codigo: string; nombre: string; activo: boolean }> }>(
          '/admin/metodos-pago',
        ),
      ]);
      const activos = mRes.metodosPago.filter((m) => m.activo);
      if (estadoFiltro === 'TODOS' && !q.trim()) {
        cachedComercios = cRes.comercios;
        cachedPlanes = pRes.planes;
        cachedMetodos = activos;
      }
      setComercios(cRes.comercios);
      setPlanes(pRes.planes);
      setMetodosPago(activos);
    } finally {
      setLoading(false);
    }
  }, [estadoFiltro, q]);

  const abrirDetalle = useCallback(
    async (id: string) => {
      setErr(null);
      const res = await apiRequest<ComercioDetalle>(`/admin/comercios/${id}`);
      setDetalle(res);
      setEditNombre(res.comercio.nombre);
      setEditResp(res.comercio.nombreResponsable);
      setEditTel(res.comercio.telefono);
      setEditEmail(res.comercio.email);
      setEditMode(false);
      setSearchParams({ id });
    },
    [setSearchParams],
  );

  useEffect(() => {
    void cargarListado();
  }, [cargarListado]);

  useEffect(() => {
    const idParam = searchParams.get('id');
    if (idParam) {
      void abrirDetalle(idParam);
    }
  }, [searchParams, abrirDetalle]);

  async function crearComercio(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    setCredencialesUnicas(null);
    try {
      const payload: Record<string, unknown> = {
        nombre: altaNombre.trim(),
        nombreResponsable: altaResp.trim(),
        telefono: altaTel.trim(),
        email: altaEmail.trim(),
        planId: altaPlanId || null,
        activarPruebaAhora: true,
      };
      if (altaUsername.trim()) payload.username = altaUsername.trim();
      if (altaPassword.trim()) payload.password = altaPassword.trim();
      if (altaModoTrial === 'custom') {
        payload.fechaVencimientoPrueba = altaFechaCustom;
      } else {
        payload.diasPrueba = Number(altaModoTrial);
      }

      const res = await apiRequest<{
        comercio: ComercioRow;
        credenciales: { username: string; password: string };
      }>('/admin/comercios', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      setCredencialesUnicas(res.credenciales);
      setMsg(`Comercio "${res.comercio.nombre}" creado con prueba gratuita activa.`);
      setAltaNombre('');
      setAltaResp('');
      setAltaTel('');
      setAltaEmail('');
      setAltaUsername('');
      setAltaPassword('');
      await cargarListado();
      await abrirDetalle(res.comercio.id);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'No se pudo registrar el comercio');
    }
  }

  async function guardarEdicion(e: React.FormEvent) {
    e.preventDefault();
    if (!detalle) return;
    setErr(null);
    setMsg(null);
    try {
      await apiRequest(`/admin/comercios/${detalle.comercio.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          nombre: editNombre.trim(),
          nombreResponsable: editResp.trim(),
          telefono: editTel.trim(),
          email: editEmail.trim(),
        }),
      });
      setMsg('Información del comercio actualizada.');
      await cargarListado();
      await abrirDetalle(detalle.comercio.id);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'No se pudo editar el comercio');
    }
  }

  async function cambiarEstado(nuevoEstado: EstadoComercio, motivo?: string) {
    if (!detalle) return;
    setErr(null);
    setMsg(null);
    try {
      await apiRequest(`/admin/comercios/${detalle.comercio.id}/estado`, {
        method: 'PUT',
        body: JSON.stringify({ estado: nuevoEstado, motivo }),
      });
      setMsg(`Estado actualizado a ${nuevoEstado.replace(/_/g, ' ')}.`);
      await cargarListado();
      await abrirDetalle(detalle.comercio.id);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'No se pudo cambiar el estado');
    }
  }

  async function extenderPrueba(diasAdicionales?: number) {
    if (!detalle) return;
    setErr(null);
    setMsg(null);
    try {
      await apiRequest(`/admin/suscripciones/prueba/${detalle.comercio.id}/extender`, {
        method: 'PUT',
        body: JSON.stringify(
          diasAdicionales ? { diasAdicionales } : { fechaVencimiento: customExtDate },
        ),
      });
      setMsg('Período de prueba extendido correctamente.');
      await cargarListado();
      await abrirDetalle(detalle.comercio.id);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'No se pudo extender la prueba');
    }
  }

  async function finalizarPruebaAnticipada() {
    if (!detalle) return;
    setErr(null);
    setMsg(null);
    try {
      await apiRequest(`/admin/suscripciones/prueba/${detalle.comercio.id}/finalizar`, {
        method: 'POST',
        body: '{}',
      });
      setMsg('Prueba finalizada anticipadamente. Todos los datos se conservan.');
      await cargarListado();
      await abrirDetalle(detalle.comercio.id);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'No se pudo finalizar la prueba');
    }
  }

  async function convertirASuscripcion(e: React.FormEvent) {
    e.preventDefault();
    if (!detalle) return;
    setErr(null);
    setMsg(null);
    try {
      await apiRequest('/admin/suscripciones', {
        method: 'POST',
        body: JSON.stringify({
          comercioId: detalle.comercio.id,
          planId: convPlanId,
          importe: Number(convImporte),
          periodoFacturacion: convPeriodo,
          fechaInicio: convInicio,
          fechaVencimiento: convVenc,
          metodoPago: convMetodo,
          observaciones: convObs.trim() || undefined,
          registrarPago: true,
        }),
      });
      setMostrarConversion(false);
      setMsg('Comercio convertido a suscripción activa y pago registrado.');
      await cargarListado();
      await abrirDetalle(detalle.comercio.id);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'No se pudo convertir la suscripción');
    }
  }

  async function crearUsuarioComercio(e: React.FormEvent) {
    e.preventDefault();
    if (!detalle) return;
    setErr(null);
    setMsg(null);
    try {
      const res = await apiRequest<{ passwordGenerada: string; usuario: { username: string } }>(
        `/admin/comercios/${detalle.comercio.id}/usuarios`,
        {
          method: 'POST',
          body: JSON.stringify({
            nombre: newUserNombre.trim(),
            username: newUserUsername.trim(),
            password: newUserPass.trim() || undefined,
            rol: newUserRol,
          }),
        },
      );
      setNewUserNombre('');
      setNewUserUsername('');
      setNewUserPass('');
      setCredencialesUnicas({
        username: res.usuario.username,
        password: res.passwordGenerada,
      });
      setMsg('Usuario creado correctamente.');
      await abrirDetalle(detalle.comercio.id);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'No se pudo crear el usuario');
    }
  }

  async function resetearPasswordUsuario(usuarioId: string, username: string) {
    setErr(null);
    setMsg(null);
    if (!detalle) return;
    try {
      const res = await apiRequest<{ passwordGenerada: string }>(
        `/admin/comercios/${detalle.comercio.id}/usuarios/${usuarioId}/password`,
        { method: 'PUT', body: '{}' },
      );
      setCredencialesUnicas({ username, password: res.passwordGenerada });
      setMsg(`Nueva contraseña generada para ${username}.`);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'No se pudo restablecer la contraseña');
    }
  }

  async function copyCredenciales() {
    if (!credencialesUnicas) return;
    await navigator.clipboard.writeText(
      `Usuario: ${credencialesUnicas.username}\nContraseña: ${credencialesUnicas.password}`,
    );
    setCopiedPass(true);
    window.setTimeout(() => setCopiedPass(false), 2000);
  }

  return (
    <>
      <div className="top-bar">
        <div>
          <h1 style={{ fontSize: '1.5rem' }}>Administración de Comercios</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Gestiona altas, pruebas gratuitas, conversiones a planes pagos y estados de cuenta.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setMostrarAlta((v) => !v)}>
          <Plus size={18} /> Dar de alta comercio
        </button>
      </div>

      <ToastNotification message={msg} onClose={() => setMsg(null)} />
      <ToastNotification message={err} variant="error" onClose={() => setErr(null)} />

      {credencialesUnicas && (
        <aside className="credential-toast" role="alert" aria-live="assertive">
          <div className="credential-toast__content">
            <strong>Credenciales generadas (guárdalas ahora, se muestran una sola vez):</strong>
            <div style={{ marginTop: 4, fontFamily: 'monospace', fontSize: '0.95rem' }}>
              Usuario: <strong>{credencialesUnicas.username}</strong> · Contraseña:{' '}
              <strong>{credencialesUnicas.password}</strong>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setDetalle(null);
                  setSearchParams({}, { replace: true });
                }}
              >
                Cerrar
              </button>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => void copyCredenciales()}
          >
            {copiedPass ? <Check size={15} /> : <Copy size={15} />}
            {copiedPass ? 'Copiado' : 'Copiar'}
          </button>
          <button
            type="button"
            className="credential-toast__close"
            onClick={() => setCredencialesUnicas(null)}
            aria-label="Cerrar credenciales"
            title="Cerrar"
          >
            <X size={18} />
          </button>
        </aside>
      )}

      {mostrarAlta && (
        <div
          onClick={() => setMostrarAlta(false)}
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
              width: 'min(760px, 100%)',
              maxHeight: '90vh',
              overflowY: 'auto',
              boxShadow: '0 24px 64px rgba(15, 23, 42, 0.35)',
            }}
          >
          <h2 style={{ fontSize: '1.15rem', marginBottom: 14 }}>
            Nuevo comercio + Prueba gratuita
          </h2>
          <form
            onSubmit={(e) => void crearComercio(e)}
            style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
          >
            <div className="form-grid">
              <div className="form-field">
                <label htmlFor="alta-nom">Nombre comercial</label>
                <input
                  id="alta-nom"
                  className="input-control"
                  value={altaNombre}
                  onChange={(e) => setAltaNombre(e.target.value)}
                  autoFocus
                  required
                />
              </div>
              <div className="form-field">
                <label htmlFor="alta-resp">Responsable</label>
                <input
                  id="alta-resp"
                  className="input-control"
                  value={altaResp}
                  onChange={(e) => setAltaResp(e.target.value)}
                  required
                />
              </div>
              <div className="form-field">
                <label htmlFor="alta-tel">Teléfono (7–15 dígitos)</label>
                <input
                  id="alta-tel"
                  className="input-control"
                  value={altaTel}
                  onChange={(e) => setAltaTel(e.target.value)}
                  required
                />
              </div>
              <div className="form-field">
                <label htmlFor="alta-email">Correo electrónico</label>
                <input
                  id="alta-email"
                  type="email"
                  className="input-control"
                  value={altaEmail}
                  onChange={(e) => setAltaEmail(e.target.value)}
                  required
                />
              </div>
              <div className="form-field">
                <label htmlFor="alta-plan">Plan asignado</label>
                <select
                  id="alta-plan"
                  className="select-control"
                  value={altaPlanId}
                  onChange={(e) => setAltaPlanId(e.target.value)}
                >
                  <option value="">Sin plan inicial</option>
                  {planes.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nombre} ({formatGuaranies(p.precioMensual)}/mes)
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="alta-trial">Duración de prueba gratuita</label>
                <select
                  id="alta-trial"
                  className="select-control"
                  value={altaModoTrial}
                  onChange={(e) => setAltaModoTrial(e.target.value as '7' | '15' | '30' | 'custom')}
                >
                  <option value="7">7 días</option>
                  <option value="15">15 días</option>
                  <option value="30">30 días</option>
                  <option value="custom">Fecha personalizada (1–90 días)</option>
                </select>
              </div>
              {altaModoTrial === 'custom' && (
                <div className="form-field">
                  <label htmlFor="alta-fcustom">Fecha vencimiento de prueba</label>
                  <input
                    id="alta-fcustom"
                    type="date"
                    className="input-control"
                    value={altaFechaCustom}
                    onChange={(e) => setAltaFechaCustom(e.target.value)}
                    required
                  />
                </div>
              )}
              <div className="form-field">
                <label htmlFor="alta-user">Nombre de usuario (para el local)</label>
                <input
                  id="alta-user"
                  className="input-control"
                  value={altaUsername}
                  onChange={(e) => setAltaUsername(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="alta-pass">Contraseña inicial (opcional, auto ≥12 chars)</label>
                <div className="password-input-wrapper">
                  <input
                    id="alta-pass"
                    type={altaPasswordVisible ? 'text' : 'password'}
                    className="input-control"
                    value={altaPassword}
                    onChange={(e) => setAltaPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    className="password-visibility-toggle"
                    onClick={() => setAltaPasswordVisible((visible) => !visible)}
                    aria-label={altaPasswordVisible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    title={altaPasswordVisible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  >
                    {altaPasswordVisible ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <button type="submit" className="btn btn-primary">
                Crear comercio y activar prueba
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setMostrarAlta(false)}
              >
                Cancelar
              </button>
            </div>
          </form>
          </section>
        </div>
      )}

      <section
        className="panel-card"
        style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0, overflow: 'hidden' }}
      >
        <div
          style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', minWidth: 0 }}
        >
          <div
            className="filter-pills"
            style={{
              display: 'flex',
              flexWrap: 'nowrap',
              overflowX: 'auto',
              width: '100%',
              maxWidth: '100%',
              paddingBottom: 4,
            }}
          >
            {ESTADOS_FILTRO.map((f) => (
              <button
                key={f.key}
                type="button"
                className={`pill-btn ${estadoFiltro === f.key ? 'pill-btn--active' : ''}`}
                style={{ flexShrink: 0, whiteSpace: 'nowrap' }}
                onClick={() => setEstadoFiltro(f.key)}
              >
                {f.label}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void cargarListado();
            }}
            style={{ display: 'flex', gap: 8 }}
          >
            <input
              className="input-control"
              style={{ minWidth: 230 }}
              placeholder="Buscar comercio, email o teléfono..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <button type="submit" className="btn btn-secondary">
              <Search size={17} />
            </button>
          </form>
        </div>

        {loading ? (
          <p style={{ color: 'var(--text-secondary)' }}>Cargando comercios...</p>
        ) : (
          <div className="table-wrap" style={{ overflowX: 'auto', maxWidth: '100%' }}>
            <table className="data-table" style={{ minWidth: 860, tableLayout: 'auto' }}>
              <colgroup>
                <col style={{ width: '18%' }} />
                <col style={{ width: '18%' }} />
                <col style={{ width: '11%' }} />
                <col style={{ width: '13%' }} />
                <col style={{ width: '16%' }} />
                <col style={{ width: '12%' }} />
                <col style={{ width: '12%' }} />
              </colgroup>
              <thead>
                <tr>
                  <th>Comercio</th>
                  <th>Responsable</th>
                  <th>Plan</th>
                  <th>Estado</th>
                  <th>Vencimiento</th>
                  <th>Clientes</th>
                  <th>Acción</th>
                </tr>
              </thead>
              <tbody>
                {comercios.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      style={{
                        textAlign: 'center',
                        color: 'var(--text-secondary)',
                        padding: '24px 12px',
                      }}
                    >
                      No hay comercios para el filtro seleccionado.
                    </td>
                  </tr>
                ) : (
                  comercios.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{c.nombre}</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                          {c.email} · /{c.slug}
                        </div>
                      </td>
                      <td>
                        <div>{c.nombreResponsable}</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                          {c.telefono}
                        </div>
                      </td>
                      <td>{c.planNombre ?? 'Sin plan'}</td>
                      <td>
                        <span className={`badge ${badgeClass(c.estado)}`}>
                          {c.estado.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td>{formatFecha(c.fechaVencimiento)}</td>
                      <td>{c.totalClientes}</td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => void abrirDetalle(c.id)}
                        >
                          Gestionar
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {detalle && (
        <div
          onClick={() => {
            setDetalle(null);
            setSearchParams({}, { replace: true });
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
              display: 'flex',
              flexDirection: 'column',
              gap: 18,
              width: 'min(1120px, 100%)',
              maxHeight: '90vh',
              overflowY: 'auto',
              boxShadow: '0 24px 64px rgba(15, 23, 42, 0.35)',
            }}
          >
          <div className="top-bar">
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <h2 style={{ fontSize: '1.35rem' }}>{detalle.comercio.nombre}</h2>
                <span className={`badge ${badgeClass(detalle.comercio.estado)}`}>
                  {detalle.comercio.estado.replace(/_/g, ' ')}
                </span>
              </div>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
                Usuario principal: <strong>{detalle.comercio.username}</strong> · Clientes:{' '}
                <strong>{detalle.actividad.totalClientes}</strong> · Sellos:{' '}
                <strong>{detalle.actividad.totalSellos}</strong> · Canjes:{' '}
                <strong>{detalle.actividad.totalCanjes}</strong>
              </p>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setEditMode((v) => !v)}
              >
                <Edit3 size={15} /> Editar datos
              </button>

              {(detalle.comercio.estado === 'PRUEBA_ACTIVA' ||
                detalle.comercio.estado === 'PRUEBA_VENCIDA' ||
                detalle.comercio.estado === 'SUSPENDIDO') && (
                <button
                  type="button"
                  className="btn btn-success btn-sm"
                  onClick={() => {
                    const defaultPlan = detalle.comercio.planId ?? planes[0]?.id ?? '';
                    setConvPlanId(defaultPlan);
                    const found = planes.find((p) => p.id === defaultPlan);
                    setConvImporte(found?.precioMensual ?? '150000');
                    setMostrarConversion((v) => !v);
                  }}
                >
                  <CreditCard size={15} /> Convertir a suscripción
                </button>
              )}

              {detalle.comercio.estado !== 'SUSPENDIDO' ? (
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() =>
                    void cambiarEstado('SUSPENDIDO', 'Suspensión manual desde Superadmin')
                  }
                >
                  <ShieldAlert size={15} /> Suspender
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-success btn-sm"
                  onClick={() =>
                    void cambiarEstado('CLIENTE_ACTIVO', 'Reactivación manual desde Superadmin')
                  }
                >
                  Reactivar como cliente activo
                </button>
              )}
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setDetalle(null);
                  setSearchParams({}, { replace: true });
                }}
              >
                Cerrar
              </button>
            </div>
          </div>

          {editMode && (
            <form onSubmit={(e) => void guardarEdicion(e)} className="form-grid">
              <div className="form-field">
                <label htmlFor="ed-nom">Nombre comercial</label>
                <input
                  id="ed-nom"
                  className="input-control"
                  value={editNombre}
                  onChange={(e) => setEditNombre(e.target.value)}
                  required
                />
              </div>
              <div className="form-field">
                <label htmlFor="ed-resp">Responsable</label>
                <input
                  id="ed-resp"
                  className="input-control"
                  value={editResp}
                  onChange={(e) => setEditResp(e.target.value)}
                  required
                />
              </div>
              <div className="form-field">
                <label htmlFor="ed-tel">Teléfono</label>
                <input
                  id="ed-tel"
                  className="input-control"
                  value={editTel}
                  onChange={(e) => setEditTel(e.target.value)}
                  required
                />
              </div>
              <div className="form-field">
                <label htmlFor="ed-mail">Email</label>
                <input
                  id="ed-mail"
                  type="email"
                  className="input-control"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  required
                />
              </div>
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8 }}>
                <button type="submit" className="btn btn-primary">
                  Guardar cambios
                </button>
              </div>
            </form>
          )}

          {/* Gestión de Prueba Gratuita */}
          {(detalle.comercio.estado === 'PRUEBA_ACTIVA' ||
            detalle.comercio.estado === 'PRUEBA_VENCIDA') && (
            <div
              style={{
                padding: 16,
                borderRadius: 14,
                background: 'var(--bg-card)',
                border: '1px solid var(--border-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Hourglass size={18} color="#38bdf8" />
                <strong>Control de Prueba Gratuita</strong>
                <span style={{ color: 'var(--text-secondary)', fontSize: '0.86rem' }}>
                  Vencimiento actual:{' '}
                  {detalle.comercio.fechaVencimiento
                    ? formatFecha(detalle.comercio.fechaVencimiento)
                    : 'No definido'}
                </span>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => void extenderPrueba(7)}
                >
                  +7 días
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => void extenderPrueba(15)}
                >
                  +15 días
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => void extenderPrueba(30)}
                >
                  +30 días
                </button>
                <input
                  type="date"
                  className="input-control"
                  style={{ width: 170, minHeight: 38 }}
                  value={customExtDate}
                  onChange={(e) => setCustomExtDate(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={!customExtDate}
                  onClick={() => void extenderPrueba()}
                >
                  Fijar fecha
                </button>
                {detalle.comercio.estado === 'PRUEBA_ACTIVA' && (
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => void finalizarPruebaAnticipada()}
                  >
                    Finalizar prueba ahora
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Conversión de prueba a suscripción paga */}
          {mostrarConversion && (
            <form
              onSubmit={(e) => void convertirASuscripcion(e)}
              style={{
                padding: 18,
                borderRadius: 14,
                background: 'var(--bg-card)',
                border: '1px solid hsla(152, 69%, 45%, 0.4)',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              <h3 style={{ fontSize: '1.08rem' }}>Convertir prueba a suscripción paga</h3>
              <div className="form-grid">
                <div className="form-field">
                  <label htmlFor="conv-plan">Plan</label>
                  <select
                    id="conv-plan"
                    className="select-control"
                    value={convPlanId}
                    onChange={(e) => {
                      setConvPlanId(e.target.value);
                      const pl = planes.find((p) => p.id === e.target.value);
                      if (pl) setConvImporte(pl.precioMensual);
                    }}
                    required
                  >
                    <option value="">Selecciona plan...</option>
                    {planes.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nombre} (${p.precioMensual}/mes)
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="conv-per">Período de facturación</label>
                  <select
                    id="conv-per"
                    className="select-control"
                    value={convPeriodo}
                    onChange={(e) => {
                      const val = e.target.value as 'MENSUAL' | 'ANUAL' | 'PERSONALIZADO';
                      setConvPeriodo(val);
                      const pl = planes.find((p) => p.id === convPlanId);
                      if (pl) {
                        if (val === 'ANUAL' && pl.precioAnual) setConvImporte(pl.precioAnual);
                        if (val === 'MENSUAL') setConvImporte(pl.precioMensual);
                      }
                    }}
                  >
                    <option value="MENSUAL">Mensual</option>
                    <option value="ANUAL">Anual</option>
                    <option value="PERSONALIZADO">Personalizado</option>
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="conv-imp">Importe acordado (Gs.)</label>
                  <input
                    id="conv-imp"
                    type="number"
                    step="1"
                    min="1"
                    className="input-control"
                    value={convImporte}
                    onChange={(e) => setConvImporte(e.target.value)}
                    required
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="conv-met">Método de pago</label>
                  <select
                    id="conv-met"
                    className="select-control"
                    value={convMetodo}
                    onChange={(e) => setConvMetodo(e.target.value)}
                  >
                    {metodosPago.map((m) => (
                      <option key={m.codigo} value={m.codigo}>
                        {m.nombre}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="conv-ini">Fecha inicio</label>
                  <input
                    id="conv-ini"
                    type="date"
                    className="input-control"
                    value={convInicio}
                    onChange={(e) => setConvInicio(e.target.value)}
                    required
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="conv-ven">Fecha vencimiento</label>
                  <input
                    id="conv-ven"
                    type="date"
                    className="input-control"
                    value={convVenc}
                    onChange={(e) => setConvVenc(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="form-field">
                <label htmlFor="conv-obs">Observación del pago inicial</label>
                <input
                  id="conv-obs"
                  className="input-control"
                  value={convObs}
                  onChange={(e) => setConvObs(e.target.value)}
                />
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="submit" className="btn btn-success">
                  Activar suscripción y registrar pago
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setMostrarConversion(false)}
                >
                  Cancelar
                </button>
              </div>
            </form>
          )}

          {/* Usuarios del comercio */}
          <div>
            <h3 style={{ fontSize: '1.05rem', marginBottom: 10 }}>
              Usuarios y contraseñas del comercio
            </h3>
            <form
              onSubmit={(e) => void crearUsuarioComercio(e)}
              className="form-grid"
              style={{ marginBottom: 12 }}
            >
              <div className="form-field">
                <label htmlFor="nu-nom">Nombre</label>
                <input
                  id="nu-nom"
                  className="input-control"
                  value={newUserNombre}
                  onChange={(e) => setNewUserNombre(e.target.value)}
                  required
                />
              </div>
              <div className="form-field">
                <label htmlFor="nu-usr">Usuario</label>
                <input
                  id="nu-usr"
                  className="input-control"
                  value={newUserUsername}
                  onChange={(e) => setNewUserUsername(e.target.value)}
                  required
                />
              </div>
              <div className="form-field">
                <label htmlFor="nu-pass">Contraseña (auto si vacío)</label>
                <div className="password-input-wrapper">
                  <input
                    id="nu-pass"
                    type={newUserPasswordVisible ? 'text' : 'password'}
                    className="input-control"
                    value={newUserPass}
                    onChange={(e) => setNewUserPass(e.target.value)}
                  />
                  <button
                    type="button"
                    className="password-visibility-toggle"
                    onClick={() => setNewUserPasswordVisible((visible) => !visible)}
                    aria-label={newUserPasswordVisible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    title={newUserPasswordVisible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  >
                    {newUserPasswordVisible ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>
              <div className="form-field">
                <label htmlFor="nu-rol">Rol</label>
                <select
                  id="nu-rol"
                  className="select-control"
                  value={newUserRol}
                  onChange={(e) => setNewUserRol(e.target.value as 'empleado' | 'admin_comercio')}
                >
                  <option value="empleado">Empleado</option>
                  <option value="admin_comercio">Admin comercio</option>
                </select>
              </div>
              <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
                  <UserPlus size={16} /> Crear usuario
                </button>
              </div>
            </form>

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
                  {detalle.usuarios.map((u) => (
                    <tr key={u.id}>
                      <td>{u.nombre}</td>
                      <td>{u.username}</td>
                      <td>{u.rol}</td>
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
                          className="btn btn-secondary btn-sm"
                          onClick={() => void resetearPasswordUsuario(u.id, u.username)}
                        >
                          <KeyRound size={14} /> Nueva contraseña
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Suscripciones y pagos (ancho completo) */}
          <div>
            <h3 style={{ fontSize: '1.05rem', marginBottom: 8 }}>Suscripciones y pagos</h3>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Tipo / Plan</th>
                    <th>Inicio</th>
                    <th>Vence</th>
                    <th>Importe</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {detalle.suscripciones.map((s) => (
                    <tr key={s.id}>
                      <td>
                        {s.tipo} · {s.planNombre ?? 'Sin plan'}
                      </td>
                      <td>{formatFecha(s.fechaInicio)}</td>
                      <td>{formatFecha(s.fechaVencimiento)}</td>
                      <td>{formatGuaranies(s.importe)}</td>
                      <td>{s.estado}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {detalle.pagos.length > 0 && (
              <div className="table-wrap" style={{ marginTop: 14 }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Fecha pago</th>
                      <th>Importe</th>
                      <th>Método</th>
                      <th>Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detalle.pagos.map((p) => (
                      <tr key={p.id}>
                        <td>{formatFecha(p.fechaPago)}</td>
                        <td>{formatGuaranies(p.importe)}</td>
                        <td>{p.metodoPago}</td>
                        <td>
                          <span
                            className={`badge ${p.estado === 'PAGADO' ? 'badge-success' : 'badge-warning'}`}
                          >
                            {p.estado}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
        </div>
      )}
    </>
  );
}
