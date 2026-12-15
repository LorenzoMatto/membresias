import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { activarCuenta } from '../api';
import { leerSesion } from './HomePage';

export function ActivacionPage() {
  const { slug = '' } = useParams();
  const navigate = useNavigate();
  const [mensaje, setMensaje] = useState('Activando tu tarjeta...');
  useEffect(() => {
    const sesion = leerSesion();
    if (!sesion) {
      navigate(`/?next=${encodeURIComponent(`/a/${slug}`)}`, { replace: true });
      return;
    }
    void activarCuenta(sesion.accessToken, slug)
      .then((r) => navigate(`/t/${r.tarjetaToken}`, { replace: true }))
      .catch((e: unknown) =>
        setMensaje(e instanceof Error ? e.message : 'No se pudo activar la tarjeta.'),
      );
  }, [navigate, slug]);
  return (
    <main className="pwa-shell">
      <section className="glass-panel" style={{ textAlign: 'center' }}>
        <CheckCircle2 size={42} color="var(--accent)" />
        <h1 style={{ marginTop: 12 }}>Activación en el local</h1>
        <p style={{ marginTop: 8, color: 'var(--text-secondary)' }}>{mensaje}</p>
      </section>
    </main>
  );
}
