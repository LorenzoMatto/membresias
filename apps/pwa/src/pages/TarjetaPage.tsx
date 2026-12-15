import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Award,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  CreditCard,
  Download,
  Gift,
  History,
  Lock,
  LogOut,
  QrCode,
  RefreshCw,
  Share2,
  Sparkles,
  Store,
  WifiOff,
  X,
} from 'lucide-react';
import { formatFechaHora } from '@loyalty/shared';
import {
  apiAssetUrl,
  obtenerTarjetaPorToken,
  rasparPremioCasilla,
  regenerarQrPersonal,
  type QrPersonalData,
  type TarjetaPublicaResponse,
} from '../api';
import { RaspableModal } from '../components/RaspableModal';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const INSTALL_DISMISSED_KEY = 'loyalty_pwa_install_dismissed_session';

function formatCountdown(expiresAtIso: string | undefined): string {
  if (!expiresAtIso) return '00:00';
  const diffSec = Math.max(0, Math.floor((Date.parse(expiresAtIso) - Date.now()) / 1000));
  const min = String(Math.floor(diffSec / 60)).padStart(2, '0');
  const sec = String(diffSec % 60).padStart(2, '0');
  return `${min}:${sec}`;
}

export function TarjetaPage() {
  const { token = '' } = useParams();
  const navigate = useNavigate();
  const [tab, setTab] = useState<'tarjeta' | 'qr' | 'historial'>('tarjeta');
  const [qrVisible, setQrVisible] = useState(false);

  const [data, setData] = useState<TarjetaPublicaResponse | null>(null);
  const [qrPersonal, setQrPersonal] = useState<QrPersonalData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(!navigator.onLine);
  const [copied, setCopied] = useState(false);
  const [regeneratingQr, setRegeneratingQr] = useState(false);
  const [countdown, setCountdown] = useState('05:00');
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [showInstallBanner, setShowInstallBanner] = useState(false);
  const [raspableAbierto, setRaspableAbierto] = useState<number | null>(null);
  const [verTodoHistorial, setVerTodoHistorial] = useState(false);
  const [tarjetaCompletadaAbierta, setTarjetaCompletadaAbierta] = useState<string | null>(null);

  const cargarTarjeta = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const res = await obtenerTarjetaPorToken(token);
        setData(res);
        setError(null);
        setQrPersonal((prev) => {
          if (!res.qrPersonal) return null;
          if (!prev) return res.qrPersonal;
          const prevExp = Date.parse(prev.expiresAt);
          if (Number.isNaN(prevExp) || prevExp - Date.now() < 15_000) {
            return res.qrPersonal;
          }
          return prev;
        });
      } catch (err) {
        if (!silent) {
          setError(
            err instanceof Error
              ? err.message
              : 'Enlace no válido o expirado. Escanea el QR del comercio para acceder.',
          );
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [token],
  );

  useEffect(() => {
    void cargarTarjeta(false);
    const poll = window.setInterval(() => {
      if (navigator.onLine) {
        void cargarTarjeta(true);
      }
    }, 5000);
    return () => window.clearInterval(poll);
  }, [cargarTarjeta]);

  useEffect(() => {
    const onOnline = () => {
      setOffline(false);
      void cargarTarjeta(true);
    };
    const onOffline = () => setOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [cargarTarjeta]);

  useEffect(() => {
    if (!qrPersonal) return;
    setCountdown(formatCountdown(qrPersonal.expiresAt));
    const timer = window.setInterval(() => {
      setCountdown(formatCountdown(qrPersonal.expiresAt));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [qrPersonal]);

  useEffect(() => {
    const dismissed = sessionStorage.getItem(INSTALL_DISMISSED_KEY);
    if (dismissed) return;

    const handler = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as BeforeInstallPromptEvent);
      setShowInstallBanner(true);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  async function handleRegenerarQr() {
    if (!data) return;
    setRegeneratingQr(true);
    try {
      const next = await regenerarQrPersonal(token);
      setQrPersonal(next);
    } catch {
      // Ignorar si está sin conexión
    } finally {
      setRegeneratingQr(false);
    }
  }

  async function handleInstall() {
    if (!installEvent) return;
    await installEvent.prompt();
    await installEvent.userChoice;
    sessionStorage.setItem(INSTALL_DISMISSED_KEY, '1');
    setShowInstallBanner(false);
    setInstallEvent(null);
  }

  function dismissInstall() {
    sessionStorage.setItem(INSTALL_DISMISSED_KEY, '1');
    setShowInstallBanner(false);
  }

  const personalUrl = `${window.location.origin}/t/${token}`;

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(personalUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback silencioso
    }
  }

  async function handleShareLink() {
    if (!data || !navigator.share) {
      await handleCopyLink();
      return;
    }
    try {
      await navigator.share({
        title: `Mi tarjeta en ${data.tarjeta.nombreComercio}`,
        text: `Consulta mis sellos en ${data.tarjeta.nombreComercio}`,
        url: personalUrl,
      });
    } catch {
      // Cancelado por el usuario
    }
  }

  if (loading) {
    return (
      <main className="pwa-shell">
        <section className="glass-panel" style={{ textAlign: 'center', padding: 36 }}>
          <p style={{ color: 'var(--text-secondary)' }}>Cargando tu tarjeta digital...</p>
        </section>
        <nav
        aria-label="Navegación cliente"
        style={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          zIndex: 50,
          display: 'grid',
          gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
          background: 'rgba(255, 255, 255, 0.96)',
          backdropFilter: 'blur(10px)',
          borderTop: '1px solid var(--border-subtle)',
          padding: '6px 4px',
        }}
      >
        <button
          type="button"
          onClick={() => setTab('tarjeta')}
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            minHeight: 50,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 3,
            fontSize: '0.74rem',
            fontWeight: tab === 'tarjeta' ? 700 : 500,
            color: tab === 'tarjeta' ? 'var(--accent)' : 'var(--text-secondary)',
          }}
        >
          <CreditCard size={20} />
          Tarjeta
        </button>
        <button
          type="button"
          onClick={() => setTab('qr')}
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            minHeight: 50,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 3,
            fontSize: '0.74rem',
            fontWeight: tab === 'qr' ? 700 : 500,
            color: tab === 'qr' ? 'var(--accent)' : 'var(--text-secondary)',
          }}
        >
          <QrCode size={20} />
          QR
        </button>
        <button
          type="button"
          onClick={() => setTab('historial')}
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            minHeight: 50,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 3,
            fontSize: '0.74rem',
            fontWeight: tab === 'historial' ? 700 : 500,
            color: tab === 'historial' ? 'var(--accent)' : 'var(--text-secondary)',
          }}
        >
          <History size={20} />
          Historial
        </button>
        <button
          type="button"
          onClick={() => {
            localStorage.removeItem('loyalty_cliente_sesion');
            navigate('/');
          }}
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            minHeight: 50,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 3,
            fontSize: '0.74rem',
            fontWeight: 500,
            color: 'var(--text-secondary)',
          }}
        >
          <LogOut size={20} />
          Salir
        </button>
      </nav>
    </main>
    );
  }

  if (error || !data) {
    return (
      <main className="pwa-shell">
        <section className="glass-panel">
          <div className="error-box" style={{ marginBottom: 14 }}>
            {error ?? 'Enlace no válido o expirado. Escanea el QR del comercio para acceder.'}
          </div>
          <Link to="/" className="btn btn-secondary" style={{ width: '100%' }}>
            Volver al inicio
          </Link>
        </section>
        <nav
        aria-label="Navegación cliente"
        style={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          zIndex: 50,
          display: 'grid',
          gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
          background: 'rgba(255, 255, 255, 0.96)',
          backdropFilter: 'blur(10px)',
          borderTop: '1px solid var(--border-subtle)',
          padding: '6px 4px',
        }}
      >
        <button
          type="button"
          onClick={() => setTab('tarjeta')}
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            minHeight: 50,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 3,
            fontSize: '0.74rem',
            fontWeight: tab === 'tarjeta' ? 700 : 500,
            color: tab === 'tarjeta' ? 'var(--accent)' : 'var(--text-secondary)',
          }}
        >
          <CreditCard size={20} />
          Tarjeta
        </button>
        <button
          type="button"
          onClick={() => setTab('qr')}
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            minHeight: 50,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 3,
            fontSize: '0.74rem',
            fontWeight: tab === 'qr' ? 700 : 500,
            color: tab === 'qr' ? 'var(--accent)' : 'var(--text-secondary)',
          }}
        >
          <QrCode size={20} />
          QR
        </button>
        <button
          type="button"
          onClick={() => setTab('historial')}
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            minHeight: 50,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 3,
            fontSize: '0.74rem',
            fontWeight: tab === 'historial' ? 700 : 500,
            color: tab === 'historial' ? 'var(--accent)' : 'var(--text-secondary)',
          }}
        >
          <History size={20} />
          Historial
        </button>
        <button
          type="button"
          onClick={() => {
            localStorage.removeItem('loyalty_cliente_sesion');
            navigate('/');
          }}
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            minHeight: 50,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 3,
            fontSize: '0.74rem',
            fontWeight: 500,
            color: 'var(--text-secondary)',
          }}
        >
          <LogOut size={20} />
          Salir
        </button>
      </nav>
    </main>
    );
  }

  const { tarjeta } = data;
  const totalSellos = tarjeta.sellosNecesariosSnapshot;
  const acumulados = Math.min(tarjeta.sellosAcumulados, totalSellos);
  const completada = tarjeta.estado === 'completada' || acumulados >= totalSellos;
  const qrExpired = countdown === '00:00';
  const premiosMap = new Map((tarjeta.premiosCasillas ?? []).map((p) => [p.selloNumero, p]));

  async function handleRasparCasilla(selloNumero: number): Promise<string> {
    const res = await rasparPremioCasilla(token, selloNumero);
    await cargarTarjeta(true);
    return res.premio;
  }

  return (
    <main className="pwa-shell">
      {offline && (
        <div className="banner-status banner-warning" role="status">
          <span className="banner-inline">
            <WifiOff size={18} />
            <span>Sin conexión. Vuelve a intentarlo cuando recuperes Internet.</span>
          </span>
        </div>
      )}

      {showInstallBanner && (
        <div className="banner-status banner-install">
          <span className="banner-inline">
            <Download size={18} />
            <span>Instala tu tarjeta en la pantalla de inicio</span>
          </span>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => void handleInstall()}
            >
              Instalar
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              aria-label="Cerrar sugerencia de instalación"
              onClick={dismissInstall}
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Tarjeta digital física */}
      {tab === 'tarjeta' && (
        <div style={{ width: '100%', display: 'flex', justifyContent: 'center' }}>
      <section
        className="loyalty-card"
        style={{
          background: `linear-gradient(145deg, ${tarjeta.colorSecundario} 0%, ${tarjeta.colorPrimario} 145%)`,
        }}
      >
        <div className="loyalty-card-top">
          <div className="brand-header">
            {tarjeta.logoComercio ? (
              <img src={apiAssetUrl(tarjeta.logoComercio)} alt={tarjeta.nombreComercio} className="brand-logo" />
            ) : (
              <div
                className="brand-logo-placeholder"
                style={{ backgroundColor: tarjeta.colorPrimario }}
              >
                <Store size={24} />
              </div>
            )}
            <div>
              <h1 style={{ fontSize: '1.22rem' }}>{tarjeta.nombreComercio}</h1>
              <div style={{ fontSize: '0.84rem', opacity: 0.85 }}>{tarjeta.nombrePrograma}</div>
            </div>
          </div>
        </div>

        <div className="loyalty-card-meta">
          <div>
            <div className="customer-label">Cliente</div>
            <div className="customer-name">{tarjeta.nombreCliente ?? tarjeta.telefonoCliente}</div>
          </div>
          <div className="stamp-counter">
            <div className="stamp-counter-value">
              {acumulados}/{totalSellos}
            </div>
            <div className="stamp-counter-label">sellos acumulados</div>
          </div>
        </div>

        <div className="stamps-grid" aria-label="Progreso de sellos">
          {Array.from({ length: totalSellos }).map((_, index) => {
            const num = index + 1;
            const filled = index < acumulados;
            const premioInfo = premiosMap.get(num);
            const listToScratch =
              premioInfo?.raspable && premioInfo.desbloqueado && !premioInfo.raspado;

            if (listToScratch) {
              return (
                <button
                  key={index}
                  type="button"
                  className="stamp-slot stamp-slot--scratch-ready"
                  onClick={() => setRaspableAbierto(num)}
                  title="¡Toca para raspar y descubrir tu premio!"
                >
                  <span className="prize-tag">¡Raspar!</span>
                </button>
              );
            }

            return (
              <div
                key={index}
                className={`stamp-slot ${filled ? 'stamp-slot--filled' : 'stamp-slot--empty'} ${
                  premioInfo ? 'stamp-slot--prize' : ''
                }`}
                style={
                  filled
                    ? {
                        background: `linear-gradient(135deg, ${tarjeta.colorPrimario}, rgba(255,255,255,0.28))`,
                      }
                    : undefined
                }
                title={
                  premioInfo
                    ? premioInfo.texto
                    : filled
                      ? `Sello ${num} obtenido`
                      : `Sello ${num} pendiente`
                }
              >
                {filled ? (
                  tarjeta.usarLogoComoSello && tarjeta.logoComercio ? (
                    <img src={apiAssetUrl(tarjeta.logoComercio)} alt="Sello" className="stamp-logo-img" />
                  ) : (
                    <Sparkles size={18} />
                  )
                ) : premioInfo ? (
                  <span className="prize-tag">{premioInfo.raspable ? 'Raspable' : 'Premio'}</span>
                ) : (
                  num
                )}
              </div>
            );
          })}
        </div>

        {(tarjeta.premiosCasillas?.length ?? 0) > 0 && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
              marginBottom: 12,
              padding: '10px 12px',
              borderRadius: 12,
              background: 'rgba(0, 0, 0, 0.22)',
              border: '1px solid rgba(255, 255, 255, 0.14)',
              fontSize: '0.82rem',
            }}
          >
            <div style={{ fontWeight: 700, opacity: 0.9 }}>Premios de tu tarjeta</div>
            {tarjeta.premiosCasillas?.map((p) => {
              const listoRaspar = p.raspable && p.desbloqueado && !p.raspado;
              return (
                <div
                  key={p.selloNumero}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    {p.raspable && !p.desbloqueado ? (
                      <Lock size={13} color="#fbbf24" />
                    ) : (
                      <Gift size={13} color="#fde047" />
                    )}
                    <strong>{p.selloNumero}ª visita:</strong> {p.texto}
                  </span>
                  {listoRaspar && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ minHeight: 30, padding: '2px 10px', fontSize: '0.76rem' }}
                      onClick={() => setRaspableAbierto(p.selloNumero)}
                    >
                      Raspar
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <div className={`reward-pill ${completada ? 'reward-pill--ready' : ''}`}>
          <Gift size={20} style={{ flexShrink: 0 }} />
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>
              {completada
                ? '¡Recompensa disponible para canjear!'
                : `Te faltan ${Math.max(0, totalSellos - acumulados)} sellos para tu recompensa`}
            </div>
            <div style={{ opacity: 0.92, fontSize: '0.86rem' }}>
              {tarjeta.descripcionRecompensa}
            </div>
          </div>
        </div>
      </section>
        </div>
      )}

      {/* QR Personal para presentar en caja */}
      {tab === 'qr' && (
        <>
      <section className="glass-panel qr-box">
        <div>
          <h2 style={{ fontSize: '1.1rem' }}>Tu código QR en caja</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
            Muéstralo al empleado para acreditar un nuevo sello o canjear tu premio.
          </p>
        </div>

        {qrPersonal ? (
          !qrVisible ? (
            <>
              <div
                style={{
                  width: 220,
                  height: 220,
                  margin: '12px auto',
                  borderRadius: 16,
                  border: '2px dashed var(--border-subtle)',
                  background: 'var(--bg-glass)',
                  display: 'grid',
                  placeItems: 'center',
                  color: 'var(--text-secondary)',
                }}
              >
                <QrCode size={56} opacity={0.35} />
              </div>
              <button
                type="button"
                className="btn btn-primary"
                style={{ width: '100%' }}
                onClick={() => setQrVisible(true)}
              >
                <QrCode size={17} /> Mostrar QR
              </button>
            </>
          ) : (
            <>
              <div className="qr-frame" style={{ opacity: qrExpired ? 0.4 : 1 }}>
                <img src={qrPersonal.qrDataUrl} alt="Tu código QR personal" />
              </div>

              <div className="countdown-badge">
                <Clock size={15} />
                <span>{qrExpired ? 'QR expirado — actualiza' : `Válido por ${countdown}`}</span>
              </div>

              <button
                type="button"
                className="btn btn-secondary"
                style={{ width: '100%' }}
                onClick={() => void handleRegenerarQr()}
                disabled={regeneratingQr || offline}
              >
                <RefreshCw size={16} />
                {regeneratingQr ? 'Generando nuevo QR...' : 'Actualizar código QR'}
              </button>
            </>
          )
        ) : (
          <div className="error-box" style={{ width: '100%' }}>
            Este comercio no admite acreditación de sellos en este momento.
          </div>
        )}
      </section>

      {/* Enlace personal permanente */}
      <section className="glass-panel link-box">
        <h2 style={{ fontSize: '1.05rem' }}>Tu enlace personal</h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.86rem' }}>
          Guarda este enlace en favoritos para volver a tu tarjeta cuando quieras, sin registrarte.
        </p>
        <div className="link-preview">{personalUrl}</div>
        <div className="actions-row">
          <button type="button" className="btn btn-secondary" onClick={() => void handleCopyLink()}>
            {copied ? <Check size={16} /> : <Copy size={16} />}
            {copied ? 'Enlace copiado' : 'Copiar enlace'}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => void handleShareLink()}
          >
            <Share2 size={16} />
            Compartir
          </button>
        </div>
      </section>
        </>
      )}

      {/* Historial de sellos de esta tarjeta (máximo 5 iniciales) */}
      {tab === 'historial' && (
        <>
      <section className="glass-panel">
        <div
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <History size={18} color="var(--accent)" />
            <h2 style={{ fontSize: '1.05rem' }}>Historial de sellos</h2>
          </div>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
            {tarjeta.historialSellos.length} en esta tarjeta
          </span>
        </div>
        {tarjeta.historialSellos.length === 0 ? (
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginTop: 10 }}>
            Aún no tienes sellos acreditados en esta tarjeta.
          </p>
        ) : (
          <>
            <div className="history-list">
              {(verTodoHistorial
                ? tarjeta.historialSellos
                : tarjeta.historialSellos.slice(0, 5)
              ).map((sello) => {
                return (
                  <div key={sello.id} className="history-item">
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>
                        Sello en {sello.nombreComercio}
                      </div>
                      <div className="history-date">{formatFechaHora(sello.acreditadoEn)}</div>
                    </div>
                    <Sparkles size={16} color="#10b981" />
                  </div>
                );
              })}
            </div>

            {tarjeta.historialSellos.length > 5 && (
              <button
                type="button"
                className="btn btn-secondary"
                style={{ width: '100%', marginTop: 12 }}
                onClick={() => setVerTodoHistorial((v) => !v)}
              >
                {verTodoHistorial ? 'Mostrar solo últimos 5' : 'Ver todo este historial'}
              </button>
            )}
          </>
        )}
      </section>

      {/* Tarjetas completadas anteriores */}
      {(tarjeta.tarjetasCompletadas?.length ?? 0) > 0 && (
        <section className="glass-panel">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <Award size={18} color="#fbbf24" />
            <h2 style={{ fontSize: '1.05rem' }}>
              Tarjetas completadas ({tarjeta.tarjetasCompletadas?.length ?? 0})
            </h2>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {tarjeta.tarjetasCompletadas?.map((tc, idx) => {
              const abierta = tarjetaCompletadaAbierta === tc.id;
              return (
                <div
                  key={tc.id}
                  style={{
                    borderRadius: 14,
                    background: 'var(--bg-glass)',
                    border: abierta
                      ? '1px solid rgba(251, 191, 36, 0.55)'
                      : '1px solid var(--border-subtle)',
                    overflow: 'hidden',
                  }}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setTarjetaCompletadaAbierta((prev) => (prev === tc.id ? null : tc.id))
                    }
                    style={{
                      width: '100%',
                      padding: '13px 14px',
                      background: 'transparent',
                      border: 'none',
                      color: 'inherit',
                      textAlign: 'left',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>
                        Tarjeta completada #{(tarjeta.tarjetasCompletadas?.length ?? 0) - idx} ·{' '}
                        {tc.sellosAcumulados}/{tc.sellosNecesariosSnapshot} sellos
                      </div>
                      <div style={{ fontSize: '0.82rem', color: '#fde047', marginTop: 2 }}>
                        Premio: {tc.premioRecibido}
                      </div>
                    </div>
                    {abierta ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                  </button>

                  {abierta && (
                    <div
                      style={{
                        padding: '0 14px 14px',
                        borderTop: '1px solid var(--border-subtle)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8,
                      }}
                    >
                      <div
                        style={{
                          marginTop: 10,
                          padding: '10px 12px',
                          borderRadius: 10,
                          background: 'rgba(16, 185, 129, 0.16)',
                          border: '1px solid rgba(16, 185, 129, 0.35)',
                          fontSize: '0.84rem',
                        }}
                      >
                        <div>
                          <strong>Premio recibido:</strong> {tc.premioRecibido}
                        </div>
                        {tc.canjeadoEn && (
                          <div
                            style={{
                              color: 'var(--text-secondary)',
                              fontSize: '0.78rem',
                              marginTop: 2,
                            }}
                          >
                            Canjeado el {formatFechaHora(tc.canjeadoEn)}
                          </div>
                        )}
                      </div>

                      <div
                        style={{
                          fontSize: '0.82rem',
                          fontWeight: 600,
                          color: 'var(--text-secondary)',
                        }}
                      >
                        Historial de sellos de esta tarjeta ({tc.historialSellos.length})
                      </div>
                      {tc.historialSellos.length === 0 ? (
                        <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                          Sin detalle de sellos registrado.
                        </p>
                      ) : (
                        <div className="history-list" style={{ marginTop: 2 }}>
                          {tc.historialSellos.map((s) => {
                            return (
                              <div
                                key={s.id}
                                className="history-item"
                                style={{ padding: '9px 12px' }}
                              >
                                <div>
                                  <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                                    Sello en {s.nombreComercio}
                                  </div>
                                  <div className="history-date" style={{ fontSize: '0.76rem' }}>
                                    {formatFechaHora(s.acreditadoEn)}
                                  </div>
                                </div>
                                <Sparkles size={14} color="#10b981" />
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
        </>
      )}

      {raspableAbierto !== null && (
        <RaspableModal
          selloNumero={raspableAbierto}
          colorPrimario={tarjeta.colorPrimario}
          onRaspar={handleRasparCasilla}
          onClose={() => setRaspableAbierto(null)}
        />
      )}
      <nav
        aria-label="Navegación cliente"
        style={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          zIndex: 50,
          display: 'grid',
          gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
          background: 'rgba(255, 255, 255, 0.96)',
          backdropFilter: 'blur(10px)',
          borderTop: '1px solid var(--border-subtle)',
          padding: '6px 4px',
        }}
      >
        <button
          type="button"
          onClick={() => setTab('tarjeta')}
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            minHeight: 50,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 3,
            fontSize: '0.74rem',
            fontWeight: tab === 'tarjeta' ? 700 : 500,
            color: tab === 'tarjeta' ? 'var(--accent)' : 'var(--text-secondary)',
          }}
        >
          <CreditCard size={20} />
          Tarjeta
        </button>
        <button
          type="button"
          onClick={() => setTab('qr')}
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            minHeight: 50,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 3,
            fontSize: '0.74rem',
            fontWeight: tab === 'qr' ? 700 : 500,
            color: tab === 'qr' ? 'var(--accent)' : 'var(--text-secondary)',
          }}
        >
          <QrCode size={20} />
          QR
        </button>
        <button
          type="button"
          onClick={() => setTab('historial')}
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            minHeight: 50,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 3,
            fontSize: '0.74rem',
            fontWeight: tab === 'historial' ? 700 : 500,
            color: tab === 'historial' ? 'var(--accent)' : 'var(--text-secondary)',
          }}
        >
          <History size={20} />
          Historial
        </button>
        <button
          type="button"
          onClick={() => {
            localStorage.removeItem('loyalty_cliente_sesion');
            navigate('/');
          }}
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            minHeight: 50,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 3,
            fontSize: '0.74rem',
            fontWeight: 500,
            color: 'var(--text-secondary)',
          }}
        >
          <LogOut size={20} />
          Salir
        </button>
      </nav>
    </main>
  );
}
