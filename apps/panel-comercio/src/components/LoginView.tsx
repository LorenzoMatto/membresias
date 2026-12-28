import { useEffect, useState } from 'react';
import { BarChart3, Crown, Eye, EyeOff, Gift, Lock, LogIn, Users } from 'lucide-react';
import type { LoginResponse } from '@loyalty/shared';
import { ApiError, loginComercio } from '../api';

interface Props {
  onSuccess: (session: LoginResponse['usuario']) => void;
}

export function LoginView({ onSuccess }: Props) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lockedSeconds, setLockedSeconds] = useState<number | null>(null);

  useEffect(() => {
    if (!error) return;
    const t = window.setTimeout(() => setError(null), 3500);
    return () => window.clearTimeout(t);
  }, [error]);

  useEffect(() => {
    if (lockedSeconds === null || lockedSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setLockedSeconds((prev) => {
        if (prev === null || prev <= 1) {
          setError(null);
          return null;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockedSeconds]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await loginComercio(username.trim(), password);
      onSuccess(res.usuario);
    } catch (err) {
      if (err instanceof ApiError && (err.code === 'ACCOUNT_LOCKED' || err.status === 429)) {
        const sec = err.retryAfterSeconds ?? 60;
        setLockedSeconds(sec);
        setError(null);
      } else {
        setError(err instanceof Error ? err.message : 'No se pudo iniciar sesión');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      style={{
        width: '100vw',
        marginLeft: 'calc(50% - 50vw)',
        minHeight: '100vh',
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
        overflowX: 'hidden',
      }}
    >
      <div
        style={{
          background: '#174D3D',
          color: '#ffffff',
          padding: '44px 36px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <div style={{ maxWidth: 520, margin: '0 auto', width: '100%', position: 'relative', zIndex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 40 }}>
            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: 14,
                border: '1.5px solid rgba(255, 255, 255, 0.7)',
                color: '#ffffff',
                display: 'grid',
                placeItems: 'center',
                flexShrink: 0,
              }}
            >
              <Crown size={26} />
            </div>
            <div>
              <div style={{ fontWeight: 800, fontSize: '1.55rem', letterSpacing: '-0.01em', lineHeight: 1.1 }}>
                EL CLUB
              </div>
              <div style={{ fontSize: '0.88rem', color: 'rgba(255, 255, 255, 0.8)' }}>
                Plataforma de Fidelización Digital
              </div>
            </div>
          </div>

          <div style={{ borderLeft: '3px solid #34d399', paddingLeft: 18, marginBottom: 36 }}>
            <h2 style={{ fontSize: 'clamp(2rem, 3.8vw, 2.85rem)', fontWeight: 800, lineHeight: 1.12, marginBottom: 14, color: '#ffffff' }}>
              ¡Bienvenido de nuevo!
            </h2>
            <p style={{ color: 'rgba(255, 255, 255, 0.88)', fontSize: '1.1rem', lineHeight: 1.55 }}>
              Gestioná tu programa de fidelización y hacé crecer la relación con tus clientes.
            </p>
          </div>

          <div style={{ display: 'grid', gap: 22 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <div style={{ width: 46, height: 46, borderRadius: 12, background: 'rgba(255,255,255,0.12)', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                <Users size={22} />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '1.05rem' }}>Clientes</div>
                <div style={{ fontSize: '0.94rem', color: 'rgba(255,255,255,0.8)' }}>Conocé y fidelizá a tus clientes.</div>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <div style={{ width: 46, height: 46, borderRadius: 12, background: 'rgba(255,255,255,0.12)', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                <Gift size={22} />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '1.05rem' }}>Beneficios</div>
                <div style={{ fontSize: '0.94rem', color: 'rgba(255,255,255,0.8)' }}>Creá promociones y premios.</div>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <div style={{ width: 46, height: 46, borderRadius: 12, background: 'rgba(255,255,255,0.12)', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                <BarChart3 size={22} />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '1.05rem' }}>Reportes</div>
                <div style={{ fontSize: '0.94rem', color: 'rgba(255,255,255,0.8)' }}>Analizá resultados y tomá mejores decisiones.</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div
        style={{
          background: '#f5faf7',
          padding: '32px 20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div
          className="login-card"
          style={{
            width: 'min(480px, 100%)',
            background: '#ffffff',
            border: '1px solid #d7e7df',
            borderRadius: 16,
            padding: '40px 36px',
            boxShadow: 'none',
          }}
        >
          <h1 style={{ fontSize: '1.6rem', fontWeight: 700, marginBottom: 22, color: '#0f2922' }}>
            Ingresa a tu panel
          </h1>

        <form
          onSubmit={(e) => void handleSubmit(e)}
          style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          <div className="form-field">
            <label htmlFor="comercio-user">Usuario</label>
            <input
              id="comercio-user"
              className="input-control"
              autoComplete="username"
              placeholder="Ej: cafearoma"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoFocus
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="comercio-pass">Contraseña</label>
            <div className="password-input-wrapper">
              <input
                id="comercio-pass"
                type={passwordVisible ? 'text' : 'password'}
                className="input-control"
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                className="password-visibility-toggle"
                onClick={() => setPasswordVisible((visible) => !visible)}
                aria-label={passwordVisible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                title={passwordVisible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              >
                {passwordVisible ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          {(error || lockedSeconds !== null) && (
            <div className="alert-box alert-danger" style={{ fontSize: '0.88rem' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Lock size={16} />
                {lockedSeconds !== null
                  ? `Cuenta bloqueada temporalmente. Intenta de nuevo en ${lockedSeconds} segundos.`
                  : error}
              </span>
            </div>
          )}

          <button
            type="submit"
            className="btn btn-primary"
            disabled={loading || lockedSeconds !== null}
          >
            <LogIn size={18} />
            {loading ? 'Verificando...' : 'Ingresar al panel'}
          </button>

          <div style={{ textAlign: 'center', marginTop: 6, paddingTop: 12, borderTop: '1px solid #e2ece7' }}>
            <a
              href="https://wa.me/595983238811"
              target="_blank"
              rel="noopener noreferrer"
              style={{
                color: '#174D3D',
                fontSize: '0.88rem',
                fontWeight: 600,
                textDecoration: 'underline',
              }}
            >
              Contactar a soporte
            </a>
          </div>
        </form>
        </div>
      </div>
    </div>
  );
}
