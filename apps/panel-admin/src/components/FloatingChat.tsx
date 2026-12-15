import { useCallback, useEffect, useRef, useState } from 'react';
import { ImagePlus, MessageSquare, Send, X } from 'lucide-react';
import { formatFechaHora } from '@loyalty/shared';
import { apiRequest } from '../api';

interface ConversacionItem {
  comercioId: string;
  comercioNombre: string;
  noLeidos: number;
  ultimoMensaje: {
    contenido: string;
    createdAt: string;
  } | null;
}

interface MensajeItem {
  id: string;
  remitenteRol: 'superadmin' | 'admin_comercio';
  remitenteNombre: string;
  contenido: string;
  imagenBase64?: string | null;
  createdAt: string;
}

export function FloatingChat() {
  const [open, setOpen] = useState(false);
  const [conversaciones, setConversaciones] = useState<ConversacionItem[]>([]);
  const [totalNoLeidos, setTotalNoLeidos] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mensajes, setMensajes] = useState<MensajeItem[]>([]);
  const [contenido, setContenido] = useState('');
  const [imagenBase64, setImagenBase64] = useState<string | null>(null);
  const [previewImg, setPreviewImg] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [otroEscribiendo, setOtroEscribiendo] = useState(false);
  const lastTypingRef = useRef(0);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const cargarBandeja = useCallback(async () => {
    try {
      const res = await apiRequest<{ conversaciones: ConversacionItem[]; totalNoLeidos: number }>(
        '/admin/mensajes',
      );
      setConversaciones(res.conversaciones);
      setTotalNoLeidos(res.totalNoLeidos);
      setSelectedId((prev) => prev ?? res.conversaciones[0]?.comercioId ?? null);
    } catch {
      // Silencioso en polling
    }
  }, []);

  const cargarChat = useCallback(async (comercioId: string) => {
    try {
      const res = await apiRequest<{ mensajes: MensajeItem[]; otroEscribiendo?: boolean }>(
        `/admin/mensajes/${comercioId}`,
      );
      setMensajes(res.mensajes);
      setOtroEscribiendo(Boolean(res.otroEscribiendo));
    } catch {
      // Silencioso en polling
    }
  }, []);

  useEffect(() => {
    void cargarBandeja();
    const timer = window.setInterval(
      () => {
        void cargarBandeja();
        if (open && selectedId) {
          void cargarChat(selectedId);
        }
      },
      open ? 4000 : 12_000,
    );
    return () => window.clearInterval(timer);
  }, [open, selectedId, cargarBandeja, cargarChat]);

  useEffect(() => {
    if (open && selectedId) {
      void cargarChat(selectedId);
    }
  }, [open, selectedId, cargarChat]);

  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [open, mensajes.length]);

  function notificarEscribiendo() {
    if (!selectedId) return;
    const now = Date.now();
    if (now - lastTypingRef.current < 2000) return;
    lastTypingRef.current = now;
    void apiRequest(`/admin/mensajes/${selectedId}/escribiendo`, { method: 'POST' }).catch(() => {});
  }

  function seleccionarImagen(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxDim = 1200;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/webp', 0.78);
      setImagenBase64(dataUrl.startsWith('data:image/webp') ? dataUrl : canvas.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId) return;
    const text = contenido.trim();
    if ((!text && !imagenBase64) || sending) return;
    setSending(true);
    try {
      await apiRequest(`/admin/mensajes/${selectedId}`, {
        method: 'POST',
        body: JSON.stringify({
          contenido: text,
          imagenBase64: imagenBase64 ?? undefined,
        }),
      });
      setContenido('');
      setImagenBase64(null);
      await cargarChat(selectedId);
      await cargarBandeja();
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <div
        className="panel-card floating-chat-window"
        style={{
          width: 'min(540px, calc(100vw - 32px))',
          height: 'min(500px, calc(100dvh - 170px))',
          zIndex: 70,
          padding: 0,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          transformOrigin: 'bottom right',
          opacity: open ? 1 : 0,
          transform: open ? 'translateY(0) scale(1)' : 'translateY(14px) scale(0.94)',
          pointerEvents: open ? 'auto' : 'none',
          transition: 'opacity 0.22s ease, transform 0.22s cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <div
          style={{
            padding: '12px 16px',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <MessageSquare size={17} color="#818cf8" />
            <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.15 }}>
              <strong style={{ fontSize: '0.94rem' }}>Soporte · Comercios</strong>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  color: otroEscribiendo ? '#0369a1' : '#15803d',
                }}
              >
                <span
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: '50%',
                    background: '#22c55e',
                    display: 'inline-block',
                  }}
                />
                {otroEscribiendo ? 'Escribiendo...' : 'En línea'}
              </span>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ minHeight: 34, padding: '4px 8px' }}
            onClick={() => setOpen(false)}
            aria-label="Cerrar chat"
          >
            <X size={16} />
          </button>
        </div>

        <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '175px 1fr', minHeight: 0 }}>
          <div
            style={{
              borderRight: '1px solid var(--border-subtle)',
              overflowY: 'auto',
              padding: 8,
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            {conversaciones.length === 0 ? (
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.78rem', padding: 6 }}>
                Sin mensajes recibidos.
              </p>
            ) : (
              conversaciones.map((c) => {
                const active = c.comercioId === selectedId;
                return (
                  <button
                    key={c.comercioId}
                    type="button"
                    onClick={() => setSelectedId(c.comercioId)}
                    style={{
                      textAlign: 'left',
                      padding: '8px 10px',
                      borderRadius: 10,
                      border: active ? '1px solid var(--accent)' : '1px solid transparent',
                      background: active ? 'var(--accent-soft)' : 'transparent',
                      color: 'inherit',
                      cursor: 'pointer',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: '0.82rem',
                    }}
                  >
                    <span
                      style={{
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        fontWeight: active ? 700 : 500,
                      }}
                    >
                      {c.comercioNombre}
                    </span>
                    {c.noLeidos > 0 && <span className="badge badge-danger">{c.noLeidos}</span>}
                  </button>
                );
              })
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
            <div
              style={{
                flex: 1,
                overflowY: 'auto',
                padding: 12,
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              {mensajes.length === 0 ? (
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.84rem' }}>
                  Sin mensajes con este comercio.
                </p>
              ) : (
                mensajes.map((m) => {
                  const esMio = m.remitenteRol === 'superadmin';
                  return (
                    <div
                      key={m.id}
                      style={{
                        alignSelf: esMio ? 'flex-end' : 'flex-start',
                        maxWidth: '85%',
                        padding: '8px 12px',
                        borderRadius: 12,
                        background: esMio
                          ? 'linear-gradient(135deg, hsl(163, 63%, 31%), hsl(151, 57%, 36%))'
                          : 'var(--bg-card)',
                        border: esMio ? 'none' : '1px solid var(--border-subtle)',
                        color: esMio ? '#ffffff' : 'var(--text-primary)',
                      }}
                    >
                      <div style={{ fontSize: '0.68rem', opacity: 0.8, marginBottom: 2 }}>
                        {esMio ? 'Superadmin' : m.remitenteNombre} · {formatFechaHora(m.createdAt)}
                      </div>
                      {m.imagenBase64 && (
                        <img
                          src={m.imagenBase64}
                          alt="Imagen adjunta"
                          onClick={() => setPreviewImg(m.imagenBase64 ?? null)}
                          title="Clic para ampliar"
                          style={{
                            maxWidth: '100%',
                            maxHeight: 200,
                            borderRadius: 8,
                            marginTop: 4,
                            marginBottom: m.contenido ? 6 : 0,
                            display: 'block',
                            cursor: 'zoom-in',
                          }}
                        />
                      )}
                      {m.contenido && (
                        <div style={{ fontSize: '0.86rem', whiteSpace: 'pre-wrap' }}>
                          {m.contenido}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            {imagenBase64 && (
              <div
                style={{
                  padding: '8px 10px 0',
                  borderTop: '1px solid var(--border-subtle)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <img
                  src={imagenBase64}
                  alt="Vista previa"
                  style={{
                    maxHeight: 56,
                    borderRadius: 6,
                    border: '1px solid var(--border-subtle)',
                  }}
                />
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ minHeight: 28, padding: '2px 8px', fontSize: '0.75rem' }}
                  onClick={() => setImagenBase64(null)}
                >
                  Quitar
                </button>
              </div>
            )}

            <form
              onSubmit={(e) => void enviar(e)}
              style={{
                padding: 10,
                borderTop: imagenBase64 ? 'none' : '1px solid var(--border-subtle)',
                display: 'flex',
                gap: 8,
              }}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                hidden
                onChange={seleccionarImagen}
              />
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ minHeight: 38, padding: '6px 10px' }}
                onClick={() => fileInputRef.current?.click()}
                disabled={!selectedId}
                title="Adjuntar imagen"
                aria-label="Adjuntar imagen"
              >
                <ImagePlus size={15} />
              </button>
              <input
                className="input-control"
                style={{ flex: 1, minHeight: 38, fontSize: '0.86rem' }}
                placeholder="Responder..."
                value={contenido}
                onChange={(e) => {
                  setContenido(e.target.value);
                  if (e.target.value.trim()) notificarEscribiendo();
                }}
                maxLength={1000}
                disabled={!selectedId}
                autoFocus
              />
              <button
                type="submit"
                className="btn btn-primary btn-sm"
                disabled={sending || (!contenido.trim() && !imagenBase64) || !selectedId}
              >
                <Send size={15} />
              </button>
            </form>
          </div>
        </div>
      </div>

      <button
        type="button"
        className="floating-chat-btn"
        onClick={() => setOpen((v) => !v)}
        aria-label="Abrir soporte"
        title="Soporte"
        style={{
          zIndex: 70,
          width: 56,
          height: 56,
          borderRadius: '50%',
          border: '1px solid rgba(255,255,255,0.2)',
          background: 'linear-gradient(135deg, hsl(163, 63%, 31%), hsl(151, 57%, 36%))',
          color: '#ffffff',
          boxShadow: '0 14px 32px rgba(79, 70, 229, 0.5)',
          cursor: 'pointer',
          display: 'grid',
          placeItems: 'center',
        }}
      >
        <MessageSquare size={24} />
        {totalNoLeidos > 0 && (
          <span
            style={{
              position: 'absolute',
              top: -4,
              right: -4,
              minWidth: 22,
              height: 22,
              borderRadius: 999,
              background: '#ef4444',
              color: '#fff',
              fontSize: '0.74rem',
              fontWeight: 700,
              display: 'grid',
              placeItems: 'center',
              padding: '0 5px',
            }}
          >
            {totalNoLeidos}
          </span>
        )}
      </button>
      {previewImg && (
        <div
          onClick={() => setPreviewImg(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 120,
            background: 'rgba(2, 6, 23, 0.85)',
            backdropFilter: 'blur(4px)',
            display: 'grid',
            placeItems: 'center',
            padding: 20,
            cursor: 'zoom-out',
          }}
        >
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setPreviewImg(null)}
            aria-label="Cerrar vista previa"
            style={{ position: 'fixed', top: 18, right: 18, minHeight: 38, padding: '6px 10px' }}
          >
            <X size={18} />
          </button>
          <img
            src={previewImg}
            alt="Imagen ampliada"
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: '92vw',
              maxHeight: '88vh',
              borderRadius: 12,
              boxShadow: '0 24px 64px rgba(0, 0, 0, 0.65)',
              cursor: 'default',
            }}
          />
        </div>
      )}
    </>
  );
}
