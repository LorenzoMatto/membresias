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
    <div className="login-wrapper">
      <div className="login-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
          <div className="brand-icon">
            <Store size={22} />
          </div>
          <div>
            <h1 style={{ fontSize: '1.35rem' }}>Panel de Comercio</h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
              Ingresa con tu usuario y contraseña
            </p>
          </div>
        </div>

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
        </form>
      </div>
    </div>
  );
}
