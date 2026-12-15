import { useCallback, useEffect, useRef, useState } from 'react';
import { MessageSquare, Send } from 'lucide-react';
import { formatFechaHora } from '@loyalty/shared';
import { apiRequest } from '../api';
import { ToastNotification } from '../components/ToastNotification';

interface ConversacionItem {
  comercioId: string;
  comercioNombre: string;
  comercioEstado: string;
  noLeidos: number;
  ultimoMensaje: {
    contenido: string;
    remitenteRol: string;
    createdAt: string;
  } | null;
}

interface MensajeItem {
  id: string;
  remitenteRol: 'superadmin' | 'admin_comercio';
  remitenteNombre: string;
  contenido: string;
  createdAt: string;
}

export function MensajesView() {
  const [conversaciones, setConversaciones] = useState<ConversacionItem[]>([]);
  const [selectedComercioId, setSelectedComercioId] = useState<string | null>(null);
  const [mensajes, setMensajes] = useState<MensajeItem[]>([]);
  const [contenido, setContenido] = useState('');
  const [loadingList, setLoadingList] = useState(true);
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const cargarConversaciones = useCallback(async (silent = false) => {
    if (!silent) setLoadingList(true);
    try {
      const res = await apiRequest<{ conversaciones: ConversacionItem[] }>('/admin/mensajes');
      setConversaciones(res.conversaciones);
      setSelectedComercioId((prev) => prev ?? res.conversaciones[0]?.comercioId ?? null);
    } catch (e) {
      if (!silent) setErr(e instanceof Error ? e.message : 'No se pudo cargar la bandeja');
    } finally {
      if (!silent) setLoadingList(false);
    }
  }, []);

  const cargarMensajes = useCallback(async (comercioId: string) => {
    try {
      const res = await apiRequest<{ mensajes: MensajeItem[] }>(`/admin/mensajes/${comercioId}`);
      setMensajes(res.mensajes);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'No se pudieron cargar los mensajes');
    }
  }, []);

  useEffect(() => {
    void cargarConversaciones(false);
    const timer = window.setInterval(() => {
      void cargarConversaciones(true);
      if (selectedComercioId) {
        void cargarMensajes(selectedComercioId);
      }
    }, 4000);
    return () => window.clearInterval(timer);
  }, [cargarConversaciones, cargarMensajes, selectedComercioId]);

  useEffect(() => {
    if (selectedComercioId) {
      void cargarMensajes(selectedComercioId);
    }
  }, [selectedComercioId, cargarMensajes]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [mensajes.length]);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedComercioId) return;
    const text = contenido.trim();
    if (!text || sending) return;
    setSending(true);
    setErr(null);
    try {
      await apiRequest(`/admin/mensajes/${selectedComercioId}`, {
        method: 'POST',
        body: JSON.stringify({ contenido: text }),
      });
      setContenido('');
      await cargarMensajes(selectedComercioId);
      await cargarConversaciones(true);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'No se pudo enviar el mensaje');
    } finally {
      setSending(false);
    }
  }

  const comercioActual = conversaciones.find((c) => c.comercioId === selectedComercioId);

  return (
    <>
      <div className="top-bar">
        <div>
          <h1 style={{ fontSize: '1.5rem' }}>Mensajes con Comercios</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Atiende consultas de pagos, activaciones y renovaciones sin WebSockets.
          </p>
        </div>
      </div>

      <ToastNotification message={err} variant="error" onClose={() => setErr(null)} />

      <div
        className="split-grid"
        style={{ gridTemplateColumns: 'minmax(260px, 0.85fr) minmax(0, 1.6fr)' }}
      >
        <section className="panel-card" style={{ padding: 14 }}>
          <h2 style={{ fontSize: '1rem', marginBottom: 10 }}>Comercios</h2>
          {loadingList ? (
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>Cargando...</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {conversaciones.map((c) => {
                const active = c.comercioId === selectedComercioId;
                return (
                  <button
                    key={c.comercioId}
                    type="button"
                    onClick={() => setSelectedComercioId(c.comercioId)}
                    style={{
                      textAlign: 'left',
                      padding: '11px 12px',
                      borderRadius: 12,
                      border: active ? '1px solid var(--accent)' : '1px solid var(--border-subtle)',
                      background: active ? 'var(--accent-soft)' : 'var(--bg-card)',
                      color: 'inherit',
                      cursor: 'pointer',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>{c.comercioNombre}</div>
                      <div
                        style={{
                          fontSize: '0.78rem',
                          color: 'var(--text-secondary)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {c.ultimoMensaje ? c.ultimoMensaje.contenido : 'Sin mensajes aún'}
                      </div>
                    </div>
                    {c.noLeidos > 0 && <span className="badge badge-danger">{c.noLeidos}</span>}
                  </button>
                );
              })}
            </div>
          )}
        </section>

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
            <strong>{comercioActual?.comercioNombre ?? 'Selecciona un comercio'}</strong>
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
            {!selectedComercioId ? (
              <p style={{ color: 'var(--text-secondary)' }}>Selecciona un comercio para chatear.</p>
            ) : mensajes.length === 0 ? (
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
                No hay mensajes con este comercio todavía.
              </p>
            ) : (
              mensajes.map((m) => {
                const esMio = m.remitenteRol === 'superadmin';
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
                      {esMio ? 'Superadmin' : m.remitenteNombre} · {formatFechaHora(m.createdAt)}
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
              placeholder="Escribe una respuesta para el comercio..."
              value={contenido}
              onChange={(e) => setContenido(e.target.value)}
              maxLength={1000}
              disabled={!selectedComercioId}
              autoFocus
            />
            <button
              type="submit"
              className="btn btn-primary"
              disabled={sending || !contenido.trim() || !selectedComercioId}
            >
              <Send size={17} /> Enviar
            </button>
          </form>
        </section>
      </div>
    </>
  );
}
