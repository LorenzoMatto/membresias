import { useEffect, useRef, useState } from 'react';
import { Award, Check, ChevronDown, Crown, QrCode, Smartphone, Store, User, X } from 'lucide-react';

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
  const [accesoAbierto, setAccesoAbierto] = useState(false);
  const [menuIngresar, setMenuIngresar] = useState(false);
  const accesoRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (accesoAbierto && window.innerWidth < 768) {
      accesoRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [accesoAbierto]);

  const [contactoAbierto, setContactoAbierto] = useState(false);
  const [contactoNombre, setContactoNombre] = useState('');
  const [contactoCorreo, setContactoCorreo] = useState('');
  const [contactoMensaje, setContactoMensaje] = useState('');
  const [contactoEnviado, setContactoEnviado] = useState(false);

  function handleContactoSubmit(e: React.FormEvent) {
    e.preventDefault();
    setContactoEnviado(true);
    setContactoNombre('');
    setContactoCorreo('');
    setContactoMensaje('');
  }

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
              <Crown size={18} />
            </span>
            <span>EL CLUB</span>
          </a>

          <nav className="club-nav-links" aria-label="Navegación principal">
            <a href="#como-funciona">Cómo funciona</a>
            <a href="#faq">Preguntas frecuentes</a>
          </nav>

          <div className="club-nav-actions" style={{ position: 'relative' }}>
            <button
              type="button"
              className="btn btn-primary"
              aria-expanded={menuIngresar}
              aria-haspopup="menu"
              onClick={() => setMenuIngresar((v) => !v)}
            >
              Ingresar <ChevronDown size={16} />
            </button>

            {menuIngresar && (
              <div
                role="menu"
                style={{
                  position: 'absolute',
                  top: 'calc(100% + 8px)',
                  right: 0,
                  minWidth: 210,
                  background: 'var(--club-surface)',
                  border: '1px solid var(--club-border)',
                  borderRadius: 12,
                  padding: 6,
                  display: 'grid',
                  gap: 4,
                  zIndex: 50,
                }}
              >
                <button
                  type="button"
                  role="menuitem"
                  className="btn btn-ghost"
                  style={{ justifyContent: 'flex-start', width: '100%' }}
                  onClick={() => {
                    setModo('cliente');
                    setAccion('registro');
                    setAccesoAbierto(true);
                    setError(null);
                    setMenuIngresar(false);
                  }}
                >
                  Crear cuenta
                </button>
                <a
                  href="https://elclub-comercio.vercel.app/"
                  role="menuitem"
                  className="btn btn-ghost"
                  style={{ justifyContent: 'flex-start', width: '100%' }}
                  onClick={() => setMenuIngresar(false)}
                >
                  Soy Comercio
                </a>
                <a
                  href="https://elclub-usuario.vercel.app/"
                  role="menuitem"
                  className="btn btn-ghost"
                  style={{ justifyContent: 'flex-start', width: '100%' }}
                  onClick={() => setMenuIngresar(false)}
                >
                  Soy Usuario
                </a>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="club-container">
        <section id="inicio" className="hero">
          <div className="hero-copy">
            <div className="hero-eyebrow">
              <QrCode size={14} /> Fidelización digital sin apps
            </div>
            <h1>
              Tu tarjeta de sellos,
              <br />
              en el celular
            </h1>
            <p style={{ marginBottom: 0 }}>
              Junta sellos en tus comercios favoritos y gana premios, sin descargar nada.
            </p>
          </div>

          {accesoAbierto ? (
            <div id="acceso-central" ref={accesoRef} className="form-card">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 12,
                }}
              >
                <strong style={{ fontSize: '1.05rem' }}>
                  {modo === 'cliente' && accion === 'registro'
                    ? 'Crea tu cuenta'
                    : 'Ingresa a tu cuenta'}
                </strong>
                <button
                  type="button"
                  className="btn btn-ghost"
                  aria-label="Cerrar"
                  style={{ minHeight: 44, minWidth: 44, padding: 8 }}
                  onClick={() => {
                    setAccesoAbierto(false);
                    setError(null);
                  }}
                >
                  <X size={18} />
                </button>
              </div>

              <div className="tabs" role="tablist" aria-label="Tipo de cuenta">
                <button
                  type="button"
                  role="tab"
                  aria-selected={modo === 'cliente'}
                  className={`tab-btn ${modo === 'cliente' ? 'active' : ''}`}
                  onClick={() => {
                    setModo('cliente');
                    setError(null);
                  }}
                >
                  <User size={16} /> Cliente
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={modo === 'comercio'}
                  className={`tab-btn ${modo === 'comercio' ? 'active' : ''}`}
                  onClick={() => {
                    setModo('comercio');
                    setAccion('login');
                    setError(null);
                  }}
                >
                  <Store size={16} /> Comercio
                </button>
              </div>

              <form onSubmit={(e) => void handleSubmit(e)} style={{ display: 'grid', gap: 12 }}>
                {modo === 'cliente' && accion === 'registro' && (
                  <div className="field">
                    <label htmlFor="portal-nombre">Tu nombre</label>
                    <input
                      id="portal-nombre"
                      className="input"
                      value={nombre}
                      onChange={(e) => setNombre(e.target.value)}
                      required
                    />
                  </div>
                )}

                <div className="field">
                  <label htmlFor="portal-identificador">
                    {modo === 'cliente' ? 'Teléfono' : 'Usuario'}
                  </label>
                  <input
                    id="portal-identificador"
                    className="input"
                    value={identificador}
                    onChange={(e) => setIdentificador(e.target.value)}
                    placeholder={modo === 'cliente' ? 'Ej: 0981123456' : 'Tu usuario'}
                    required
                  />
                </div>

                <div className="field">
                  <label htmlFor="portal-clave">
                    {modo === 'cliente' ? 'PIN (4 a 6 dígitos)' : 'Contraseña'}
                  </label>
                  <input
                    id="portal-clave"
                    type="password"
                    className="input"
                    value={clave}
                    onChange={(e) => setClave(e.target.value)}
                    required
                  />
                </div>

                {error && (
                  <div
                    role="alert"
                    style={{
                      background: '#fee2e2',
                      color: '#991b1b',
                      padding: '10px 12px',
                      borderRadius: 10,
                      fontSize: '0.88rem',
                    }}
                  >
                    {error}
                  </div>
                )}

                <button type="submit" className="btn btn-primary" disabled={loading}>
                  {loading
                    ? 'Procesando...'
                    : accion === 'registro' && modo === 'cliente'
                      ? 'Crear mi cuenta'
                      : 'Ingresar'}
                </button>

                {modo === 'cliente' && (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => setAccion(accion === 'login' ? 'registro' : 'login')}
                  >
                    {accion === 'login' ? (
                      <span>
                        ¿No tienes cuenta?{' '}
                        <span style={{ color: 'var(--club-primary)', textDecoration: 'underline' }}>
                          Créala aquí
                        </span>
                      </span>
                    ) : (
                      'Ya tengo cuenta'
                    )}
                  </button>
                )}
              </form>
            </div>
          ) : (
            <div className="showcase-wrap" aria-hidden="true">
              <div className="loyalty-card">
                <div className="loyalty-card-top">
                  <div>
                    <div style={{ fontSize: '0.78rem', opacity: 0.78 }}>Tarjeta digital</div>
                    <div style={{ fontSize: '1.2rem', fontWeight: 800 }}>EL CLUB</div>
                  </div>
                  <span
                    style={{
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      background: 'rgba(255,255,255,0.14)',
                      padding: '4px 10px',
                      borderRadius: 999,
                    }}
                  >
                    7 / 10 sellos
                  </span>
                </div>

                <div className="loyalty-stamps">
                  {Array.from({ length: 10 }, (_, idx) => {
                    const filled = idx < 7;
                    return (
                      <div key={idx} className={`stamp-dot ${filled ? 'filled' : ''}`}>
                        {filled ? <Check size={16} /> : idx + 1}
                      </div>
                    );
                  })}
                </div>

                <div style={{ fontSize: '0.88rem', opacity: 0.9 }}>
                  Te faltan 3 sellos para canjear tu premio.
                </div>
              </div>

              <div className="showcase-footer">
                <span>100% web desde tu navegador</span>
                <strong style={{ color: 'var(--club-primary)' }}>Sin descargas</strong>
              </div>
            </div>
          )}
        </section>

        <section id="como-funciona" className="section">
          <div className="section-header">
            <h2 className="section-title">Cómo funciona</h2>
            <p className="section-subtitle">Empieza a juntar sellos en tres pasos simples.</p>
          </div>
          <div className="steps-grid">
            <div className="step-card">
              <div className="step-top">
                <span className="step-number">1</span>
                <Smartphone size={20} color="#174D3D" />
              </div>
              <h3>Crea tu cuenta</h3>
              <p>Solo necesitas tu número de teléfono y un PIN.</p>
            </div>
            <div className="step-card">
              <div className="step-top">
                <span className="step-number">2</span>
                <QrCode size={20} color="#174D3D" />
              </div>
              <h3>Muestra tu QR</h3>
              <p>Preséntalo en caja y suma un sello al instante con cada compra.</p>
            </div>
            <div className="step-card">
              <div className="step-top">
                <span className="step-number">3</span>
                <Award size={20} color="#174D3D" />
              </div>
              <h3>Canjea tu premio</h3>
              <p>Completa tu tarjeta y recibe tu premio en el mismo local.</p>
            </div>
          </div>
        </section>

        <section className="section">
          <div className="dual-grid">
            <div className="dual-card">
              <h3 style={{ fontSize: '1.2rem', fontWeight: 800 }}>Para clientes</h3>
              <p style={{ color: 'var(--club-muted)', fontSize: '0.94rem', marginTop: 4 }}>
                Todas tus tarjetas de fidelidad en un solo lugar.
              </p>
              <ul>
                <li>
                  <Check size={16} color="#174D3D" /> Sin instalar aplicaciones
                </li>
                <li>
                  <Check size={16} color="#174D3D" /> Una sola cuenta para varios comercios
                </li>
                <li>
                  <Check size={16} color="#174D3D" /> Totalmente gratis
                </li>
              </ul>
            </div>

            <div className="dual-card dark">
              <h3 style={{ fontSize: '1.2rem', fontWeight: 800 }}>Para comercios</h3>
              <p style={{ opacity: 0.85, fontSize: '0.94rem', marginTop: 4 }}>
                Fideliza a tus clientes y haz que vuelvan más seguido.
              </p>
              <ul>
                <li>
                  <Check size={16} color="#34D399" /> Acredita sellos escaneando QR en segundos
                </li>
                <li>
                  <Check size={16} color="#34D399" /> Personaliza tu tarjeta y tus premios
                </li>
                <li>
                  <Check size={16} color="#34D399" /> Control total de clientes y movimientos
                </li>
              </ul>
            </div>
          </div>
        </section>

        <section id="faq" className="section">
          <div className="section-header">
            <h2 className="section-title">Preguntas frecuentes</h2>
            <p className="section-subtitle">Respuestas rápidas sobre el uso de EL CLUB.</p>
          </div>
          <div className="faq-list">
            <details className="faq-item">
              <summary>¿Necesito descargar una app?</summary>
              <p>No. Todo funciona desde el navegador de tu celular.</p>
            </details>
            <details className="faq-item">
              <summary>¿Es gratis para los clientes?</summary>
              <p>Sí. Registrarse y juntar sellos es totalmente gratis.</p>
            </details>
            <details className="faq-item">
              <summary>¿Mi cuenta sirve en varios comercios?</summary>
              <p>Sí. Con tu mismo teléfono y PIN puedes guardar tarjetas de todos los comercios adheridos.</p>
            </details>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="club-container">
          {contactoAbierto && (
            <div className="form-card" style={{ marginBottom: 24, maxWidth: 520 }}>
              <h3 style={{ fontSize: '1.05rem', color: 'var(--club-text)', marginBottom: 12 }}>
                Contacto
              </h3>
              {contactoEnviado ? (
                <div style={{ display: 'grid', gap: 12 }}>
                  <p style={{ color: 'var(--club-primary)', fontWeight: 600 }}>
                    Mensaje enviado. Te responderemos pronto.
                  </p>
                  <div>
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => {
                        setContactoEnviado(false);
                        setContactoAbierto(false);
                      }}
                    >
                      Cerrar
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleContactoSubmit} style={{ display: 'grid', gap: 12 }}>
                  <div className="field">
                    <label htmlFor="contacto-nombre">Nombre y teléfono</label>
                    <input
                      id="contacto-nombre"
                      className="input"
                      value={contactoNombre}
                      onChange={(e) => setContactoNombre(e.target.value)}
                      placeholder="Tu nombre y teléfono"
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="contacto-correo">Correo</label>
                    <input
                      id="contacto-correo"
                      type="email"
                      className="input"
                      value={contactoCorreo}
                      onChange={(e) => setContactoCorreo(e.target.value)}
                      placeholder="tu@correo.com"
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="contacto-mensaje">Mensaje</label>
                    <textarea
                      id="contacto-mensaje"
                      className="input"
                      rows={3}
                      value={contactoMensaje}
                      onChange={(e) => setContactoMensaje(e.target.value)}
                      placeholder="Escribe tu consulta"
                      style={{ minHeight: 88, resize: 'vertical' }}
                      required
                    />
                  </div>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <button type="submit" className="btn btn-primary">
                      Enviar
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => {
                        setContactoAbierto(false);
                        setContactoEnviado(false);
                      }}
                    >
                      Cancelar
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          <div className="footer-inner">
            <span>© {new Date().getFullYear()} EL CLUB. Todos los derechos reservados.</span>
            <div className="footer-links">
              <button
                type="button"
                className="footer-link"
                onClick={() => {
                  setContactoAbierto((v) => !v);
                  setContactoEnviado(false);
                }}
              >
                Contacto
              </button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
