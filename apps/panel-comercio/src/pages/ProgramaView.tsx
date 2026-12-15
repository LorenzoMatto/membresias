import { useCallback, useEffect, useState } from 'react';
import { Download, FileText, Gift, Image, Plus, Save, Sparkles, Store, Trash2 } from 'lucide-react';
import type { PremioCasilla, VisibilidadPremios } from '@loyalty/shared';
import { apiAssetUrl, apiRequest, downloadProtectedFile } from '../api';
import { ToastNotification } from '../components/ToastNotification';

interface ProgramaResponse {
  programa: {
    id: string;
    nombre: string;
    sellosNecesarios: number;
    descripcionRecompensa: string;
    logoUrl: string | null;
    colorPrimario: string;
    colorSecundario: string;
    usarLogoComoSello?: boolean;
    visibilidadPremios?: VisibilidadPremios;
    premiosCasillas?: PremioCasilla[];
    estado: 'activo' | 'inactivo';
  } | null;
  qrPublico: {
    url: string;
    qrDataUrl: string;
  };
}

interface PremioFormRow {
  selloNumero: string;
  premio: string;
  raspable: boolean;
}

export function ProgramaView({ esAdmin }: { esAdmin: boolean }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);

  const [nombre, setNombre] = useState('');
  const [sellosNecesarios, setSellosNecesarios] = useState('10');
  const [descripcionRecompensa, setDescripcionRecompensa] = useState('');
  const [colorPrimario, setColorPrimario] = useState('#6366f1');
  const [colorSecundario, setColorSecundario] = useState('#0f172a');
  const [usarLogoComoSello, setUsarLogoComoSello] = useState(false);
  const [visibilidadPremios, setVisibilidadPremios] = useState<VisibilidadPremios>('SIEMPRE');
  const [premiosCasillas, setPremiosCasillas] = useState<PremioFormRow[]>([]);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [qrPublico, setQrPublico] = useState<{ url: string; qrDataUrl: string } | null>(null);

  const cargar = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<ProgramaResponse>('/comercio/programa');
      if (res.programa) {
        setNombre(res.programa.nombre);
        setSellosNecesarios(String(res.programa.sellosNecesarios));
        setDescripcionRecompensa(res.programa.descripcionRecompensa);
        setColorPrimario(res.programa.colorPrimario);
        setColorSecundario(res.programa.colorSecundario);
        setUsarLogoComoSello(Boolean(res.programa.usarLogoComoSello));
        setVisibilidadPremios(res.programa.visibilidadPremios ?? 'SIEMPRE');
        setPremiosCasillas(
          (res.programa.premiosCasillas ?? []).map((p) => ({
            selloNumero: String(p.selloNumero),
            premio: p.premio,
            raspable: p.raspable,
          })),
        );
        setLogoUrl(res.programa.logoUrl);
      }
      setQrPublico(res.qrPublico);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  function agregarPremioCasilla() {
    const max = Math.max(1, Number(sellosNecesarios) || 10);
    const usados = new Set(premiosCasillas.map((p) => Number(p.selloNumero)));
    let siguiente = max;
    for (let i = 1; i <= max; i++) {
      if (!usados.has(i)) {
        siguiente = i;
        break;
      }
    }
    setPremiosCasillas((prev) => [
      ...prev,
      { selloNumero: String(siguiente), premio: '', raspable: false },
    ]);
  }

  function actualizarPremio(index: number, patch: Partial<PremioFormRow>) {
    setPremiosCasillas((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row)),
    );
  }

  function eliminarPremio(index: number) {
    setPremiosCasillas((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function handleGuardar(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setOkMsg(null);
    try {
      const premiosPayload: PremioCasilla[] = premiosCasillas
        .filter((p) => p.premio.trim().length > 0 && Number(p.selloNumero) >= 1)
        .map((p) => ({
          selloNumero: Number(p.selloNumero),
          premio: p.premio.trim(),
          raspable: p.raspable,
        }));

      const res = await apiRequest<{ programa: ProgramaResponse['programa'] }>(
        '/comercio/programa',
        {
          method: 'PUT',
          body: JSON.stringify({
            nombre,
            sellosNecesarios: Number(sellosNecesarios),
            descripcionRecompensa,
            colorPrimario,
            colorSecundario,
            usarLogoComoSello,
            visibilidadPremios,
            premiosCasillas: premiosPayload,
            estado: 'activo',
          }),
        },
      );
      if (res.programa) {
        setLogoUrl(res.programa.logoUrl);
      }
      setOkMsg('Configuración guardada. Los cambios ya se reflejan en el portal del cliente.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la configuración');
    } finally {
      setSaving(false);
    }
  }

  async function handleLogoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    setError(null);
    setOkMsg(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await apiRequest<{ logoUrl: string }>('/comercio/programa/logo', {
        method: 'POST',
        body: formData,
      });
      setLogoUrl(res.logoUrl);
      setOkMsg('Logotipo actualizado correctamente.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo subir el logotipo');
    } finally {
      setUploadingLogo(false);
    }
  }

  if (loading) {
    return (
      <div className="panel-card">
        <p style={{ color: 'var(--text-secondary)' }}>Cargando configuración...</p>
      </div>
    );
  }

  const totalPreview = Math.min(Number(sellosNecesarios) || 10, 30);
  const premiosMap = new Map(
    premiosCasillas
      .filter((p) => Number(p.selloNumero) >= 1)
      .map((p) => [Number(p.selloNumero), p]),
  );

  return (
    <>
      <div className="top-bar">
        <div>
          <h1 style={{ fontSize: '1.5rem' }}>Mi Tarjeta y QR Público</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Personaliza el diseño de tu tarjeta, premios por casilla y descarga el QR de mostrador.
          </p>
        </div>
      </div>

      <ToastNotification message={error} variant="error" onClose={() => setError(null)} />
      <ToastNotification message={okMsg} onClose={() => setOkMsg(null)} />

      <div className="split-grid">
        <section className="panel-card">
          <h2 style={{ fontSize: '1.15rem', marginBottom: 14 }}>Configuración del programa</h2>

          <form
            onSubmit={(e) => void handleGuardar(e)}
            style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
          >
            <div className="form-field">
              <label htmlFor="prog-nombre">Nombre del programa (máx. 60 caracteres)</label>
              <input
                id="prog-nombre"
                className="input-control"
                maxLength={60}
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                disabled={!esAdmin}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="prog-sellos">
                Sellos necesarios para completar la tarjeta (1–30)
              </label>
              <input
                id="prog-sellos"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                placeholder="Ej: 10"
                className="input-control"
                value={sellosNecesarios}
                onChange={(e) => setSellosNecesarios(e.target.value.replace(/\D/g, '').slice(0, 2))}
                disabled={!esAdmin}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="prog-recompensa">
                Descripción de la recompensa final (máx. 200 caracteres)
              </label>
              <textarea
                id="prog-recompensa"
                className="textarea-control"
                maxLength={200}
                value={descripcionRecompensa}
                onChange={(e) => setDescripcionRecompensa(e.target.value)}
                disabled={!esAdmin}
                required
              />
            </div>

            <div className="form-grid">
              <div className="form-field">
                <label htmlFor="prog-c1">Color primario</label>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <input
                    id="prog-c1"
                    type="color"
                    value={colorPrimario}
                    onChange={(e) => setColorPrimario(e.target.value)}
                    disabled={!esAdmin}
                    style={{
                      width: 52,
                      height: 46,
                      borderRadius: 10,
                      border: 'none',
                      cursor: 'pointer',
                    }}
                  />
                  <input
                    className="input-control"
                    value={colorPrimario}
                    onChange={(e) => setColorPrimario(e.target.value)}
                    disabled={!esAdmin}
                  />
                </div>
              </div>

              <div className="form-field">
                <label htmlFor="prog-c2">Color secundario</label>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <input
                    id="prog-c2"
                    type="color"
                    value={colorSecundario}
                    onChange={(e) => setColorSecundario(e.target.value)}
                    disabled={!esAdmin}
                    style={{
                      width: 52,
                      height: 46,
                      borderRadius: 10,
                      border: 'none',
                      cursor: 'pointer',
                    }}
                  />
                  <input
                    className="input-control"
                    value={colorSecundario}
                    onChange={(e) => setColorSecundario(e.target.value)}
                    disabled={!esAdmin}
                  />
                </div>
              </div>
            </div>

            {esAdmin && (
              <div className="form-field">
                <label htmlFor="prog-logo">Logotipo (JPG, PNG o SVG, máx. 2 MB)</label>
                <label
                  htmlFor="prog-logo"
                  className="btn btn-secondary"
                  style={{ justifyContent: 'flex-start', cursor: 'pointer' }}
                >
                  <Image size={18} />
                  {uploadingLogo ? 'Subiendo logotipo...' : 'Seleccionar archivo de logotipo'}
                </label>
                <input
                  id="prog-logo"
                  type="file"
                  accept="image/png,image/jpeg,image/svg+xml"
                  onChange={(e) => void handleLogoChange(e)}
                  style={{ display: 'none' }}
                />
              </div>
            )}

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '12px 14px',
                borderRadius: 12,
                background: 'var(--bg-card)',
                border: '1px solid var(--border-subtle)',
                cursor: esAdmin ? 'pointer' : 'default',
                fontSize: '0.92rem',
              }}
            >
              <input
                type="checkbox"
                checked={usarLogoComoSello}
                onChange={(e) => setUsarLogoComoSello(e.target.checked)}
                disabled={!esAdmin}
                style={{ width: 18, height: 18, accentColor: colorPrimario }}
              />
              <div>
                <strong>Usar mi logotipo como sello</strong>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  Muestra tu logo dentro de cada casilla sellada en lugar del ícono genérico.
                </div>
              </div>
            </label>

            {/* Configuración de premios por casilla y raspadita */}
            <div
              style={{
                padding: 16,
                borderRadius: 14,
                background: 'var(--bg-card)',
                border: '1px solid var(--border-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10,
                  flexWrap: 'wrap',
                }}
              >
                <div>
                  <h3 style={{ fontSize: '1rem' }}>Premios por casilla y raspables</h3>
                  <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                    Define qué premios habrá en casillas específicas y si son raspables.
                  </p>
                </div>
                {esAdmin && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={agregarPremioCasilla}
                  >
                    <Plus size={15} /> Agregar premio
                  </button>
                )}
              </div>

              <div className="form-field">
                <label htmlFor="prog-visibilidad">Visibilidad de premios (no raspables)</label>
                <select
                  id="prog-visibilidad"
                  className="select-control"
                  value={visibilidadPremios}
                  onChange={(e) => setVisibilidadPremios(e.target.value as VisibilidadPremios)}
                  disabled={!esAdmin}
                >
                  <option value="SIEMPRE">Mostrar todos los premios desde el primer día</option>
                  <option value="UNA_CASILLA_ANTES">
                    Mostrar texto &quot;Premio&quot; y revelar 1 casilla antes
                  </option>
                </select>
              </div>

              {premiosCasillas.length === 0 ? (
                <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  No hay premios intermedios configurados. Solo se mostrará la recompensa final.
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '110px 1fr auto auto',
                      gap: 8,
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <span>Visita / Sello #</span>
                    <span>Premio (ej: 5ta visita, 10ma visita)</span>
                    <span>Tipo</span>
                    <span />
                  </div>
                  {premiosCasillas.map((row, idx) => (
                    <div
                      key={idx}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '110px 1fr auto auto',
                        gap: 8,
                        alignItems: 'center',
                      }}
                    >
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="Ej: 5"
                        className="input-control"
                        value={row.selloNumero}
                        onChange={(e) =>
                          actualizarPremio(idx, {
                            selloNumero: e.target.value.replace(/\D/g, '').slice(0, 2),
                          })
                        }
                        disabled={!esAdmin}
                        title="Número de visita o sello"
                      />
                      <input
                        type="text"
                        placeholder="Ej: Café gratis / 20% OFF"
                        className="input-control"
                        maxLength={120}
                        value={row.premio}
                        onChange={(e) => actualizarPremio(idx, { premio: e.target.value })}
                        disabled={!esAdmin}
                      />
                      <label
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          fontSize: '0.84rem',
                          whiteSpace: 'nowrap',
                          cursor: esAdmin ? 'pointer' : 'default',
                          padding: '0 6px',
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={row.raspable}
                          onChange={(e) => actualizarPremio(idx, { raspable: e.target.checked })}
                          disabled={!esAdmin}
                          style={{ width: 16, height: 16, accentColor: colorPrimario }}
                        />
                        Raspable
                      </label>
                      {esAdmin && (
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => eliminarPremio(idx)}
                          aria-label="Eliminar premio"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {esAdmin && (
              <button type="submit" className="btn btn-primary" disabled={saving}>
                <Save size={18} />
                {saving ? 'Guardando...' : 'Guardar configuración'}
              </button>
            )}
          </form>
        </section>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Vista previa en vivo de la tarjeta */}
          <section className="panel-card">
            <h2 style={{ fontSize: '1.1rem', marginBottom: 12 }}>Vista previa de tarjeta</h2>
            <div
              style={{
                borderRadius: 20,
                padding: 20,
                color: '#fff',
                background: `linear-gradient(145deg, ${colorSecundario}, ${colorPrimario} 145%)`,
                border: '1px solid rgba(255,255,255,0.2)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                {logoUrl ? (
                  <img
                    src={apiAssetUrl(logoUrl)}
                    alt="Logo"
                    style={{ width: 48, height: 48, borderRadius: 12, objectFit: 'cover' }}
                  />
                ) : (
                  <div
                    style={{
                      width: 48,
                      height: 48,
                      borderRadius: 12,
                      display: 'grid',
                      placeItems: 'center',
                      backgroundColor: colorPrimario,
                    }}
                  >
                    <Store size={22} />
                  </div>
                )}
                <div>
                  <div style={{ fontWeight: 700, fontSize: '1.05rem' }}>
                    {nombre || 'Mi Programa'}
                  </div>
                  <div style={{ fontSize: '0.82rem', opacity: 0.85 }}>
                    Cliente ejemplo · 3/{totalPreview}
                  </div>
                </div>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
                  gap: 8,
                  marginBottom: 14,
                }}
              >
                {Array.from({ length: Math.min(totalPreview, 10) }).map((_, i) => {
                  const num = i + 1;
                  const filled = i < 3;
                  const premioSlot = premiosMap.get(num);
                  return (
                    <div
                      key={i}
                      style={{
                        position: 'relative',
                        aspectRatio: '1',
                        borderRadius: 10,
                        display: 'grid',
                        placeItems: 'center',
                        fontSize: '0.8rem',
                        fontWeight: 700,
                        overflow: 'hidden',
                        border: filled
                          ? '1px solid rgba(255,255,255,0.7)'
                          : premioSlot
                            ? '1.5px solid rgba(251,191,36,0.75)'
                            : '1px dashed rgba(255,255,255,0.35)',
                        background: filled ? colorPrimario : 'rgba(255,255,255,0.08)',
                      }}
                    >
                      {filled ? (
                        usarLogoComoSello && logoUrl ? (
                          <img
                            src={apiAssetUrl(logoUrl)}
                            alt="Sello"
                            style={{
                              width: '72%',
                              height: '72%',
                              objectFit: 'contain',
                              borderRadius: 6,
                            }}
                          />
                        ) : (
                          <Sparkles size={14} />
                        )
                      ) : premioSlot ? (
                        <span style={{ fontSize: '0.68rem', textAlign: 'center', padding: 2 }}>
                          {premioSlot.raspable ? 'Rasp.' : 'Premio'}
                        </span>
                      ) : (
                        num
                      )}
                    </div>
                  );
                })}
              </div>

              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: 12,
                  background: 'rgba(255,255,255,0.12)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: '0.84rem',
                }}
              >
                <Gift size={16} />
                <span>{descripcionRecompensa || 'Recompensa al completar'}</span>
              </div>

              {premiosCasillas.length > 0 && (
                <div
                  style={{
                    marginTop: 10,
                    padding: '10px 12px',
                    borderRadius: 12,
                    background: 'rgba(0,0,0,0.2)',
                    fontSize: '0.8rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  {premiosCasillas
                    .filter((p) => Number(p.selloNumero) >= 1 && p.premio.trim())
                    .sort((a, b) => Number(a.selloNumero) - Number(b.selloNumero))
                    .map((p, idx) => (
                      <div key={idx}>
                        <strong>{p.selloNumero}ª visita:</strong>{' '}
                        {p.raspable
                          ? 'Premio raspable'
                          : visibilidadPremios === 'SIEMPRE'
                            ? p.premio
                            : 'Premio (se revela 1 casilla antes)'}
                      </div>
                    ))}
                </div>
              )}
            </div>
          </section>

          {/* QR Público del comercio */}
          {qrPublico && (
            <section className="panel-card" style={{ textAlign: 'center' }}>
              <h2 style={{ fontSize: '1.1rem', marginBottom: 8 }}>QR Público del Mostrador</h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.86rem', marginBottom: 14 }}>
                Tus clientes escanean este código para abrir o crear su tarjeta digital.
              </p>
              <div
                style={{
                  display: 'inline-block',
                  background: '#fff',
                  padding: 12,
                  borderRadius: 16,
                  marginBottom: 12,
                }}
              >
                <img
                  src={qrPublico.qrDataUrl}
                  alt="QR Público del comercio"
                  style={{ width: 190, height: 190, display: 'block' }}
                />
              </div>
              <div
                style={{
                  fontSize: '0.8rem',
                  color: 'var(--text-secondary)',
                  marginBottom: 14,
                  wordBreak: 'break-all',
                }}
              >
                {qrPublico.url}
              </div>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() =>
                    void downloadProtectedFile('/comercio/qr-publico?format=png', 'qr-comercio.png')
                  }
                >
                  <Download size={17} /> Descargar PNG
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() =>
                    void downloadProtectedFile('/comercio/qr-publico?format=pdf', 'qr-comercio.pdf')
                  }
                >
                  <FileText size={17} /> Descargar PDF imprimible
                </button>
              </div>
            </section>
          )}
        </div>
      </div>
    </>
  );
}
