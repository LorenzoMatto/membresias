import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Store } from 'lucide-react';
import { obtenerComercioPublico, vincularCuenta, type ComercioPublicoResponse } from '../api';
import { leerSesion } from './HomePage';

/** Enlace compartible: registra interés, pero no habilita tarjeta ni cupones. */
export function ComercioAccesoPage() {
  const { slug = '' } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState<ComercioPublicoResponse | null>(null);
  const [error, setError] = useState('');
  const [ok, setOk] = useState(false);
  useEffect(() => {
    void obtenerComercioPublico(slug)
      .then(setData)
      .catch((e: unknown) =>
        setError(e instanceof Error ? e.message : 'No se pudo abrir el comercio.'),
      );
  }, [slug]);
  async function registrarInteres() {
    const sesion = leerSesion();
    if (!sesion) {
      navigate(`/?next=${encodeURIComponent(`/c/${slug}`)}`);
      return;
    }
    try {
      await vincularCuenta(sesion.accessToken, slug);
      setOk(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo registrar la cuenta.');
    }
  }
  const comercio = data?.comercio;
  return (
    <main className="pwa-shell">
      <section className="glass-panel">
        <div className="brand-header">
          <div className="brand-logo-placeholder">
            <Store />
          </div>
          <div>
            <h1>{comercio?.nombre ?? 'Comercio'}</h1>
            <p style={{ color: 'var(--text-secondary)' }}>
              {comercio?.programa?.nombre ?? 'Programa de fidelización'}
            </p>
          </div>
        </div>
        {error && (
          <div className="error-box" style={{ marginTop: 18 }}>
            {error}
          </div>
        )}
        {!error && !ok && (
          <>
            <p style={{ marginTop: 22 }}>
              Regístrate para guardar este comercio en tu cuenta. Tu tarjeta y cupones se
              habilitarán cuando escanees el QR presencial en el local.
            </p>
            <button
              className="btn btn-primary"
              style={{ marginTop: 18 }}
              onClick={() => void registrarInteres()}
            >
              Quiero unirme
            </button>
          </>
        )}
        {ok && (
          <>
            <div className="banner-status banner-warning" style={{ marginTop: 20 }}>
              Cuenta pendiente de activación. Visita el local y escanea su QR para habilitar tu
              tarjeta.
            </div>
            <Link className="btn btn-secondary" style={{ marginTop: 16 }} to="/">
              Ver mis tarjetas
            </Link>
          </>
        )}
      </section>
    </main>
  );
}
