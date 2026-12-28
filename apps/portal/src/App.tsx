import { useState } from 'react';
import { Sparkles, Store, User } from 'lucide-react';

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
              <Sparkles size={18} />
            </span>
            <span>EL CLUB</span>
          </a>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => setAccesoAbierto(true)}
          >
            Ingresar
          </button>
        </div>
      </header>

      <main className="club-container">
        <section id="inicio" className="hero">
          <div className="hero-copy">
            <h1>Tu tarjeta de sellos, en el celular</h1>
            <p style={{ marginBottom: accesoAbierto ? 0 : 20 }}>
              Acumula sellos en tus comercios favoritos y canjea premios sin descargar nada.
            </p>
            {!accesoAbierto && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setAccesoAbierto(true)}
              >
                Ingresar
              </button>
            )}
          </div>

          {accesoAbierto && (
            <div id="acceso-central" className="form-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <strong style={{ fontSize: '0.98rem' }}>¿Cómo quieres ingresar?</strong>
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ minHeight: 36, padding: '4px 10px' }}
                  onClick={() => {
                    setAccesoAbierto(false);
                    setError(null);
                  }}
                >
                  Cerrar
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
                  {accion === 'login' ? '¿No tienes cuenta? Regístrate' : 'Ya tengo cuenta'}
                </button>
              )}
            </form>
            </div>
          )}
        </section>

        <section id="como-funciona" className="section">
          <h2 className="section-title">Cómo funciona</h2>
          <div className="steps-list">
            <div className="step-item">
              <span className="step-number">1</span>
              <div>
                <h3>Te registras</h3>
                <p>Creas tu cuenta con tu número de teléfono y un PIN en segundos.</p>
              </div>
            </div>
            <div className="step-item">
              <span className="step-number">2</span>
              <div>
                <h3>Muestras tu QR</h3>
                <p>En cada compra muestras tu código en caja para sumar un sello.</p>
              </div>
            </div>
            <div className="step-item">
              <span className="step-number">3</span>
              <div>
                <h3>Ganas tu premio</h3>
                <p>Al completar tu tarjeta, canjeas tu recompensa directo en el local.</p>
              </div>
            </div>
          </div>
        </section>

        <section id="faq" className="section">
          <h2 className="section-title">Preguntas frecuentes</h2>
          <div className="faq-list">
            <details className="faq-item">
              <summary>¿Tengo que descargar alguna aplicación?</summary>
              <p>No. Todo funciona desde el navegador de tu celular.</p>
            </details>
            <details className="faq-item">
              <summary>¿Tiene costo para los clientes?</summary>
              <p>No. Registrarse y juntar sellos es totalmente gratis.</p>
            </details>
            <details className="faq-item">
              <summary>¿Puedo usar la misma cuenta en varios comercios?</summary>
              <p>Sí. Con tu mismo teléfono y PIN puedes guardar tarjetas de todos los comercios adheridos.</p>
            </details>
            <details className="faq-item">
              <summary>¿Cómo sumo sellos en mi tarjeta?</summary>
              <p>Solo muestras tu código QR en caja al momento de pagar y el comercio acredita el sello al instante.</p>
            </details>
            <details className="faq-item">
              <summary>¿Cómo canjeo mi premio cuando completo los sellos?</summary>
              <p>Al completar la tarjeta, el comercio valida tu QR en caja y te entrega tu recompensa en el momento.</p>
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
                className="footer-admin-link"
                style={{ background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit' }}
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
