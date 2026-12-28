import { useEffect, useState } from 'react';
import { BrowserRouter, NavLink, Route, Routes } from 'react-router-dom';
import { Building2, CalendarClock, CreditCard, LayoutDashboard, LogOut, ShieldCheck, Wallet } from 'lucide-react';
import type { LoginResponse } from '@loyalty/shared';
import { apiRequest, logoutAdmin, setAccessToken, tryRefreshSession } from './api';
import { GuaraniesIcon } from './components/GuaraniesIcon';
import { LoginView } from './components/LoginView';
import { FloatingChat } from './components/FloatingChat';
import { DashboardView } from './pages/DashboardView';
import { ComerciosView } from './pages/ComerciosView';
import { PlanesView } from './pages/PlanesView';
import { CobrosView } from './pages/CobrosView';
import { VencimientosView } from './pages/VencimientosView';
import { MetodosPagoView } from './pages/MetodosPagoView';

function App() {
  const [usuario, setUsuario] = useState<LoginResponse['usuario'] | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    if (code) {
      window.history.replaceState({}, '', window.location.pathname);
      apiRequest<LoginResponse>('/auth/sso/exchange', {
        method: 'POST',
        body: JSON.stringify({ code }),
      })
        .then((res) => {
          if (res.usuario.rol === 'superadmin') {
            setAccessToken(res.accessToken);
            setUsuario(res.usuario);
          }
        })
        .catch(() => {})
        .finally(() => setChecking(false));
      return;
    }

    tryRefreshSession()
      .then((res) => {
        if (res && res.usuario.rol === 'superadmin') {
          setUsuario(res.usuario);
        }
      })
      .finally(() => setChecking(false));
  }, []);

  async function handleLogout() {
    await logoutAdmin();
    setUsuario(null);
  }

  if (checking) {
    return (
      <div className="login-wrapper">
        <p style={{ color: 'var(--text-secondary)' }}>
          Verificando sesión de Superadministrador...
        </p>
      </div>
    );
  }

  if (!usuario) {
    return <LoginView onSuccess={(u) => setUsuario(u)} />;
  }

  return (
    <BrowserRouter>
      <div className="app-shell">
        <aside className="sidebar">
          <div>
            <div className="brand-row">
              <div className="brand-icon">
                <ShieldCheck size={20} />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.98rem' }}>Superadmin SaaS</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                  {usuario.nombre}
                </div>
              </div>
            </div>

            <nav className="nav-list">
              <NavLink
                to="/"
                end
                className={({ isActive }) => `nav-item ${isActive ? 'nav-item--active' : ''}`}
              >
                <LayoutDashboard size={18} /> Dashboard
              </NavLink>
              <NavLink
                to="/comercios"
                className={({ isActive }) => `nav-item ${isActive ? 'nav-item--active' : ''}`}
              >
                <Building2 size={18} /> Comercios
              </NavLink>
              <NavLink
                to="/planes"
                className={({ isActive }) => `nav-item ${isActive ? 'nav-item--active' : ''}`}
              >
                <CreditCard size={18} /> Planes
              </NavLink>
              <NavLink
                to="/cobros"
                className={({ isActive }) => `nav-item ${isActive ? 'nav-item--active' : ''}`}
              >
                <GuaraniesIcon size={18} /> Cobros
              </NavLink>
              <NavLink
                to="/vencimientos"
                className={({ isActive }) => `nav-item ${isActive ? 'nav-item--active' : ''}`}
              >
                <CalendarClock size={18} /> Vencimientos
              </NavLink>
              <NavLink
                to="/metodos-pago"
                className={({ isActive }) => `nav-item ${isActive ? 'nav-item--active' : ''}`}
              >
                <Wallet size={18} /> Métodos de pago
              </NavLink>
            </nav>
          </div>

          <button type="button" className="btn btn-secondary" onClick={() => void handleLogout()}>
            <LogOut size={17} /> Cerrar sesión
          </button>
        </aside>

        <main className="main-area">
          <Routes>
            <Route path="/" element={<DashboardView />} />
            <Route path="/comercios" element={<ComerciosView />} />
            <Route path="/planes" element={<PlanesView />} />
            <Route path="/cobros" element={<CobrosView />} />
            <Route path="/vencimientos" element={<VencimientosView />} />
            <Route path="/metodos-pago" element={<MetodosPagoView />} />
          </Routes>
        </main>

        <FloatingChat />

        <nav className="mobile-bottom-nav" aria-label="Navegación móvil">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `mobile-nav-link ${isActive ? 'mobile-nav-link--active' : ''}`
            }
          >
            <LayoutDashboard size={20} />
            Inicio
          </NavLink>
          <NavLink
            to="/comercios"
            className={({ isActive }) =>
              `mobile-nav-link ${isActive ? 'mobile-nav-link--active' : ''}`
            }
          >
            <Building2 size={20} />
            Comercios
          </NavLink>
          <NavLink
            to="/planes"
            className={({ isActive }) =>
              `mobile-nav-link ${isActive ? 'mobile-nav-link--active' : ''}`
            }
          >
            <CreditCard size={20} />
            Planes
          </NavLink>
          <NavLink
            to="/cobros"
            className={({ isActive }) =>
              `mobile-nav-link ${isActive ? 'mobile-nav-link--active' : ''}`
            }
          >
            <GuaraniesIcon size={20} />
            Cobros
          </NavLink>
          <NavLink
            to="/vencimientos"
            className={({ isActive }) =>
              `mobile-nav-link ${isActive ? 'mobile-nav-link--active' : ''}`
            }
          >
            <CalendarClock size={20} />
            Vencim.
          </NavLink>
          <button
            type="button"
            className="mobile-nav-link"
            onClick={handleLogout}
            style={{ background: 'none', border: 'none', cursor: 'pointer' }}
          >
            <LogOut size={20} />
            Salir
          </button>
        </nav>
      </div>
    </BrowserRouter>
  );
}

export default App;
