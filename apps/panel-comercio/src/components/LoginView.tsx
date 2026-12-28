import { useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, LogIn, Store } from 'lucide-react';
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
        minHeight: '100vh',
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
        overflowX: 'hidden',
      }}
    >
      <div
        style={{
          background: '#174D3D',
          color: '#ffffff',
          padding: '40px 32px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
        }}
      >
        <div style={{ maxWidth: 380, margin: '0 auto', width: '100%' }}>
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: 12,
              background: 'rgba(255, 255, 255, 0.14)',
              color: '#ffffff',
              display: 'grid',
              placeItems: 'center',
              marginBottom: 24,
            }}
          >
            <Store size={24} />
          </div>
          <h2 style={{ fontSize: 'clamp(1.75rem, 3.5vw, 2.4rem)', fontWeight: 800, lineHeight: 1.15, marginBottom: 14, color: '#ffffff' }}>
            ¡Bienvenido de nuevo!
          </h2>
          <p style={{ color: 'rgba(255, 255, 255, 0.85)', fontSize: '1rem', lineHeight: 1.55 }}>
            Tus clientes, sellos y premios te esperan en el panel.
          </p>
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
            width: 'min(400px, 100%)',
            background: '#ffffff',
            border: '1px solid #d7e7df',
            borderRadius: 14,
            padding: '28px 24px',
            boxShadow: 'none',
          }}
        >
          <h1 style={{ fontSize: '1.35rem', fontWeight: 700, marginBottom: 18, color: '#0f2922' }}>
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
