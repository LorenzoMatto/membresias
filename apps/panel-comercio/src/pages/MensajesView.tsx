import { useCallback, useEffect, useRef, useState } from 'react';
import { MessageSquare, Send } from 'lucide-react';
import { formatFechaHora } from '@loyalty/shared';
import { apiRequest } from '../api';
import { ToastNotification } from '../components/ToastNotification';

interface MensajeItem {
  id: string;
  remitenteRol: 'superadmin' | 'admin_comercio';
  remitenteNombre: string;
  contenido: string;
  createdAt: string;
}

export function MensajesView() {
  const [mensajes, setMensajes] = useState<MensajeItem[]>([]);
  const [contenido, setContenido] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const cargar = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await apiRequest<{ mensajes: MensajeItem[] }>(
        '/comercio/mensajes?marcarLeidos=1',
      );
      setMensajes(res.mensajes);
    } catch (e) {
      if (!silent) setErr(e instanceof Error ? e.message : 'No se pudieron cargar los mensajes');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void cargar(false);
    const timer = window.setInterval(() => {
      void cargar(true);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [cargar]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [mensajes.length]);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    const text = contenido.trim();
    if (!text || sending) return;
    setSending(true);
    setErr(null);
    try {
      await apiRequest('/comercio/mensajes', {
        method: 'POST',
        body: JSON.stringify({ contenido: text }),
      });
      setContenido('');
      await cargar(true);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'No se pudo enviar el mensaje');
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <div className="top-bar">
        <div>
          <h1 style={{ fontSize: '1.5rem' }}>Mensajes con Administración</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Comunícate directamente para coordinar pagos, comprobantes, renovaciones o consultas.
          </p>
        </div>
      </div>

      <ToastNotification message={err} variant="error" onClose={() => setErr(null)} />

      <section
        className="panel-card"
        style={{
          display: 'flex',
          flexDirection: 'column',
          height: 'min(68dvh, 620px)',
          padding: 0,
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            padding: '14px 20px',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <MessageSquare size={18} color="#818cf8" />
          <strong>Soporte y Cobros — Superadministrador</strong>
        </div>

        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: 18,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          {loading ? (
            <p style={{ color: 'var(--text-secondary)' }}>Cargando conversación...</p>
          ) : mensajes.length === 0 ? (
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
              Aún no hay mensajes. Escribe aquí para enviar tu consulta o comprobante de pago.
            </p>
          ) : (
            mensajes.map((m) => {
              const esMio = m.remitenteRol !== 'superadmin';
              return (
                <div
                  key={m.id}
                  style={{
                    alignSelf: esMio ? 'flex-end' : 'flex-start',
                    maxWidth: '78%',
                    padding: '10px 14px',
                    borderRadius: 14,
                    background: esMio
                      ? 'linear-gradient(135deg, hsl(163, 63%, 31%), hsl(151, 57%, 36%))'
                      : 'var(--bg-card)',
                    border: esMio ? 'none' : '1px solid var(--border-subtle)',
                    color: '#ffffff',
                  }}
                >
                  <div style={{ fontSize: '0.74rem', opacity: 0.8, marginBottom: 3 }}>
                    {esMio ? 'Tu comercio' : m.remitenteNombre} · {formatFechaHora(m.createdAt)}
                  </div>
                  <div style={{ fontSize: '0.93rem', whiteSpace: 'pre-wrap' }}>{m.contenido}</div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        <form
          onSubmit={(e) => void enviar(e)}
          style={{
            padding: 14,
            borderTop: '1px solid var(--border-subtle)',
            display: 'flex',
            gap: 10,
          }}
        >
          <input
            className="input-control"
            style={{ flex: 1 }}
            placeholder="Escribe un mensaje para el administrador..."
            value={contenido}
            onChange={(e) => setContenido(e.target.value)}
            maxLength={1000}
            autoFocus
          />
          <button type="submit" className="btn btn-primary" disabled={sending || !contenido.trim()}>
            <Send size={17} /> Enviar
          </button>
        </form>
      </section>
    </>
  );
}
