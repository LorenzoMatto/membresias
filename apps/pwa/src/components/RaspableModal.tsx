import { useEffect, useRef, useState } from 'react';
import { Gift, Sparkles, X } from 'lucide-react';

interface Props {
  selloNumero: number;
  colorPrimario: string;
  onRaspar: (selloNumero: number) => Promise<string>;
  onClose: () => void;
}

const UMBRAL_RASPADO_PORCENTAJE = 65;

export function RaspableModal({ selloNumero, colorPrimario, onRaspar, onClose }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const revealedRef = useRef(false);

  const [porcentajeRaspado, setPorcentajeRaspado] = useState(0);
  const [premioTexto, setPremioTexto] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    grad.addColorStop(0, '#94a3b8');
    grad.addColorStop(0.5, '#cbd5e1');
    grad.addColorStop(1, '#64748b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#0f172a';
    ctx.font = '700 15px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('RASPA AQUÍ CON TU DEDO', canvas.width / 2, canvas.height / 2 + 5);
  }, []);

  async function revelarPremio() {
    if (revealedRef.current || loading) return;
    revealedRef.current = true;
    setLoading(true);
    setError(null);
    try {
      const premio = await onRaspar(selloNumero);
      setPremioTexto(premio);
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    } catch (err) {
      revealedRef.current = false;
      setError(err instanceof Error ? err.message : 'No se pudo descubrir el premio');
    } finally {
      setLoading(false);
    }
  }

  function calcularPorcentajeRaspado(
    canvas: HTMLCanvasElement,
    ctx: CanvasRenderingContext2D,
  ): number {
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    let totalMuestras = 0;
    let raspadas = 0;
    // Muestrear cada 4 píxeles (16 bytes) para cálculo fluido en tiempo real
    for (let i = 3; i < data.length; i += 16) {
      totalMuestras++;
      if ((data[i] ?? 255) < 128) {
        raspadas++;
      }
    }
    return totalMuestras > 0 ? Math.round((raspadas / totalMuestras) * 100) : 0;
  }

  function scratchAt(clientX: number, clientY: number) {
    const canvas = canvasRef.current;
    if (!canvas || revealedRef.current) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;

    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 44;

    ctx.beginPath();
    if (lastPointRef.current) {
      ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
    } else {
      ctx.moveTo(x, y);
    }
    ctx.lineTo(x, y);
    ctx.stroke();

    lastPointRef.current = { x, y };

    const pct = calcularPorcentajeRaspado(canvas, ctx);
    setPorcentajeRaspado(pct);
    if (pct >= UMBRAL_RASPADO_PORCENTAJE) {
      void revelarPremio();
    }
  }

  return (
    <div className="scratch-modal-backdrop" role="dialog" aria-modal="true">
      <div className="glass-panel scratch-modal-card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={19} color="#fbbf24" />
            <h2 style={{ fontSize: '1.15rem' }}>Raspable · {selloNumero}ª visita</h2>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onClose}
            aria-label="Cerrar"
          >
            <X size={16} />
          </button>
        </div>

        <p style={{ color: 'var(--text-secondary)', fontSize: '0.86rem', marginBottom: 12 }}>
          {premioTexto
            ? '¡Felicidades! Descubriste tu premio:'
            : `Raspa al menos el ${UMBRAL_RASPADO_PORCENTAJE}% del área plateada para descubrir todo el premio (${porcentajeRaspado}%).`}
        </p>

        <div className="scratch-surface">
          <div
            className="scratch-underlay"
            style={{ background: `linear-gradient(135deg, ${colorPrimario}, #1e1b4b)` }}
          >
            <Gift size={28} color="#fde047" />
            <div style={{ fontWeight: 700, fontSize: '1.1rem' }}>
              {premioTexto ?? '¡Premio sorpresa!'}
            </div>
          </div>

          {!premioTexto && (
            <canvas
              ref={canvasRef}
              width={320}
              height={140}
              className="scratch-canvas"
              onPointerDown={(e) => {
                drawingRef.current = true;
                lastPointRef.current = null;
                scratchAt(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (drawingRef.current) scratchAt(e.clientX, e.clientY);
              }}
              onPointerUp={() => {
                drawingRef.current = false;
                lastPointRef.current = null;
              }}
              onPointerLeave={() => {
                drawingRef.current = false;
                lastPointRef.current = null;
              }}
            />
          )}
        </div>

        {error && (
          <div className="error-box" style={{ marginTop: 12 }}>
            {error}
          </div>
        )}

        {premioTexto && (
          <div style={{ marginTop: 14 }}>
            <button type="button" className="btn btn-primary" onClick={onClose}>
              ¡Genial, cerrar!
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
