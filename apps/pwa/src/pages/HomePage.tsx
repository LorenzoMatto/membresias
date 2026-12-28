import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Crown, KeyRound, LogIn, Phone, User, UserPlus } from 'lucide-react';
import { iniciarSesionCuenta, misTarjetas, registrarCuenta, type CuentaSesion } from '../api';

const SESSION_KEY = 'loyalty_customer_session';
export function leerSesion(): CuentaSesion | null {
  try {
    return JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? 'null') as CuentaSesion | null;
  } catch {
    return null;
  }
}
export function guardarSesion(sesion: CuentaSesion) {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(sesion));
}

export function HomePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [registro, setRegistro] = useState(false);
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [pin, setPin] = useState('');
  const [sesion, setSesion] = useState<CuentaSesion | null>(leerSesion());
  const [error, setError] = useState('');
  const [aceptoPoliticas, setAceptoPoliticas] = useState(false);
  const [verPoliticas, setVerPoliticas] = useState(false);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (!sesion) return;
    void misTarjetas(sesion.accessToken)
      .then((r) => {
        const next = { ...sesion, tarjetas: r.tarjetas };
        guardarSesion(next);
        setSesion(next);
      })
      .catch(() => {
        sessionStorage.removeItem(SESSION_KEY);
        setSesion(null);
      });
  }, []);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setEnviando(true);
    try {
      const data = registro
        ? await registrarCuenta({ nombre, telefono: telefono.replace(/\D/g, ''), pin })
        : await iniciarSesionCuenta({ telefono: telefono.replace(/\D/g, ''), pin });
      guardarSesion(data);
      setSesion(data);
      const next = new URLSearchParams(location.search).get('next');
      if (next) navigate(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo continuar.');
    } finally {
      setEnviando(false);
    }
  }

  if (sesion)
    return (
      <main className="pwa-shell">
        <section className="glass-panel">
          <div className="brand-header">
            <div className="brand-logo-placeholder">✦</div>
            <div>
              <h1>Hola, {sesion.cuenta.nombre}</h1>
              <p style={{ color: 'var(--text-secondary)' }}>Tus tarjetas y cupones activos</p>
            </div>
          </div>
          <h2 style={{ marginTop: 24, fontSize: '1.1rem' }}>Mis tarjetas</h2>
          {sesion.tarjetas.length === 0 ? (
            <p style={{ marginTop: 12, color: 'var(--text-secondary)' }}>
              Aún no tienes tarjetas activas. Escanea el QR de un local para activar una.
            </p>
          ) : (
            <div style={{ display: 'grid', gap: 10, marginTop: 12 }}>
              {sesion.tarjetas.map((t) => (
                <Link
                  key={t.tarjetaToken}
                  to={`/t/${t.tarjetaToken}`}
                  className="btn btn-secondary"
                  style={{ justifyContent: 'space-between' }}
                >
                  <span>{t.comercio}</span>
                  <span>
                    {t.sellos}/{t.necesarios} sellos
                  </span>
                </Link>
              ))}
            </div>
          )}
          <button
            className="back-link"
            style={{ marginTop: 22 }}
            onClick={() => {
              sessionStorage.removeItem(SESSION_KEY);
              setSesion(null);
            }}
          >
            Cerrar sesión
          </button>
        </section>
      </main>
    );

  return (
    <main className="pwa-shell" style={{ maxWidth: 880 }}>
      <section
        className="glass-panel"
        style={{
          padding: 0,
          overflow: 'hidden',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
        }}
      >
        <div
          style={{
            background: '#f3f8f5',
            padding: '32px 28px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            borderRight: '1px solid #e2ece7',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 28 }}>
              <div
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 12,
                  background: '#174D3D',
                  color: '#ffffff',
                  display: 'grid',
                  placeItems: 'center',
                  flexShrink: 0,
                }}
              >
                <Crown size={20} />
              </div>
              <div>
                <div style={{ fontWeight: 800, fontSize: '1.2rem', color: '#174D3D', letterSpacing: '-0.01em' }}>
                  EL CLUB
                </div>
                <div style={{ fontSize: '0.66rem', fontWeight: 700, color: '#4b635b', letterSpacing: '0.06em' }}>
                  PLATAFORMA DE FIDELIZACIÓN DIGITAL
                </div>
              </div>
            </div>

            <h2 style={{ fontSize: '1.65rem', fontWeight: 800, color: '#0f2922', lineHeight: 1.2, marginBottom: 10 }}>
              Bienvenido de nuevo
            </h2>
            <p style={{ color: '#4b635b', fontSize: '0.92rem', lineHeight: 1.55 }}>
              Accedé a tu tarjeta digital y consultá tus sellos, cupones y premios en todos tus comercios.
            </p>
          </div>
        </div>

        <div style={{ padding: '28px 24px' }}>
          <div className="brand-header account-home-header">
            <div className="brand-logo-placeholder">✦</div>
            <div>
              <h1>Mi tarjeta digital</h1>
              <p style={{ color: 'var(--text-secondary)' }}>
                Consulta tus tarjetas y cupones desde cualquier lugar.
              </p>
            </div>
          </div>
        <div className="access-context" style={{ marginTop: 22 }}>
          <>{registro ? <UserPlus size={18} /> : <LogIn size={18} />}</>
          <div>
            <strong>{registro ? 'Crear cuenta' : 'Iniciar sesión'}</strong>
            <span>Tu cuenta es única para todos los comercios.</span>
          </div>
        </div>
        <form onSubmit={(e) => void enviar(e)}>
          {registro && (
            <div className="form-field">
              <label>
                <User size={15} /> Tu nombre
              </label>
              <input
                className="input-control"
                autoFocus
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                required
              />
            </div>
          )}
          <div className="form-field">
            <label>
              <Phone size={15} /> Teléfono
            </label>
            <input
              className="input-control"
              inputMode="numeric"
              autoFocus={!registro}
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
              required
            />
          </div>
          <div className="form-field">
            <label>
              <KeyRound size={15} /> PIN
            </label>
            <input
              className="input-control"
              type="password"
              inputMode="numeric"
              minLength={4}
              maxLength={6}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
              required
            />
          </div>
          {error && <div className="error-box">{error}</div>}
          {registro && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 12 }}>
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: '0.84rem',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={aceptoPoliticas}
                  onChange={(e) => setAceptoPoliticas(e.target.checked)}
                  required
                  style={{ width: 17, height: 17, accentColor: 'var(--accent)' }}
                />
                <span>
                  Acepto las{' '}
                  <button
                    type="button"
                    onClick={() => setVerPoliticas(true)}
                    style={{
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      color: 'var(--accent)',
                      fontWeight: 700,
                      textDecoration: 'underline',
                      cursor: 'pointer',
                    }}
                  >
                    Políticas de Privacidad
                  </button>
                </span>
              </label>
            </div>
          )}
          <button className="btn btn-secondary" disabled={enviando || (registro && !aceptoPoliticas)}>
            {enviando ? 'Un momento...' : registro ? 'Crear mi cuenta' : 'Ingresar'}
          </button>
        </form>
        <button
          type="button"
          className="btn btn-secondary"
          style={{ marginTop: 12, width: '100%' }}
          onClick={() => {
            setRegistro(!registro);
            setNombre('');
            setTelefono('');
            setPin('');
            setError('');
            setAceptoPoliticas(false);
          }}
        >
          {registro ? 'Ya tengo cuenta' : 'Crear una cuenta nueva'}
        </button>
        </div>
      </section>

      {verPoliticas && (
        <div
          onClick={() => setVerPoliticas(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 100,
            background: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(4px)',
            display: 'grid',
            placeItems: 'center',
            padding: 16,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: 'min(580px, 100%)',
              maxHeight: '86vh',
              overflowY: 'auto',
              background: '#ffffff',
              color: '#0f172a',
              borderRadius: 16,
              padding: '24px 22px',
              border: '1px solid #e2e8f0',
              boxShadow: '0 24px 64px rgba(15, 23, 42, 0.35)',
            }}
          >
            <h2 style={{ fontSize: '1.15rem', marginBottom: 10 }}>
              Políticas de Privacidad y Uso de Datos
            </h2>
            <div style={{ fontSize: '0.86rem', lineHeight: 1.55, display: 'grid', gap: 8 }}>
              <p>
                <strong>¿Qué datos guardamos?</strong> Tu nombre, número de teléfono y un PIN
                cifrado, junto con tus tarjetas digitales, sellos acumulados y recompensas canjeadas.
              </p>
              <p>
                <strong>¿Para qué se usan?</strong> Únicamente para identificar tu tarjeta en los
                comercios adheridos, acreditar tus sellos y habilitar tus premios sin necesidad de
                instalar aplicaciones.
              </p>
              <p>
                <strong>Protección y privacidad:</strong> Tu PIN se guarda cifrado. No vendemos ni
                compartimos tus datos con terceros ajenos a los comercios donde acumulas sellos
                (Paraguay - Ley N° 6534/2020).
              </p>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              style={{ marginTop: 14, width: '100%' }}
              onClick={() => {
                setAceptoPoliticas(true);
                setVerPoliticas(false);
              }}
            >
              Aceptar y cerrar
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
