import { useEffect, useState } from 'react';
import { BrowserRouter, NavLink, Route, Routes } from 'react-router-dom';
import {
  CreditCard,
  History,
  LayoutDashboard,
  LogOut,
  Palette,
  QrCode,
  Store,
  UserCog,
  Users,
} from 'lucide-react';
import type { LoginResponse } from '@loyalty/shared';
import { apiRequest, logoutComercio, setAccessToken, tryRefreshSession } from './api';
import { LoginView } from './components/LoginView';
import { FloatingChat } from './components/FloatingChat';
import { PoliticasModal } from './components/PoliticasModal';
import { DashboardView } from './pages/DashboardView';
import { EscanerView } from './pages/EscanerView';
import { ClientesView } from './pages/ClientesView';
import { MovimientosView } from './pages/MovimientosView';
import { ProgramaView } from './pages/ProgramaView';
import { CuentaYPlanView } from './pages/CuentaYPlanView';
import { MiEquipoView } from './pages/MiEquipoView';

function App() {
  const [usuario, setUsuario] = useState<LoginResponse['usuario'] | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [politicasAceptadas, setPoliticasAceptadas] = useState<boolean>(true);

  useEffect(() => {
    if (!usuario) return;
    apiRequest<{ aceptadas: boolean }>('/comercio/politicas')
      .then((res) => setPoliticasAceptadas(res.aceptadas))
      .catch(() => {});
  }, [usuario]);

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
          if (res.usuario.rol !== 'superadmin') {
            setAccessToken(res.accessToken);
            setUsuario(res.usuario);
          }
        })
        .catch(() => {})
        .finally(() => setCheckingSession(false));
      return;
    }

    tryRefreshSession()
      .then((res) => {
        if (res && res.usuario.rol !== 'superadmin') {
          setUsuario(res.usuario);
        }
      })
      .finally(() => setCheckingSession(false));
  }, []);

  async function handleLogout() {
    await logoutComercio();
    setUsuario(null);
  }

  if (checkingSession) {
    return (
      <div className="login-wrapper">
        <p style={{ color: 'var(--text-secondary)' }}>Verificando sesión...</p>
      </div>
    );
  }

  if (!usuario) {
    return <LoginView onSuccess={(u) => setUsuario(u)} />;
  }

  const esAdmin = usuario.rol === 'admin_comercio';

  return (
    <BrowserRouter>
      <div className="app-shell">
        <aside className="sidebar">
          <div>
            <div className="brand-row">
              <div className="brand-icon">
                <Store size={20} />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.98rem' }}>Mi Comercio</div>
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
                <LayoutDashboard size={18} /> Inicio
              </NavLink>
              <NavLink
                to="/escaner"
                className={({ isActive }) => `nav-item ${isActive ? 'nav-item--active' : ''}`}
              >
                <QrCode size={18} /> Escanear QR
              </NavLink>
              <NavLink
                to="/clientes"
                className={({ isActive }) => `nav-item ${isActive ? 'nav-item--active' : ''}`}
              >
                <Users size={18} /> Clientes
              </NavLink>
              <NavLink
                to="/movimientos"
                className={({ isActive }) => `nav-item ${isActive ? 'nav-item--active' : ''}`}
              >
                <History size={18} /> Movimientos
              </NavLink>
              <NavLink
                to="/programa"
                className={({ isActive }) => `nav-item ${isActive ? 'nav-item--active' : ''}`}
              >
                <Palette size={18} /> Tarjeta y QR
              </NavLink>
              <NavLink
                to="/plan"
                className={({ isActive }) => `nav-item ${isActive ? 'nav-item--active' : ''}`}
              >
                <CreditCard size={18} /> Plan y Suscripción
              </NavLink>
              {esAdmin && (
                <NavLink
                  to="/equipo"
                  className={({ isActive }) => `nav-item ${isActive ? 'nav-item--active' : ''}`}
                >
                  <UserCog size={18} /> Mi equipo
                </NavLink>
              )}
            </nav>
          </div>

          <button type="button" className="btn btn-secondary" onClick={() => void handleLogout()}>
            <LogOut size={17} /> Cerrar sesión
          </button>
        </aside>

        <main className="main-area">
          <Routes>
            <Route path="/" element={<DashboardView />} />
            <Route path="/escaner" element={<EscanerView />} />
            <Route path="/clientes" element={<ClientesView />} />
            <Route path="/movimientos" element={<MovimientosView />} />
            <Route path="/programa" element={<ProgramaView esAdmin={esAdmin} />} />
            <Route path="/plan" element={<CuentaYPlanView esAdmin={esAdmin} />} />
            <Route path="/equipo" element={<MiEquipoView esAdmin={esAdmin} />} />
          </Routes>
        </main>

        <FloatingChat />

        {!politicasAceptadas && (
          <PoliticasModal onAccepted={() => setPoliticasAceptadas(true)} />
        )}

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
            to="/escaner"
            className={({ isActive }) =>
              `mobile-nav-link ${isActive ? 'mobile-nav-link--active' : ''}`
            }
          >
            <QrCode size={20} />
            Escanear
          </NavLink>
          <NavLink
            to="/clientes"
            className={({ isActive }) =>
              `mobile-nav-link ${isActive ? 'mobile-nav-link--active' : ''}`
            }
          >
            <Users size={20} />
            Clientes
          </NavLink>
          <NavLink
            to="/programa"
            className={({ isActive }) =>
              `mobile-nav-link ${isActive ? 'mobile-nav-link--active' : ''}`
            }
          >
            <Palette size={20} />
            Tarjeta
          </NavLink>
          <NavLink
            to="/plan"
            className={({ isActive }) =>
              `mobile-nav-link ${isActive ? 'mobile-nav-link--active' : ''}`
            }
          >
            <CreditCard size={20} />
            Plan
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
