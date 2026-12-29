import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useRef, useState } from 'react';
import { Award, Check, ChevronDown, Crown, QrCode, Smartphone, Store, User, X } from 'lucide-react';
const API_URL = (import.meta.env.VITE_API_URL || 'https://membresias-production.up.railway.app').replace(/\/$/, '');
const COMERCIO_URL = import.meta.env.VITE_COMERCIO_URL || 'https://membresias-comercio.vercel.app';
const ADMIN_URL = import.meta.env.VITE_ADMIN_URL || 'https://membresias-admin.vercel.app';
const USUARIO_URL = import.meta.env.VITE_USUARIO_URL || 'https://membresias-pwa-omega.vercel.app';
export default function App() {
    const [modo, setModo] = useState('cliente');
    const [accion, setAccion] = useState('login');
    const [identificador, setIdentificador] = useState('');
    const [nombre, setNombre] = useState('');
    const [clave, setClave] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [accesoAbierto, setAccesoAbierto] = useState(false);
    const [menuIngresar, setMenuIngresar] = useState(false);
    const accesoRef = useRef(null);
    useEffect(() => {
        if (accesoAbierto && window.innerWidth < 768) {
            accesoRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
    }, [accesoAbierto]);
    const [contactoAbierto, setContactoAbierto] = useState(false);
    const [contactoNombre, setContactoNombre] = useState('');
    const [contactoCorreo, setContactoCorreo] = useState('');
    const [contactoMensaje, setContactoMensaje] = useState('');
    const [contactoEnviado, setContactoEnviado] = useState(false);
    function handleContactoSubmit(e) {
        e.preventDefault();
        setContactoEnviado(true);
        setContactoNombre('');
        setContactoCorreo('');
        setContactoMensaje('');
    }
    async function handleSubmit(e) {
        e.preventDefault();
        setError(null);
        setLoading(true);
        try {
            if (modo === 'comercio') {
                const res = await fetch(`${API_URL}/auth/login`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ username: identificador.trim(), password: clave }),
                });
                const data = await res.json();
                if (!res.ok)
                    throw new Error(data.error || 'Credenciales inválidas');
                const ssoRes = await fetch(`${API_URL}/auth/sso/code`, {
                    method: 'POST',
                    headers: { Authorization: `Bearer ${data.accessToken}` },
                });
                const ssoData = await ssoRes.json();
                if (!ssoRes.ok)
                    throw new Error('No se pudo iniciar la redirección segura');
                const target = data.usuario?.rol === 'superadmin' ? ADMIN_URL : COMERCIO_URL;
                window.location.href = `${target}/?code=${encodeURIComponent(ssoData.code)}`;
            }
            else {
                if (accion === 'registro') {
                    const res = await fetch(`${API_URL}/public/clientes/registro`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            nombre: nombre.trim(),
                            telefono: identificador.trim(),
                            pin: clave.trim(),
                        }),
                    });
                    const data = await res.json();
                    if (!res.ok)
                        throw new Error(data.error || 'No se pudo crear la cuenta');
                    window.location.href = USUARIO_URL;
                }
                else {
                    window.location.href = USUARIO_URL;
                }
            }
        }
        catch (err) {
            setError(err instanceof Error ? err.message : 'Error al procesar');
        }
        finally {
            setLoading(false);
        }
    }
    return (_jsxs("div", { children: [_jsx("header", { className: "club-header", children: _jsxs("div", { className: "club-container club-nav", children: [_jsxs("a", { href: "#inicio", className: "club-brand", children: [_jsx("span", { className: "club-brand-badge", children: _jsx(Crown, { size: 18 }) }), _jsx("span", { children: "EL CLUB" })] }), _jsxs("nav", { className: "club-nav-links", "aria-label": "Navegaci\u00F3n principal", children: [_jsx("a", { href: "#como-funciona", children: "C\u00F3mo funciona" }), _jsx("a", { href: "#faq", children: "Preguntas frecuentes" })] }), _jsxs("div", { className: "club-nav-actions", style: { position: 'relative' }, children: [_jsxs("button", { type: "button", className: "btn btn-primary", "aria-expanded": menuIngresar, "aria-haspopup": "menu", onClick: () => setMenuIngresar((v) => !v), children: ["Ingresar ", _jsx(ChevronDown, { size: 16 })] }), menuIngresar && (_jsxs("div", { role: "menu", style: {
                                        position: 'absolute',
                                        top: 'calc(100% + 8px)',
                                        right: 0,
                                        minWidth: 210,
                                        background: 'var(--club-surface)',
                                        border: '1px solid var(--club-border)',
                                        borderRadius: 12,
                                        padding: 6,
                                        display: 'grid',
                                        gap: 4,
                                        zIndex: 50,
                                    }, children: [_jsx("button", { type: "button", role: "menuitem", className: "btn btn-ghost", style: { justifyContent: 'flex-start', width: '100%' }, onClick: () => {
                                                setModo('cliente');
                                                setAccion('registro');
                                                setAccesoAbierto(true);
                                                setError(null);
                                                setMenuIngresar(false);
                                            }, children: "Crear cuenta" }), _jsx("a", { href: "https://elclub-comercio.vercel.app/", role: "menuitem", className: "btn btn-ghost", style: { justifyContent: 'flex-start', width: '100%' }, onClick: () => setMenuIngresar(false), children: "Soy Comercio" }), _jsx("a", { href: "https://elclub-usuario.vercel.app/", role: "menuitem", className: "btn btn-ghost", style: { justifyContent: 'flex-start', width: '100%' }, onClick: () => setMenuIngresar(false), children: "Soy Usuario" })] }))] })] }) }), _jsxs("main", { className: "club-container", children: [_jsxs("section", { id: "inicio", className: "hero", children: [_jsxs("div", { className: "hero-copy", children: [_jsxs("div", { className: "hero-eyebrow", children: [_jsx(QrCode, { size: 14 }), " Fidelizaci\u00F3n digital sin apps"] }), _jsxs("h1", { children: ["Tu tarjeta de sellos,", _jsx("br", {}), "en el celular"] }), _jsx("p", { style: { marginBottom: 0 }, children: "Junta sellos en tus comercios favoritos y gana premios, sin descargar nada." })] }), accesoAbierto ? (_jsxs("div", { id: "acceso-central", ref: accesoRef, className: "form-card", children: [_jsxs("div", { style: {
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            alignItems: 'center',
                                            marginBottom: 12,
                                        }, children: [_jsx("strong", { style: { fontSize: '1.05rem' }, children: modo === 'cliente' && accion === 'registro'
                                                    ? 'Crea tu cuenta'
                                                    : 'Ingresa a tu cuenta' }), _jsx("button", { type: "button", className: "btn btn-ghost", "aria-label": "Cerrar", style: { minHeight: 44, minWidth: 44, padding: 8 }, onClick: () => {
                                                    setAccesoAbierto(false);
                                                    setError(null);
                                                }, children: _jsx(X, { size: 18 }) })] }), _jsxs("div", { className: "tabs", role: "tablist", "aria-label": "Tipo de cuenta", children: [_jsxs("button", { type: "button", role: "tab", "aria-selected": modo === 'cliente', className: `tab-btn ${modo === 'cliente' ? 'active' : ''}`, onClick: () => {
                                                    setModo('cliente');
                                                    setError(null);
                                                }, children: [_jsx(User, { size: 16 }), " Cliente"] }), _jsxs("button", { type: "button", role: "tab", "aria-selected": modo === 'comercio', className: `tab-btn ${modo === 'comercio' ? 'active' : ''}`, onClick: () => {
                                                    setModo('comercio');
                                                    setAccion('login');
                                                    setError(null);
                                                }, children: [_jsx(Store, { size: 16 }), " Comercio"] })] }), _jsxs("form", { onSubmit: (e) => void handleSubmit(e), style: { display: 'grid', gap: 12 }, children: [modo === 'cliente' && accion === 'registro' && (_jsxs("div", { className: "field", children: [_jsx("label", { htmlFor: "portal-nombre", children: "Tu nombre" }), _jsx("input", { id: "portal-nombre", className: "input", value: nombre, onChange: (e) => setNombre(e.target.value), required: true })] })), _jsxs("div", { className: "field", children: [_jsx("label", { htmlFor: "portal-identificador", children: modo === 'cliente' ? 'Teléfono' : 'Usuario' }), _jsx("input", { id: "portal-identificador", className: "input", value: identificador, onChange: (e) => setIdentificador(e.target.value), placeholder: modo === 'cliente' ? 'Ej: 0981123456' : 'Tu usuario', required: true })] }), _jsxs("div", { className: "field", children: [_jsx("label", { htmlFor: "portal-clave", children: modo === 'cliente' ? 'PIN (4 a 6 dígitos)' : 'Contraseña' }), _jsx("input", { id: "portal-clave", type: "password", className: "input", value: clave, onChange: (e) => setClave(e.target.value), required: true })] }), error && (_jsx("div", { role: "alert", style: {
                                                    background: '#fee2e2',
                                                    color: '#991b1b',
                                                    padding: '10px 12px',
                                                    borderRadius: 10,
                                                    fontSize: '0.88rem',
                                                }, children: error })), _jsx("button", { type: "submit", className: "btn btn-primary", disabled: loading, children: loading
                                                    ? 'Procesando...'
                                                    : accion === 'registro' && modo === 'cliente'
                                                        ? 'Crear mi cuenta'
                                                        : 'Ingresar' }), modo === 'cliente' && (_jsx("button", { type: "button", className: "btn btn-ghost", onClick: () => setAccion(accion === 'login' ? 'registro' : 'login'), children: accion === 'login' ? (_jsxs("span", { children: ["\u00BFNo tienes cuenta?", ' ', _jsx("span", { style: { color: 'var(--club-primary)', textDecoration: 'underline' }, children: "Cr\u00E9ala aqu\u00ED" })] })) : ('Ya tengo cuenta') }))] })] })) : (_jsxs("div", { className: "showcase-wrap", "aria-hidden": "true", children: [_jsxs("div", { className: "loyalty-card", children: [_jsxs("div", { className: "loyalty-card-top", children: [_jsxs("div", { children: [_jsx("div", { style: { fontSize: '0.78rem', opacity: 0.78 }, children: "Tarjeta digital" }), _jsx("div", { style: { fontSize: '1.2rem', fontWeight: 800 }, children: "EL CLUB" })] }), _jsx("span", { style: {
                                                            fontSize: '0.78rem',
                                                            fontWeight: 700,
                                                            background: 'rgba(255,255,255,0.14)',
                                                            padding: '4px 10px',
                                                            borderRadius: 999,
                                                        }, children: "7 / 10 sellos" })] }), _jsx("div", { className: "loyalty-stamps", children: Array.from({ length: 10 }, (_, idx) => {
                                                    const filled = idx < 7;
                                                    return (_jsx("div", { className: `stamp-dot ${filled ? 'filled' : ''}`, children: filled ? _jsx(Check, { size: 16 }) : idx + 1 }, idx));
                                                }) }), _jsx("div", { style: { fontSize: '0.88rem', opacity: 0.9 }, children: "Te faltan 3 sellos para canjear tu premio." })] }), _jsxs("div", { className: "showcase-footer", children: [_jsx("span", { children: "100% web desde tu navegador" }), _jsx("strong", { style: { color: 'var(--club-primary)' }, children: "Sin descargas" })] })] }))] }), _jsxs("section", { id: "como-funciona", className: "section", children: [_jsxs("div", { className: "section-header", children: [_jsx("h2", { className: "section-title", children: "C\u00F3mo funciona" }), _jsx("p", { className: "section-subtitle", children: "Empieza a juntar sellos en tres pasos simples." })] }), _jsxs("div", { className: "steps-grid", children: [_jsxs("div", { className: "step-card", children: [_jsxs("div", { className: "step-top", children: [_jsx("span", { className: "step-number", children: "1" }), _jsx(Smartphone, { size: 20, color: "#174D3D" })] }), _jsx("h3", { children: "Crea tu cuenta" }), _jsx("p", { children: "Solo necesitas tu n\u00FAmero de tel\u00E9fono y un PIN." })] }), _jsxs("div", { className: "step-card", children: [_jsxs("div", { className: "step-top", children: [_jsx("span", { className: "step-number", children: "2" }), _jsx(QrCode, { size: 20, color: "#174D3D" })] }), _jsx("h3", { children: "Muestra tu QR" }), _jsx("p", { children: "Pres\u00E9ntalo en caja y suma un sello al instante con cada compra." })] }), _jsxs("div", { className: "step-card", children: [_jsxs("div", { className: "step-top", children: [_jsx("span", { className: "step-number", children: "3" }), _jsx(Award, { size: 20, color: "#174D3D" })] }), _jsx("h3", { children: "Canjea tu premio" }), _jsx("p", { children: "Completa tu tarjeta y recibe tu premio en el mismo local." })] })] })] }), _jsx("section", { className: "section", children: _jsxs("div", { className: "dual-grid", children: [_jsxs("div", { className: "dual-card", children: [_jsx("h3", { style: { fontSize: '1.2rem', fontWeight: 800 }, children: "Para clientes" }), _jsx("p", { style: { color: 'var(--club-muted)', fontSize: '0.94rem', marginTop: 4 }, children: "Todas tus tarjetas de fidelidad en un solo lugar." }), _jsxs("ul", { children: [_jsxs("li", { children: [_jsx(Check, { size: 16, color: "#174D3D" }), " Sin instalar aplicaciones"] }), _jsxs("li", { children: [_jsx(Check, { size: 16, color: "#174D3D" }), " Una sola cuenta para varios comercios"] }), _jsxs("li", { children: [_jsx(Check, { size: 16, color: "#174D3D" }), " Totalmente gratis"] })] })] }), _jsxs("div", { className: "dual-card dark", children: [_jsx("h3", { style: { fontSize: '1.2rem', fontWeight: 800 }, children: "Para comercios" }), _jsx("p", { style: { opacity: 0.85, fontSize: '0.94rem', marginTop: 4 }, children: "Fideliza a tus clientes y haz que vuelvan m\u00E1s seguido." }), _jsxs("ul", { children: [_jsxs("li", { children: [_jsx(Check, { size: 16, color: "#34D399" }), " Acredita sellos escaneando QR en segundos"] }), _jsxs("li", { children: [_jsx(Check, { size: 16, color: "#34D399" }), " Personaliza tu tarjeta y tus premios"] }), _jsxs("li", { children: [_jsx(Check, { size: 16, color: "#34D399" }), " Control total de clientes y movimientos"] })] })] })] }) }), _jsxs("section", { id: "faq", className: "section", children: [_jsxs("div", { className: "section-header", children: [_jsx("h2", { className: "section-title", children: "Preguntas frecuentes" }), _jsx("p", { className: "section-subtitle", children: "Respuestas r\u00E1pidas sobre el uso de EL CLUB." })] }), _jsxs("div", { className: "faq-list", children: [_jsxs("details", { className: "faq-item", children: [_jsx("summary", { children: "\u00BFNecesito descargar una app?" }), _jsx("p", { children: "No. Todo funciona desde el navegador de tu celular." })] }), _jsxs("details", { className: "faq-item", children: [_jsx("summary", { children: "\u00BFEs gratis para los clientes?" }), _jsx("p", { children: "S\u00ED. Registrarse y juntar sellos es totalmente gratis." })] }), _jsxs("details", { className: "faq-item", children: [_jsx("summary", { children: "\u00BFMi cuenta sirve en varios comercios?" }), _jsx("p", { children: "S\u00ED. Con tu mismo tel\u00E9fono y PIN puedes guardar tarjetas de todos los comercios adheridos." })] })] })] })] }), _jsx("footer", { className: "footer", children: _jsxs("div", { className: "club-container", children: [contactoAbierto && (_jsxs("div", { className: "form-card", style: { marginBottom: 24, maxWidth: 520 }, children: [_jsx("h3", { style: { fontSize: '1.05rem', color: 'var(--club-text)', marginBottom: 12 }, children: "Contacto" }), contactoEnviado ? (_jsxs("div", { style: { display: 'grid', gap: 12 }, children: [_jsx("p", { style: { color: 'var(--club-primary)', fontWeight: 600 }, children: "Mensaje enviado. Te responderemos pronto." }), _jsx("div", { children: _jsx("button", { type: "button", className: "btn btn-outline", onClick: () => {
                                                    setContactoEnviado(false);
                                                    setContactoAbierto(false);
                                                }, children: "Cerrar" }) })] })) : (_jsxs("form", { onSubmit: handleContactoSubmit, style: { display: 'grid', gap: 12 }, children: [_jsxs("div", { className: "field", children: [_jsx("label", { htmlFor: "contacto-nombre", children: "Nombre y tel\u00E9fono" }), _jsx("input", { id: "contacto-nombre", className: "input", value: contactoNombre, onChange: (e) => setContactoNombre(e.target.value), placeholder: "Tu nombre y tel\u00E9fono", required: true })] }), _jsxs("div", { className: "field", children: [_jsx("label", { htmlFor: "contacto-correo", children: "Correo" }), _jsx("input", { id: "contacto-correo", type: "email", className: "input", value: contactoCorreo, onChange: (e) => setContactoCorreo(e.target.value), placeholder: "tu@correo.com", required: true })] }), _jsxs("div", { className: "field", children: [_jsx("label", { htmlFor: "contacto-mensaje", children: "Mensaje" }), _jsx("textarea", { id: "contacto-mensaje", className: "input", rows: 3, value: contactoMensaje, onChange: (e) => setContactoMensaje(e.target.value), placeholder: "Escribe tu consulta", style: { minHeight: 88, resize: 'vertical' }, required: true })] }), _jsxs("div", { style: { display: 'flex', gap: 10, flexWrap: 'wrap' }, children: [_jsx("button", { type: "submit", className: "btn btn-primary", children: "Enviar" }), _jsx("button", { type: "button", className: "btn btn-outline", onClick: () => {
                                                        setContactoAbierto(false);
                                                        setContactoEnviado(false);
                                                    }, children: "Cancelar" })] })] }))] })), _jsxs("div", { className: "footer-inner", children: [_jsxs("span", { children: ["\u00A9 ", new Date().getFullYear(), " EL CLUB. Todos los derechos reservados."] }), _jsx("div", { className: "footer-links", children: _jsx("button", { type: "button", className: "footer-link", onClick: () => {
                                            setContactoAbierto((v) => !v);
                                            setContactoEnviado(false);
                                        }, children: "Contacto" }) })] })] }) })] }));
}
