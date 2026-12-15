import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { apiRequest } from '../api';

interface Props {
  onAccepted: () => void;
}

export function PoliticasModal({ onAccepted }: Props) {
  const [leido, setLeido] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function aceptar() {
    if (!leido || saving) return;
    setSaving(true);
    setErr(null);
    try {
      await apiRequest('/comercio/aceptar-politicas', { method: 'POST' });
      onAccepted();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'No se pudo registrar la aceptación');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 200,
        background: 'rgba(15, 23, 42, 0.72)',
        backdropFilter: 'blur(6px)',
        display: 'grid',
        placeItems: 'center',
        padding: 16,
      }}
    >
      <section
        className="panel-card"
        style={{
          width: 'min(680px, 100%)',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
          boxShadow: '0 24px 64px rgba(15, 23, 42, 0.45)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div className="brand-icon">
            <ShieldCheck size={20} />
          </div>
          <div>
            <h2 style={{ fontSize: '1.2rem' }}>Políticas de Privacidad y Uso de Datos</h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.84rem' }}>
              Lectura y aceptación obligatoria para operar en la plataforma.
            </p>
          </div>
        </div>

        <div
          style={{
            overflowY: 'auto',
            maxHeight: '50vh',
            padding: '12px 14px',
            borderRadius: 12,
            border: '1px solid var(--border-subtle)',
            background: 'var(--bg-card)',
            fontSize: '0.86rem',
            lineHeight: 1.55,
            color: 'var(--text-primary)',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <p>
            <strong>1. Finalidad del tratamiento de datos:</strong> La plataforma almacena
            únicamente los datos necesarios para operar tu programa de fidelización digital por QR
            (datos del comercio, responsables, usuarios del local, clientes registrados, tarjetas,
            sellos, canjes, suscripciones y mensajes de soporte).
          </p>
          <p>
            <strong>2. Datos de tus clientes:</strong> El nombre, teléfono y PIN cifrado de cada
            cliente se utilizan exclusivamente para identificar su tarjeta digital, acreditar sellos
            válidos, habilitar recompensas y mantener su historial de movimientos.
          </p>
          <p>
            <strong>3. Aislamiento y confidencialidad:</strong> Cada comercio opera en un entorno
            aislado. Ningún comercio tiene acceso a los clientes, tarjetas ni métricas de otros
            comercios. No vendemos, alquilamos ni cedemos bases de datos a terceros.
          </p>
          <p>
            <strong>4. Seguridad y auditoría:</strong> Las contraseñas y PINs se almacenan
            cifrados, las sesiones cuentan con control de acceso por roles y todas las operaciones
            críticas quedan registradas en auditoría.
          </p>
          <p>
            <strong>5. Responsabilidad del comercio (Paraguay - Ley N° 6534/2020):</strong> Como
            responsable de tu local, te comprometes a solicitar el consentimiento de tus clientes al
            registrarlos y a utilizar sus datos únicamente para el programa de fidelización,
            respetando su derecho de acceso, rectificación o eliminación cuando lo soliciten.
          </p>
        </div>

        {err && <div className="alert-error">{err}</div>}

        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            cursor: 'pointer',
            fontSize: '0.88rem',
            fontWeight: 600,
          }}
        >
          <input
            type="checkbox"
            checked={leido}
            onChange={(e) => setLeido(e.target.checked)}
            style={{ width: 18, height: 18, accentColor: 'var(--accent)' }}
          />
          He leído y acepto las Políticas de Privacidad y Uso de Datos.
        </label>

        <button
          type="button"
          className="btn btn-primary"
          disabled={!leido || saving}
          onClick={() => void aceptar()}
        >
          {saving ? 'Guardando...' : 'Acepto y continuar al panel'}
        </button>
      </section>
    </div>
  );
}
