import { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, CheckCircle2, Gift, QrCode, RefreshCw, Sparkles, StopCircle } from 'lucide-react';
import { apiRequest } from '../api';
import { ToastNotification } from '../components/ToastNotification';

interface PreviewResult {
  cliente: {
    id: string;
    nombre: string | null;
    telefono: string;
  };
  tarjeta: {
    id: string;
    sellosAcumulados: number;
    sellosNecesariosSnapshot: number;
    recompensaSnapshot: string | null;
    estado: 'activa' | 'completada' | 'canjeada';
  };
  qrToken: string;
}

export function EscanerView() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualToken, setManualToken] = useState('');
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const validarTokenQr = useCallback(
    async (qrToken: string) => {
      setLoading(true);
      setActionError(null);
      setFeedback(null);
      try {
        const res = await apiRequest<PreviewResult>('/comercio/sellos/previsualizar', {
          method: 'POST',
          body: JSON.stringify({ qrToken }),
        });
        stopCamera();
        setPreview(res);
      } catch (err) {
        setActionError(
          err instanceof Error
            ? err.message
            : 'QR no válido o expirado. Pide al cliente que actualice su tarjeta.',
        );
      } finally {
        setLoading(false);
      }
    },
    [stopCamera],
  );

  const scanFrame = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !streamRef.current) return;

    if (video.readyState === video.HAVE_ENOUGH_DATA) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'dontInvert',
        });
        if (code?.data) {
          void validarTokenQr(code.data);
          return;
        }
      }
    }
    rafRef.current = requestAnimationFrame(scanFrame);
  }, [validarTokenQr]);

  async function startCamera() {
    setCameraError(null);
    setActionError(null);
    setFeedback(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
      rafRef.current = requestAnimationFrame(scanFrame);
    } catch {
      setCameraError(
        'No se pudo acceder a la cámara. Verifica los permisos o pega el token del QR manualmente.',
      );
      stopCamera();
    }
  }

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  async function confirmarAcreditarSello() {
    if (!preview) return;
    setLoading(true);
    setActionError(null);
    setFeedback(null);
    try {
      const transactionId = crypto.randomUUID();
      const res = await apiRequest<{
        tarjeta: {
          id: string;
          sellos_acumulados: number;
          sellos_necesarios_snapshot: number;
          estado: 'activa' | 'completada' | 'canjeada';
        };
        mostrarOpcionCanje: boolean;
      }>('/comercio/sellos', {
        method: 'POST',
        body: JSON.stringify({
          qrToken: preview.qrToken,
          transactionId,
        }),
      });

      setPreview({
        ...preview,
        tarjeta: {
          ...preview.tarjeta,
          sellosAcumulados: res.tarjeta.sellos_acumulados,
          sellosNecesariosSnapshot: res.tarjeta.sellos_necesarios_snapshot,
          estado: res.tarjeta.estado,
        },
      });
      setFeedback(
        res.mostrarOpcionCanje
          ? '¡Sello acreditado! El cliente completó su tarjeta y ya puede canjear su recompensa.'
          : 'Sello acreditado correctamente.',
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'No se pudo acreditar el sello');
    } finally {
      setLoading(false);
    }
  }

  async function registrarCanje() {
    if (!preview) return;
    setLoading(true);
    setActionError(null);
    setFeedback(null);
    try {
      const transactionId = crypto.randomUUID();
      const res = await apiRequest<{
        nuevaTarjeta: {
          id: string;
          sellos_acumulados: number;
          sellos_necesarios_snapshot: number;
          estado: 'activa' | 'completada' | 'canjeada';
        } | null;
      }>('/comercio/canjes', {
        method: 'POST',
        body: JSON.stringify({
          tarjetaId: preview.tarjeta.id,
          transactionId,
        }),
      });

      if (res.nuevaTarjeta) {
        setPreview({
          ...preview,
          tarjeta: {
            ...preview.tarjeta,
            id: res.nuevaTarjeta.id,
            sellosAcumulados: res.nuevaTarjeta.sellos_acumulados,
            sellosNecesariosSnapshot: res.nuevaTarjeta.sellos_necesarios_snapshot,
            estado: res.nuevaTarjeta.estado,
          },
        });
      }
      setFeedback('¡Recompensa canjeada! Se inició una nueva tarjeta en 0 para el cliente.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'No se pudo registrar el canje');
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <div className="top-bar">
        <div>
          <h1 style={{ fontSize: '1.5rem' }}>Escáner QR de Clientes</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Escanea el QR personal del cliente y confirma la compra antes de acreditar el sello.
          </p>
        </div>
      </div>

      <div className="split-grid">
        <section
          className="panel-card"
          style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
        >
          <div className="scanner-viewport">
            <video ref={videoRef} playsInline muted />
            <canvas ref={canvasRef} style={{ display: 'none' }} />
            <div className="scanner-frame" />
          </div>

          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
            {!cameraActive ? (
              <button type="button" className="btn btn-primary" onClick={() => void startCamera()}>
                <Camera size={18} />
                Activar cámara
              </button>
            ) : (
              <button type="button" className="btn btn-danger" onClick={stopCamera}>
                <StopCircle size={18} />
                Detener cámara
              </button>
            )}
            {preview && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setPreview(null);
                  setFeedback(null);
                  setActionError(null);
                  void startCamera();
                }}
              >
                <RefreshCw size={18} />
                Escanear otro cliente
              </button>
            )}
          </div>

          {cameraError && <div className="alert-box alert-warning">{cameraError}</div>}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (manualToken.trim()) void validarTokenQr(manualToken.trim());
            }}
            style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}
          >
            <input
              className="input-control"
              style={{ flex: 1, minWidth: 200 }}
              placeholder="O pega aquí el código QR del cliente..."
              value={manualToken}
              onChange={(e) => setManualToken(e.target.value)}
              autoFocus
            />
            <button
              type="submit"
              className="btn btn-secondary"
              disabled={loading || !manualToken.trim()}
            >
              <QrCode size={18} />
              Validar código
            </button>
          </form>
        </section>

        <section
          className="panel-card"
          style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          <h2 style={{ fontSize: '1.15rem' }}>Confirmación de operación</h2>

          <ToastNotification
            message={actionError}
            variant="error"
            onClose={() => setActionError(null)}
          />
          <ToastNotification message={feedback} onClose={() => setFeedback(null)} />

          {!preview ? (
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
              Apunta la cámara al QR personal que muestra el cliente en su teléfono. Nunca se
              acreditan sellos automáticamente sin tu confirmación.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div
                style={{
                  padding: 16,
                  borderRadius: 14,
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div
                  style={{
                    fontSize: '0.8rem',
                    color: 'var(--text-muted)',
                    textTransform: 'uppercase',
                  }}
                >
                  Cliente identificado
                </div>
                <div style={{ fontSize: '1.25rem', fontWeight: 700 }}>
                  {preview.cliente.nombre ?? preview.cliente.telefono}
                </div>
                <div style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                  Tel: {preview.cliente.telefono}
                </div>

                <div
                  style={{
                    marginTop: 14,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <span>Sellos en tarjeta actual:</span>
                  <strong style={{ fontSize: '1.2rem' }}>
                    {preview.tarjeta.sellosAcumulados} / {preview.tarjeta.sellosNecesariosSnapshot}
                  </strong>
                </div>

                {preview.tarjeta.recompensaSnapshot && (
                  <div
                    style={{ marginTop: 8, fontSize: '0.86rem', color: 'var(--text-secondary)' }}
                  >
                    Recompensa: {preview.tarjeta.recompensaSnapshot}
                  </div>
                )}
              </div>

              {preview.tarjeta.estado === 'completada' ? (
                <button
                  type="button"
                  className="btn btn-success"
                  disabled={loading}
                  onClick={() => void registrarCanje()}
                >
                  <Gift size={18} />
                  {loading ? 'Procesando canje...' : 'Registrar Canje de Recompensa'}
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={loading}
                  onClick={() => void confirmarAcreditarSello()}
                >
                  <Sparkles size={18} />
                  {loading ? 'Acreditando sello...' : 'Confirmar compra y acreditar 1 sello'}
                </button>
              )}

              {preview.tarjeta.estado === 'completada' && (
                <div className="alert-box alert-warning" style={{ fontSize: '0.88rem' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <CheckCircle2 size={18} />
                    Tarjeta completada. Entrega el premio y presiona Registrar Canje.
                  </span>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
