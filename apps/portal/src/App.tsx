import { useState } from 'react';
import { Award, CheckCircle2, QrCode, ShieldCheck, Sparkles, Store, User } from 'lucide-react';

const API_URL = (import.meta.env.VITE_API_URL || 'https://membresias-production.up.railway.app').replace(/\/$/, '');
const COMERCIO_URL = import.meta.env.VITE_COMERCIO_URL || 'https://membresias-comercio.vercel.app';
const ADMIN_URL = import.meta.env.VITE_ADMIN_URL || 'https://membresias-admin.vercel.app';
const USUARIO_URL = import.meta.env.VITE_USUARIO_URL || 'https://membresias-pwa-omega.vercel.app';

export default function App() {
  const [modo, setModo] = useState<'cliente' | 'comercio'>('cliente');
  const [accion, setAccion] = useState<'login' | 'registro'>('login');
  const [identificador, setIdentificador] = useState('');
  const [nombre, setNombre] = useState('');
  const [clave, setClave] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (modo === 'comercio') {
        const res = await fetch(`${API_URL}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: identificador.trim(), password: clave }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Credenciales inválidas');

        const ssoRes = await fetch(`${API_URL}/auth/sso/code`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${data.accessToken}` },
        });
        const ssoData = await ssoRes.json();
        if (!ssoRes.ok) throw new Error('No se pudo iniciar la redirección segura');

        const target = data.usuario?.rol === 'superadmin' ? ADMIN_URL : COMERCIO_URL;
        window.location.href = `${target}/?code=${encodeURIComponent(ssoData.code)}`;
      } else {
        if (accion === 'registro') {
          const res = await fetch(`${API_URL}/public/clientes/registro`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              nombre: nombre.trim(),
              telefono: identificador.trim(),
              pin: clave.trim(),
            }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'No se pudo crear la cuenta');
          window.location.href = USUARIO_URL;
        } else {
          window.location.href = USUARIO_URL;
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al procesar');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <header className="club-header">
        <div className="club-container club-nav">
          <a href="#inicio" className="club-brand">
            <span className="club-brand-badge">
              <Sparkles size={20} />
            </span>
            <span>EL CLUB</span>
          </a>
          <nav className="club-nav-links">
            <a href="#beneficios">Beneficios</a>
            <a href="#accesos">Accesos</a>
            <a href="#faq">Preguntas frecuentes</a>
          </nav>
          <a href="#acceso-central" className="btn btn-primary">
            Ingresar
          </a>
        </div>
      </header>

      <main className="club-container">
        <section id="inicio" className="hero">
          <div>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                background: '#dcfce7',
                color: '#174D3D',
                padding: '6px 12px',
                borderRadius: 999,
                fontSize: '0.82rem',
                fontWeight: 700,
                marginBottom: 14,
              }}
            >
              <CheckCircle2 size={15} /> Plataforma SaaS de Fidelización Digital
            </span>
            <h1 style={{ fontSize: 'clamp(2rem, 4vw, 2.9rem)', lineHeight: 1.15, marginBottom: 16 }}>
              Tu tarjeta de sellos digitales en <span style={{ color: '#174D3D' }}>EL CLUB</span>
            </h1>
            <p style={{ color: 'var(--club-muted)', fontSize: '1.05rem', marginBottom: 24 }}>
              Conecta comercios y clientes con tarjetas digitales por QR sin descargar aplicaciones.
              Acumula sellos, desbloquea premios y gestiona tu negocio desde un solo lugar.
            </p>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <a href={USUARIO_URL} className="btn btn-primary">
                <User size={17} /> Soy Cliente
              </a>
              <a href={COMERCIO_URL} className="btn btn-secondary">
                <Store size={17} /> Soy Comercio
              </a>
            </div>
          </div>

          <div id="acceso-central" className="card">
            <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
              <button
                type="button"
                className={`btn ${modo === 'cliente' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ flex: 1 }}
                onClick={() => {
                  setModo('cliente');
                  setError(null);
                }}
              >
                <User size={16} /> Cliente
              </button>
              <button
                type="button"
                className={`btn ${modo === 'comercio' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ flex: 1 }}
                onClick={() => {
                  setModo('comercio');
                  setAccion('login');
                  setError(null);
                }}
              >
                <Store size={16} /> Comercio / Admin
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} style={{ display: 'grid', gap: 12 }}>
              {modo === 'cliente' && accion === 'registro' && (
                <div>
                  <label style={{ fontSize: '0.84rem', fontWeight: 600 }}>Tu nombre</label>
                  <input
                    className="input"
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    required
                  />
                </div>
              )}

              <div>
                <label style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                  {modo === 'cliente' ? 'Teléfono' : 'Usuario'}
                </label>
                <input
                  className="input"
                  value={identificador}
                  onChange={(e) => setIdentificador(e.target.value)}
                  placeholder={modo === 'cliente' ? 'Ej: 0981123456' : 'Tu usuario'}
                  required
                />
              </div>

              <div>
                <label style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                  {modo === 'cliente' ? 'PIN (4 a 6 dígitos)' : 'Contraseña'}
                </label>
                <input
                  type="password"
                  className="input"
                  value={clave}
                  onChange={(e) => setClave(e.target.value)}
                  required
                />
              </div>

              {error && (
                <div
                  style={{
                    background: '#fee2e2',
                    color: '#991b1b',
                    padding: '10px 12px',
                    borderRadius: 10,
                    fontSize: '0.85rem',
                  }}
                >
                  {error}
                </div>
              )}

              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading
                  ? 'Procesando...'
                  : accion === 'registro' && modo === 'cliente'
                    ? 'Crear mi cuenta en EL CLUB'
                    : 'Ingresar a EL CLUB'}
              </button>

              {modo === 'cliente' && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setAccion(accion === 'login' ? 'registro' : 'login')}
                >
                  {accion === 'login' ? '¿No tienes cuenta? Regístrate' : 'Ya tengo cuenta'}
                </button>
              )}
            </form>
          </div>
        </section>

        <section id="beneficios" className="section">
          <h2 style={{ fontSize: '1.7rem', marginBottom: 20 }}>¿Por qué elegir EL CLUB?</h2>
          <div className="grid-3">
            <div className="card">
              <QrCode size={28} color="#174D3D" style={{ marginBottom: 10 }} />
              <h3 style={{ marginBottom: 6 }}>100% Web y QR</h3>
              <p style={{ color: 'var(--club-muted)', fontSize: '0.92rem' }}>
                Tus clientes escanean el QR en segundos desde Safari o Chrome sin instalar apps.
              </p>
            </div>
            <div className="card">
              <Award size={28} color="#174D3D" style={{ marginBottom: 10 }} />
              <h3 style={{ marginBottom: 6 }}>Sellos y Raspables</h3>
              <p style={{ color: 'var(--club-muted)', fontSize: '0.92rem' }}>
                Configura premios por visita, tarjetas raspables y recompensas con tu propio logo.
              </p>
            </div>
            <div className="card">
              <ShieldCheck size={28} color="#174D3D" style={{ marginBottom: 10 }} />
              <h3 style={{ marginBottom: 6 }}>Seguridad y Control</h3>
              <p style={{ color: 'var(--club-muted)', fontSize: '0.92rem' }}>
                Validación en servidor, aislamiento por comercio y registro completo de auditoría.
              </p>
            </div>
          </div>
        </section>

        <section id="accesos" className="section">
          <h2 style={{ fontSize: '1.7rem', marginBottom: 20 }}>Accesos del ecosistema</h2>
          <div className="grid-3">
            <div className="card">
              <h3>Portal de Clientes</h3>
              <p style={{ color: 'var(--club-muted)', fontSize: '0.9rem', margin: '8px 0 16px' }}>
                Consulta tus tarjetas digitales, sellos acumulados y código QR para caja.
              </p>
              <a href={USUARIO_URL} className="btn btn-primary" style={{ width: '100%' }}>
                Ir al Portal Cliente
              </a>
            </div>
            <div className="card">
              <h3>Panel de Comercios</h3>
              <p style={{ color: 'var(--club-muted)', fontSize: '0.9rem', margin: '8px 0 16px' }}>
                Acredita sellos, escanea QRs, gestiona tu equipo y personaliza tu programa.
              </p>
              <a href={COMERCIO_URL} className="btn btn-primary" style={{ width: '100%' }}>
                Ir al Panel Comercio
              </a>
            </div>
            <div className="card">
              <h3>Administración</h3>
              <p style={{ color: 'var(--club-muted)', fontSize: '0.9rem', margin: '8px 0 16px' }}>
                Gestión maestra de comercios, planes, cobros, vencimientos y soporte.
              </p>
              <a href={ADMIN_URL} className="btn btn-secondary" style={{ width: '100%' }}>
                Acceso Administración
              </a>
            </div>
          </div>
        </section>

        <section id="faq" className="section">
          <h2 style={{ fontSize: '1.7rem', marginBottom: 20 }}>Preguntas frecuentes</h2>
          <div className="grid-2">
            <div className="faq-item">
              <h4>¿Los clientes deben descargar una aplicación?</h4>
              <p style={{ color: 'var(--club-muted)', fontSize: '0.9rem', marginTop: 6 }}>
                No. Todo funciona directo desde el navegador del celular escaneando el código QR.
              </p>
            </div>
            <div className="faq-item">
              <h4>¿Cómo se protegen los datos?</h4>
              <p style={{ color: 'var(--club-muted)', fontSize: '0.9rem', marginTop: 6 }}>
                Cada comercio opera aislado, las contraseñas y PINs se cifran y todas las sesiones
                se validan en servidor.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div
          className="club-container"
          style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}
        >
          <strong>EL CLUB — Fidelización Digital</strong>
          <span style={{ opacity: 0.85, fontSize: '0.88rem' }}>
            © {new Date().getFullYear()} EL CLUB. Todos los derechos reservados.
          </span>
        </div>
      </footer>
    </div>
  );
}
